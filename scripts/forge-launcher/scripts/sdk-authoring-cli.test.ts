import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import {
  featureIncrementHandoffHasChange,
  readAuthoringState,
  recordFeatureIncrementHandoff,
} from "./authoring-state.ts";
import { finalizeSdkFeaturePrdAuthoring, runSdkFeaturePrdAuthoring } from "./console/sdk-authoring-cli.ts";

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
