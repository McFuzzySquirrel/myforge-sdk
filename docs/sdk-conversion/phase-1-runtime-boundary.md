# Phase 1 — Harden the SDK runtime boundary

- **Main plan:** [MyForge SDK conversion plan](../sdk-conversion-plan.md)
- **Status:** Planned; implementation beyond the initial proof is not recorded.
- **Dependency:** Phase 0 exit gate.

## Purpose and traceability

Align or deliberately reconcile SDK startup and lifecycle behavior in the
Console interview and workflow-engine adapter. Keep the pinned SDK/runtime
compatible and preserve the reviewed permission boundary.

Sources: [roadmap Phase 1](../sdk-conversion-plan.md),
[PRD constraints `SDK-C-01`–`SDK-C-06`](../PRD.md),
[runtime contract](../features/sdk-runtime-boundary.md) (`SDKRT-US-01`,
`SDKRT-US-02`, `SDKRT-FR-01`–`SDKRT-FR-03`), and
[ADR-082](../adr/082-experimental-copilot-sdk.md).

Current code touchpoints:

- [`sdk-authoring-cli.ts`](../../scripts/forge-launcher/scripts/console/sdk-authoring-cli.ts)
  performs the Node version gate, creates the client, installs signal
  handlers, validates authored PRD output, and stops the client.
- [`sdk-interview.ts`](../../scripts/forge-launcher/scripts/console/sdk-interview.ts)
  owns interactive permission and question callbacks and disconnects the
  session in `finally`.
- [`sdk-runtime-env.ts`](../../scripts/forge-launcher/scripts/sdk-runtime-env.ts)
  removes inherited `COPILOT_CLI_PATH` and sets `PWD`.
- [`copilot-sdk-adapter.ts`](../../templates/skills/forge-workflow-engine/scripts/harness/copilot-sdk-adapter.ts)
  owns engine startup, task timeout/cancellation, session creation/resume,
  output, and cleanup.
- Existing focused tests:
  [`sdk-interview.test.ts`](../../scripts/forge-launcher/scripts/sdk-interview.test.ts),
  [`sdk-runtime-env.test.ts`](../../scripts/forge-launcher/scripts/sdk-runtime-env.test.ts),
  and [`copilot-sdk-adapter.test.ts`](../../templates/skills/forge-workflow-engine/scripts/harness/copilot-sdk-adapter.test.ts).

The feature contract proposes additional runtime modules/test paths. Treat
those paths as draft outputs, not existing files or an approved architecture;
confirm the seam during implementation.

## Checklist

- [ ] **P1-01** Use the Phase 0 decisions to align client construction, Node/runtime
  checks, working directory, environment, and bundled runtime versions across
  the two entry points.
- [ ] **P1-02** Define observable outcomes for startup, authentication, missing runtime,
  unsupported platform, protocol errors, timeout, cancellation, and cleanup.
- [ ] **P1-03** Verify failures and denials cannot produce a success-shaped task or
  interview result.
- [ ] **P1-04** Test late cancellation during client/session startup and concurrent
  workspaces; prove independent cleanup and no leaked runtime process.
- [ ] **P1-05** Apply the reviewed permission policy at each entry point; retain
  interactive approval and explicit autonomous opt-in unless approved
  requirements state otherwise.
- [ ] **P1-06** Add/adjust fake-client and synthetic-runtime tests without credentials.
- [ ] **P1-07** Run the focused launcher and engine checks and record exact outcomes.

## Acceptance criteria and exit gate

Trace to `SDKRT-FR-01`–`SDKRT-FR-03`:

1. Both SDK entry points use the documented runtime/environment policy and
   compatible pinned SDK/runtime.
2. Startup, authentication, platform, protocol, timeout, cancellation, and
   cleanup failures are actionable, observable non-success outcomes.
3. Late cancellation and concurrent workspaces do not leak processes or report
   success after failure.
4. Interactive requests require approval; unattended auto-approval is only
   available through the explicitly selected autonomous adapter; denial does
   not execute the denied action.
5. Routine tests use fakes/synthetic fixtures and require no real credentials.

**Exit gate:** focused lifecycle, permission, and error tests pass offline and
review confirms both entry points satisfy the Phase 0 policy.

## Validation

```bash
npm run typecheck --prefix scripts/forge-launcher
npm test --prefix scripts/forge-launcher
npm run typecheck --prefix templates/skills/forge-workflow-engine
npm test --prefix templates/skills/forge-workflow-engine
```

Record whether the SDK-specific synthetic tests were skipped due to the
runtime matrix; do not describe skipped tests as passing.

## Risks and mitigations

| Risk | Mitigation |
|---|---|
| Separate entry points drift in runtime and environment behavior. | Compare both against one reviewed policy and test the same boundaries at each entry point. |
| Cancellation or cleanup is reported as success. | Assert failure kind, process lifecycle, audit/state outcome, and cleanup in fake-client tests. |
| Process isolation is mistaken for a sandbox. | Keep the ADR/PRD warning and permission boundary explicit in errors and docs. |

## Sub-agent opportunities (not started)

- A read-only lifecycle-test reviewer can inspect the launcher SDK path and
  return a bounded failure/cancellation test matrix.
- A separate read-only engine-adapter reviewer can map timeout, cancellation,
  session resume, and cleanup tests to `SDKRT-FR-02`. Agents may report
  findings, but should not edit code or make permission-policy decisions.

## Execution evidence

| Checklist item | Outcome | Evidence | Limitation / open issue |
|---|---|---|---|
| P1-01 | Not started | Not recorded | Depends on Phase 0 review. |
| P1-02 | Not started | Not recorded | Exact outcomes follow reviewed requirements. |
| P1-03 | Not started | Not recorded | Include engine and interview paths. |
| P1-04 | Not started | Not recorded | Must cover startup races and concurrent workspaces. |
| P1-05 | Not started | Not recorded | Apply only the reviewed policy. |
| P1-06 | Not started | Not recorded | No real credentials in routine tests. |
| P1-07 | Not started | Not recorded | Record skips and exact test output. |
