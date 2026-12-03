# Phase 1 — Harden the SDK runtime boundary

- **Main plan:** [MyForge SDK conversion plan](../sdk-conversion-plan.md)
- **Status:** Complete — focused lifecycle, permission, and runtime checks passed
  on 2026-12-03.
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
  centralizes the supported Node.js range and environment policy for the
  launcher.
- [`copilot-sdk-adapter.ts`](../../templates/skills/forge-workflow-engine/scripts/harness/copilot-sdk-adapter.ts)
  owns engine startup, task timeout/cancellation, session creation/resume,
  output, and cleanup.
- Existing focused tests:
  [`sdk-interview.test.ts`](../../scripts/forge-launcher/scripts/sdk-interview.test.ts),
  [`sdk-runtime-env.test.ts`](../../scripts/forge-launcher/scripts/sdk-runtime-env.test.ts),
  and [`copilot-sdk-adapter.test.ts`](../../templates/skills/forge-workflow-engine/scripts/harness/copilot-sdk-adapter.test.ts).

The implementation uses package-local runtime helpers rather than the
feature-contract's proposed module filenames. The launcher and engine remain
separate bootstrap packages, so their small policy helpers are kept local and
checked against the same boundary cases.

## Checklist

- [x] **P1-01** Use the Phase 0 decisions to align client construction, Node/runtime
  checks, working directory, environment, and bundled runtime versions across
  the two entry points.
- [x] **P1-02** Define observable outcomes for startup, authentication, missing runtime,
  unsupported platform, protocol errors, timeout, cancellation, and cleanup.
- [x] **P1-03** Verify failures and denials cannot produce a success-shaped task or
  interview result.
- [x] **P1-04** Test late cancellation during client/session startup and concurrent
  workspaces; prove independent cleanup and no leaked runtime process.
- [x] **P1-05** Apply the reviewed permission policy at each entry point; retain
  interactive approval and explicit autonomous opt-in unless approved
  requirements state otherwise.
- [x] **P1-06** Add/adjust fake-client and synthetic-runtime tests without credentials.
- [x] **P1-07** Run the focused launcher and engine checks and record exact outcomes.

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
| P1-01 | Completed — aligned the Node range guard and runtime environment policy in both package-local runtime helpers on 2026-12-03. Both entry points keep their distinct interactive/autonomous client configuration while using the same spawned-stdio runtime boundary. | [Launcher runtime helper](../../scripts/forge-launcher/scripts/sdk-runtime-env.ts), [engine runtime helper](../../templates/skills/forge-workflow-engine/scripts/sdk-runtime-env.ts), [launcher CLI](../../scripts/forge-launcher/scripts/console/sdk-authoring-cli.ts), [engine adapter](../../templates/skills/forge-workflow-engine/scripts/harness/copilot-sdk-adapter.ts) | Package-local copies remain separate because launcher and engine are independently bootstrapped packages; boundary tests check the same supported and unsupported Node versions and environment behavior. |
| P1-02 | Completed — startup/authentication, runtime creation, configuration, transport, protocol, timeout, cancellation, and cleanup errors are visible as non-success outcomes. | [Engine adapter tests](../../templates/skills/forge-workflow-engine/scripts/harness/copilot-sdk-adapter.test.ts); [launcher interview tests](../../scripts/forge-launcher/scripts/sdk-interview.test.ts) | Native support remains unclaimed until Phase 4 clean-install/runtime evidence. |
| P1-03 | Completed — protocol, transport, timeout, cancellation, cleanup, and denied-permission cases do not produce success-shaped results. | [Engine adapter tests](../../templates/skills/forge-workflow-engine/scripts/harness/copilot-sdk-adapter.test.ts); [launcher interview tests](../../scripts/forge-launcher/scripts/sdk-interview.test.ts) | Denied action behavior remains enforced by the SDK permission callback contract. |
| P1-04 | Completed — cancellation during client creation, delayed runtime start, and delayed session creation waits for cleanup; concurrent workspaces remain isolated. | [Engine adapter tests](../../templates/skills/forge-workflow-engine/scripts/harness/copilot-sdk-adapter.test.ts) | Synthetic fake-client evidence; platform/process behavior remains subject to Phase 4 acceptance. |
| P1-05 | Completed — interactive requests remain per-request approved/rejected; explicit engine adapter configuration supplies the autonomous approval callback. | [Launcher interview tests](../../scripts/forge-launcher/scripts/sdk-interview.test.ts); [engine adapter tests](../../templates/skills/forge-workflow-engine/scripts/harness/copilot-sdk-adapter.test.ts) | Preserves ADR-082; process isolation is not a sandbox. |
| P1-06 | Completed — Node boundary, runtime environment, permission, and local synthetic-runtime tests ran without real credentials. | [Launcher runtime/interview tests](../../scripts/forge-launcher/scripts/sdk-runtime-env.test.ts), [launcher interview](../../scripts/forge-launcher/scripts/sdk-interview.test.ts), [engine runtime](../../templates/skills/forge-workflow-engine/scripts/sdk-runtime-env.test.ts), [engine adapter](../../templates/skills/forge-workflow-engine/scripts/harness/copilot-sdk-adapter.test.ts) | Synthetic integration tests use a local fixture; they are not live Copilot acceptance. |
| P1-07 | Completed — launcher typecheck passed; 6 focused launcher tests passed; engine typecheck passed; 16 focused engine tests passed. | `npm run typecheck --prefix scripts/forge-launcher`; `cd scripts/forge-launcher && node --import tsx --test scripts/sdk-runtime-env.test.ts scripts/sdk-interview.test.ts`; `npm run typecheck --prefix templates/skills/forge-workflow-engine`; `cd templates/skills/forge-workflow-engine && node --import tsx --test scripts/sdk-runtime-env.test.ts scripts/harness/copilot-sdk-adapter.test.ts` | Initial checks were blocked by absent dependencies; `npm ci` restored from both lockfiles. Install reported dependency advisories; advisory review remains scheduled in Phase 4. |
