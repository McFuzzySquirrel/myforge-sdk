# Phase 0 — Define requirements and parity

- **Main plan:** [MyForge SDK conversion plan](../sdk-conversion-plan.md)
- **Status:** Draft requirements exist; operator review and decisions remain open.
- **Dependency:** None.

## Purpose and traceability

Turn the current draft into a reviewed, dependency-ordered requirements
baseline before implementation. This phase owns the decision boundary; it must
not silently make product, permission, platform, or cutover choices.

Sources:

- [SDK conversion roadmap, decisions, and Phase 0 exit](../sdk-conversion-plan.md)
- [Draft PRD and parity matrix](../PRD.md), especially `SDK-C-01`–`SDK-C-06`,
  `SDK-US-01`–`SDK-US-02`, and the open questions
- [Runtime contract](../features/sdk-runtime-boundary.md)
- [Authoring contract](../features/sdk-authoring-parity.md)
- [Engine contract](../features/sdk-engine-parity.md)
- [Acceptance/release contract](../features/sdk-acceptance-release.md)
- [Canonical feature-document rules](../canonical-features.md)

The PRD and feature contracts are drafts for operator review, not approved
acceptance criteria. Preserve their requirement IDs when reviewing or revising
them; record accepted changes in those sources.

## Checklist

- [ ] **P0-01** Inventory current Console and CLI authoring/execution journeys and map
  each to the classic path, proposed SDK path, owning contract, and existing
  validation/review gate.
- [ ] **P0-02** Review and approve the parity matrix: in-scope and deferred journeys,
  interactive versus unattended use, and what qualifies as equivalent output
  and handoff.
- [ ] **P0-03** Decide the permission policy. The existing proof asks per-request
  permission interactively and auto-approves tools only when the autonomous
  SDK adapter is explicitly selected; whether this remains the release policy
  requires operator review.
- [ ] **P0-04** Decide runtime and platform support claims. The current SDK paths require
  Node.js `^20.19.0 || >=22.12.0`; native platform support remains unverified.
- [ ] **P0-05** Decide how to expose model selection and usage. Current documentation
  says the interview uses the SDK default model and SDK usage is unavailable;
  do not infer model or cost support.
- [ ] **P0-06** Decide how existing repositories, saved settings, completed task IDs,
  and persisted run history are handled. The draft constraint prohibits
  silent migration or rewriting.
- [ ] **P0-07** Confirm package distribution and whether any later release should remain
  opt-in or consider a separate cutover. No publishing or default change is
  implied by this plan.
- [ ] **P0-08** Finalize canonical PRD/features, stable task IDs, dependencies, expected
  outputs, and validation commands; record approvals and unresolved accepted
  risks in the source requirements or an ADR.
- [ ] **P0-09** Run the canonical validator after review and record the exact command,
  result, and relevant report/link.

## Proposed acceptance criteria and exit gate

These are taken from the roadmap and draft requirements and require operator
review before they become binding:

1. The reviewed parity matrix identifies supported journeys, platforms,
   approval boundaries, evidence, and deferred behavior.
2. The PRD and feature contracts contain stable IDs, dependencies, expected
   outputs, and checks, and pass the canonical validator.
3. Permission, runtime/platform, model/usage, compatibility, migration, and
   distribution questions are resolved or explicitly accepted for follow-up.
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
The current conversion plan reports a passing validator, but this repository
does not yet link the invocation or output; rerun and record it after review.

## Risks and mitigations

| Risk | Mitigation |
|---|---|
| Draft defaults are mistaken for approved product policy. | Make operator approval a phase exit gate and link the accepted decisions. |
| Unsupported journeys/platforms are implied by a partial proof. | Label deferred paths and require recorded evidence before support claims. |
| Migration or cutover harms existing projects or saved state. | Resolve compatibility expectations before implementation; keep the SDK opt-in absent a separate approval. |

## Sub-agent opportunities (not started)

- A read-only workflow-inventory agent can map existing Console/CLI journeys
  and their documented gates to the draft parity matrix; it must report gaps,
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
| P0-01 | Not started | Not recorded | Inventory must reflect the approved parity scope. |
| P0-02 | Not started | Not recorded | Operator review required. |
| P0-03 | Not started | Not recorded | Permission decision must precede affected implementation. |
| P0-04 | Not started | Not recorded | Exact native support matrix is unknown. |
| P0-05 | Not started | Not recorded | No unsupported model/usage capability may be assumed. |
| P0-06 | Not started | Not recorded | No migration behavior is approved. |
| P0-07 | Not started | Not recorded | Distribution/cutover decision remains open. |
| P0-08 | Not started | Not recorded | Preserve requirement IDs and link approvals. |
| P0-09 | Prior pass reported | [Roadmap](../sdk-conversion-plan.md) | Invocation/output not recorded; rerun after review. |
