# Phase 2 — Bring authoring workflows to parity

- **Main plan:** [MyForge SDK conversion plan](../sdk-conversion-plan.md)
- **Status:** In progress; deliberate runner selection and explicit unsupported
  outcomes are implemented. The broader authoring journeys remain open.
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
  `copilot`, `opencode`, `claude`, and opt-in `copilot-sdk`, with
  invocation/environment/project/system precedence.
- [`sdk-authoring-cli.ts`](../../scripts/forge-launcher/scripts/console/sdk-authoring-cli.ts)
  launches interactive SDK PRD, feature-PRD, team, and project-skill sessions.
- [`sdk-interview.ts`](../../scripts/forge-launcher/scripts/console/sdk-interview.ts)
  provides streaming, interactive questions, per-request approval, and
  session disconnect and explicit session resume.
- [`sdk-interview.test.ts`](../../scripts/forge-launcher/scripts/sdk-interview.test.ts)
  covers existing interview behavior, including approval/denial and a local
  runtime fixture that creates and resumes an SDK session.

The contract lists possible output paths that are not all present today.
Reconfirm implementation seams after Phase 0 rather than treating draft paths
as settled architecture.

## Checklist

- [x] **P2-01** Implement only the launcher and Console SDK selection paths approved in
  the parity matrix; do not make SDK selection a default.
- [x] **P2-02** Preserve existing project/system/environment/invocation runner and model
  precedence and avoid rewriting existing config.
- [ ] **P2-03** Implement reviewed project/feature authoring, supported existing-repo
  authoring, team and project-skill generation, and feature-increment
  continuation only where Phase 0 included them.
- [ ] **P2-04** Retain interactive requirements authoring, canonical validation,
  ownership rules, review handoffs, and existing state invalidation behavior.
- [ ] **P2-05** Handle streaming, user questions, permission rejection, malformed
  output, disconnect, and resume only where supported by the pinned SDK.
- [x] **P2-06** Make unsupported journeys and model choices actionable; do not silently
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
| P2-01 | Complete — selection boundary | `authoring-config.ts`, `console/dashboard/runners.ts`, `cli.ts` (`sdk-prd`), `console/server.ts` (`resolveTerminalCommand`), selection tests in `authoring.test.ts`, `console-authoring.test.ts`, and `dashboard-state.test.ts` | SDK PRD, feature-PRD, team, and project-skill interviews are selectable through the supported CLI/Console routes; broader SDK authoring journeys remain open. |
| P2-02 | Complete — selection boundary | Runner precedence and saved configuration regressions in `authoring.test.ts`; global setting round-trip and precedence in `settings.test.ts`; Console config API regression in `console-authoring.test.ts` | Existing classic values remain valid; broader journey-level state parity remains open. |
| P2-03 | In progress — feature-PRD, team, project-skill, and feature-increment slices | `sdk-feature-prd` CLI and Console Terminal routing; `sdk-team` and `sdk-skills` use `forge-build-agent-team` and `forge-build-project-skills`; `sdk-feature-increment-continue` and the Console Overview handoff now validate the changed feature, run team and skills authoring, then compile the manifest. | Broader existing-repository authoring and live SDK feature, team, or skills interview evidence remain open. |
| P2-04 | In progress — feature validation and downstream invalidation | `sdk-authoring-cli.ts` records the PRD stage only after feature changes pass canonical validation; continuation preserves its handoff on downstream failure and clears it only after successful manifest compilation. Tests prove validation failure cannot record success and feature changes make completed team/skills stages stale. | Full existing-project compatibility and end-to-end review-handoff evidence remain open; no live SDK authoring session was run. |
| P2-05 | In progress — interactive session lifecycle | `sdk-interview.ts` resumes by explicit session ID with the pinned SDK API; it prints IDs for new sessions, refuses transcript repair, and leaves pending tool work interrupted. `sdk-interview.test.ts` exercises create/resume against a local model runtime and covers per-request approval/denial, user questions, multiple turns, streamed deltas, SDK errors, missing responses, and disconnect cleanup. | No live authenticated Copilot resume was run. Broader end-to-end interrupted authoring recovery remains open. |
| P2-06 | Complete — selection boundary | Unsupported Console targets, configured SDK model overrides, SDK inventory, headless CLI generation, and retirement paths now fail explicitly; tested in `authoring.test.ts`, `console-authoring.test.ts`, and `retire.test.ts` (including rejection before retirement-skill installation) | Full parity journey support is still open under P2-03–P2-05. |
| P2-07 | In progress | Launcher typecheck and build passed; all 81 targeted tests across `authoring.test.ts`, `sdk-interview.test.ts`, and `sdk-authoring-cli.test.ts` passed, including create/resume against a local SDK runtime, alongside the 51 continuation/Console/Terminal tests recorded for v3.139. README/changelog version consistency and `git diff --check` passed. | Phase 2 remains open for broader journey-state, existing-project compatibility, end-to-end interruption/recovery, and live SDK interview evidence. |
