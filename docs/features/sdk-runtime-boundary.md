# Feature: SDK Runtime Boundary

## Traceability

| Canonical ID | Owner / Source Link | Relationship |
|--------------|---------------------|--------------|
| SDK-US-01 | [Vision](../PRD.md#SDK-US-01) | participates |
| SDK-US-02 | [Vision](../PRD.md#SDK-US-02) | participates |
| SDKRT-US-01 | This feature | owns |
| SDKRT-US-02 | This feature | owns |
| SDKRT-FR-01 | This feature | owns |
| SDKRT-FR-02 | This feature | owns |
| SDKRT-FR-03 | This feature | owns |

**PRD:** [docs/PRD.md](../PRD.md)

---

## 1. Feature Overview

**Feature Name:** SDK Runtime Boundary

**ID Prefix:** SDKRT

**Summary:** Make launcher and workflow-engine SDK startup, runtime requirements,
permissions, failures, cancellation, and cleanup explicit and testable.

**Dependencies:** None

**Priority:** Must

## 2. User Stories

| ID | As a... | I want to... | So that... | Priority |
|----|---------|-------------|-----------|----------|
| SDKRT-US-01 | maintainer | a consistent, observable SDK lifecycle | failures do not look like successful runs | Must |
| SDKRT-US-02 | operator | permission behavior to match the selected interactive or autonomous path | tool effects require the intended approval boundary | Must |

```forge-requirement
{"id":"SDKRT-US-01","kind":"story","text":"As a maintainer, I want a consistent and observable SDK lifecycle, so that startup and execution failures do not look like successful runs."}
```

```forge-requirement
{"id":"SDKRT-US-02","kind":"story","text":"As an operator, I want permission behavior to match the selected interactive or autonomous path, so that tool effects require the intended approval boundary."}
```

## 3. Functional Requirements

```forge-requirement
{"id":"SDKRT-FR-01","kind":"requirement","text":"Align SDK client creation, Node/runtime checks, working-directory handling, and environment handling across the launcher interview and engine adapter while keeping the bundled SDK and runtime versions compatible."}
```

```forge-requirement
{"id":"SDKRT-FR-02","kind":"requirement","text":"Report SDK startup, authentication, missing-runtime, unsupported-platform, protocol, timeout, cancellation, and cleanup failures as actionable observable outcomes. Late cancellation and concurrent workspaces must not leak processes or report success after failure."}
```

```forge-requirement
{"id":"SDKRT-FR-03","kind":"requirement","text":"Apply the reviewed permission policy at each SDK entry point: interactive tool requests require approval, and unattended auto-approval remains available only through explicit opt-in autonomous adapter selection. Denials are visible and do not execute the denied action."}
```

## 4. UI / Interaction Design

The runtime boundary is not a new user-facing screen. Interactive approval and
error states must use the existing Console/terminal patterns and clearly identify
the requested action, denial, unsupported runtime, or failed lifecycle stage.

## 5. Implementation Tasks

### Phase 1: Runtime lifecycle

```forge-task
{
  "id": "SDKRT-BOUNDARY",
  "title": "Align SDK runtime boundaries",
  "description": "Align client startup, runtime checks, working-directory handling, and environment handling between the launcher interview and workflow-engine adapter. Keep the pinned SDK/runtime compatible and preserve the existing classic Node support. Do not claim unsupported platforms.",
  "ownerAgent": "sdk-runtime-engineer",
  "dependencies": [],
  "expectedOutputs": [
    "scripts/forge-launcher/scripts/copilot-sdk-runtime.ts",
    "scripts/forge-launcher/scripts/copilot-sdk-runtime.test.ts",
    "templates/skills/forge-workflow-engine/scripts/copilot-sdk-runtime.ts",
    "templates/skills/forge-workflow-engine/scripts/copilot-sdk-runtime.test.ts"
  ],
  "validationCommands": [
    "npm run typecheck --prefix scripts/forge-launcher",
    "npm test --prefix scripts/forge-launcher",
    "npm run typecheck --prefix templates/skills/forge-workflow-engine",
    "npm test --prefix templates/skills/forge-workflow-engine"
  ],
  "contract": {
    "version": 2,
    "kind": "implementation",
    "requirements": [],
    "requirementRefs": ["docs/features/sdk-runtime-boundary.md#SDKRT-FR-01"],
    "acceptanceCriteria": [
      "Fake-client tests cover supported and unsupported Node/runtime startup outcomes without real credentials.",
      "Tests prove both entry points apply the same documented working-directory and environment policy.",
      "Existing classic launcher and engine test suites pass."
    ],
    "constraints": [],
    "constraintRefs": ["docs/PRD.md#SDK-C-01", "docs/PRD.md#SDK-C-02", "docs/PRD.md#SDK-C-06"],
    "references": ["docs/PRD.md#6. Technical Architecture", "docs/adr/082-experimental-copilot-sdk.md"]
  }
}
```

```forge-task
{
  "id": "SDKRT-LIFECYCLE",
  "title": "Make SDK lifecycle failures observable",
  "description": "Implement actionable failure, timeout, cancellation, and cleanup outcomes for the launcher and engine SDK paths. Test late cancellation and concurrent workspaces with a fake client; do not turn process isolation into a sandbox claim.",
  "ownerAgent": "sdk-runtime-engineer",
  "dependencies": ["SDKRT-BOUNDARY"],
  "expectedOutputs": [
    "scripts/forge-launcher/scripts/copilot-sdk-lifecycle.test.ts",
    "templates/skills/forge-workflow-engine/scripts/copilot-sdk-lifecycle.test.ts"
  ],
  "validationCommands": [
    "npm test --prefix scripts/forge-launcher",
    "npm test --prefix templates/skills/forge-workflow-engine"
  ],
  "contract": {
    "version": 2,
    "kind": "implementation",
    "requirements": [],
    "requirementRefs": ["docs/features/sdk-runtime-boundary.md#SDKRT-FR-02"],
    "acceptanceCriteria": [
      "Fake-client tests exercise startup, authentication, protocol, timeout, cancellation, and cleanup failures with actionable errors.",
      "Late cancellation and concurrent workspaces leave no spawned process or workspace operation reported as successful after failure.",
      "Routine tests run without real Copilot credentials."
    ],
    "constraints": [],
    "constraintRefs": ["docs/PRD.md#SDK-C-02", "docs/PRD.md#SDK-C-04", "docs/PRD.md#SDK-C-05"],
    "references": ["docs/PRD.md#10. System States / Lifecycle", "docs/adr/082-experimental-copilot-sdk.md"]
  }
}
```

### Phase 2: Permission behavior

```forge-task
{
  "id": "SDKRT-PERMISSIONS",
  "title": "Enforce SDK permission boundaries",
  "description": "Apply the interactive-approval and explicit autonomous opt-in policy at both SDK entry points. Make a denied request visible and ensure the denied tool action is not executed. Do not add a new default or call the process boundary a sandbox.",
  "ownerAgent": "sdk-runtime-engineer",
  "dependencies": ["SDKRT-BOUNDARY"],
  "expectedOutputs": [
    "scripts/forge-launcher/scripts/copilot-sdk-permissions.test.ts",
    "templates/skills/forge-workflow-engine/scripts/copilot-sdk-permissions.test.ts"
  ],
  "validationCommands": [
    "npm test --prefix scripts/forge-launcher",
    "npm test --prefix templates/skills/forge-workflow-engine"
  ],
  "contract": {
    "version": 2,
    "kind": "implementation",
    "requirements": [],
    "requirementRefs": ["docs/features/sdk-runtime-boundary.md#SDKRT-FR-03"],
    "acceptanceCriteria": [
      "Interactive tests require an approval decision before each requested tool action.",
      "Autonomous tool auto-approval occurs only when the existing SDK adapter is explicitly selected.",
      "Denial tests prove the requested action is not executed and the denial is recorded as a non-success outcome."
    ],
    "constraints": [],
    "constraintRefs": ["docs/PRD.md#SDK-C-01", "docs/PRD.md#SDK-C-03", "docs/PRD.md#SDK-C-04"],
    "references": ["docs/PRD.md#8. Security and Privacy", "docs/adr/082-experimental-copilot-sdk.md"]
  }
}
```

## 6. Testing Strategy

| Level | Scope | Approach |
|-------|-------|----------|
| Unit Tests | Client lifecycle and permission handling | Fake SDK client/runtime; cover supported and unsupported inputs, errors, late cancellation, concurrency, and denied requests without real credentials. |
| Integration Tests | Launcher and engine entry points | Run each package's existing typecheck and test suite; verify classic paths remain unchanged. |

Key test scenarios:
1. Missing runtime, authentication failure, unsupported platform, protocol error,
   timeout, and cleanup failure are actionable and non-successful.
2. Late cancellation and concurrent workspaces clean up independently.
3. Interactive approval and explicit autonomous selection retain distinct
   permission behavior.

## 7. Acceptance Criteria

1. Both SDK entry points have tested, aligned lifecycle behavior.
2. Permission outcomes are explicit and a denial cannot execute its requested
   tool action.
3. No routine test requires credentials, and no documentation describes process
   isolation as a sandbox.

## 8. Open Questions

| # | Question | Default Assumption |
|---|----------|--------------------|
| 1 | Which native platform/runtime combinations are compatible with the pinned SDK? | Test Linux x64, Linux arm64, Windows x64, macOS x64, and macOS arm64 in Phase 4; advertise none beyond combinations verified by clean-install acceptance. |
