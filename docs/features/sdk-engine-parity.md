# Feature: SDK Engine Parity

## Traceability

| Canonical ID | Owner / Source Link | Relationship |
|--------------|---------------------|--------------|
| SDK-US-01 | [Vision](../PRD.md#SDK-US-01) | participates |
| SDK-US-02 | [Vision](../PRD.md#SDK-US-02) | participates |
| SDKENG-US-01 | This feature | owns |
| SDKENG-US-02 | This feature | owns |
| SDKENG-FR-01 | This feature | owns |
| SDKENG-FR-02 | This feature | owns |
| SDKENG-FR-03 | This feature | owns |

**PRD:** [docs/PRD.md](../PRD.md)

---

## 1. Feature Overview

**Feature Name:** SDK Engine Parity

**ID Prefix:** SDKENG

**Summary:** Prove that the opt-in SDK task adapter uses normal engine execution,
state, audit, completion, recovery, and usage-reporting contracts.
**Dependencies:** SDK Authoring Parity

**Priority:** Must

## 2. User Stories

| ID | As a... | I want to... | So that... | Priority |
|----|---------|-------------|-----------|----------|
| SDKENG-US-01 | workflow operator | SDK tasks to pass through normal engine controls and gates | SDK use does not weaken completion guarantees | Must |
| SDKENG-US-02 | workflow operator | failures and recovery to be represented in normal persisted state and audit | I can inspect, stop, replay, and resume runs safely | Must |

```forge-requirement
{"id":"SDKENG-US-01","kind":"story","text":"As a workflow operator, I want SDK tasks to pass through normal engine controls and gates, so that SDK use does not weaken completion guarantees."}
```

```forge-requirement
{"id":"SDKENG-US-02","kind":"story","text":"As a workflow operator, I want failures and recovery to be represented in normal persisted state and audit, so that I can inspect, stop, replay, and resume work safely."}
```

## 3. Functional Requirements

```forge-requirement
{"id":"SDKENG-FR-01","kind":"requirement","text":"Exercise the SDK adapter through normal manual and automatic task selection, dependencies, strict phase gates, task contracts, validation, human review, retries, pause/stop, replay, and task/phase session behavior. No task or phase is complete without the existing engine gates."}
```

```forge-requirement
{"id":"SDKENG-FR-02","kind":"requirement","text":"Preserve concurrency isolation, timeout/process cleanup, session recovery, artifact projection, audit events, and existing auto-commit controls including the current default and --no-auto-commit. Do not rewrite existing project history or bypass gates."}
```

```forge-requirement
{"id":"SDKENG-FR-03","kind":"requirement","text":"Expose model inventory and usage/cost only when the pinned SDK supplies reliable evidence; otherwise retain an explicit unavailable status. Keep secrets and sensitive prompts out of logs."}
```

## 4. UI / Interaction Design

No separate engine UI is introduced. SDK tasks use normal engine status,
Console review, task/phase controls, artifact projection, and audit surfaces.
Unavailable usage remains visibly unavailable rather than displaying invented
values.

## 5. Implementation Tasks

### Phase 1: Engine gates and operations

```forge-task
{
  "id": "SDKENG-GATES",
  "title": "Verify SDK tasks through normal engine gates",
  "description": "Exercise SDK-backed manual and automatic selection, dependencies, strict phase completion, task contracts, validation, and human review through the normal workflow engine. Preserve engine ownership of scheduling and completion decisions.",
  "ownerAgent": "workflow-engine-engineer",
  "dependencies": ["SDKAUTH-JOURNEYS"],
  "expectedOutputs": [
    "templates/skills/forge-workflow-engine/scripts/copilot-sdk-parity.test.ts",
    "templates/skills/forge-workflow-engine/scripts/copilot-sdk-adapter.ts"
  ],
  "validationCommands": [
    "npm run typecheck --prefix templates/skills/forge-workflow-engine",
    "npm test --prefix templates/skills/forge-workflow-engine"
  ],
  "contract": {
    "version": 2,
    "kind": "implementation",
    "requirements": [],
    "requirementRefs": ["docs/features/sdk-engine-parity.md#SDKENG-FR-01"],
    "acceptanceCriteria": [
      "Synthetic scenarios cover manual and automatic selection, dependencies, strict phase gates, task contracts, validation, and human review.",
      "The SDK cannot mark a task or phase complete before normal output, report, validation, and review gates pass.",
      "Tests run without Copilot credentials and compare the SDK adapter with existing engine behavior."
    ],
    "constraints": [],
    "constraintRefs": ["docs/PRD.md#SDK-C-02", "docs/PRD.md#SDK-C-05"],
    "references": ["docs/workflow-engine.md", "docs/task-contracts.md", "docs/adr/082-experimental-copilot-sdk.md"]
  }
}
```

```forge-task
{
  "id": "SDKENG-RECOVERY",
  "title": "Verify SDK engine recovery and audit behavior",
  "description": "Test concurrency isolation, timeout and process cleanup, session recovery, artifact projection, audit events, replay, pause/stop, and auto-commit controls for SDK work. Preserve existing project history and saved-state behavior.",
  "ownerAgent": "workflow-engine-engineer",
  "dependencies": ["SDKENG-GATES"],
  "expectedOutputs": [
    "templates/skills/forge-workflow-engine/scripts/copilot-sdk-recovery.test.ts"
  ],
  "validationCommands": [
    "npm test --prefix templates/skills/forge-workflow-engine"
  ],
  "contract": {
    "version": 2,
    "kind": "implementation",
    "requirements": [],
    "requirementRefs": ["docs/features/sdk-engine-parity.md#SDKENG-FR-02"],
    "acceptanceCriteria": [
      "Failure and recovery tests cover concurrency, timeout, cleanup, session recovery, replay, and task/phase controls.",
      "Audit and artifact projections identify actual SDK outcomes without marking interrupted or failed work complete.",
      "Tests verify both the existing auto-commit default and --no-auto-commit behavior and do not rewrite completed history."
    ],
    "constraints": [],
    "constraintRefs": ["docs/PRD.md#SDK-C-01", "docs/PRD.md#SDK-C-02", "docs/PRD.md#SDK-C-05"],
    "references": ["docs/workflow-engine.md", "docs/workflow-engine-deep-dive.md", "docs/adr/082-experimental-copilot-sdk.md"]
  }
}
```

### Phase 2: Model and usage evidence

```forge-task
{
  "id": "SDKENG-USAGE",
  "title": "Report only reliable SDK model usage",
  "description": "Integrate model inventory and usage/cost reporting only for fields the pinned SDK provides as reliable evidence. Retain an explicit unavailable status otherwise, avoid fabricated values, and keep secrets and sensitive prompts out of logs.",
  "ownerAgent": "workflow-engine-engineer",
  "dependencies": ["SDKENG-GATES"],
  "expectedOutputs": [
    "templates/skills/forge-workflow-engine/scripts/copilot-sdk-usage.test.ts"
  ],
  "validationCommands": [
    "npm test --prefix templates/skills/forge-workflow-engine"
  ],
  "contract": {
    "version": 2,
    "kind": "implementation",
    "requirements": [],
    "requirementRefs": ["docs/features/sdk-engine-parity.md#SDKENG-FR-03"],
    "acceptanceCriteria": [
      "Tests verify unavailable model/usage fields remain explicitly unavailable when the runtime provides no reliable evidence.",
      "Reported values are sourced from the runtime and are never inferred or fabricated.",
      "Log tests or inspection checks prove secrets and sensitive prompts are excluded."
    ],
    "constraints": [],
    "constraintRefs": ["docs/PRD.md#SDK-C-05"],
    "references": ["docs/PRD.md", "docs/adr/074-token-and-cost-usage-capture.md", "docs/adr/082-experimental-copilot-sdk.md"]
  }
}
```

## 6. Testing Strategy

| Level | Scope | Approach |
|-------|-------|----------|
| Unit Tests | Adapter and persisted engine state | Synthetic SDK client; exercise gates, errors, usage-unavailable behavior, and cleanup. |
| Integration Tests | Normal engine workflows | Compare task/phase outcomes, recovery, audit, artifacts, and auto-commit controls with existing harness behavior. |

Key test scenarios:
1. SDK success cannot bypass output, `forge-result`, validation, or human-review
   gates.
2. Failed, cancelled, replayed, and resumed work preserves accurate state,
   artifacts, and audit.
3. Usage is explicitly unavailable unless reliable SDK evidence is present.

## 7. Acceptance Criteria

1. Parity-matrix engine scenarios pass through the normal engine.
2. Failure paths and recovery preserve state, audit, artifact, review, and
   auto-commit contracts.
3. No model usage, cost, or completion result is fabricated.

## 8. Open Questions

| # | Question | Default Assumption |
|---|----------|--------------------|
| 1 | Which model inventory and usage fields are reliable in the pinned SDK? | Keep unsupported fields unavailable until verified. |
