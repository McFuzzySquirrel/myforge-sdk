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

This plan is a roadmap, not an executable requirements source. Before
implementation, agree on the conversion scope and review the canonical
requirements in [`docs/PRD.md`](PRD.md) and [`docs/features/*.md`](features/),
using the layout described by [Canonical Features](canonical-features.md).
The draft includes a parity matrix, proposed compatibility and permission
defaults, a dependency-ordered backlog, and an explicit not-run release-evidence
template. The canonical validator currently passes; operator review and the
exact verified platform matrix remain outstanding. Do not hand-edit generated
execution manifests.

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

## Milestones

Each milestone depends on the preceding one unless noted. Checkboxes represent
future work; completing the initial proof does not check them off.

### 0. Define requirements and parity

**Working artifacts:** [PRD and parity matrix](PRD.md), [feature contracts](features/),
and [SDK release-evidence template](sdk-release-evidence.md). These are drafts,
not operator approval or proof of SDK parity. The milestone exit remains open
until the scope and recorded defaults are reviewed and the open support questions
are resolved or explicitly accepted.

- [ ] Interview the operator, inventory the actual Console and CLI workflows,
  and write a parity matrix: current path, proposed SDK path, supported
  platforms, approval boundary, evidence, and explicitly deferred behavior.
- [ ] Author and validate reviewed PRD and feature contracts, with stable task
  IDs, dependencies, expected outputs, and checks. Decide how changes to
  existing target repositories and completed runs will be handled.
- [ ] Record decisions on permissions, runtime support, model/usage behavior,
  and compatibility at the latest before their corresponding implementation.

**Exit:** reviewed requirements and a dependency-ordered backlog exist; no
unreviewed assumptions about replacing classic behavior remain.

### 1. Harden the SDK runtime boundary

- [ ] Consolidate or deliberately align client creation, Node/runtime checks,
  working-directory and environment handling across the launcher interview and
  engine adapter. Keep the bundled SDK/runtime versions compatible.
- [ ] Make startup, auth, missing runtime, unsupported platform, protocol,
  timeout, cancellation, and cleanup failures actionable and observable.
  Test late cancellation and concurrent workspaces without leaking processes.
- [ ] Apply the agreed permission policy at each entry point. Preserve
  interactive approval and the explicit opt-in autonomous behavior until a
  reviewed change specifies otherwise; never describe process isolation as a
  sandbox.

**Exit:** focused lifecycle, permission, and error tests pass with a fake client
and the existing local synthetic runtime fixture; no real credentials are
needed for routine tests.

### 2. Bring authoring workflows to parity

- [ ] Extend the launcher and Console authoring selection/configuration to
  expose SDK-backed paths deliberately, rather than only the special PRD
  terminal action. Preserve runner and model precedence and old configuration.
- [ ] Support reviewed project and feature interviews, existing-repository
  authoring, team generation, project skills, and feature-increment
  continuation as specified by the parity matrix. Maintain the interactive-only
  requirements boundary and all validation, ownership, and review gates.
- [ ] Handle streaming, questions, permission rejection, disconnect, resume
  where supported, and stage-specific model selection or explicit unsupported
  errors. Do not silently substitute the SDK default model.
- [ ] Add focused CLI and Console tests, including malformed output, denied
  permission, authoring-state invalidation, and unchanged classic runners.

**Exit:** each in-scope authoring journey produces the same validated artifacts
and review handoffs as its classic counterpart; unsupported journeys remain
clearly labeled rather than falling through silently.

### 3. Prove engine and operational parity

- [ ] Exercise SDK-backed manual and automatic selection, dependencies, strict
  phase gates, task contracts, validation, human review, retries, pause/stop,
  replay, and task/phase sessions through the normal engine.
- [ ] Verify concurrency isolation, timeout and process cleanup, session
  recovery, artifact projection, audit events, and auto-commit controls
  (including the existing default and `--no-auto-commit`).
  Check existing projects and persisted state without rewriting history or
  bypassing gates.
- [ ] Integrate model inventory and usage/cost reporting only where the SDK
  actually provides reliable evidence; otherwise retain explicit unavailable
  status. Keep secrets and sensitive prompts out of logs.
- [ ] Add regression tests for each changed behavior and compare failure and
  recovery outcomes with the existing harnesses.

**Exit:** parity-matrix engine scenarios pass, including failure paths and
recovery; no task or phase is declared complete without its normal gates.

### 4. End-to-end and platform acceptance

- [ ] Run a fresh disposable project through a live SDK interview, review,
  team/skills generation, manifest compilation, a small validated build, and
  handoff. Run an incremental feature and at least one failure/recovery and
  human-review scenario. Record commands, versions, outcomes, and known gaps
  without storing secrets or sensitive project content.
- [ ] Repeat the agreed migration/resume cases against a representative
  existing project; verify classic harnesses and defaults still work. Test the
  supported Node/OS matrix and package installation from a clean checkout.
- [ ] Run the affected launcher, execution-adapter, and engine typechecks and
  suites; keep synthetic SDK tests offline and live checks explicitly opt-in.
  Review dependency advisories and document unresolved release risks.

**Exit:** acceptance evidence covers the agreed scope and platforms, with
blockers fixed and limitations documented; no inference of parity from a
single smoke task.

### 5. Release and decide cutover

- [ ] Update the README, launcher and Console guides, SDK prerequisites,
  workflow documentation, migration/rollback instructions, and changelog.
  Describe classic history as historical and distinguish supported from
  experimental features.
- [ ] Review remaining limitations, platform coverage, cost/usage visibility,
  permissions, and compatibility. Decide explicitly whether to keep SDK
  opt-in or make it the default in this repository. Record any significant
  architectural decision in a new ADR.
- [ ] If a default change is approved, implement it separately with explicit
  override, migration and rollback guidance, and regression tests. Do not
  remove classic harnesses or change their defaults as a side effect.

**Exit:** the documented release criteria are met and the operator has approved
the release and any default change. Classic MyForge remains unaffected.

## Verification commands

From the repository root, after installing the relevant package dependencies:

```bash
npm run typecheck --prefix scripts/forge-launcher
npm test --prefix scripts/forge-launcher
npm run build --prefix scripts/forge-launcher
npm run check:version --prefix scripts/forge-launcher
npm run typecheck --prefix templates/skills/forge-execution-adapter
npm test --prefix templates/skills/forge-execution-adapter
npm run typecheck --prefix templates/skills/forge-workflow-engine
npm test --prefix templates/skills/forge-workflow-engine
```

Use focused tests while implementing each milestone; run the applicable full
package checks and live acceptance at its exit. The live checks require
authentication, may incur account usage, and must use disposable repositories.
