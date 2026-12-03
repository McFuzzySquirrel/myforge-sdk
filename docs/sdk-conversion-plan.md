# MyForge SDK conversion plan

**Status:** Phases 0–3 are complete. SDK authoring remains opt-in, with
unsupported choices explicit; authenticated live and platform acceptance
remain tracked in Phase 4.

## Goal and boundaries

Make this repository an SDK-first alternative to classic MyForge: an operator
can take a project from a reviewed idea through authoring, team and skill
generation, manifest compilation, execution, review, recovery, and handoff
using Copilot SDK-backed paths. The engine remains responsible for scheduling,
verification, state, and audit; the SDK is an integration boundary, not a
replacement for those guarantees.

Classic MyForge remains a separate project. Preserve the existing harnesses,
defaults, and project formats while conversion is developed and evaluated.
Changing defaults or removing compatibility is a separate, explicit decision
after the release gate below. BYOK configuration is out of scope.

This plan is the roadmap and phase-status overview, not a second requirements
source. Canonical acceptance requirements live in the
[PRD](PRD.md) and [feature contracts](features/); their implementation baseline
was operator-reviewed in Phase 0. The detailed, checkable work and execution
evidence for each phase live in the linked
[phase plans](sdk-conversion/). Do not hand-edit generated execution manifests.

