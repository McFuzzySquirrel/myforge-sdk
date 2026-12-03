# Feature: SDK Authoring Parity

## Traceability

| Canonical ID | Owner / Source Link | Relationship |
|--------------|---------------------|--------------|
| SDK-US-01 | [Vision](../PRD.md#SDK-US-01) | participates |
| SDKAUTH-US-01 | This feature | owns |
| SDKAUTH-US-02 | This feature | owns |
| SDKAUTH-FR-01 | This feature | owns |
| SDKAUTH-FR-02 | This feature | owns |
| SDKAUTH-FR-03 | This feature | owns |
| SDKAUTH-FR-04 | This feature | owns |

**PRD:** [docs/PRD.md](../PRD.md)

---

## 1. Feature Overview

**Feature Name:** SDK Authoring Parity

**ID Prefix:** SDKAUTH

**Summary:** Expose deliberate SDK-backed authoring journeys through the
launcher and Console while preserving existing runner/model precedence,
validated artifacts, and human review.

**Dependencies:** SDK Runtime Boundary

**Priority:** Must

## 2. User Stories

| ID | As a... | I want to... | So that... | Priority |
|----|---------|-------------|-----------|----------|
| SDKAUTH-US-01 | project operator | choose an SDK authoring path deliberately | existing runner configuration is not silently overridden | Must |
| SDKAUTH-US-02 | project operator | continue from a reviewed project or feature definition | generated changes remain traceable and reviewable | Must |

```forge-requirement
{"id":"SDKAUTH-US-01","kind":"story","text":"As a project operator, I want to choose an SDK authoring path deliberately, so that existing runner configuration is not silently overridden."}
```

```forge-requirement
{"id":"SDKAUTH-US-02","kind":"story","text":"As a project operator, I want to continue from a reviewed project or feature definition, so that generated changes remain traceable and reviewable."}
```

## 3. Functional Requirements

```forge-requirement
{"id":"SDKAUTH-FR-01","kind":"requirement","text":"Expose SDK-backed authoring as a deliberate launcher and Console choice beyond the dedicated PRD terminal action, while preserving classic runner selection, model precedence, and existing configuration behavior."}
```

```forge-requirement
{"id":"SDKAUTH-FR-02","kind":"requirement","text":"Support the parity-matrix authoring journeys: reviewed project and feature interviews, existing-repository authoring, team generation, project-skill generation, and feature-increment continuation. Keep requirements authoring interactive and retain validation, ownership, and human-review gates."}
```

```forge-requirement
{"id":"SDKAUTH-FR-03","kind":"requirement","text":"Handle SDK streaming, user questions, permission rejection, disconnect, and resume only where supported. Honor stage-specific model selection when available; otherwise return an explicit unsupported-choice outcome and never silently substitute the SDK default model."}
```

```forge-requirement
{"id":"SDKAUTH-FR-04","kind":"requirement","text":"Each supported SDK authoring journey must produce the same validated canonical artifacts and review handoffs as its classic counterpart; unsupported journeys must be clearly identified and must not silently fall through to another runner."}
```

## 4. UI / Interaction Design

The SDK choice must be visible in the existing launcher authoring configuration
and Console authoring controls. Present supported journeys, model limitations,
approval prompts, and unsupported choices before starting work. Preserve
existing classic controls and make permission denial, interruption, and resume
state discoverable.

## 5. Implementation Tasks

### Phase 1: Selection and configuration

```forge-task
{
  "id": "SDKAUTH-SELECTION",
  "title": "Expose deliberate SDK authoring selection",
  "description": "Add explicit SDK authoring selection to the launcher and Console without replacing the dedicated PRD terminal path. Preserve the existing runner/model precedence and existing configuration files; do not make SDK selection a default.",
  "ownerAgent": "sdk-authoring-engineer",
  "dependencies": ["SDKRT-BOUNDARY"],
  "expectedOutputs": [
    "scripts/forge-launcher/scripts/authoring-config.ts",
    "scripts/forge-launcher/scripts/authoring.test.ts",
    "scripts/forge-launcher/scripts/console-authoring.ts",
    "scripts/forge-launcher/scripts/console-authoring.test.ts"
  ],
  "validationCommands": [
    "npm run typecheck --prefix scripts/forge-launcher",
    "npm test --prefix scripts/forge-launcher"
  ],
  "contract": {
    "version": 2,
    "kind": "implementation",
    "requirements": [],
    "requirementRefs": ["docs/features/sdk-authoring-parity.md#SDKAUTH-FR-01"],
    "acceptanceCriteria": [
      "CLI and Console tests show SDK selection is explicit and existing runner/model precedence remains unchanged.",
      "Existing configuration files are read without migration or rewriting.",
      "Regression tests prove classic runner choices remain available."
    ],
    "constraints": [],
    "constraintRefs": ["docs/PRD.md#SDK-C-01", "docs/PRD.md#SDK-C-02"],
    "references": ["docs/forge-launcher.md", "docs/forge-console.md", "docs/PRD.md"]
  }
}
```

### Phase 2: Authoring journeys and session behavior

```forge-task
{
  "id": "SDKAUTH-JOURNEYS",
  "title": "Support reviewed SDK authoring journeys",
  "description": "Implement the supported reviewed project and feature authoring journeys, including existing-repository authoring, team generation, project-skill generation, and feature-increment continuation. Keep requirements authoring interactive and preserve canonical validation, ownership, and human-review gates.",
  "ownerAgent": "sdk-authoring-engineer",
  "dependencies": ["SDKAUTH-SELECTION"],
  "expectedOutputs": [
    "scripts/forge-launcher/scripts/console-authoring.ts",
    "scripts/forge-launcher/scripts/console-authoring.test.ts",
    "scripts/forge-launcher/scripts/authoring.test.ts"
  ],
  "validationCommands": [
    "npm run typecheck --prefix scripts/forge-launcher",
    "npm test --prefix scripts/forge-launcher"
  ],
  "contract": {
    "version": 2,
    "kind": "implementation",
    "requirements": [],
    "requirementRefs": ["docs/features/sdk-authoring-parity.md#SDKAUTH-FR-02", "docs/features/sdk-authoring-parity.md#SDKAUTH-FR-04"],
    "acceptanceCriteria": [
      "Each in-scope journey produces canonical artifacts that pass the existing validator and exposes its normal human-review handoff.",
      "Existing-repository changes preserve existing content and completed work unless an explicit reviewed task authorizes a change.",
      "Unsupported journeys are labeled and do not silently invoke a different runner."
    ],
    "constraints": [],
    "constraintRefs": ["docs/PRD.md#SDK-C-01", "docs/PRD.md#SDK-C-02", "docs/PRD.md#SDK-C-05"],
    "references": ["docs/PRD.md", "docs/canonical-features.md", "docs/adr/060-interactive-requirements-authoring.md"]
  }
}
```

```forge-task
{
  "id": "SDKAUTH-SESSIONS",
  "title": "Handle authoring session and model limitations",
  "description": "Handle streaming, user questions, permission rejection, disconnect, and supported resume behavior in SDK authoring. Honor stage-specific model choices where the pinned SDK supports them; otherwise expose an actionable unsupported result without silently switching to the SDK default.",
  "ownerAgent": "sdk-authoring-engineer",
  "dependencies": ["SDKAUTH-SELECTION"],
  "expectedOutputs": [
    "scripts/forge-launcher/scripts/console-authoring.ts",
    "scripts/forge-launcher/scripts/console-authoring.test.ts",
    "scripts/forge-launcher/scripts/authoring.test.ts"
  ],
  "validationCommands": [
    "npm test --prefix scripts/forge-launcher"
  ],
  "contract": {
    "version": 2,
    "kind": "implementation",
    "requirements": [],
    "requirementRefs": ["docs/features/sdk-authoring-parity.md#SDKAUTH-FR-03"],
    "acceptanceCriteria": [
      "Tests cover streamed updates, user questions, permission rejection, disconnect, and resume where the runtime supports it.",
      "A requested unsupported stage model produces a visible error; tests prove no silent default-model substitution.",
      "Interrupted or rejected authoring cannot be reported as a validated successful artifact."
    ],
    "constraints": [],
    "constraintRefs": ["docs/PRD.md#SDK-C-02", "docs/PRD.md#SDK-C-03", "docs/PRD.md#SDK-C-05"],
    "references": ["docs/PRD.md", "docs/adr/082-experimental-copilot-sdk.md"]
  }
}
```

## 6. Testing Strategy

| Level | Scope | Approach |
|-------|-------|----------|
| Unit Tests | Launcher configuration and authoring transitions | Focused CLI and Console tests for choice precedence, schema validation, malformed output, denial, interrupted state, and resume. |
| Integration Tests | Authoring journeys | Validate produced canonical requirements, team/skill outputs, feature increments, and classic-runner regressions through existing entry points. |

Key test scenarios:
1. SDK selection is explicit and does not change saved classic configuration.
2. Every in-scope journey emits validated artifacts and review handoffs.
3. Model unsupported, permission denied, malformed output, disconnect, and
   resume outcomes remain visible and non-successful where appropriate.

## 7. Acceptance Criteria

1. Each journey in the parity matrix is supported or explicitly labeled
   unsupported.
2. Supported journeys produce the same validated artifacts and review handoffs
   as the corresponding classic path.
3. Classic runners, runner/model precedence, and existing configuration remain
   usable and unchanged by default.

## 8. Open Questions

| # | Question | Default Assumption |
|---|----------|--------------------|
| 1 | Which stage-specific models and resume capabilities are provided by the pinned SDK? | Expose only capabilities verified by tests; report unsupported choices explicitly. |
