# Phase 0 — Define requirements and parity

- **Main plan:** [MyForge SDK conversion plan](../sdk-conversion-plan.md)
- **Status:** Complete — reviewed baseline and canonical validation recorded.
- **Dependency:** None.

## Purpose and traceability

Turn the current draft into a reviewed, dependency-ordered requirements
baseline before implementation. Operator decisions are recorded below; this
phase must not silently extend them into platform support claims or a release
cutover.

Sources:

- [SDK conversion roadmap, decisions, and Phase 0 exit](../sdk-conversion-plan.md)
- [Reviewed PRD and parity matrix](../PRD.md), especially `SDK-C-01`–`SDK-C-07`,
  `SDK-US-01`–`SDK-US-02`, and the open questions
- [Runtime contract](../features/sdk-runtime-boundary.md)
- [Authoring contract](../features/sdk-authoring-parity.md)
- [Engine contract](../features/sdk-engine-parity.md)
- [Acceptance/release contract](../features/sdk-acceptance-release.md)
- [Canonical feature-document rules](../canonical-features.md)

The PRD and feature contracts contain the operator-reviewed implementation
baseline. Preserve requirement IDs when revising them; record later changes in
those sources. Review is not evidence of parity, platform support, or release
readiness.

## Observed workflow inventory (P0-01)

This is a code-backed inventory. Its proposed paths were reviewed and approved
as the implementation target on 2026-12-03; that approval is not evidence that
the paths are implemented or supported.

| Workflow | Current path and gate | Approved SDK path target | Contract / decision status |
|---|---|---|---|
| New Project idea and brief authoring | The [New Project view](../../scripts/forge-launcher/scripts/console/dashboard/views/new.ts) collects an idea and authoring config. The [Console terminal](../../scripts/forge-launcher/scripts/console/dashboard/views/terminal.ts) and [server session resolver](../../scripts/forge-launcher/scripts/console/server.ts) launch interactive `idea`/`prd` sessions. Requirements stay interactive; review/approval gates precede preparation and build. | SDK-backed reviewed project authoring; idea exploration is available through the SDK with explicit confirmation and matching Idea compatibility copies, while the PRD is separately authored and validated. | Approved implementation target via [SDKAUTH-FR-02](../features/sdk-authoring-parity.md); broader existing-project parity evidence remains open. |
| Existing-project and feature authoring | At the Phase 0 inventory, the same terminal routed `prd` and `feature-prd` through the selected classic runner. [Console controls](../../scripts/forge-launcher/scripts/console/control.ts) keep requirements interactive; feature-increment continuation derives team/skills/manifest after the feature document is committed. | SDK-backed reviewed project/feature interviews, existing-repository authoring, and feature-increment continuation; preserve data and settings, with no automatic migration. | Approved via [SDKAUTH-FR-02](../features/sdk-authoring-parity.md); Phase 2 implements these paths and protects existing authoring/execution state. Representative live compatibility evidence remains Phase 4. |
| Dedicated SDK PRD interview | The Terminal offers `sdk-prd`; [terminal-session.ts](../../scripts/forge-launcher/scripts/console/terminal-session.ts) launches [sdk-authoring-cli.ts](../../scripts/forge-launcher/scripts/console/sdk-authoring-cli.ts), which runs [sdk-interview.ts](../../scripts/forge-launcher/scripts/console/sdk-interview.ts) and validates the authored PRD. It asks per-request approval and does not generate a team or start a build. | Existing SDK proof remains a baseline; approved scope also includes deliberate SDK selection for the reviewed journeys. | [ADR-082](../adr/082-experimental-copilot-sdk.md); broader parity remains unproven. |
| Runner and model selection | [authoring-config.ts](../../scripts/forge-launcher/scripts/authoring-config.ts) currently offers `copilot`, `opencode`, and `claude`, with invocation/environment/project/system precedence. The New Project view exposes these settings. | Add deliberate SDK selection for approved journeys; preserve existing precedence/configuration. Expose only verified model features and fail explicitly on unsupported choices. | Approved via [SDKAUTH-FR-01](../features/sdk-authoring-parity.md); model/runtime capabilities still require evidence. |
| Team, skills, manifest, and feature continuation | The launcher exposes headless `draft-team`, `draft-skills`, `rederive`, `compile-manifest`, and `feature-increment-continue` paths. Requirements authoring is not headless; later derivation is gated on validated requirements and current authoring state. | Extend SDK authoring through reviewed artifacts and normal derivation/review steps; no silent runner fallback. | Approved via [SDKAUTH-FR-02](../features/sdk-authoring-parity.md) and [SDK-C-02](../PRD.md); implementation is in progress under Phase 2, with parity evidence outstanding. |
| Workflow-engine task execution | The engine CLI supports an explicitly selected `copilot-sdk` adapter; [copilot-sdk-adapter.ts](../../templates/skills/forge-workflow-engine/scripts/harness/copilot-sdk-adapter.ts) returns task outcomes to the normal engine. Existing proof covers one task through output, validation, strict-phase, and audit gates. | Exercise the adapter across manual/automatic selection, dependencies, review, recovery, control, and audit scenarios. | Approved via [SDKENG-FR-01](../features/sdk-engine-parity.md); one-task proof is not parity. |
| Usage, runtime support, and existing project state | Current docs/code identify Node.js `^20.19.0 || >=22.12.0` for SDK paths, an SDK-default interview model, unavailable SDK usage reporting, and no verified native-platform matrix. Classic projects/settings/history remain the compatibility baseline. | Report only verified model/usage/platform facts; test Linux x64, Linux arm64, Windows x64, macOS x64, and macOS arm64; preserve project state and do not migrate automatically. | Reviewed constraints: [SDK-C-01](../PRD.md), [SDK-C-06](../PRD.md), [SDK-C-07](../PRD.md); support remains evidence-gated. |

