# SDK Release Evidence

**Status:** Partial local evidence only; authenticated live acceptance is
blocked pending a safe ephemeral runner and dedicated test identity. This file
does not establish parity, platform support, or production readiness.

Complete this report only during the opt-in acceptance tasks in
[SDK Acceptance and Release](features/sdk-acceptance-release.md). Use a
disposable repository and do not include credentials, secrets, or sensitive
project content. Follow the [Phase 4 execution guide](sdk-conversion/phase-4-execution-guide.md)
for runner isolation, authentication, and scenario procedures.

## Live-run readiness

No authenticated live scenario has been run. The shared development host does
not isolate the GitHub CLI credentials from SDK tool requests or inherited
environment variables. The SDK adapter auto-approves task tools, so live work
must wait for an isolated ephemeral runner authenticated only as a disposable
test identity with no access to valuable repositories or secrets. Do not
substitute a personal account or record account identifiers in this report.

## Environment

| Item | Recorded value |
|------|----------------|
| Repository / disposable-project identifier | Disposable archive of `myforge-sdk` |
| MyForge revision | `f6da19f` |
| Node.js version | `v20.19.0`, `v22.12.0`, and `v26.13.0` |
| OS and architecture | Linux aarch64 (arm64) |
| npm version | `11.20.0` |
| Copilot SDK and bundled runtime versions | `@microsoft/copilot-sdk` 2.0.5; bundled runtime version not separately recorded |
| Authentication method (no secret values) | None; local synthetic provider with logged-in-user authentication disabled |

## Scenario Results

| Scenario | Command / procedure | Result | Evidence or limitation |
|----------|---------------------|--------|------------------------|
| Clean-install local SDK runtime (Linux arm64) | `npm ci` in launcher, execution-adapter, and workflow-engine packages; run the local synthetic SDK test from the workflow-engine package under Node.js v20.19.0, v22.12.0, and v26.13.0 | Passed on all three versions | Offline synthetic endpoint; no authenticated service or live model. The first v26.13.0 attempt preceded the execution-adapter install and failed to resolve `gray-matter`; after installing all three packages, the test passed. |
| Classic harness and default regression | `npm test --prefix scripts/forge-launcher` and `npm test --prefix templates/skills/forge-execution-adapter` | Passed locally | Launcher: 393 passed, 1 skipped; adapter: 51 passed. No live classic workflow was run. |
| Live SDK project interview and human review | Not run | Not run | Not run |
| Team and project-skill generation | Not run | Not run | Not run |
| Manifest compilation and validated build | Not run | Not run | Not run |
| Handoff | Not run | Not run | Not run |
| Incremental feature | Not run | Not run | Not run |
| Failure and recovery | Not run | Not run | Not run |
| Human-review scenario | Not run | Not run | Not run |
| Existing-project compatibility/resume (no automatic migration) | Not run | Not run | Not run |

## Platform Matrix

| Node.js | OS / architecture | Native runtime install | SDK execution | Supported claim |
|---------|-------------------|------------------------|---------------|-----------------|
| Not run | Linux x64 | Not run | Not run | None |
| v20.19.0 | Linux arm64 (aarch64) | All three package `npm ci` installs passed; the `koffi` install script was not approved or run | Local synthetic runtime passed; no live service | None — partial candidate evidence only |
| v22.12.0 | Linux arm64 (aarch64) | All three package `npm ci` installs passed; the `koffi` install script was not approved or run | Local synthetic runtime passed; no live service | None — partial candidate evidence only |
| v26.13.0 | Linux arm64 (aarch64) | All three package `npm ci` installs passed; the `koffi` install script was not approved or run | Local synthetic runtime passed; no live service | None — partial candidate evidence only |
| Not run | Windows x64 | Not run | Not run | None |
| Not run | macOS x64 | Not run | Not run | None |
| Not run | macOS arm64 | Not run | Not run | None |

## Summary and Known Gaps

Only Linux arm64 has partial offline clean-install/runtime evidence. Live
scenarios and the remaining platform matrix are not run; do not make platform
support claims. Do not mark the release gate complete until each required
scenario and the approved candidate platform matrix have recorded outcomes and
a human reviewer has made an explicit release decision.
