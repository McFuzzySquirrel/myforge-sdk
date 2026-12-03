import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import {
  authoringStageIsCurrent,
  fingerprintFiles,
  featureIncrementHandoffHasChange,
  recordAuthoringStageSuccess,
  readAuthoringState,
  recordFeatureIncrementHandoff,
  stageInputFingerprint,
} from "./authoring-state.ts";
import { HARNESS_ROOTS } from "./repo-metadata.ts";
import { detectHarnessRoot } from "./console/paths.ts";
import {
  finalizeSdkIdeaAuthoring,
  finalizeSdkPrdAuthoring,
  finalizeSdkFeaturePrdAuthoring,
  finalizeSdkSkillAuthoring,
  finalizeSdkTeamAuthoring,
  runSdkIdeaAuthoring,
  runSdkFeaturePrdAuthoring,
  runSdkFeatureIncrementContinue,
  runSdkSkillsAuthoring,
  runSdkTeamAuthoring,
  snapshotSdkIdeaAuthoring,
  snapshotSdkRequirementsAuthoring,
  snapshotSdkSkillAuthoring,
} from "./console/sdk-authoring-cli.ts";

function makeRepo(): string {
  const repo = fs.mkdtempSync(path.join(os.tmpdir(), "forge-sdk-feature-authoring-"));
  fs.mkdirSync(path.join(repo, ".agents", "agents"), { recursive: true });
  fs.mkdirSync(path.join(repo, "docs", "features"), { recursive: true });
  fs.writeFileSync(path.join(repo, "docs", "PRD.md"), "# Project\n");
  fs.writeFileSync(path.join(repo, "docs", "features", "core.md"), "# Core\n");
  return repo;
}

test("SDK idea completion requires a changed idea and matching root compatibility copy", async (t) => {
  const repo = makeRepo();
  t.after(() => fs.rmSync(repo, { recursive: true, force: true }));
  fs.writeFileSync(path.join(repo, "docs", "IDEA.md"), "# Existing idea\n");
  fs.writeFileSync(path.join(repo, "IDEA.md"), "# Existing idea\n");
  const snapshot = snapshotSdkIdeaAuthoring(repo);

  assert.throws(() => finalizeSdkIdeaAuthoring(repo, snapshot), /without changing docs\/IDEA.md/);
  fs.writeFileSync(path.join(repo, "docs", "IDEA.md"), "# Reviewed idea\n");
  assert.throws(() => finalizeSdkIdeaAuthoring(repo, snapshot), /compatibility copy identical/);
  fs.writeFileSync(path.join(repo, "IDEA.md"), "# Reviewed idea\n");
  assert.doesNotThrow(() => finalizeSdkIdeaAuthoring(repo, snapshot));
});

test("SDK PRD completion validates existing projects before recording readiness and preserves saved run data", async (t) => {
  const repo = makeRepo();
  t.after(() => fs.rmSync(repo, { recursive: true, force: true }));
  const preservedFiles = {
    "docs/authoring-config.json": '{"version":1,"models":{},"runner":"copilot-sdk"}\n',
    "docs/EXECUTION-MANIFEST.json": '{"tasks":[{"id":"task-1"}]}\n',
    "docs/ENGINE-STATE.json": '{"completedTaskIds":["task-1"]}\n',
    "docs/WORKFLOW-STATE.json": '{"completedTaskIds":["task-1"]}\n',
    "docs/EXECUTION-AUDIT.jsonl": '{"action":"task.complete","taskId":"task-1"}\n',
  };
  for (const [file, contents] of Object.entries(preservedFiles)) {
    fs.writeFileSync(path.join(repo, file), contents);
  }
  recordAuthoringStageSuccess(repo, "team", [], ".agents");
  recordAuthoringStageSuccess(repo, "skills", [], ".agents");
  const snapshot = snapshotSdkRequirementsAuthoring(repo);
  fs.writeFileSync(path.join(repo, "docs", "PRD.md"), "# Reviewed project update\n");
  let validationCalls = 0;

  await assert.rejects(finalizeSdkPrdAuthoring(repo, snapshot, async () => {
    validationCalls++;
    throw new Error("canonical validation failed");
  }), /canonical validation failed/);
  assert.equal(readAuthoringState(repo).stages.prd, undefined);
  assert.equal(authoringStageIsCurrent(repo, "team", ".agents"), false);
  assert.equal(authoringStageIsCurrent(repo, "skills", ".agents"), false);

  await finalizeSdkPrdAuthoring(repo, snapshot, async () => {
    validationCalls++;
    return ["docs/PRD.md", "docs/features/core.md"];
  });

  assert.equal(validationCalls, 2);
  assert.equal(readAuthoringState(repo).stages.prd?.status, "complete");
  assert.equal(authoringStageIsCurrent(repo, "team", ".agents"), false);
  assert.equal(authoringStageIsCurrent(repo, "skills", ".agents"), false);
  for (const [file, contents] of Object.entries(preservedFiles)) {
    assert.equal(fs.readFileSync(path.join(repo, file), "utf8"), contents);
  }
});

