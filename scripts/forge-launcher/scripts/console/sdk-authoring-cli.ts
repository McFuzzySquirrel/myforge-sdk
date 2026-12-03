import { existsSync, lstatSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import path from "node:path";
import { createInterface } from "node:readline/promises";
import { stdin, stdout } from "node:process";
import { fileURLToPath } from "node:url";
import { detectHarnessRoot } from "./paths.ts";
import { validateAuthoredPrd } from "../prd-validation.ts";
import type { AuthoringModels } from "../authoring-config.ts";
import { resolveAuthoringModel, type AuthoringInvocation } from "../authoring-inventory.ts";
import { HARNESS_ROOTS, type HarnessRoot } from "../repo-metadata.ts";
import {
  authoringStageIsCurrent,
  clearFeatureIncrementHandoff,
  featureIncrementHandoffHasChange,
  fingerprintFiles,
  readSkillCandidates,
  readAuthoringState,
  recordAuthoringStageSuccess,
  recordFeatureIncrementHandoff,
  saveAuthoringStage,
  stageInputFingerprint,
  type SkillCandidates,
} from "../authoring-state.ts";
import {
  buildSkillsPromptForHarness,
  buildTeamPrompt,
  hasGeneratedTeamInRepo,
  runCompileManifest,
  validateSdkSkillAuthoring,
  validateSdkTeamAuthoring,
} from "../launcher.ts";
import { assertSupportedSdkNodeRuntime, sdkRuntimeEnvironment } from "../sdk-runtime-env.ts";
import {
  runSdkFeaturePrdInterview,
  runSdkIdeaInterview,
  runSdkPrdInterview,
  runSdkResumeInterview,
  runSdkSkillsInterview,
  runSdkTeamInterview,
  type SdkInterviewClient,
} from "./sdk-interview.ts";

type InterviewIo = { ask(question: string): Promise<string>; write(text: string): void };
type InterviewRunner = (client: SdkInterviewClient, directories: string[], io: InterviewIo) => Promise<void>;

async function runSdkInteractiveAuthoring(
  repoRoot: string,
  requiredSkill: string | null,
  interview: InterviewRunner,
): Promise<void> {
  if (process.env.FORGE_RUN_WITH?.trim() === "stub") {
    throw new Error("FORGE_RUN_WITH=stub is an offline lock; SDK authoring will not start.");
  }
  assertSupportedSdkNodeRuntime();
  const directories = [".github/skills", ".agents/skills", ".claude/skills", ".opencode/skills"]
    .map((directory) => join(repoRoot, directory)).filter(existsSync);
  if (requiredSkill && !directories.some((directory) => existsSync(join(directory, requiredSkill, "SKILL.md")))) {
    throw new Error(`The ${requiredSkill} skill was not found. Bootstrap this project before starting the interview.`);
  }
  const { CopilotClient, RuntimeConnection } = await import("@microsoft/copilot-sdk");
  const client = new CopilotClient({
    mode: "coding-agent",
    runtime: RuntimeConnection.forSpawnedStdio({ workingDirectory: repoRoot, env: sdkRuntimeEnvironment(repoRoot) }),
  });
  const rl = createInterface({ input: stdin, output: stdout });
  let promptQueue = Promise.resolve();
  const ask = (question: string): Promise<string> => {
    const answer = promptQueue.then(() => rl.question(question));
    promptQueue = answer.then(() => undefined, () => undefined);
    return answer;
  };
  const stop = () => {
    rl.close();
    void client.forceStop().then(() => process.exit(143), (error: unknown) => {
      console.error("SDK cleanup failed:", error);
      process.exit(1);
    });
  };
  process.once("SIGTERM", stop);
  process.once("SIGINT", stop);
  try {
    await client.start();
    await interview(client, directories, { ask, write: (text) => stdout.write(text) });
  } finally {
    process.off("SIGTERM", stop);
    process.off("SIGINT", stop);
    rl.close();
    const errors = await client.stop();
    if (errors.length) throw new Error(`SDK cleanup failed: ${errors.map((error) => error.message).join("; ")}`);
  }
}

function recordValidatedPrd(repoRoot: string, outputs: string[]): void {
  const harnessRoot = detectHarnessRoot(repoRoot);
  if (!harnessRoot) throw new Error("Could not resolve the project harness root after PRD validation.");
  recordAuthoringStageSuccess(repoRoot, "prd", outputs, harnessRoot);
}

function harnessNameForRoot(root: NonNullable<ReturnType<typeof detectHarnessRoot>>): "github" | "opencode" | "claude" | "agents" {
  switch (root) {
    case ".github": return "github";
    case ".opencode": return "opencode";
    case ".claude": return "claude";
    case ".agents": return "agents";
  }
}

function protectedTeamInputs(): string[] {
  return [
    ...HARNESS_ROOTS.map((root) => join(root, "skills")),
    "docs/EXECUTION-MANIFEST.json",
    "docs/agent-responsibility-matrix.md",
    "docs/ENGINE-STATE.json",
    "docs/PROGRESS.md",
    "docs/WORKFLOW-STATE.json",
    "docs/EXECUTION-AUDIT.jsonl",
  ];
}

function protectedRequirementsInputs(): string[] {
  return [
    "IDEA.md",
    "docs/IDEA.md",
    "docs/requirements-source.md",
    "docs/authoring-config.json",
    "docs/authoring-state.json",
    ...HARNESS_ROOTS.flatMap((root) => [join(root, "agents"), join(root, "skills")]),
    ...protectedTeamInputs(),
  ];
}

interface SdkSkillAuthoringSnapshot {
  harnessRoot: HarnessRoot;
  inputFingerprint: string;
  protectedInputs: string[];
  protectedFingerprint: string;
  existingSkillEntries: string[];
  plannedSkillNames: string[];
}

export interface SdkIdeaAuthoringSnapshot {
  ideaFingerprint: string;
}

export interface SdkRequirementsAuthoringSnapshot {
  protectedFingerprint: string;
  existingFeatureFingerprints: Record<string, string>;
}

function featureDocumentPaths(repoRoot: string): string[] {
  const directory = join(repoRoot, "docs", "features");
  if (!existsSync(directory) || !lstatSync(directory).isDirectory()) return [];
  return readdirSync(directory)
    .filter((name) => name.endsWith(".md"))
    .map((name) => join("docs", "features", name))
    .filter((file) => lstatSync(join(repoRoot, file)).isFile())
    .sort();
}

export function snapshotSdkRequirementsAuthoring(repoRoot: string): SdkRequirementsAuthoringSnapshot {
  return {
    protectedFingerprint: fingerprintFiles(repoRoot, protectedRequirementsInputs()),
    existingFeatureFingerprints: Object.fromEntries(
      featureDocumentPaths(repoRoot).map((file) => [file, fingerprintFiles(repoRoot, [file])]),
    ),
  };
}

export function snapshotSdkIdeaAuthoring(repoRoot: string): SdkIdeaAuthoringSnapshot {
  return { ideaFingerprint: fingerprintFiles(repoRoot, ["docs/IDEA.md"]) };
}

export function finalizeSdkIdeaAuthoring(repoRoot: string, snapshot: SdkIdeaAuthoringSnapshot): void {
  const ideaPath = join(repoRoot, "docs", "IDEA.md");
  const rootIdeaPath = join(repoRoot, "IDEA.md");
  if (!existsSync(ideaPath) || fingerprintFiles(repoRoot, ["docs/IDEA.md"]) === snapshot.ideaFingerprint) {
    throw new Error("SDK idea interview exited without changing docs/IDEA.md.");
  }
  if (!existsSync(rootIdeaPath) || readFileSync(rootIdeaPath, "utf8") !== readFileSync(ideaPath, "utf8")) {
    throw new Error("SDK idea authoring must keep the root IDEA.md compatibility copy identical to docs/IDEA.md.");
  }
}

function activeSkillEntries(repoRoot: string, harnessRoot: HarnessRoot): string[] {
  const directory = join(repoRoot, harnessRoot, "skills");
  if (!existsSync(directory)) return [];
  const stats = lstatSync(directory);
  if (stats.isSymbolicLink() || !stats.isDirectory()) {
    throw new Error(`SDK skill generation requires a real skills directory: ${directory}`);
  }
  return readdirSync(directory).sort();
}

export function snapshotSdkSkillAuthoring(
  repoRoot: string,
  harnessRoot: HarnessRoot,
  candidates: SkillCandidates,
): SdkSkillAuthoringSnapshot {
  const plannedSkillNames = candidates.candidates
    .filter((candidate) => candidate.action === "create" || candidate.action === "extend")
    .map((candidate) => candidate.name);
  const existingSkillEntries = activeSkillEntries(repoRoot, harnessRoot);
  for (const name of plannedSkillNames) {
    const candidatePath = join(repoRoot, harnessRoot, "skills", name);
    if (existsSync(candidatePath) && lstatSync(candidatePath).isSymbolicLink()) {
      throw new Error(`SDK skill generation cannot write through a skill-package symlink: ${candidatePath}`);
    }
  }
  const protectedInputs = [
    ...HARNESS_ROOTS.filter((root) => root !== harnessRoot).map((root) => join(root, "skills")),
    ...existingSkillEntries
      .filter((name) => !plannedSkillNames.includes(name))
      .map((name) => join(harnessRoot, "skills", name)),
    "docs/EXECUTION-MANIFEST.json",
    "docs/agent-responsibility-matrix.md",
    "docs/ENGINE-STATE.json",
    "docs/PROGRESS.md",
    "docs/WORKFLOW-STATE.json",
    "docs/EXECUTION-AUDIT.jsonl",
  ];
  return {
    harnessRoot,
    inputFingerprint: stageInputFingerprint(repoRoot, "skills", harnessRoot),
    protectedInputs,
    protectedFingerprint: fingerprintFiles(repoRoot, protectedInputs),
    existingSkillEntries,
    plannedSkillNames,
  };
}

export async function finalizeSdkSkillAuthoring(
  repoRoot: string,
  snapshot: SdkSkillAuthoringSnapshot,
  validate: typeof validateSdkSkillAuthoring = validateSdkSkillAuthoring,
): Promise<void> {
  const assertProtectedInputs = () => {
    if (stageInputFingerprint(repoRoot, "skills", snapshot.harnessRoot) !== snapshot.inputFingerprint) {
      throw new Error("SDK skill authoring changed its canonical PRD, team, or candidate inputs.");
    }
    if (fingerprintFiles(repoRoot, snapshot.protectedInputs) !== snapshot.protectedFingerprint) {
      throw new Error("SDK skill authoring modified an unrelated skill package or compiler/engine-owned artifact.");
    }
    const expectedEntries = [...new Set([...snapshot.existingSkillEntries, ...snapshot.plannedSkillNames])].sort();
    if (JSON.stringify(activeSkillEntries(repoRoot, snapshot.harnessRoot)) !== JSON.stringify(expectedEntries)) {
      throw new Error("SDK skill authoring created or removed an unplanned skills-directory entry.");
    }
  };

  assertProtectedInputs();
  const outputs = await validate(repoRoot);
  assertProtectedInputs();
  const candidates = readSkillCandidates(repoRoot);
  if (!candidates) throw new Error("Missing docs/SKILL-CANDIDATES.json; run team authoring first.");
  recordAuthoringStageSuccess(repoRoot, "skills", outputs, snapshot.harnessRoot);
  const stage = readAuthoringState(repoRoot).stages.skills!;
  saveAuthoringStage(repoRoot, "skills", {
    ...stage,
    noSkillsRequired: candidates.candidates.every((candidate) => candidate.action === "omit"),
    reusedSkills: candidates.candidates.filter((candidate) => candidate.action === "reuse").map((candidate) => candidate.name),
  });
}

export async function finalizeSdkTeamAuthoring(
  repoRoot: string,
  inputFingerprint: string,
  protectedFingerprint: string,
  outputFingerprint: string,
  validate: typeof validateSdkTeamAuthoring = validateSdkTeamAuthoring,
): Promise<void> {
  const harnessRoot = detectHarnessRoot(repoRoot);
  if (!harnessRoot) throw new Error("Could not resolve the project harness root after team generation.");
  if (stageInputFingerprint(repoRoot, "team", harnessRoot) !== inputFingerprint) {
    throw new Error("SDK team authoring changed its canonical PRD inputs; restore them and retry the team stage.");
  }
  if (fingerprintFiles(repoRoot, protectedTeamInputs()) !== protectedFingerprint) {
    throw new Error("SDK team authoring modified project skills or compiler/engine-owned artifacts.");
  }
  const outputs = await validate(repoRoot);
  if (fingerprintFiles(repoRoot, outputs) === outputFingerprint) {
    throw new Error("Team interview exited without changing the agent team or skill-candidate handoff.");
  }
  recordAuthoringStageSuccess(repoRoot, "team", outputs, harnessRoot);
  saveAuthoringStage(repoRoot, "skills", {
    status: "pending",
    inputFingerprint: stageInputFingerprint(repoRoot, "skills", harnessRoot),
    outputs: [],
  });
}

export async function finalizeSdkFeaturePrdAuthoring(
  repoRoot: string,
  snapshot: SdkRequirementsAuthoringSnapshot,
  validate: typeof validateAuthoredPrd = validateAuthoredPrd,
): Promise<void> {
  if (fingerprintFiles(repoRoot, protectedRequirementsInputs()) !== snapshot.protectedFingerprint) {
    throw new Error("SDK requirements authoring modified project settings, existing Idea/source files, agent/skill content, or execution state.");
  }
  const existingFeatures = new Set(Object.keys(snapshot.existingFeatureFingerprints));
  for (const [file, fingerprint] of Object.entries(snapshot.existingFeatureFingerprints)) {
    if (fingerprintFiles(repoRoot, [file]) !== fingerprint) {
      throw new Error(`SDK feature authoring modified an existing feature document: ${file}`);
    }
  }
  if (!featureDocumentPaths(repoRoot).some((file) => !existingFeatures.has(file))) {
    throw new Error("The feature interview made no feature-document changes; feature-increment continuation is unavailable.");
  }
  if (!featureIncrementHandoffHasChange(repoRoot)) {
    throw new Error("The feature interview made no feature-document changes; feature-increment continuation is unavailable.");
  }
  const outputs = await validate(repoRoot);
  recordValidatedPrd(repoRoot, outputs);
}

export async function runSdkPrdAuthoring(repoRoot = process.cwd()): Promise<void> {
  await runSdkInteractiveAuthoring(repoRoot, "forge-build-prd", async (client, directories, io) => {
    const snapshot = snapshotSdkRequirementsAuthoring(repoRoot);
    await runSdkPrdInterview(client, repoRoot, directories, io);
    await finalizeSdkPrdAuthoring(repoRoot, snapshot);
  });
}

export async function finalizeSdkPrdAuthoring(
  repoRoot: string,
  snapshot: SdkRequirementsAuthoringSnapshot,
  validate: typeof validateAuthoredPrd = validateAuthoredPrd,
): Promise<void> {
  if (fingerprintFiles(repoRoot, protectedRequirementsInputs()) !== snapshot.protectedFingerprint) {
    throw new Error("SDK requirements authoring modified project settings, existing Idea/source files, agent/skill content, or execution state.");
  }
  const outputs = await validate(repoRoot);
  recordValidatedPrd(repoRoot, outputs);
}

export async function runSdkIdeaAuthoring(repoRoot = process.cwd()): Promise<void> {
  await runSdkInteractiveAuthoring(repoRoot, "forge-grill-idea", async (client, directories, io) => {
    const snapshot = snapshotSdkIdeaAuthoring(repoRoot);
    await runSdkIdeaInterview(client, repoRoot, directories, io);
    finalizeSdkIdeaAuthoring(repoRoot, snapshot);
  });
}

export async function runSdkResumeAuthoring(sessionId: string, repoRoot = process.cwd()): Promise<void> {
  const id = sessionId.trim();
  if (!id) throw new Error("SDK resume requires a session ID.");
  const root = path.resolve(repoRoot);
  await runSdkInteractiveAuthoring(
    root,
    null,
    (client, directories, io) => runSdkResumeInterview(
      client,
      root,
      directories,
      io,
      id,
    ),
  );
}

export async function runSdkFeaturePrdAuthoring(featurePrompt: string, repoRoot = process.cwd()): Promise<void> {
  if (!featurePrompt.trim()) throw new Error("Feature prompt is required.");
  await runSdkInteractiveAuthoring(repoRoot, "forge-build-feature-prd", async (client, directories, io) => {
    recordFeatureIncrementHandoff(repoRoot);
    const snapshot = snapshotSdkRequirementsAuthoring(repoRoot);
    await runSdkFeaturePrdInterview(client, repoRoot, directories, io, featurePrompt);
    await finalizeSdkFeaturePrdAuthoring(repoRoot, snapshot);
  });
}

export async function runSdkTeamAuthoring(repoRoot = process.cwd(), models: AuthoringModels = {}): Promise<void> {
  if (process.env.FORGE_RUN_WITH?.trim() === "stub") {
    throw new Error("FORGE_RUN_WITH=stub is an offline lock; SDK authoring will not start.");
  }
  repoRoot = path.resolve(repoRoot);
  const harnessRoot = detectHarnessRoot(repoRoot);
  if (!harnessRoot) throw new Error("Could not resolve a supported project harness root for team authoring.");
  const invocation = await resolveAuthoringModel(repoRoot, "team", "copilot-sdk", models);
  const prdOutputs = await validateAuthoredPrd(repoRoot);
  recordValidatedPrd(repoRoot, prdOutputs);
  if (authoringStageIsCurrent(repoRoot, "team", harnessRoot)) {
    stdout.write("Agent team is already current; no SDK session was started.\n");
    return;
  }
  const inputFingerprint = stageInputFingerprint(repoRoot, "team", harnessRoot);
  const protectedFingerprint = fingerprintFiles(repoRoot, protectedTeamInputs());
  const outputs = [join(harnessRoot, "agents"), "docs/SKILL-CANDIDATES.json"];
  const outputFingerprint = fingerprintFiles(repoRoot, outputs);
  const stageInvocation: AuthoringInvocation = { ...invocation, skill: "forge-build-agent-team" };
  saveAuthoringStage(repoRoot, "team", {
    status: "running",
    inputFingerprint,
    outputs: [],
    startedAt: new Date().toISOString(),
    invocation: stageInvocation,
  });
  try {
    await runSdkInteractiveAuthoring(repoRoot, "forge-build-agent-team", async (client, directories, io) => {
      await runSdkTeamInterview(
        client,
        repoRoot,
        directories,
        io,
        buildTeamPrompt("docs/PRD.md + docs/features/*.md", harnessNameForRoot(harnessRoot)),
      );
      await finalizeSdkTeamAuthoring(repoRoot, inputFingerprint, protectedFingerprint, outputFingerprint);
      io.write(`\nTeam outputs passed validation. Review ${join(harnessRoot, "agents")}/ and docs/SKILL-CANDIDATES.json before continuing with project-skill generation.\n`);
    });
  } catch (error) {
    const stage = readAuthoringState(repoRoot).stages.team;
    if (stage && (stage.status === "running" || stage.status === "complete")) {
      saveAuthoringStage(repoRoot, "team", {
        ...stage,
        status: "failed",
        completedAt: new Date().toISOString(),
        error: error instanceof Error ? error.message : String(error),
      });
    }
    throw error;
  }
}

export async function runSdkSkillsAuthoring(repoRoot = process.cwd(), models: AuthoringModels = {}): Promise<void> {
  if (process.env.FORGE_RUN_WITH?.trim() === "stub") {
    throw new Error("FORGE_RUN_WITH=stub is an offline lock; SDK authoring will not start.");
  }
  repoRoot = path.resolve(repoRoot);
  const harnessRoot = detectHarnessRoot(repoRoot);
  if (!harnessRoot) throw new Error("Could not resolve a supported project harness root for skill authoring.");
  const team = readAuthoringState(repoRoot).stages.team;
  if (!team || !authoringStageIsCurrent(repoRoot, "team", harnessRoot)) {
    throw new Error("SDK project-skill generation requires a current validated team stage; run draft-team or sdk-team first.");
  }
  const candidates = readSkillCandidates(repoRoot);
  if (!candidates) throw new Error("Missing docs/SKILL-CANDIDATES.json; run team authoring first.");
  const invocation = await resolveAuthoringModel(repoRoot, "skills", "copilot-sdk", models);
  if (authoringStageIsCurrent(repoRoot, "skills", harnessRoot)) {
    stdout.write("Project skills are already current; no SDK session was started.\n");
    return;
  }
  if (candidates.candidates.every((candidate) => candidate.action === "omit")) {
    saveAuthoringStage(repoRoot, "skills", {
      status: "complete",
      inputFingerprint: stageInputFingerprint(repoRoot, "skills", harnessRoot),
      outputs: [],
      outputFingerprint: fingerprintFiles(repoRoot, []),
      completedAt: new Date().toISOString(),
      invocation: { ...invocation, skill: "forge-build-project-skills" },
      noSkillsRequired: true,
      reusedSkills: [],
    });
    stdout.write("Project skills complete: no skills required.\n");
    return;
  }

  const snapshot = snapshotSdkSkillAuthoring(repoRoot, harnessRoot, candidates);
  const stageInvocation: AuthoringInvocation = { ...invocation, skill: "forge-build-project-skills" };
  saveAuthoringStage(repoRoot, "skills", {
    status: "running",
    inputFingerprint: snapshot.inputFingerprint,
    outputs: [],
    startedAt: new Date().toISOString(),
    invocation: stageInvocation,
  });
  try {
    await runSdkInteractiveAuthoring(repoRoot, "forge-build-project-skills", async (client, directories, io) => {
      await runSdkSkillsInterview(
        client,
        repoRoot,
        directories,
        io,
        buildSkillsPromptForHarness(harnessRoot),
      );
      await finalizeSdkSkillAuthoring(repoRoot, snapshot);
      io.write(`\nProject skills passed validation. Review ${join(harnessRoot, "skills")}/ before continuing to manifest compilation.\n`);
    });
  } catch (error) {
    const stage = readAuthoringState(repoRoot).stages.skills;
    if (stage && (stage.status === "running" || stage.status === "complete")) {
      saveAuthoringStage(repoRoot, "skills", {
        ...stage,
        status: "failed",
        completedAt: new Date().toISOString(),
        error: error instanceof Error ? error.message : String(error),
      });
    }
    throw error;
  }
}

export interface SdkFeatureIncrementDependencies {
  validatePrd?: typeof validateAuthoredPrd;
  runTeam?: (repoRoot: string) => Promise<void>;
  runSkills?: (repoRoot: string) => Promise<void>;
  compileManifest?: (repoRoot: string) => Promise<number>;
}

export async function runSdkFeatureIncrementContinue(
  repoRoot = process.cwd(),
  dependencies: SdkFeatureIncrementDependencies = {},
): Promise<void> {
  if (process.env.FORGE_RUN_WITH?.trim() === "stub") {
    throw new Error("FORGE_RUN_WITH=stub is an offline lock; SDK authoring will not start.");
  }
  repoRoot = path.resolve(repoRoot);
  const harnessRoot = detectHarnessRoot(repoRoot);
  if (!existsSync(join(repoRoot, "docs", "PRD.md")) || !harnessRoot
    || !hasGeneratedTeamInRepo(repoRoot, harnessRoot)) {
    throw new Error("SDK feature-increment continuation requires an existing PRD and generated agent team.");
  }
  if (!featureIncrementHandoffHasChange(repoRoot)) {
    throw new Error("SDK feature-increment continuation requires a feature added or changed after its interview.");
  }

  const outputs = await (dependencies.validatePrd ?? validateAuthoredPrd)(repoRoot);
  recordValidatedPrd(repoRoot, outputs);
  await (dependencies.runTeam ?? runSdkTeamAuthoring)(repoRoot);
  await (dependencies.runSkills ?? runSdkSkillsAuthoring)(repoRoot);
  const compileCode = await (dependencies.compileManifest ?? runCompileManifest)(repoRoot);
  if (compileCode !== 0) throw new Error("SDK feature-increment manifest compilation failed.");

  clearFeatureIncrementHandoff(repoRoot);
  stdout.write(`Feature increment prepared. Review ${join(repoRoot, "docs", "EXECUTION-MANIFEST.json")} before starting the engine.\n`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [mode, ...options] = process.argv.slice(2);
  let repoRoot = process.cwd();
  let featurePrompt: string | undefined;
  let parseError: Error | undefined;
  for (let i = 0; i < options.length; i++) {
    const option = options[i];
    if (option !== "--repo" && option !== "--prompt") {
      parseError = new Error(`Unknown option: ${option}`);
      break;
    }
    const value = options[++i];
    if (!value) {
      parseError = new Error(`${option} requires ${option === "--repo" ? "a path" : "a feature description"}.`);
      break;
    }
    if (option === "--repo") repoRoot = path.resolve(value);
    else featurePrompt = value;
  }
  const run = parseError
    ? Promise.reject(parseError)
    : mode === undefined
      ? runSdkPrdAuthoring(repoRoot)
      : mode === "idea" && !featurePrompt
      ? runSdkIdeaAuthoring(repoRoot)
      : mode === "feature-prd" && featurePrompt
        ? runSdkFeaturePrdAuthoring(featurePrompt, repoRoot)
        : mode === "team" && !featurePrompt
          ? runSdkTeamAuthoring(repoRoot)
          : mode === "skills" && !featurePrompt
            ? runSdkSkillsAuthoring(repoRoot)
            : mode === "feature-increment-continue" && !featurePrompt
              ? runSdkFeatureIncrementContinue(repoRoot)
              : Promise.reject(new Error("Usage: sdk-authoring-cli [idea] | [feature-prd --prompt <text>] | [team|skills|feature-increment-continue] [--repo <path>]"));
  void run.catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  });
}