## Operator decisions recorded

The following implementation-baseline decisions were provided by the operator
on 2026-12-03. They do not prove implementation, support, or release readiness.

| Decision | Approved baseline | Status |
|---|---|---|
| Parity scope | Use the reviewed parity matrix as the implementation target: reviewed project/feature authoring (including existing repositories), deliberate SDK selection, and engine parity through normal gates. | Approved for implementation; parity still unproven |
| Permissions | Preserve ADR-082: per-request interactive approval; autonomous tool approval only through explicit SDK-adapter selection. | Approved |
| Runtime/platform | Retain Node.js `^20.19.0 || >=22.12.0`; test Linux x64, Linux arm64, Windows x64, macOS x64, and macOS arm64; claim only combinations that pass clean-install/runtime checks. | Targets approved; support unverified |
| Models and usage | Expose only verified model features; fail explicitly on unsupported choices; keep usage unavailable absent reliable evidence. | Approved |
| Existing projects and run state | Preserve settings, completed task IDs, and history; no automatic migration. Run reviewed compatibility/resume checks against a representative project. | Approved; test details recorded in Phase 4 evidence |
| Distribution | Keep SDK distribution within this source repository; no separate SDK package or registry artifact. | Approved |
| Cutover | Keep SDK paths opt-in and classic defaults intact; any default change is a separate, explicitly approved release decision. | Guardrail confirmed; release decision remains later |

## Checklist

- [x] **P0-01** Inventory current Console and CLI authoring/execution journeys and map
  each to the classic path, proposed SDK path, owning contract, and existing
  validation/review gate.
- [x] **P0-02** Review and approve the parity matrix: in-scope and deferred journeys,
  interactive versus unattended use, and what qualifies as equivalent output
  and handoff.
- [x] **P0-03** Decide the permission policy. The existing proof asks per-request
  permission interactively and auto-approves tools only when the autonomous
  SDK adapter is explicitly selected; preserve this reviewed policy.
- [x] **P0-04** Decide runtime and platform support claims. The current SDK paths require
  Node.js `^20.19.0 || >=22.12.0`; test Linux x64, Linux arm64, Windows x64,
  macOS x64, and macOS arm64; support remains unverified until checks pass.
- [x] **P0-05** Decide how to expose model selection and usage. Current documentation
  says the interview uses the SDK default model and SDK usage is unavailable;
  do not infer model or cost support.
- [x] **P0-06** Decide how existing repositories, saved settings, completed task IDs,
  and persisted run history are handled. Preserve them; automatic migration
  is not approved.
- [x] **P0-07** Confirm package distribution and whether any later release should remain
  opt-in or consider a separate cutover. No publishing or default change is
  implied by this plan.
- [x] **P0-08** Finalize canonical PRD/features, stable task IDs, dependencies, expected
  outputs, and validation commands; record approvals and unresolved accepted
  risks in the source requirements or an ADR.
- [x] **P0-09** Run the canonical validator after review and record the exact command,
  result, and relevant report/link.

## Proposed acceptance criteria and exit gate

These criteria form the reviewed gate:

1. The reviewed parity matrix identifies implementation journeys, candidate
   platform targets, approval boundaries, evidence, and deferred behavior.
