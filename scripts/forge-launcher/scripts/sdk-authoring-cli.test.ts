import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import {
  fingerprintFiles,
  featureIncrementHandoffHasChange,
  readAuthoringState,
  recordFeatureIncrementHandoff,
  stageInputFingerprint,
} from "./authoring-state.ts";
import { HARNESS_ROOTS } from "./repo-metadata.ts";
import { detectHarnessRoot } from "./console/paths.ts";
import {
  finalizeSdkFeaturePrdAuthoring,
  finalizeSdkTeamAuthoring,
  runSdkFeaturePrdAuthoring,
  runSdkTeamAuthoring,
} from "./console/sdk-authoring-cli.ts";

function makeRepo(): string {
  const repo = fs.mkdtempSync(path.join(os.tmpdir(), "forge-sdk-feature-authoring-"));
  fs.mkdirSync(path.join(repo, ".agents", "agents"), { recursive: true });
  fs.mkdirSync(path.join(repo, "docs", "features"), { recursive: true });
  fs.writeFileSync(path.join(repo, "docs", "PRD.md"), "# Project\n");
  fs.writeFileSync(path.join(repo, "docs", "features", "core.md"), "# Core\n");
  return repo;
}

test("SDK feature completion refuses unchanged features without validating or recording success", async (t) => {
  const repo = makeRepo();
  t.after(() => fs.rmSync(repo, { recursive: true, force: true }));
  recordFeatureIncrementHandoff(repo);
  let validationCalled = false;

  await assert.rejects(finalizeSdkFeaturePrdAuthoring(repo, async () => {
    validationCalled = true;
    return [];
  }), /no feature-document changes/);

  assert.equal(validationCalled, false);
  assert.equal(readAuthoringState(repo).stages.prd, undefined);
  assert.equal(featureIncrementHandoffHasChange(repo), false);
});

test("SDK feature completion validates changed features before recording PRD success", async (t) => {
  const repo = makeRepo();
  t.after(() => fs.rmSync(repo, { recursive: true, force: true }));
  recordFeatureIncrementHandoff(repo);
  const feature = path.join(repo, "docs", "features", "billing.md");
  fs.writeFileSync(feature, "# Billing\n");
  let validationCalled = false;

  await finalizeSdkFeaturePrdAuthoring(repo, async () => {
    validationCalled = true;
    return ["docs/PRD.md", "docs/features/core.md", "docs/features/billing.md"];
  });

  assert.equal(validationCalled, true);
  assert.equal(readAuthoringState(repo).stages.prd?.status, "complete");
  assert.equal(featureIncrementHandoffHasChange(repo), true);
});

test("the stub offline lock blocks direct SDK feature authoring", async () => {
  const prior = process.env.FORGE_RUN_WITH;
  process.env.FORGE_RUN_WITH = "stub";
  try {
    await assert.rejects(runSdkFeaturePrdAuthoring("add billing", "/missing"), /offline lock/);
  } finally {
    if (prior === undefined) delete process.env.FORGE_RUN_WITH;
    else process.env.FORGE_RUN_WITH = prior;
  }
});

function teamProtectedInputs(): string[] {
  return [
    ...HARNESS_ROOTS.map((root) => path.join(root, "skills")),
    "docs/EXECUTION-MANIFEST.json",
    "docs/agent-responsibility-matrix.md",
    "docs/ENGINE-STATE.json",
    "docs/PROGRESS.md",
    "docs/WORKFLOW-STATE.json",
    "docs/EXECUTION-AUDIT.jsonl",
  ];
}

test("SDK team completion requires changed, validated outputs before recording success", async (t) => {
  const repo = makeRepo();
  t.after(() => fs.rmSync(repo, { recursive: true, force: true }));
  const harnessRoot = detectHarnessRoot(repo)!;
  const outputs = [path.join(harnessRoot, "agents"), "docs/SKILL-CANDIDATES.json"];
  const inputFingerprint = stageInputFingerprint(repo, "team", harnessRoot);
  const protectedFingerprint = fingerprintFiles(repo, teamProtectedInputs());
  const outputFingerprint = fingerprintFiles(repo, outputs);
  let validationCalled = false;

  await assert.rejects(finalizeSdkTeamAuthoring(
    repo, inputFingerprint, protectedFingerprint, outputFingerprint,
    async () => {
      validationCalled = true;
      return outputs;
    },
  ), /without changing the agent team/);

  assert.equal(validationCalled, true);
  assert.equal(readAuthoringState(repo).stages.team, undefined);
});

