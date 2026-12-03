# Phase 4 — End-to-end and platform acceptance

- **Main plan:** [MyForge SDK conversion plan](../sdk-conversion-plan.md)
- **Status:** In progress; reviewed scope, classic regressions, offline package
  checks, dependency advisory remediation, and partial Linux arm64 runtime
  evidence for Node.js v20.19.0, v22.12.0, and v26.13.0 are recorded. Live
  scenarios and the remaining platform matrix are not run. Authenticated live
  work is blocked pending a safe ephemeral runner and dedicated test identity.
- **Dependency:** Phase 3 exit gate.

## Purpose and traceability

Collect opt-in live evidence for the reviewed parity scope, supported runtime
matrix, existing-project compatibility, and classic-path regressions. Use
disposable repositories and do not infer parity from the existing one-task
proof.

Sources: [roadmap Phase 4](../sdk-conversion-plan.md),
[PRD `SDK-C-01`–`SDK-C-07`](../PRD.md), and
[acceptance contract](../features/sdk-acceptance-release.md)
(`SDKREL-FR-01`–`SDKREL-FR-02`).

Canonical evidence artifact: [SDK Release Evidence](../sdk-release-evidence.md).
Its current status is **partial local evidence only**; use it for detailed
scenario outcomes and the platform matrix. Follow the
[Phase 4 execution guide](phase-4-execution-guide.md) for runner preparation,
safe authentication, scenario procedures, and evidence handling. Candidate
targets are Linux x64, Linux arm64, Windows x64, macOS x64, and macOS arm64;
these are test targets, not verified support claims. This phase document
records links to evidence, not a duplicate copy of the results.

## Checklist

- [x] **P4-01** Confirm Phase 0 has defined the journeys, environments, platform matrix,
  and migration/resume cases eligible for acceptance.
- [ ] **P4-02** Use an explicitly disposable fresh project for the live interview,
  review, team/skill generation, manifest compilation, validated build, and
  handoff.
- [ ] **P4-03** Include an incremental feature, a failure/recovery case, and human
  review.
- [ ] **P4-04** Exercise reviewed existing-project compatibility/resume cases against a
  representative project; verify saved settings, completed task IDs, and
  history are preserved, with no automatic migration.
- [x] **P4-05** Verify classic harnesses and defaults remain usable.
- [ ] **P4-06** Test clean installation and execution only for the approved candidate
  Node/OS/native-runtime matrix; do not claim support for untested
  combinations.
- [x] **P4-07** Run affected package typechecks and suites and review dependency
  advisories.
- [ ] **P4-08** Record commands, MyForge/SDK/runtime versions, OS/architecture, scenario
  outcomes, evidence links, and known gaps in `sdk-release-evidence.md`.
- [x] **P4-09** Inspect evidence for credentials and sensitive project content before
  committing it.

## Acceptance criteria and exit gate

Trace to `SDKREL-FR-01` and `SDKREL-FR-02`:

1. The live evidence report covers the complete agreed fresh-project journey,
   incremental feature, failure/recovery, and human-review cases.
2. Reviewed existing-project compatibility/resume and classic regressions are
   recorded with outcomes; existing settings, task IDs, and history remain
   preserved without automatic migration.
3. The tested Node/OS/native-runtime matrix is explicit; no untested
   combination is advertised as supported.
4. Package checks pass for the affected launcher, execution adapter, and
   workflow engine; unresolved failures/gaps are recorded.
5. Evidence contains no credentials or sensitive project content.

**Exit gate:** evidence covers the approved scenarios and candidate platform
matrix, blockers are fixed or explicitly documented, and the report distinguishes live,
synthetic, skipped, and not-run results.

## Validation

Run package checks from the repository root:

```bash
npm run typecheck --prefix scripts/forge-launcher
npm test --prefix scripts/forge-launcher
npm run build --prefix scripts/forge-launcher
npm run typecheck --prefix templates/skills/forge-execution-adapter
npm test --prefix templates/skills/forge-execution-adapter
npm run typecheck --prefix templates/skills/forge-workflow-engine
npm test --prefix templates/skills/forge-workflow-engine
```

