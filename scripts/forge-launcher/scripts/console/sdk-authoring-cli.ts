import { existsSync } from "node:fs";
import { join } from "node:path";
import path from "node:path";
import { createInterface } from "node:readline/promises";
import { stdin, stdout } from "node:process";
import { fileURLToPath } from "node:url";
import { detectHarnessRoot } from "./paths.ts";
import { validateAuthoredPrd } from "../prd-validation.ts";
import type { AuthoringModels } from "../authoring-config.ts";
import { resolveAuthoringModel, type AuthoringInvocation } from "../authoring-inventory.ts";
import { HARNESS_ROOTS } from "../repo-metadata.ts";
import {
  featureIncrementHandoffHasChange,
  fingerprintFiles,
  authoringStageIsCurrent,
  readAuthoringState,
  recordAuthoringStageSuccess,
  recordFeatureIncrementHandoff,
  saveAuthoringStage,
  stageInputFingerprint,
} from "../authoring-state.ts";
import { buildTeamPrompt, validateSdkTeamAuthoring } from "../launcher.ts";
import { assertSupportedSdkNodeRuntime, sdkRuntimeEnvironment } from "../sdk-runtime-env.ts";
import { runSdkFeaturePrdInterview, runSdkPrdInterview, runSdkTeamInterview } from "./sdk-interview.ts";

type SdkInterviewClient = Pick<import("@microsoft/copilot-sdk").CopilotClient, "createSession">;
type InterviewIo = { ask(question: string): Promise<string>; write(text: string): void };

async function runSdkInteractiveAuthoring(
  repoRoot: string,
  requiredSkill: string,
  interview: (client: SdkInterviewClient, directories: string[], io: InterviewIo) => Promise<void>,
): Promise<void> {
  if (process.env.FORGE_RUN_WITH?.trim() === "stub") {
    throw new Error("FORGE_RUN_WITH=stub is an offline lock; SDK authoring will not start.");
  }
  assertSupportedSdkNodeRuntime();
  const directories = [".github/skills", ".agents/skills", ".claude/skills", ".opencode/skills"]
    .map((directory) => join(repoRoot, directory)).filter(existsSync);
  if (!directories.some((directory) => existsSync(join(directory, requiredSkill, "SKILL.md")))) {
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
  validate: typeof validateAuthoredPrd = validateAuthoredPrd,
): Promise<void> {
  if (!featureIncrementHandoffHasChange(repoRoot)) {
    throw new Error("The feature interview made no feature-document changes; feature-increment continuation is unavailable.");
  }
  const outputs = await validate(repoRoot);
  recordValidatedPrd(repoRoot, outputs);
}

export async function runSdkPrdAuthoring(repoRoot = process.cwd()): Promise<void> {
  await runSdkInteractiveAuthoring(repoRoot, "forge-build-prd", async (client, directories, io) => {
    await runSdkPrdInterview(client, repoRoot, directories, io);
    const outputs = await validateAuthoredPrd(repoRoot);
    recordValidatedPrd(repoRoot, outputs);
  });
}

export async function runSdkFeaturePrdAuthoring(featurePrompt: string, repoRoot = process.cwd()): Promise<void> {
  if (!featurePrompt.trim()) throw new Error("Feature prompt is required.");
  await runSdkInteractiveAuthoring(repoRoot, "forge-build-feature-prd", async (client, directories, io) => {
    recordFeatureIncrementHandoff(repoRoot);
    await runSdkFeaturePrdInterview(client, repoRoot, directories, io, featurePrompt);
    await finalizeSdkFeaturePrdAuthoring(repoRoot);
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

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [mode, option, featurePrompt] = process.argv.slice(2);
  const run = mode === undefined
    ? runSdkPrdAuthoring()
    : mode === "feature-prd" && option === "--prompt" && featurePrompt
      ? runSdkFeaturePrdAuthoring(featurePrompt)
      : Promise.reject(new Error("Usage: sdk-authoring-cli [feature-prd --prompt <text>]"));
  void run.catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  });
}
