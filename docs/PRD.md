# PRD: MyForge Copilot SDK Alternative

**Status:** Operator-reviewed implementation baseline. The reviewed scope and
defaults are not evidence of full parity, verified platform support, or release
readiness.

## 1. Overview

**Product Name:** MyForge Copilot SDK alternative

**Summary:** Add an opt-in Copilot SDK-backed route through MyForge authoring and
execution while preserving the existing harnesses, workflow gates, and project

**Target Platform:** The MyForge launcher, Console, and workflow engine. SDK
runtime support is limited to the Node versions and native platforms verified

**Key Constraints:** The SDK is an integration boundary. MyForge remains
responsible for scheduling, validation, durable state, audit, review, recovery,
and handoff. No default change, compatibility removal, or BYOK configuration is
part of this scope.

## 2. Version History

| Version | Date | Author | Changes |
|---------|------|--------|---------|
| 0.1 | 2026-12-03 | Copilot | Drafted SDK parity scope and linked feature contracts from the conversion plan and ADR-082. |
| 0.2 | 2026-12-03 | Copilot | Recorded operator-approved parity, permission, platform-test, compatibility, model/usage, and distribution decisions. |

## 3. Goals and Non-Goals

### 3.1 Goals

- Provide an opt-in SDK route for the authoring journeys and workflow-engine
  capabilities explicitly listed in the parity matrix below.
- Preserve the normal MyForge validation, ownership, strict completion, human
  review, audit, recovery, and handoff gates.
- Make unsupported runtime, permission, model, and usage capabilities explicit
  instead of silently substituting behavior or claiming parity.
- Prove the supported scope using synthetic offline tests and opt-in live
  acceptance on disposable repositories.

### 3.2 Non-Goals

- Replacing or retiring Copilot CLI, OpenCode, Claude, or other existing
  harnesses.
- Changing launcher, Console, or engine defaults, or migrating existing
  projects and saved runs.
- BYOK configuration, unverified model/cost reporting, or describing spawned
  process isolation as a security sandbox.
- Publishing a separate SDK package or registry artifact as part of this
  conversion.
- Inferring full parity or production readiness from the existing one-task live
  proof.

## 4. Personas

| Persona | Description | Key Needs |
|---------|-------------|-----------|
| Project operator | Authors or extends a project and reviews generated work. | Predictable opt-in SDK paths, visible limitations, preserved project data, and explicit review gates. |
| Workflow operator | Runs, pauses, resumes, and audits engine work. | Normal engine controls and evidence regardless of selected task adapter. |
| Maintainer | Supports the launcher, Console, SDK runtime, and existing harnesses. | Actionable failures, deterministic tests, clear support boundaries, and no silent compatibility regressions. |

## 5. Research Findings

- ADR-082 records an accepted opt-in proof: one Console PRD interview and one
  workflow-engine `copilot-sdk` task adapter. It preserves current defaults and
  describes the interactive and autonomous permission behavior.
- `docs/sdk-conversion-plan.md` reports one disposable live proof through the
  engine's output, validation, strict-phase, and audit gates. It explicitly
  says this is not full parity or production readiness.
- The plan and ADR-082 identify Node.js `^20.19.0 || >=22.12.0` and Copilot
  authentication for the SDK paths, while existing paths continue to support
  Node 18. Native platform support still requires verification against the
  pinned runtime.
- The launcher currently offers Copilot CLI, OpenCode, and Claude authoring
  runners. The SDK interview is a dedicated Console terminal path, not a
  general authoring-runner replacement.
- SDK usage is not currently reported as token or cost statistics, and the
  interview uses the SDK default model rather than per-stage model choice.

## 6. Technical Architecture

### 6.1 Technology Stack

The conversion extends the existing TypeScript/Node launcher and workflow
engine, and the existing Console. It uses the repository's pinned bundled
Copilot SDK runtime; runtime and native-platform support must be verified before
being advertised. The Phase 4 candidate clean-install/runtime matrix is Linux
x64, Linux arm64, Windows x64, macOS x64, and macOS arm64; passing evidence is
required before claiming support for any combination.

### 6.2 Project Structure

The authoring entry points remain in `scripts/forge-launcher`; the workflow
engine and execution adapter remain under `templates/skills`. The Console
continues to use the launcher package. Canonical requirements are owned by this
vision and `docs/features/*.md`; generated execution manifests remain snapshots
and are not hand-edited.

### 6.3 Parity Matrix

