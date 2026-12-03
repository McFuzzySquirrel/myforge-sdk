# Phase 3 — Prove engine and operational parity

- **Main plan:** [MyForge SDK conversion plan](../sdk-conversion-plan.md)
- **Status:** Complete; P3-01 through P3-08 passed synthetic SDK/engine checks.
  Authenticated live recovery and service-to-service comparison remain outside
  this phase and are tracked in Phase 4.
- **Dependency:** Phase 2 exit gate.

## Purpose and traceability

Prove that SDK-backed tasks use the normal engine scheduler, task and phase
contracts, validation, review, recovery, persisted state, audit, artifact
projection, and auto-commit controls.

Sources: [roadmap Phase 3](../sdk-conversion-plan.md),
[PRD `SDK-C-01`–`SDK-C-05`](../PRD.md), and
[engine contract](../features/sdk-engine-parity.md)
(`SDKENG-US-01`–`SDKENG-US-02`, `SDKENG-FR-01`–`SDKENG-FR-03`).

Current code touchpoints:

- [`copilot-sdk-adapter.ts`](../../templates/skills/forge-workflow-engine/scripts/harness/copilot-sdk-adapter.ts)
  implements SDK task invocation, session capture/resume, timeout/cancel
  handling, output, and cleanup.
- [`copilot-sdk-adapter.test.ts`](../../templates/skills/forge-workflow-engine/scripts/harness/copilot-sdk-adapter.test.ts)
  contains fake-client, timeout, cancellation, concurrency, and local synthetic
  runtime cases.
- [`engine.test.ts`](../../templates/skills/forge-workflow-engine/scripts/engine.test.ts)
  and the [workflow engine documentation](../workflow-engine.md) are
  additional traceability points for gate/state behavior.

## Checklist

- [x] **P3-01** Exercise manual and automatic SDK task selection, dependencies, strict
  phase gates, task contracts, validation, and human review.
- [x] **P3-02** Verify retries, pause/stop, replay, and task/phase session behavior using
  normal engine controls.
- [x] **P3-03** Verify concurrency isolation, timeouts, process cleanup, and session
  recovery without rewriting existing project history.
- [x] **P3-04** Verify artifact projection and audit events for success, failure,
  cancellation, denial, and recovery outcomes.
- [x] **P3-05** Verify current auto-commit behavior and `--no-auto-commit`.
- [x] **P3-06** Report model inventory and usage/cost only when the pinned SDK provides
  reliable evidence; otherwise retain explicit unavailable status.
- [x] **P3-07** Keep secrets and sensitive prompts out of logs and test fixtures.
- [x] **P3-08** Add focused tests for each changed behavior and compare failure/recovery
  outcomes with existing harnesses.

## Acceptance criteria and exit gate

Trace to `SDKENG-FR-01`–`SDKENG-FR-03`:

1. SDK-backed tasks pass normal selection, dependencies, phase/task contracts,
   validation, human review, and completion gates.
2. Failure, cancellation, timeout, replay, and recovery preserve accurate
   state, audit, output artifacts, and process cleanup.
3. Existing auto-commit controls and completed history remain intact.
4. Unsupported model/usage evidence remains explicitly unavailable; no values
   or completion state are fabricated.

**Exit gate:** approved parity-matrix engine scenarios pass, including failure
and recovery, with no bypass of normal engine gates.

## Validation

```bash
npm run typecheck --prefix templates/skills/forge-workflow-engine
npm test --prefix templates/skills/forge-workflow-engine
```

Synthetic SDK tests must remain offline. Record individually skipped or
unsupported scenarios rather than treating them as passed.

## Risks and mitigations

| Risk | Mitigation |
|---|---|
| SDK success bypasses MyForge completion gates. | Assert that task/phase completion still depends on normal outputs, validation, review, and strict gates. |
| Retries or replay corrupt prior state/history. | Test failure/recovery against persisted state and existing projects without rewriting history. |
| Usage reporting invents costs or models. | Keep unavailable status unless the runtime supplies reliable fields and tests verify provenance. |