test("SDK team completion records validated outputs and invalidates skills", async (t) => {
  const repo = makeRepo();
  t.after(() => fs.rmSync(repo, { recursive: true, force: true }));
  const harnessRoot = detectHarnessRoot(repo)!;
  const outputs = [path.join(harnessRoot, "agents"), "docs/SKILL-CANDIDATES.json"];
  const inputFingerprint = stageInputFingerprint(repo, "team", harnessRoot);
  const protectedFingerprint = fingerprintFiles(repo, teamProtectedInputs());
  const outputFingerprint = fingerprintFiles(repo, outputs);
  let validationCalled = false;
  fs.writeFileSync(path.join(repo, harnessRoot, "agents", "developer.md"), "# Developer\n");
  fs.writeFileSync(path.join(repo, "docs", "SKILL-CANDIDATES.json"), '{"version":1,"candidates":[]}\n');

  await finalizeSdkTeamAuthoring(
    repo, inputFingerprint, protectedFingerprint, outputFingerprint,
    async () => {
      validationCalled = true;
      return outputs;
    },
  );

  assert.equal(validationCalled, true);
  assert.equal(readAuthoringState(repo).stages.team?.status, "complete");
  assert.equal(readAuthoringState(repo).stages.skills?.status, "pending");
});

test("SDK team completion refuses compiler or engine artifact changes", async (t) => {
  const repo = makeRepo();
  t.after(() => fs.rmSync(repo, { recursive: true, force: true }));
  const harnessRoot = detectHarnessRoot(repo)!;
  const outputs = [path.join(harnessRoot, "agents"), "docs/SKILL-CANDIDATES.json"];
  const inputFingerprint = stageInputFingerprint(repo, "team", harnessRoot);
  const protectedFingerprint = fingerprintFiles(repo, teamProtectedInputs());
  const outputFingerprint = fingerprintFiles(repo, outputs);
  fs.writeFileSync(path.join(repo, "docs", "EXECUTION-MANIFEST.json"), "{}\n");

  await assert.rejects(finalizeSdkTeamAuthoring(
    repo, inputFingerprint, protectedFingerprint, outputFingerprint,
    async () => outputs,
  ), /compiler\/engine-owned artifacts/);
  assert.equal(readAuthoringState(repo).stages.team, undefined);
});

test("SDK team completion refuses changes to canonical PRD inputs", async (t) => {
  const repo = makeRepo();
  t.after(() => fs.rmSync(repo, { recursive: true, force: true }));
  const harnessRoot = detectHarnessRoot(repo)!;
  const outputs = [path.join(harnessRoot, "agents"), "docs/SKILL-CANDIDATES.json"];
  const inputFingerprint = stageInputFingerprint(repo, "team", harnessRoot);
  const protectedFingerprint = fingerprintFiles(repo, teamProtectedInputs());
  const outputFingerprint = fingerprintFiles(repo, outputs);
  fs.writeFileSync(path.join(repo, "docs", "features", "core.md"), "# Changed after review\n");

  await assert.rejects(finalizeSdkTeamAuthoring(
    repo, inputFingerprint, protectedFingerprint, outputFingerprint,
    async () => outputs,
  ), /changed its canonical PRD inputs/);
  assert.equal(readAuthoringState(repo).stages.team, undefined);
});

test("the stub offline lock blocks direct SDK team authoring", async () => {
  const prior = process.env.FORGE_RUN_WITH;
  process.env.FORGE_RUN_WITH = "stub";
  try {
    await assert.rejects(runSdkTeamAuthoring("/missing"), /offline lock/);
  } finally {
    if (prior === undefined) delete process.env.FORGE_RUN_WITH;
    else process.env.FORGE_RUN_WITH = prior;
  }
});
