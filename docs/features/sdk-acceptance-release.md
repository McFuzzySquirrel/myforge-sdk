# Feature: SDK Acceptance and Release

## Traceability

| Canonical ID | Owner / Source Link | Relationship |
|--------------|---------------------|--------------|
| SDK-US-01 | [Vision](../PRD.md#SDK-US-01) | participates |
| SDK-US-02 | [Vision](../PRD.md#SDK-US-02) | participates |
| SDKREL-US-01 | This feature | owns |
| SDKREL-US-02 | This feature | owns |
| SDKREL-FR-01 | This feature | owns |
| SDKREL-FR-02 | This feature | owns |
| SDKREL-FR-03 | This feature | owns |

**PRD:** [docs/PRD.md](../PRD.md)

---

## 1. Feature Overview

**Feature Name:** SDK Acceptance and Release

**ID Prefix:** SDKREL

**Summary:** Establish end-to-end, platform, compatibility, and documentation
evidence before release, and make any cutover a separate explicit decision.
**Dependencies:** SDK Engine Parity

**Priority:** Must

## 2. User Stories

| ID | As a... | I want to... | So that... | Priority |
|----|---------|-------------|-----------|----------|
| SDKREL-US-01 | project operator | see evidence for complete SDK journeys and known gaps | a single smoke task is not mistaken for parity | Must |
| SDKREL-US-02 | maintainer | make release and cutover decisions explicitly | existing projects and classic paths remain safe | Must |

```forge-requirement
{"id":"SDKREL-US-01","kind":"story","text":"As a project operator, I want evidence for complete SDK journeys and known gaps, so that a single smoke task is not mistaken for parity."}
```

```forge-requirement
{"id":"SDKREL-US-02","kind":"story","text":"As a maintainer, I want release and cutover decisions to be explicit, so that existing projects and classic paths remain safe."}
```

## 3. Functional Requirements

```forge-requirement
{"id":"SDKREL-FR-01","kind":"requirement","text":"Run end-to-end acceptance in a fresh disposable project through live SDK interview, review, team and skill generation, manifest compilation, a small validated build, and handoff; include an incremental feature, a failure/recovery case, and a human-review case. Record commands, versions, outcomes, and known gaps without secrets or sensitive project content."}
```

```forge-requirement
{"id":"SDKREL-FR-02","kind":"requirement","text":"Run reviewed existing-project compatibility and resume scenarios against a representative project; verify settings, completed task IDs, and history remain preserved without automatic migration. Verify classic harnesses and defaults remain usable; test the candidate Node/OS/native-runtime matrix and package installation from a clean checkout, and claim support only for passing combinations."}
```

```forge-requirement
{"id":"SDKREL-FR-03","kind":"requirement","text":"Document supported and experimental features, SDK prerequisites, migration/rollback guidance, and known limitations. Keep SDK opt-in unless the operator separately approves a default change; do not remove classic harnesses or silently migrate projects. Keep distribution within the MyForge source repository; registry distribution requires a separate explicit decision."}
```

## 4. UI / Interaction Design

Release documentation must distinguish supported from experimental paths, state
runtime and authentication prerequisites, and explain how classic paths remain
available. Any future default-change interaction requires its own approved
migration and rollback design; it is not part of this feature.

## 5. Implementation Tasks

### Phase 1: Acceptance evidence

```forge-task
{
  "id": "SDKREL-ACCEPTANCE",
  "title": "Run SDK end-to-end acceptance",
  "description": "On an explicitly disposable repository, run the complete live SDK journey in SDKREL-FR-01. Record exact commands, runtime/SDK versions, pass/fail outcomes, and known gaps in docs/sdk-release-evidence.md. Use authenticated live checks only with operator-approved credentials; do not record secrets or sensitive project content.",
  "ownerAgent": "sdk-release-engineer",
  "dependencies": ["SDKENG-RECOVERY", "SDKENG-USAGE", "SDKAUTH-SESSIONS"],
  "expectedOutputs": ["docs/sdk-release-evidence.md"],
  "validationCommands": [
    "npm run typecheck --prefix scripts/forge-launcher",
    "npm test --prefix scripts/forge-launcher",
    "npm run typecheck --prefix templates/skills/forge-execution-adapter",
    "npm test --prefix templates/skills/forge-execution-adapter",
    "npm run typecheck --prefix templates/skills/forge-workflow-engine",
    "npm test --prefix templates/skills/forge-workflow-engine"
  ],
  "contract": {
    "version": 2,
    "kind": "implementation",
    "requirements": [],
    "requirementRefs": ["docs/features/sdk-acceptance-release.md#SDKREL-FR-01"],
    "acceptanceCriteria": [
      "The evidence report identifies the disposable project, commands, tool versions, each scenario outcome, and known gaps without including secrets or sensitive content.",
      "The live journey includes review, team/skills generation, manifest compilation, a validated build, handoff, incremental feature, failure/recovery, and human review.",
      "Synthetic package checks pass; live evidence is marked not run rather than passed when authentication or approval is unavailable."
    ],
    "constraints": [],
    "constraintRefs": ["docs/PRD.md#SDK-C-02", "docs/PRD.md#SDK-C-05", "docs/PRD.md#SDK-C-06"],
    "references": ["docs/PRD.md", "docs/sdk-conversion-plan.md#4. End-to-end and platform acceptance", "docs/sdk-conversion/phase-4-execution-guide.md", "docs/testing-guide.md"]
  }
}
```

```forge-task
{
  "id": "SDKREL-COMPATIBILITY",
  "title": "Verify SDK platform and project compatibility",
  "description": "Run the candidate Node/OS/native-runtime matrix from clean installation and repeat the reviewed existing-project compatibility and resume cases on a representative project. Keep classic harnesses and defaults usable. Record exact results, claim only passing combinations, and do not rewrite history or migrate settings.",
  "ownerAgent": "sdk-release-engineer",
  "dependencies": ["SDKREL-ACCEPTANCE"],
  "expectedOutputs": ["docs/sdk-release-evidence.md"],
  "validationCommands": [
    "npm run typecheck --prefix scripts/forge-launcher",
    "npm test --prefix scripts/forge-launcher",
    "npm test --prefix templates/skills/forge-workflow-engine"
  ],
  "contract": {
    "version": 2,
    "kind": "implementation",
    "requirements": [],
    "requirementRefs": ["docs/features/sdk-acceptance-release.md#SDKREL-FR-02"],
    "acceptanceCriteria": [
      "The release evidence lists every tested Node/OS/native-runtime combination and does not claim support for untested combinations.",
      "Existing-project migration/resume checks preserve completed task IDs, settings, and history.",
      "No automatic migration is introduced; any migration requires a separate explicit decision.",
      "Classic harness and default regression tests pass."
    ],
    "constraints": [],
    "constraintRefs": ["docs/PRD.md#SDK-C-01", "docs/PRD.md#SDK-C-06"],
    "references": ["docs/PRD.md", "docs/sdk-conversion-plan.md#4. End-to-end and platform acceptance"]
  }
}
```

### Phase 2: Human release decision and documentation

```forge-task
{
  "id": "SDKREL-REVIEW",
  "title": "Review SDK release readiness",
  "description": "Review docs/sdk-release-evidence.md against the parity matrix and open questions. Confirm that every advertised journey/platform is supported by evidence, limitations and permission boundaries are clear, distribution remains source-repository-only, classic defaults remain intact, and no secret or sensitive project content is included. Record the decision and any blockers in the review notes; do not approve a default change as part of this task.",
  "dependencies": ["SDKREL-COMPATIBILITY"],
  "expectedOutputs": [],
  "validationCommands": [],
  "contract": {
    "version": 2,
    "kind": "human-review",
    "requirements": [],
    "requirementRefs": ["docs/features/sdk-acceptance-release.md#SDKREL-FR-03"],
    "acceptanceCriteria": [
      "The reviewer inspects the complete acceptance evidence and records the release decision and any unresolved blocker.",
      "The reviewer confirms that SDK remains opt-in, distribution remains source-repository-only, and no classic harness or existing-project compatibility is silently removed.",
      "The review notes contain no credentials or sensitive project content."
    ],
    "constraints": [],
    "constraintRefs": ["docs/PRD.md#SDK-C-01", "docs/PRD.md#SDK-C-05", "docs/PRD.md#SDK-C-06", "docs/PRD.md#SDK-C-07"],
    "references": ["docs/sdk-release-evidence.md", "docs/PRD.md#14. Features", "docs/sdk-conversion-plan.md#5. Release and decide cutover"],
    "reviewFile": "docs/reviews/sdk-release.json"
  }
}
```

```forge-task
{
  "id": "SDKREL-DOCUMENTATION",
  "title": "Document the approved SDK release scope",
  "description": "After human release review passes, update the README, launcher and Console guides, SDK prerequisites, workflow documentation, migration/rollback instructions, and changelog to match only the approved and tested scope. Keep distribution source-repository-only unless a separate decision approves registry distribution. Distinguish experimental from supported behavior and preserve the classic project's historical record.",
  "ownerAgent": "sdk-release-engineer",
  "dependencies": ["SDKREL-REVIEW"],
  "expectedOutputs": [
    "README.md",
    "docs/forge-launcher.md",
    "docs/forge-console.md",
    "docs/workflow-engine.md",
    "docs/updates.md"
  ],
  "validationCommands": [
    "npm run check:version --prefix scripts/forge-launcher"
  ],
  "contract": {
    "version": 2,
    "kind": "implementation",
    "requirements": [],
    "requirementRefs": ["docs/features/sdk-acceptance-release.md#SDKREL-FR-03"],
    "acceptanceCriteria": [
      "Documentation matches reviewed evidence and states the exact supported runtime/platform and journey scope.",
      "Prerequisites, limitations, classic-path compatibility, and migration/rollback guidance are consistent across changed documents.",
      "No separate SDK package or registry artifact is published without a separate explicit decision.",
      "The README Latest line matches the new top changelog entry; no default change or compatibility removal is documented unless separately approved."
    ],
    "constraints": [],
    "constraintRefs": ["docs/PRD.md#SDK-C-01", "docs/PRD.md#SDK-C-06", "docs/PRD.md#SDK-C-07"],
    "references": ["docs/documentation-map.md", "docs/sdk-release-evidence.md", "docs/sdk-conversion-plan.md#5. Release and decide cutover"]
  }
}
```

## 6. Testing Strategy

| Level | Scope | Approach |
|-------|-------|----------|
| Unit Tests | Synthetic SDK and compatibility scenarios | Run affected launcher, execution-adapter, and engine typechecks and suites offline. |
| Integration Tests | Live disposable repository | Run opt-in end-to-end journeys and record evidence; never infer a pass from an unrun live check. |
| Human Review | Release readiness | Review evidence, support claims, permission boundary, and compatibility before updating release documentation. |

Key test scenarios:
1. Fresh project full workflow, incremental feature, failure/recovery, and human
   review.
2. Existing-project migration/resume and classic default regression.
3. Clean package installation on each proposed Node/OS/native-runtime
   combination.

## 7. Acceptance Criteria

1. Required acceptance evidence covers the agreed scope and supported platforms,
   with blockers fixed and limitations documented.
2. Human release review explicitly approves the scope; SDK remains opt-in unless
   a separate default-change decision is recorded.
3. Release docs and changelog match evidence, and classic MyForge remains
   unaffected.

## 8. Open Questions

| # | Question | Default Assumption |
|---|----------|--------------------|
| 1 | Which clean-install platform matrix passes? | Publish only exact passing combinations. |
| 2 | Is the SDK release ready, and is any default change desired? | Require a separate human review; no default change is implied by acceptance. |
