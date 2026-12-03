# Phase 2 — Bring authoring workflows to parity

- **Main plan:** [MyForge SDK conversion plan](../sdk-conversion-plan.md)
- **Status:** Planned; implementation beyond the initial proof is not recorded.
- **Dependency:** Phase 1 exit gate.

## Purpose and traceability

Expose SDK-backed authoring as a deliberate choice beyond the dedicated PRD
interview, only for Phase 0-approved journeys. Preserve classic runner/model
precedence, saved configuration, validated artifacts, ownership, and human
review.

Sources: [roadmap Phase 2](../sdk-conversion-plan.md),
[PRD `SDK-C-01`–`SDK-C-05`](../PRD.md), and
[authoring contract](../features/sdk-authoring-parity.md)
(`SDKAUTH-US-01`–`SDKAUTH-US-02`, `SDKAUTH-FR-01`–`SDKAUTH-FR-04`).

Current code touchpoints:

- [`authoring-config.ts`](../../scripts/forge-launcher/scripts/authoring-config.ts)
  currently defines stages `prd`, `team`, and `skills`; runner choices are
  `copilot`, `opencode`, and `claude`, with invocation/environment/project/
  system precedence.
- [`sdk-authoring-cli.ts`](../../scripts/forge-launcher/scripts/console/sdk-authoring-cli.ts)
  currently launches the dedicated SDK PRD interview, not a general authoring
  runner.
- [`sdk-interview.ts`](../../scripts/forge-launcher/scripts/console/sdk-interview.ts)
  provides streaming, interactive questions, per-request approval, and
  session disconnect.
- [`sdk-interview.test.ts`](../../scripts/forge-launcher/scripts/sdk-interview.test.ts)
  covers existing interview behavior, including approval/denial and a local
  synthetic runtime fixture.

The contract lists possible output paths that are not all present today.
Reconfirm implementation seams after Phase 0 rather than treating draft paths
as settled architecture.

## Checklist

- [ ] **P2-01** Implement only the launcher and Console SDK selection paths approved in
  the parity matrix; do not make SDK selection a default.
- [ ] **P2-02** Preserve existing project/system/environment/invocation runner and model
  precedence and avoid rewriting existing config.
- [ ] **P2-03** Implement reviewed project/feature authoring, supported existing-repo
  authoring, team and project-skill generation, and feature-increment
  continuation only where Phase 0 included them.
- [ ] **P2-04** Retain interactive requirements authoring, canonical validation,
  ownership rules, review handoffs, and existing state invalidation behavior.
- [ ] **P2-05** Handle streaming, user questions, permission rejection, malformed
  output, disconnect, and resume only where supported by the pinned SDK.
- [ ] **P2-06** Make unsupported journeys and model choices actionable; do not silently
  fall back to another runner or the SDK default model.
- [ ] **P2-07** Add focused CLI/Console tests and regressions for unchanged classic
  runners and saved configuration.

## Acceptance criteria and exit gate

Trace to `SDKAUTH-FR-01`–`SDKAUTH-FR-04`:

1. SDK selection is explicit; current runner/model precedence and saved
   configuration remain usable and unchanged by default.
2. Each in-scope journey produces canonical artifacts that pass existing
   validation and reaches the normal review handoff.
3. Unsupported paths are clearly identified and do not silently call another
   runner or model.
4. Permission denial, malformed output, disconnect, and interrupted work
   remain visible and cannot be reported as a validated success.
5. Classic authoring paths remain covered by regression tests.

**Exit gate:** each approved authoring journey has passing focused CLI/Console
tests and verified artifact/review behavior; unsupported journeys are explicit.

## Validation

```bash
npm run typecheck --prefix scripts/forge-launcher
npm test --prefix scripts/forge-launcher
```

Test the feature paths from a clean temporary project as needed; do not use
live credentials for routine unit tests.

## Risks and mitigations

| Risk | Mitigation |
|---|---|
| Partial SDK authoring is mistaken for general runner parity. | Keep the parity matrix explicit and surface unsupported journeys. |
| Existing runner/model settings are overridden. | Add precedence and no-migration regressions around current config behavior. |
| Interrupted authoring leaves stale or unreviewed artifacts. | Test invalidation, validation, approval, and non-success outcomes across interruption paths. |

## Sub-agent opportunities (not started)

- A read-only CLI/Console configuration reviewer can trace current selection
  precedence and identify regression cases without proposing a new default.
- A separate parity-matrix reviewer can map approved authoring journeys to
  current tests, artifact validators, and review handoffs, returning only gaps
  and evidence links.

## Execution evidence

| Checklist item | Outcome | Evidence | Limitation / open issue |
|---|---|---|---|
| P2-01 | Not started | Not recorded | Scope is gated by Phase 0 decisions. |
| P2-02 | Not started | Not recorded | Avoid config migration or precedence changes. |
| P2-03 | Not started | Not recorded | Implement only approved journeys. |
| P2-04 | Not started | Not recorded | Existing review and validation gates remain authoritative. |
| P2-05 | Not started | Not recorded | Resume only where the pinned runtime supports it. |
| P2-06 | Not started | Not recorded | No silent fallback or model substitution. |
| P2-07 | Not started | Not recorded | Test all approved entry points. |