The canonical validator was rerun on 2026-12-03 and passes for the reviewed
baseline; the command and outcome are recorded in
[Phase 0 evidence](sdk-conversion/phase-0-requirements-and-parity.md#execution-evidence).
The candidate test matrix is recorded; exact platform support remains
unverified until clean-install/runtime evidence is available.

## Starting point

- [ADR-082](adr/082-experimental-copilot-sdk.md) describes the opt-in proof.
  The Console has an interactive SDK PRD interview; the engine has a
  `copilot-sdk` task adapter. Existing authoring runners and harness defaults
  remain unchanged.
- A disposable live proof completed a reviewed and validated PRD interview and
  one file-writing task through the engine's output, validation, strict phase,
  and audit gates. The first generated PRD needed a dependency correction.
  This does not establish full workflow parity or production readiness.
- The SDK paths use the pinned bundled runtime and require
  Node.js `^20.19.0 || >=22.12.0` and Copilot authentication. The interview
  asks per-request permission; the autonomous adapter auto-approves tools.
  Neither is a security sandbox. No verified SDK model inventory or usage/cost
  reporting is available; SDK authoring uses the SDK default model, and
  configured per-stage model overrides fail explicitly.
  See [SDK limitations](workflow-engine.md#experimental-copilot-sdk).
- The launcher and Console offer the Copilot SDK as an explicit opt-in
  authoring runner. Idea, PRD, feature-PRD, team, and project-skill interviews
  are available through the supported CLI/Console routes. Feature-increment
  continuation validates its PRD/team prerequisites, runs team and skills
  authoring, and compiles the manifest through the Console Terminal. PRD and
  feature-PRD authoring protect existing project state and validate canonical
  outputs. The full launcher suite passes; live authenticated authoring and
  platform acceptance remain Phase 4 work. Unsupported SDK journeys do not
  fall back to a classic runner.

## Reviewed decisions and release guardrails

The operator reviewed the Phase 0 baseline on 2026-12-03. The decisions are
recorded in the [PRD](PRD.md) and
[Phase 0 evidence](sdk-conversion/phase-0-requirements-and-parity.md#operator-decisions-recorded).
They do not establish parity, platform support, or release readiness.

1. **Parity scope:** implement the reviewed draft matrix, including the
   authoring journeys, deliberate SDK selection, and engine parity through
   normal gates.
2. **Permissions:** preserve ADR-082 interactive approval and explicit
   autonomous adapter selection for unattended tool auto-approval.
3. **Runtime, models, and usage:** retain the documented Node requirement;
   test Linux x64, Linux arm64, Windows x64, macOS x64, and macOS arm64; claim
   only verified combinations; expose only verified model features and keep
   usage unavailable absent reliable evidence.
4. **Existing projects and distribution:** preserve settings, completed task
   IDs, and history without automatic migration; keep distribution within this
   source repository.
5. **Cutover:** keep SDK paths opt-in and classic defaults intact. Any default
   change remains a separate release decision requiring explicit approval.

These are operator decisions, not implementation-agent defaults. They are
recorded in the reviewed requirements; any later scope or default change
requires explicit review before the affected work starts.

## Phase map

The phases follow the roadmap dependency chain. Each phase document contains
the traceability links, task checklists, proposed exit gate, risks, validation
commands, bounded sub-agent opportunities, and an execution-evidence ledger.
Sub-agent opportunities are proposals only; no sub-agent has been started for
this planning work.

| Phase | Workstream | Depends on | Detailed plan |
|---|---|---|---|
| 0 | Define requirements and parity | None | [Phase 0](sdk-conversion/phase-0-requirements-and-parity.md) |
| 1 | Harden the SDK runtime boundary | Phase 0 | [Phase 1](sdk-conversion/phase-1-runtime-boundary.md) |
| 2 | Bring authoring workflows to parity | Phase 1 | [Phase 2](sdk-conversion/phase-2-authoring-parity.md) |
| 3 | Prove engine and operational parity | Phase 2 | [Phase 3](sdk-conversion/phase-3-engine-parity.md) |
| 4 | Run end-to-end and platform acceptance | Phase 3 | [Phase 4](sdk-conversion/phase-4-acceptance.md) |
| 5 | Prepare release and decide cutover | Phase 4 | [Phase 5](sdk-conversion/phase-5-release-and-cutover.md) |

### 4. End-to-end and platform acceptance

The detailed acceptance checklist, validation commands, risks, and evidence
links are maintained in [Phase 4](sdk-conversion/phase-4-acceptance.md). The
[Phase 4 execution guide](sdk-conversion/phase-4-execution-guide.md) documents
the runner setup, safe authentication, live scenarios, and evidence procedure.

### 5. Release and decide cutover

The release review and conditional cutover checklist are maintained in
[Phase 5](sdk-conversion/phase-5-release-and-cutover.md).

Phase 5 may produce a release that keeps SDK paths opt-in. A default change is
not implied by acceptance. If explicitly approved, cutover is a separate,
conditional follow-up within the Phase 5 plan.

## Status and evidence ownership

- This hub owns the overall roadmap, phase order, dependencies, and milestone
  exit decisions. Update its status only when the corresponding phase evidence
  supports the change.
- Each phase document owns its task checklist and evidence references. Record
  completed, failed, blocked, deferred, and not-run outcomes accurately; use
  `not recorded` when the available sources cannot establish an outcome.
- Use [SDK Release Evidence](sdk-release-evidence.md) for the detailed live
  scenario and platform matrix. The Phase 4 ledger links to it rather than
  duplicating its results.
- Evidence should link to commits, test output, reviewed requirements, or
  acceptance records. Do not place credentials or sensitive project content
  in this repository.

## Current status

| Phase | Status at plan update |
|---|---|
| 0 — Requirements and parity | Complete — reviewed requirements and canonical validation recorded. |
| 1 — Runtime boundary | Complete — focused lifecycle, permission, and runtime checks passed. |
| 2 — Authoring parity | Complete — supported opt-in journeys, existing-project safeguards, session boundaries, and regressions verified by the full launcher suite. |
| 3 — Engine parity | Complete — P3-01 through P3-08 passed synthetic SDK/engine checks. Authenticated live recovery and classic-versus-SDK service comparison were not run; broader acceptance remains in Phase 4. |
| 4 — Acceptance | In progress — reviewed scope, classic regression suites, offline package checks, dependency advisory remediation, and partial Linux arm64 synthetic runtime evidence across Node.js v20.19.0, v22.12.0, and v26.13.0 are recorded; live scenarios and remaining platforms are not run. Authenticated acceptance is blocked pending an isolated ephemeral runner and dedicated test identity; see the [execution guide](sdk-conversion/phase-4-execution-guide.md). |
| 5 — Release and cutover | Not started; no cutover decision recorded. |

The existing one-interview/one-task proof remains a starting point only. It
does not check off any conversion phase or satisfy the Phase 4 acceptance gate.
