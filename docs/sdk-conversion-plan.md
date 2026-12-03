# MyForge SDK conversion plan

**Status:** Requirements drafted for review; implementation has not started
beyond the existing proof.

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
[PRD](PRD.md) and [feature contracts](features/), which remain drafts until
operator review. The detailed, checkable work and execution evidence for each
phase live in the linked
[phase plans](sdk-conversion/). Do not hand-edit generated execution manifests.

The canonical validator is reported as passing in the current draft; the
invocation and result artifact are not recorded here. Operator review and the
exact verified platform matrix remain outstanding.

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
  Neither is a security sandbox. SDK usage is currently reported unavailable;
  the interview uses the SDK default model rather than per-stage model choice.
  See [SDK limitations](workflow-engine.md#experimental-copilot-sdk).
- Authoring runner choices currently cover Copilot CLI, OpenCode, and Claude,
  not the SDK (`scripts/forge-launcher/scripts/authoring-config.ts`). The SDK
  interview is a dedicated Console terminal path, not a general replacement
  for other authoring stages.

## Decisions before implementation

Record the answers in reviewed requirements or an ADR before the affected
milestone; do not silently change behavior to resolve them:

1. **Parity scope:** which classic user journeys and harness/platform
   combinations must the SDK alternative support for its first release?
2. **Permissions:** what consent and policy are appropriate for interactive
   and unattended tool requests? The existing unattended opt-in auto-approves
   requests; changing that policy requires an explicit migration decision.
3. **Models and usage:** which model-selection and usage capabilities are
   available from the pinned SDK/runtime, and how should unsupported values be
   exposed without inventing costs or silently switching models?
4. **Distribution and cutover:** which Node and native platforms are supported,
   how will the package be distributed, and when, if ever, should the SDK
   become the default? Existing projects and settings must not be silently
   migrated.

These are operator decisions, not implementation-agent defaults. Phase 0 records
the answers in reviewed requirements or an ADR before the affected phase starts.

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
| 0 — Requirements and parity | Drafts exist; operator review and open decisions remain outstanding. |
| 1 — Runtime boundary | Not started beyond the existing proof. |
| 2 — Authoring parity | Not started beyond the existing proof. |
| 3 — Engine parity | Not started beyond the existing proof. |
| 4 — Acceptance | Broader release evidence is not run. |
| 5 — Release and cutover | Not started; no cutover decision recorded. |

The existing one-interview/one-task proof remains a starting point only. It
does not check off any conversion phase or satisfy the Phase 4 acceptance gate.