2. The PRD and feature contracts contain stable IDs, dependencies, expected
   outputs, and checks, and pass the canonical validator.
3. Permission, runtime/platform, model/usage, compatibility, migration, and
   distribution decisions are recorded; support remains evidence-gated and
   release cutover remains a later decision.
4. No affected implementation phase starts against an unreviewed assumption.

**Exit gate:** operator-reviewed requirements and a dependency-ordered backlog
exist; open decisions are resolved or explicitly accepted. The hub's Phase 0
status changes only when evidence for this gate is linked below.

## Validation

Use the validator as documented by the execution adapter, from that package:

```bash
npm run validate-prd -- /absolute/path/to/project
```

For this repository the argument is its absolute path. Review ownership,
coverage, dependency, and validator errors/warnings as required by
[`canonical-features.md`](../canonical-features.md#validation-and-context).
The reviewed baseline was validated with the exact command and result recorded
in the execution evidence below.

## Risks and mitigations

| Risk | Mitigation |
|---|---|
| An approved implementation target is mistaken for verified support. | Keep support claims evidence-gated and link the clean-install/runtime results. |
| Unsupported journeys/platforms are implied by a partial proof. | Label deferred paths and require recorded evidence before support claims. |
| Migration or cutover harms existing projects or saved state. | Resolve compatibility expectations before implementation; keep the SDK opt-in absent a separate approval. |

## Sub-agent opportunities (not started)

- A read-only workflow-inventory agent can map existing Console/CLI journeys
  and their documented gates to the reviewed parity matrix; it must report gaps,
  not decide scope.
- A bounded requirements-traceability reviewer can check that each draft
  feature/task maps to a PRD requirement and an observable check. Operator
  decisions and approvals remain human-owned.

## Execution evidence

Add dated evidence links as work happens. Link reviewed source documents,
validator output, commits, or decision records; do not copy credentials or
sensitive project content here.

| Checklist item | Outcome | Evidence | Limitation / open issue |
|---|---|---|---|
| P0-01 | Completed — code inventory recorded 2026-12-03 | [Observed workflow inventory](#observed-workflow-inventory-p0-01); linked current code paths above | Inventory is factual; approval does not establish parity. |
| P0-02 | Completed — operator approved parity scope 2026-12-03 | [Operator decisions](#operator-decisions-recorded); [PRD parity matrix](../PRD.md#6-technical-architecture) | Target scope only; journeys remain unimplemented/unproven. |
| P0-03 | Completed — operator approved ADR-082 permission policy 2026-12-03 | [Operator decisions](#operator-decisions-recorded); [SDK-C-03](../PRD.md#SDK-C-03) | Applies to implementation; no sandbox claim. |
| P0-04 | Completed — operator approved candidate matrix 2026-12-03 | [Operator decisions](#operator-decisions-recorded); [SDK-C-06](../PRD.md#SDK-C-06) | Native support remains unverified until clean-install/runtime checks pass. |
| P0-05 | Completed — operator approved verified-only model behavior and unavailable usage 2026-12-03 | [Operator decisions](#operator-decisions-recorded); [PRD open questions](../PRD.md#16-open-questions) | SDK capabilities remain evidence-gated. |
| P0-06 | Completed — operator approved preservation/no automatic migration 2026-12-03 | [Operator decisions](#operator-decisions-recorded); [SDK-C-01](../PRD.md#SDK-C-01) | Representative compatibility/resume checks remain in Phase 4. |
| P0-07 | Completed — operator approved source-repository-only distribution 2026-12-03 | [Operator decisions](#operator-decisions-recorded); [SDK-C-07](../PRD.md#SDK-C-07) | Registry distribution would require a separate decision. |
| P0-08 | Completed — reviewed PRD and four feature contracts updated 2026-12-03; stable IDs, dependencies, outputs, and validation commands retained. | [PRD](../PRD.md); [runtime](../features/sdk-runtime-boundary.md); [authoring](../features/sdk-authoring-parity.md); [engine](../features/sdk-engine-parity.md); [acceptance/release](../features/sdk-acceptance-release.md) | Approved baseline only; implementation and support evidence remain pending. |
| P0-09 | Completed — reviewed baseline validator passed 2026-12-03: 13 tasks, 0 errors, 0 warnings. The earlier failed run and correction are retained below. | `npm run validate-prd --prefix templates/skills/forge-execution-adapter -- "$PWD"`; [reviewed PRD](../PRD.md); [Phase 4/5 reference-heading correction](../sdk-conversion-plan.md) | Validates canonical contract structure, not implementation or platform support. |