Live checks require Copilot authentication, may incur account usage, and must
use disposable repositories. The SDK execution adapter auto-approves task
tools, so authenticate only inside the isolated runner using a disposable
least-privilege test identity. Follow the [execution guide](phase-4-execution-guide.md).
These checks are opt-in and are not run as part of routine offline validation.

## Migration and rollout

This phase validates compatibility; it does not migrate projects or change
defaults. Follow the reviewed compatibility/resume cases in Phase 4 and
preserve existing project data, settings, completed task IDs, and history.
Any migration requires a separate explicit decision. Record rollback
expectations in the evidence and carry any unresolved compatibility issue to
the release decision.

## Risks and mitigations

| Risk | Mitigation |
|---|---|
| A smoke task is presented as full parity. | Use the full reviewed scenario matrix and report unrun cases explicitly. |
| Live testing affects a real project or incurs unintended effects. | Require operator opt-in and disposable repositories; never delegate credentialed runs without approval. |
| SDK tools or install scripts can access runner credentials. | Use an isolated ephemeral runner and a dedicated test identity with no access to valuable repositories or secrets; stop if this cannot be provided. See the [execution guide](phase-4-execution-guide.md). |
| Platform claims exceed evidence. | Publish only exact combinations that pass clean-install and runtime checks. |

## Sub-agent opportunities (not started)

- A read-only evidence auditor can reconcile each `SDKREL-FR-01`/`FR-02`
  scenario with the evidence template and mark gaps; it must not run SDK
  scenarios or access credentials.
- After evidence exists, a bounded platform-matrix reviewer can check that
  supported claims match recorded Node/OS/native-runtime results.

## Execution evidence

| Checklist item | Outcome | Evidence | Limitation / open issue |
|---|---|---|---|
| P4-01 | Confirmed | [Phase 0 reviewed baseline](phase-0-requirements-and-parity.md#operator-decisions-recorded) | Candidate journeys, Node/platform matrix, and existing-project compatibility/resume cases are defined and approved; approval is not execution evidence. |
| P4-02 | Not run (blocked on safe runner setup) | [Execution guide](phase-4-execution-guide.md); [release evidence](../sdk-release-evidence.md) | No isolated runner with a disposable authenticated identity is available; live journey remains unrun. |
| P4-03 | Not run | [Execution guide](phase-4-execution-guide.md); [release evidence](../sdk-release-evidence.md) | Incremental, failure/recovery, and human-review evidence absent; requires the same safe runner. |
| P4-04 | Not run | [Execution guide](phase-4-execution-guide.md); [release evidence](../sdk-release-evidence.md) | Reviewed compatibility/resume scenarios must preserve state; no automatic migration; requires the same safe runner. |
| P4-05 | Passed (local regression suites) | `npm test --prefix scripts/forge-launcher` (393 passed, 1 skipped) includes classic runner defaults in [`launcher.test.ts`](../../scripts/forge-launcher/scripts/launcher.test.ts#L238); `npm test --prefix templates/skills/forge-execution-adapter` passed (51 tests). | Local suites only; no live classic workflow was run. |
| P4-06 | Partial (Linux arm64, synthetic) | [Release evidence](../sdk-release-evidence.md#platform-matrix) records clean package installs and local synthetic SDK runtime passes on Node.js v20.19.0, v22.12.0, and v26.13.0/Linux arm64. | `koffi` install script was not approved or run; no live model or other platform tested; no support claim. |
| P4-07 | Passed; advisories remediated | Launcher: typecheck, tests (393 passed, 1 skipped), and build passed; execution adapter: typecheck and tests passed (51 passed); workflow engine: typecheck and tests passed (331 passed, 7 skipped). Raised the launcher and engine `cross-spawn` floors to `^7.0.7` and launcher `ws` to `^8.22.3`; all three package audits now report zero vulnerabilities. | Live/platform acceptance remains unrun; package validation is local. |
| P4-08 | Partial | [Release evidence](../sdk-release-evidence.md) records the local environment, command, and synthetic runtime outcome. | Live scenario and remaining platform fields are still not run. |
| P4-09 | Passed (local evidence) | Reviewed `sdk-release-evidence.md` and ran a targeted credential-pattern scan; hits were limited to explanatory documentation text. | No live or customer project evidence was collected. |
