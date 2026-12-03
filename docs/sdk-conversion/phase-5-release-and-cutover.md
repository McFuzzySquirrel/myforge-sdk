# Phase 5 — Prepare release and decide cutover

- **Main plan:** [MyForge SDK conversion plan](../sdk-conversion-plan.md)
- **Status:** Planned; no release or cutover decision is recorded.
- **Dependency:** Phase 4 exit gate.

## Purpose and traceability

Document only behavior and platforms supported by reviewed requirements and
Phase 4 evidence. Make the release decision explicit. A release that keeps the
SDK opt-in can complete without cutover; a default change is conditional,
separate work.

Sources: [roadmap Phase 5](../sdk-conversion-plan.md),
[PRD constraints `SDK-C-01` and `SDK-C-06`](../PRD.md), and
[acceptance/release contract](../features/sdk-acceptance-release.md)
(`SDKREL-FR-03`).

Relevant documentation targets are identified by the
[documentation map](../documentation-map.md): `README.md`,
`docs/forge-launcher.md`, `docs/forge-console.md`,
`docs/workflow-engine.md`, `docs/updates.md`, and any migration/rollback
guidance required by the approved release scope.

## Checklist

- [ ] **P5-01** Review the complete Phase 4 report, open risks, platform matrix,
  permission boundary, compatibility, and model/usage limitations.
- [ ] **P5-02** Decide explicitly whether the release remains opt-in or whether a
  separate default-change proposal is approved. Record the decision and
  approver in the appropriate review/ADR record.
- [ ] **P5-03** Update README, launcher/Console/workflow guidance, prerequisites,
  limitations, and changelog to match verified support only.
- [ ] **P5-04** Add migration and rollback instructions for any approved behavior change;
  do not imply automatic migration.
- [ ] **P5-05** Add or update an ADR for a significant architectural/default decision;
  preserve historical ADRs and changelog entries.
- [ ] **P5-06** Check documentation links, commands, flags, environment variables,
  examples, package/version claims, and changelog/README consistency.
- [ ] **P5-07** If the decision is to keep opt-in, explicitly record that no default
  change or classic-harness removal is included.
- [ ] **P5-08** If cutover is approved, create and review a separate implementation task
  with an override, migration/rollback plan, and regression tests before
  changing defaults.

## Acceptance criteria and exit gate

Trace to `SDKREL-FR-03` and PRD constraints:

1. Release documentation matches reviewed evidence and the exact supported
   runtime/platform/journey scope.
2. Prerequisites, permission boundaries, limitations, and classic-path
   compatibility are clear and consistent.
3. The human release decision and any cutover approval are recorded.
4. No default, project migration, saved-setting change, completed-run rewrite,
   or classic-harness removal occurs without separate explicit approval and
   rollback guidance.
5. README version marker and top changelog section are consistent if the
   release changes the versioned changelog.

**Exit gate:** required acceptance evidence and documentation are reviewed;
the operator records release approval and explicitly decides whether to keep
the SDK opt-in or authorize a separate cutover.

## Conditional cutover

Only after explicit approval:

- [ ] **P5-C1** Implement the approved default change separately with a clear override.
- [ ] **P5-C2** Provide reviewed migration and rollback instructions; preserve existing
  project settings and completed history unless a separately approved
  migration explicitly covers them.
- [ ] **P5-C3** Add regression tests for classic paths and the override.
- [ ] **P5-C4** Re-run affected package checks and documentation consistency checks.

If cutover is not approved, mark these conditional items **deferred**, not
complete, and retain opt-in behavior.

## Validation

Use the repository's existing checks appropriate to changed documentation and
packages. For any package/version changes, run:

```bash
npm run check:version --prefix scripts/forge-launcher
```

Also verify links and examples, run `git diff --check`, and ensure the
README's `**Latest:**` value matches the top of `docs/updates.md` when a
versioned entry is added. Do not run unrelated application tests for
documentation-only edits.

## Risks and mitigations

| Risk | Mitigation |
|---|---|
| Release claims exceed tested support. | Require evidence links beside each support claim and review them before release. |
| An implicit cutover breaks existing projects or harnesses. | Require explicit approval, override, migration/rollback plan, and regressions as a separate task. |
| Historical documentation is rewritten to hide old behavior. | Preserve ADR/changelog history and document current behavior separately. |

## Sub-agent opportunities (not started)

- A read-only documentation consistency reviewer can compare proposed release
  statements with the accepted PRD and Phase 4 evidence, returning exact
  mismatches and links.
- If cutover is proposed, a bounded migration/rollback reviewer can challenge
  its compatibility assumptions. It cannot approve the release or decide the
  product default.

## Execution evidence

| Checklist item | Outcome | Evidence | Limitation / open issue |
|---|---|---|---|
| P5-01 | Not started | Not recorded | Depends on reviewed Phase 4 evidence. |
| P5-02 | Not recorded | Not recorded | Human release decision required. |
| P5-03 | Not started | Not recorded | Claims must match verified scope only. |
| P5-04 | Not started | Not recorded | Only required for approved behavior changes. |
| P5-05 | Not started | Not recorded | Add ADR only for a significant decision. |
| P5-06 | Not run | Not recorded | Perform after docs are updated. |
| P5-07 | Not recorded | Not recorded | Depends on explicit decision to retain opt-in. |
| P5-08 | Deferred pending explicit approval | Not recorded | No cutover is implied by release acceptance. |
| P5-C1 | Deferred pending explicit approval | Not recorded | Conditional work. |
| P5-C2 | Deferred pending explicit approval | Not recorded | Conditional work. |
| P5-C3 | Deferred pending explicit approval | Not recorded | Conditional work. |
| P5-C4 | Deferred pending explicit approval | Not recorded | Conditional work. |