| Current path | Proposed SDK path | Runtime/platform boundary | Approval boundary | Evidence required | Deferred or out of scope |
|---|---|---|---|---|---|
| Console's dedicated SDK PRD interview | SDK-backed reviewed project and feature authoring, including new and existing repositories | Node.js `^20.19.0 || >=22.12.0`; advertise only OS/native-runtime combinations verified for the pinned SDK | Interactive request approval; rejection is visible and stops the requested tool action | Interview, malformed-output, permission-denial, disconnect/resume where supported, and validation tests; live disposable-project review | Replacing all authoring runners; unverified platforms or model selection |
| Launcher authoring commands use Copilot CLI, OpenCode, or Claude | Deliberate SDK selection for the authoring journeys listed above, preserving existing runner/model precedence and old configuration | Same verified SDK matrix; classic runners retain their current support | No implicit runner or model switch; user-selected unsupported option returns an actionable error | CLI and Console tests plus unchanged-classic-runner regressions | Making the SDK the default or removing classic runners |
| Engine runs tasks through existing harness adapters | SDK task adapter runs through normal manual/automatic selection, dependencies, phase gates, validation, human review, and audit | SDK-specific Node/native-runtime prerequisite; existing engine behavior remains available | Interactive approval stays interactive; autonomous auto-approval is only through explicit selection of the existing opt-in adapter | Synthetic tests for gates, failure/recovery, concurrency, cleanup, replay, and audit; opt-in live acceptance | Bypassing gates, rewriting completed history, or asserting security isolation |
| Engine reports usage where reliable provider evidence exists | Keep SDK usage explicitly unavailable until reliable evidence can be supplied | No new platform promise | No fabricated tokens, costs, or model substitution | Tests verify unavailable status until supported evidence exists | Invented cost estimates or unsupported usage fields |
| Existing projects, settings, and completed runs | Preserve as-is while SDK paths are evaluated | Existing support is unchanged | No automatic migration or default change | Representative migration/resume checks and classic-harness regressions | Automatic conversion, destructive migration, and cutover |

The runtime/platform row is a release constraint, not a claim that any OS or
native runtime combination is currently supported. The candidate Phase 4
matrix is Linux x64, Linux arm64, Windows x64, macOS x64, and macOS arm64. The
exact supported matrix must be determined from clean-install tests before
release.

## 7. Non-Functional Requirements