## Sub-agent opportunities (not started)

- A read-only engine-test audit can map the existing engine test suite to the
  `SDKENG-FR-01`/`FR-02` control and recovery matrix and return uncovered cases.
- A separate evidence reviewer can inspect audit and artifact-projection tests
  for false-success risks; it must not change engine state or run live SDK jobs.

## Execution evidence

| Checklist item | Outcome | Evidence | Limitation / open issue |
|---|---|---|---|
| P3-01 | Passed (synthetic SDK) | [`engine.test.ts`](../../templates/skills/forge-workflow-engine/scripts/engine.test.ts#L454) verifies the default automatic SDK path through output/validation gates; [`engine.test.ts`](../../templates/skills/forge-workflow-engine/scripts/engine.test.ts#L506) verifies manual dependency expansion, strict phase completion, task contracts, and human review; [`engine.test.ts`](../../templates/skills/forge-workflow-engine/scripts/engine.test.ts#L602) verifies success-shaped SDK output cannot bypass structured task and strict phase gates. `npm run typecheck --prefix templates/skills/forge-workflow-engine` and `npm test --prefix templates/skills/forge-workflow-engine` passed (324 passed, 7 skipped). | Fake SDK client; offline only. Auto-commit and sensitive-prompt/log evidence remain open. |
| P3-02 | Passed (synthetic SDK) | [`engine.test.ts`](../../templates/skills/forge-workflow-engine/scripts/engine.test.ts#L951) verifies phase sessions resume from persisted state across engine runs; [`engine.test.ts`](../../templates/skills/forge-workflow-engine/scripts/engine.test.ts#L1073) verifies engine-managed retry history; [`engine.test.ts`](../../templates/skills/forge-workflow-engine/scripts/engine.test.ts#L1109) verifies cancellation pauses durably and a normal run resumes; [`engine.test.ts`](../../templates/skills/forge-workflow-engine/scripts/engine.test.ts#L1170) verifies the normal stop control pauses after the current SDK task; [`engine.test.ts`](../../templates/skills/forge-workflow-engine/scripts/engine.test.ts#L1225) verifies replay retries only failed work while preserving completed task history. `npm run typecheck --prefix templates/skills/forge-workflow-engine` and `npm test --prefix templates/skills/forge-workflow-engine` passed (329 passed, 7 skipped). | Fake SDK client; offline only. The existing suite's direct adapter lifecycle checks are not a live authenticated recovery test. |
| P3-03 | Passed (synthetic SDK/runtime) | [`copilot-sdk-adapter.test.ts`](../../templates/skills/forge-workflow-engine/scripts/harness/copilot-sdk-adapter.test.ts#L150) verifies cleanup failures force-stop the runtime; [`copilot-sdk-adapter.test.ts`](../../templates/skills/forge-workflow-engine/scripts/harness/copilot-sdk-adapter.test.ts#L178) covers timeout and resumed sessions; [`copilot-sdk-adapter.test.ts`](../../templates/skills/forge-workflow-engine/scripts/harness/copilot-sdk-adapter.test.ts#L237) verifies concurrent SDK tasks use separate workspaces; its [local synthetic-model scenario](../../templates/skills/forge-workflow-engine/scripts/harness/copilot-sdk-adapter.test.ts#L252) passed. [`engine.test.ts`](../../templates/skills/forge-workflow-engine/scripts/engine.test.ts#L1002) verifies interrupted phase-session recovery without rerunning completed tasks, and [`engine.test.ts`](../../templates/skills/forge-workflow-engine/scripts/engine.test.ts#L1225) verifies replay preserves completed-task history. Full engine `typecheck` and tests passed (330 passed, 7 skipped). | All SDK checks are offline/synthetic; no authenticated live service recovery was performed. |
| P3-04 | Passed (synthetic SDK) | [`engine.test.ts`](../../templates/skills/forge-workflow-engine/scripts/engine.test.ts#L454) verifies successful artifact projection, usage-unavailable status, and task/phase/run audit events. [`engine.test.ts`](../../templates/skills/forge-workflow-engine/scripts/engine.test.ts#L602) verifies failed handoff evidence and task/run failure events; [`engine.test.ts`](../../templates/skills/forge-workflow-engine/scripts/engine.test.ts#L690) verifies SDK-reported denial is persisted and audited as failure; [`engine.test.ts`](../../templates/skills/forge-workflow-engine/scripts/engine.test.ts#L1002) and [`engine.test.ts`](../../templates/skills/forge-workflow-engine/scripts/engine.test.ts#L1225) verify interrupted recovery and replay outcomes; [`engine.test.ts`](../../templates/skills/forge-workflow-engine/scripts/engine.test.ts#L1109) verifies cancellation evidence, pause, and later completion. Engine `typecheck` and the full test suite passed (331 passed, 7 skipped). | Fake SDK client; offline only. Denial is an SDK-reported synthetic event, not an authenticated user-permission test. |
| P3-05 | Passed (engine contract) | [`engine.test.ts`](../../templates/skills/forge-workflow-engine/scripts/engine.test.ts#L2351) verifies default-on auto-commit creates one commit per completed task and records `task.committed`; [`engine.test.ts`](../../templates/skills/forge-workflow-engine/scripts/engine.test.ts#L2386) verifies disabled auto-commit leaves work uncommitted. [`cli.ts`](../../templates/skills/forge-workflow-engine/scripts/cli.ts#L268) maps `--no-auto-commit` to the same engine option. | Auto-commit is adapter-independent; these control tests use the shared engine rather than an authenticated SDK run. |
| P3-06 | Passed (unavailable reported) | [`engine.test.ts`](../../templates/skills/forge-workflow-engine/scripts/engine.test.ts#L492) verifies SDK-backed task state records `usage.source: "unavailable"`; [`copilot-sdk-adapter.ts`](../../templates/skills/forge-workflow-engine/scripts/harness/copilot-sdk-adapter.ts#L185) supplies an explicit unavailable reason. The adapter exposes no model-inventory evidence, consistent with the roadmap's unverified inventory status. | No authenticated SDK usage or model inventory was available; no values are inferred. |
| P3-07 | Passed (source inspection) | [`copilot-sdk-adapter.ts`](../../templates/skills/forge-workflow-engine/scripts/harness/copilot-sdk-adapter.ts#L124) streams only assistant message deltas when activity logging is enabled; [`copilot-sdk-adapter.ts`](../../templates/skills/forge-workflow-engine/scripts/harness/copilot-sdk-adapter.ts#L127) constructs the prompt for `sendAndWait` without writing it to logs. Test fixtures use synthetic prompts and contain no credentials. | SDK-provided activity and error text are not redacted; the inspection establishes that the adapter does not directly log prompt contents. |
| P3-08 | Passed (synthetic comparison) | SDK outcomes are exercised through the shared engine in [`engine.test.ts`](../../templates/skills/forge-workflow-engine/scripts/engine.test.ts#L1073), [`engine.test.ts`](../../templates/skills/forge-workflow-engine/scripts/engine.test.ts#L1109), and [`engine.test.ts`](../../templates/skills/forge-workflow-engine/scripts/engine.test.ts#L1225); the existing harness baseline covers the same retry, cancel/resume, and replay contracts at [`engine.test.ts`](../../templates/skills/forge-workflow-engine/scripts/engine.test.ts#L1804), [`engine.test.ts`](../../templates/skills/forge-workflow-engine/scripts/engine.test.ts#L1831), and [`engine.test.ts`](../../templates/skills/forge-workflow-engine/scripts/engine.test.ts#L1861). Full engine `typecheck` and tests passed (331 passed, 7 skipped). | Comparison is synthetic at the shared engine seam; no live classic-versus-SDK service comparison was run. |