test("SDK PRD completion rejects changes to protected existing-project state", async (t) => {
  for (const file of ["docs/authoring-config.json", "docs/WORKFLOW-STATE.json"]) {
    const repo = makeRepo();
    t.after(() => fs.rmSync(repo, { recursive: true, force: true }));
    const snapshot = snapshotSdkRequirementsAuthoring(repo);
    fs.writeFileSync(path.join(repo, file), "{}\n");
    let validationCalled = false;

    await assert.rejects(finalizeSdkPrdAuthoring(repo, snapshot, async () => {
      validationCalled = true;
      return ["docs/PRD.md", "docs/features/core.md"];
    }), /modified project settings/);

    assert.equal(validationCalled, false);
    assert.equal(readAuthoringState(repo).stages.prd, undefined);
  }
});

test("SDK feature completion refuses unchanged features without validating or recording success", async (t) => {
  const repo = makeRepo();
  t.after(() => fs.rmSync(repo, { recursive: true, force: true }));
  recordFeatureIncrementHandoff(repo);
  const snapshot = snapshotSdkRequirementsAuthoring(repo);
  let validationCalled = false;

  await assert.rejects(finalizeSdkFeaturePrdAuthoring(repo, snapshot, async () => {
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
  recordAuthoringStageSuccess(repo, "team", [], ".agents");
  recordAuthoringStageSuccess(repo, "skills", [], ".agents");
  assert.equal(authoringStageIsCurrent(repo, "team", ".agents"), true);
  assert.equal(authoringStageIsCurrent(repo, "skills", ".agents"), true);
  recordFeatureIncrementHandoff(repo);
  const snapshot = snapshotSdkRequirementsAuthoring(repo);
  const feature = path.join(repo, "docs", "features", "billing.md");
  fs.writeFileSync(feature, "# Billing\n");
  let validationCalled = false;

  await finalizeSdkFeaturePrdAuthoring(repo, snapshot, async () => {
    validationCalled = true;
    return ["docs/PRD.md", "docs/features/core.md", "docs/features/billing.md"];
  });

  assert.equal(validationCalled, true);
  assert.equal(readAuthoringState(repo).stages.prd?.status, "complete");
  assert.equal(featureIncrementHandoffHasChange(repo), true);
  assert.equal(authoringStageIsCurrent(repo, "team", ".agents"), false);
  assert.equal(authoringStageIsCurrent(repo, "skills", ".agents"), false);
});

test("SDK feature completion rejects changes to protected existing-project state", async (t) => {
  const repo = makeRepo();
  t.after(() => fs.rmSync(repo, { recursive: true, force: true }));
  recordFeatureIncrementHandoff(repo);
  const snapshot = snapshotSdkRequirementsAuthoring(repo);
  fs.writeFileSync(path.join(repo, "docs", "features", "billing.md"), "# Billing\n");
  fs.writeFileSync(path.join(repo, "docs", "WORKFLOW-STATE.json"), '{"completedTaskIds":["task-1"]}\n');
  let validationCalled = false;

  await assert.rejects(finalizeSdkFeaturePrdAuthoring(repo, snapshot, async () => {
    validationCalled = true;
    return ["docs/PRD.md", "docs/features/core.md", "docs/features/billing.md"];
  }), /modified project settings/);

  assert.equal(validationCalled, false);
  assert.equal(readAuthoringState(repo).stages.prd, undefined);
});

test("SDK feature completion preserves existing feature documents", async (t) => {
  const repo = makeRepo();
  t.after(() => fs.rmSync(repo, { recursive: true, force: true }));
  recordFeatureIncrementHandoff(repo);
  const snapshot = snapshotSdkRequirementsAuthoring(repo);
  fs.writeFileSync(path.join(repo, "docs", "features", "core.md"), "# Rewritten core\n");
  fs.writeFileSync(path.join(repo, "docs", "features", "billing.md"), "# Billing\n");
  let validationCalled = false;

  await assert.rejects(finalizeSdkFeaturePrdAuthoring(repo, snapshot, async () => {
    validationCalled = true;
    return ["docs/PRD.md", "docs/features/core.md", "docs/features/billing.md"];
  }), /modified an existing feature document/);

  assert.equal(validationCalled, false);
  assert.equal(readAuthoringState(repo).stages.prd, undefined);
});

test("SDK feature validation failure cannot record success or preserve downstream readiness", async (t) => {
  const repo = makeRepo();
  t.after(() => fs.rmSync(repo, { recursive: true, force: true }));
  recordAuthoringStageSuccess(repo, "team", [], ".agents");
  recordAuthoringStageSuccess(repo, "skills", [], ".agents");
  recordFeatureIncrementHandoff(repo);
  const snapshot = snapshotSdkRequirementsAuthoring(repo);
  fs.writeFileSync(path.join(repo, "docs", "features", "billing.md"), "# Billing\n");

  await assert.rejects(
    finalizeSdkFeaturePrdAuthoring(repo, snapshot, async () => {
      throw new Error("canonical validation failed");
    }),
    /canonical validation failed/,
  );

  assert.equal(readAuthoringState(repo).stages.prd, undefined);
  assert.equal(authoringStageIsCurrent(repo, "team", ".agents"), false);
  assert.equal(authoringStageIsCurrent(repo, "skills", ".agents"), false);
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

test("the stub offline lock blocks direct SDK idea authoring", async () => {
  const prior = process.env.FORGE_RUN_WITH;
  process.env.FORGE_RUN_WITH = "stub";
  try {
    await assert.rejects(runSdkIdeaAuthoring("/missing"), /offline lock/);
  } finally {
    if (prior === undefined) delete process.env.FORGE_RUN_WITH;
    else process.env.FORGE_RUN_WITH = prior;
  }
});

test("SDK feature-increment continuation validates, derives, compiles, then clears its handoff", async (t) => {
  const repo = makeRepo();
  t.after(() => fs.rmSync(repo, { recursive: true, force: true }));
  fs.writeFileSync(path.join(repo, ".agents", "agents", "developer.md"), "# Developer\n");
  recordFeatureIncrementHandoff(repo);
  fs.writeFileSync(path.join(repo, "docs", "features", "billing.md"), "# Billing\n");
  const calls: string[] = [];

  await runSdkFeatureIncrementContinue(repo, {
    validatePrd: async () => {
      calls.push("validate");
      return ["docs/PRD.md", "docs/features/core.md", "docs/features/billing.md"];
    },
    runTeam: async () => { calls.push("team"); },
    runSkills: async () => { calls.push("skills"); },
    compileManifest: async () => {
      calls.push("manifest");
      fs.writeFileSync(path.join(repo, "docs", "EXECUTION-MANIFEST.json"), "{}\n");
      return 0;
    },
  });

  assert.deepEqual(calls, ["validate", "team", "skills", "manifest"]);
  assert.equal(readAuthoringState(repo).stages.prd?.status, "complete");
  assert.equal(featureIncrementHandoffHasChange(repo), false);
});

test("SDK feature-increment continuation preserves its handoff when a later stage fails", async (t) => {
  const repo = makeRepo();
  t.after(() => fs.rmSync(repo, { recursive: true, force: true }));
  fs.writeFileSync(path.join(repo, ".agents", "agents", "developer.md"), "# Developer\n");
  recordFeatureIncrementHandoff(repo);
  fs.writeFileSync(path.join(repo, "docs", "features", "billing.md"), "# Billing\n");
  let compileCalled = false;

  await assert.rejects(runSdkFeatureIncrementContinue(repo, {
    validatePrd: async () => ["docs/PRD.md", "docs/features/core.md", "docs/features/billing.md"],
    runTeam: async () => {},
    runSkills: async () => { throw new Error("skills interview failed"); },
    compileManifest: async () => { compileCalled = true; return 0; },
  }), /skills interview failed/);

  assert.equal(compileCalled, false);
  assert.equal(featureIncrementHandoffHasChange(repo), true);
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

function makeSkillRepo(action: "create" | "reuse" | "omit"): string {
  const repo = makeRepo();
  fs.writeFileSync(path.join(repo, ".agents", "agents", "developer.md"), '---\nname: developer\ndescription: "Project developer"\n---\n');
  fs.writeFileSync(path.join(repo, "docs", "SKILL-CANDIDATES.json"), JSON.stringify({
    version: 1,
    candidates: [{
      name: "project-helper",
      description: "Help with project-specific procedures.",
      consumers: ["developer"],
      action,
      reason: "The project requirements justify this process.",
    }],
  }));
  recordAuthoringStageSuccess(repo, "team", [".agents/agents", "docs/SKILL-CANDIDATES.json"], ".agents");
  return repo;
}

test("SDK skill completion validates outputs and records stage metadata", async (t) => {
  const repo = makeSkillRepo("create");
  t.after(() => fs.rmSync(repo, { recursive: true, force: true }));
  const candidates = {
    version: 1 as const,
    candidates: [{
      name: "project-helper",
      description: "Help with project-specific procedures.",
      consumers: ["developer"],
      action: "create" as const,
      reason: "The project requirements justify this process.",
    }],
  };
  const snapshot = snapshotSdkSkillAuthoring(repo, ".agents", candidates);
  const output = ".agents/skills/project-helper/SKILL.md";
  fs.mkdirSync(path.dirname(path.join(repo, output)), { recursive: true });
  fs.writeFileSync(path.join(repo, output), "---\nname: project-helper\n---\n");
  let validationCalled = false;

  await finalizeSdkSkillAuthoring(repo, snapshot, async () => {
    validationCalled = true;
    return [output];
  });

  const stage = readAuthoringState(repo).stages.skills;
  assert.equal(validationCalled, true);
  assert.equal(stage?.status, "complete");
  assert.equal(stage?.noSkillsRequired, false);
  assert.deepEqual(stage?.outputs, [output]);
});

test("SDK skill completion rejects changes to an unrelated package", async (t) => {
  const repo = makeSkillRepo("create");
  t.after(() => fs.rmSync(repo, { recursive: true, force: true }));
  const candidates = {
    version: 1 as const,
    candidates: [{
      name: "project-helper", description: "Project helper.", consumers: ["developer"],
      action: "create" as const, reason: "Required by project requirements.",
    }],
  };
  fs.mkdirSync(path.join(repo, ".agents", "skills", "untouched"), { recursive: true });
  fs.writeFileSync(path.join(repo, ".agents", "skills", "untouched", "SKILL.md"), "# Untouched\n");
  const snapshot = snapshotSdkSkillAuthoring(repo, ".agents", candidates);
  fs.writeFileSync(path.join(repo, ".agents", "skills", "untouched", "SKILL.md"), "# Changed\n");

  await assert.rejects(finalizeSdkSkillAuthoring(repo, snapshot, async () => []), /unrelated skill package/);
  assert.equal(readAuthoringState(repo).stages.skills, undefined);
});

test("SDK skill completion rejects changed team and candidate inputs", async (t) => {
  const repo = makeSkillRepo("create");
  t.after(() => fs.rmSync(repo, { recursive: true, force: true }));
  const candidates = {
    version: 1 as const,
    candidates: [{
      name: "project-helper", description: "Project helper.", consumers: ["developer"],
      action: "create" as const, reason: "Required by project requirements.",
    }],
  };
  const snapshot = snapshotSdkSkillAuthoring(repo, ".agents", candidates);
  fs.writeFileSync(path.join(repo, "docs", "SKILL-CANDIDATES.json"), '{"version":1,"candidates":[]}\n');

  await assert.rejects(finalizeSdkSkillAuthoring(repo, snapshot, async () => []), /changed its canonical PRD, team, or candidate inputs/);
  assert.equal(readAuthoringState(repo).stages.skills, undefined);
});

test("SDK reuse-only skill output records reused names without vendoring packages", async (t) => {
  const repo = makeSkillRepo("reuse");
  t.after(() => fs.rmSync(repo, { recursive: true, force: true }));
  const candidates = {
    version: 1 as const,
    candidates: [{
      name: "project-helper", description: "Reused helper.", consumers: ["developer"],
      action: "reuse" as const, reason: "Available outside this repository.",
    }],
  };
  const snapshot = snapshotSdkSkillAuthoring(repo, ".agents", candidates);

  await finalizeSdkSkillAuthoring(repo, snapshot, async () => []);

  const stage = readAuthoringState(repo).stages.skills;
  assert.equal(stage?.status, "complete");
  assert.equal(stage?.noSkillsRequired, false);
  assert.deepEqual(stage?.reusedSkills, ["project-helper"]);
  assert.equal(fs.existsSync(path.join(repo, ".agents", "skills", "project-helper")), false);
});

test("SDK skills mark all-omit handoffs complete without starting a session", async (t) => {
  const repo = makeSkillRepo("omit");
  t.after(() => fs.rmSync(repo, { recursive: true, force: true }));

  await runSdkSkillsAuthoring(repo);

  const stage = readAuthoringState(repo).stages.skills;
  assert.equal(stage?.status, "complete");
  assert.equal(stage?.noSkillsRequired, true);
});

test("SDK skills reject configured model overrides even for all-omit handoffs", async (t) => {
  const repo = makeSkillRepo("omit");
  t.after(() => fs.rmSync(repo, { recursive: true, force: true }));

  await assert.rejects(
    runSdkSkillsAuthoring(repo, { skills: "unsupported-model" }),
    /Explicit skills model "unsupported-model" is unsupported for Copilot SDK/,
  );
  assert.equal(readAuthoringState(repo).stages.skills, undefined);
});

test("the stub offline lock blocks direct SDK skill authoring", async () => {
  const prior = process.env.FORGE_RUN_WITH;
  process.env.FORGE_RUN_WITH = "stub";
  try {
    await assert.rejects(runSdkSkillsAuthoring("/missing"), /offline lock/);
  } finally {
    if (prior === undefined) delete process.env.FORGE_RUN_WITH;
    else process.env.FORGE_RUN_WITH = prior;
  }
});