| ID | Priority |
|----|----------|
| [SDK-C-01](#SDK-C-01) | Must |
| [SDK-C-02](#SDK-C-02) | Must |
| [SDK-C-06](#SDK-C-06) | Must |
| [SDK-C-07](#SDK-C-07) | Must |

```forge-requirement
{"id":"SDK-C-01","kind":"constraint","text":"Keep SDK paths opt-in during this conversion. Do not silently change existing harness defaults, supported project formats, saved settings, completed task IDs, or persisted run history; any later default change or migration requires a separate explicit decision and rollback path."}
```

```forge-requirement
{"id":"SDK-C-02","kind":"constraint","text":"The SDK is an integration boundary only. MyForge's normal scheduler, task and phase contracts, validation, strict completion gates, human review, state, audit, recovery, and handoff remain authoritative."}
```

```forge-requirement
{"id":"SDK-C-06","kind":"constraint","text":"Do not claim SDK platform support until the pinned runtime and native dependencies pass clean-install and runtime checks on that OS/Node combination; publish the exact verified matrix and retain explicit unsupported-platform errors."}
```

```forge-requirement
{"id":"SDK-C-07","kind":"constraint","text":"Keep SDK distribution within the MyForge source repository for this conversion; do not publish a separate SDK package or registry artifact. Any registry distribution requires a separate explicit decision."}
```

## 8. Security and Privacy

| ID | Priority |
|----|----------|
| [SDK-C-03](#SDK-C-03) | Must |
| [SDK-C-04](#SDK-C-04) | Must |
| [SDK-C-05](#SDK-C-05) | Must |

```forge-requirement
{"id":"SDK-C-03","kind":"constraint","text":"Preserve the accepted permission boundary unless a separate reviewed decision changes it: interactive SDK requests require per-request approval; unattended tool auto-approval is available only through explicit opt-in autonomous adapter selection. A denial must not be reported as success."}
```

```forge-requirement
{"id":"SDK-C-04","kind":"constraint","text":"Never describe a spawned SDK process or process isolation as a security sandbox. Do not weaken existing authorization, validation, review, or workflow gates on the assumption that the SDK isolates execution."}
```

```forge-requirement
{"id":"SDK-C-05","kind":"constraint","text":"Do not place credentials, secrets, or sensitive project prompts in routine logs or release evidence. Synthetic tests must run without real credentials; live checks are explicitly opt-in and use disposable repositories."}
```

## 9. Accessibility

No new visual interaction model is approved by this requirements draft. Any
Console authoring controls added for SDK selection must preserve the existing
keyboard-operable controls and communicate errors, permission denials, and
unsupported choices through the existing accessible interaction patterns.

## 10. System States / Lifecycle

An SDK operation must have observable startup, active, awaiting-approval,
completed, denied, failed, cancelled, and cleaned-up outcomes as applicable.
Cancellation and failure must not leave a process or workspace operation
appearing successful. Engine task and phase completion still depends on the
normal engine gates.

## 11. Analytics / Success Metrics

| Metric | Target | Measurement Method |
|--------|--------|--------------------|
| In-scope authoring journeys | Each journey in the parity matrix produces validated artifacts and review handoffs | Parity-matrix test and disposable live acceptance evidence |
| Engine parity | Required normal engine gates and failure/recovery scenarios pass | Synthetic package suites and opt-in live acceptance |
| Runtime support claims | Every advertised combination is tested from a clean checkout | Recorded Node/OS/native-runtime matrix |
| Usage reporting | No fabricated values; unavailable status remains explicit until supported | Synthetic reporting tests |

No numeric quality, cost, or reliability target is inferred from the initial
proof. Define any such thresholds before release evaluation.

## 12. Dependencies and Risks

### 12.1 Dependencies

- Pinned Copilot SDK and bundled native runtime compatibility.
- Copilot authentication for opt-in live checks.
- Existing launcher, Console, workflow engine, execution adapter, and their
  validation/review gates.

### 12.2 Risks

- Native runtime/platform support may be narrower than the existing Node 18
  classic paths.
- Permission auto-approval is not a sandbox and can cause real tool effects.
- The SDK default model and missing usage evidence may not meet stage-specific
  model or cost-reporting expectations.
- A partial SDK workflow may be mistaken for classic parity unless unsupported
  journeys and release evidence are explicit.

## 13. Future Considerations

Only after the release gate may maintainers consider a default change, broader
platform support, additional model/usage capabilities, or classic harness
retirement. Each requires explicit review; classic MyForge remains a separate
project.

## 14. Features

| # | Feature | File | Dependencies | Priority |
|---|---------|------|--------------|----------|
| 1 | SDK Runtime Boundary | [sdk-runtime-boundary.md](features/sdk-runtime-boundary.md) | None | Must |
| 2 | SDK Authoring Parity | [sdk-authoring-parity.md](features/sdk-authoring-parity.md) | SDK Runtime Boundary | Must |
| 3 | SDK Engine Parity | [sdk-engine-parity.md](features/sdk-engine-parity.md) | SDK Authoring Parity | Must |
| 4 | SDK Acceptance and Release | [sdk-acceptance-release.md](features/sdk-acceptance-release.md) | SDK Engine Parity | Must |

### Feature Dependency Graph

```text
SDK Runtime Boundary
└── SDK Authoring Parity
    └── SDK Engine Parity
        └── SDK Acceptance and Release
```

## 15. Glossary

| Term | Definition |
|------|------------|
| SDK path | An explicitly selected authoring or execution integration backed by the Copilot SDK. |
| Classic harness | An existing non-SDK runner or adapter that remains supported during this conversion. |
| Parity | The same validated artifact, execution gate, review handoff, and failure/recovery guarantees for a journey; not merely a successful SDK response. |

## 16. Open Questions

| # | Question | Default Assumption |
|---|----------|--------------------|
| 1 | Which candidate OS/native-runtime combinations pass the pinned SDK clean-install and execution checks? | Test Linux x64, Linux arm64, Windows x64, macOS x64, and macOS arm64; do not advertise a combination until the acceptance matrix records a passing result. |
| 2 | Which stage-specific models and usage fields are exposed reliably by the pinned SDK? | Expose only verified model features, fail explicitly on unsupported choices, and keep usage unavailable absent reliable evidence. |
| 3 | Should SDK ever become a default, and what migration/rollback would be acceptable? | No; keep SDK opt-in and preserve existing settings and completed runs. |

## Shared Stories

```forge-requirement
{"id":"SDK-US-01","kind":"story","text":"As a project operator, I want to opt into SDK-backed authoring and execution for clearly supported journeys, so that I can evaluate the SDK without losing the existing MyForge workflow guarantees."}
```

```forge-requirement
{"id":"SDK-US-02","kind":"story","text":"As a workflow operator, I want SDK failures, denials, cancellation, and recovery to remain visible in normal engine state and audit evidence, so that I can safely review and resume work."}
```
