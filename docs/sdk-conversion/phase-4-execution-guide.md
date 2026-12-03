# Phase 4 execution guide

- **Roadmap:** [MyForge SDK conversion plan](../sdk-conversion-plan.md)
- **Phase checklist:** [Phase 4 acceptance](phase-4-acceptance.md)
- **Requirements:** [SDK Acceptance and Release](../features/sdk-acceptance-release.md)
- **Evidence:** [SDK Release Evidence](../sdk-release-evidence.md)

This is an operator procedure, not acceptance evidence or a support declaration.
Record observed outcomes only in the evidence report. Phase 4 remains in progress
until its exit gate is met and a human release review is recorded.

## 1. Live-run safety gate

Do not authenticate on a shared workstation or runner. The SDK execution adapter
uses the SDK's `approveAll` handler for task tool requests, and
[`sdkRuntimeEnvironment`](../../scripts/forge-launcher/scripts/sdk-runtime-env.ts)
passes the inherited process environment to the spawned runtime (removing only
`COPILOT_CLI_PATH`). In addition, `engine-run` runs `npm install` in the
bootstrapped execution-adapter and workflow-engine packages before starting the
engine. Treat the live run as arbitrary code execution with access to the
authenticated runner user and its files.

Before any live authentication, all of these conditions must hold:

- Use a one-shot VM or equivalently isolated ephemeral runner. It must not share
  the host filesystem, home directory, SSH agent, browser profile, credential
  store, container socket, or cloud metadata credentials. A container that
  mounts those resources is not isolation.
- Use a dedicated test GitHub identity with the Copilot entitlement needed for
  the test. Give it access only to the disposable test repository; it must have
  no access to personal, production, or unrelated organization repositories,
  secrets, or administrative roles. Assume the run can read and disclose its
  GitHub credential.
- Restrict network egress to the endpoints required by the reviewed GitHub,
  Copilot, and package-install workflows. Derive the allowlist from the current
  vendor documentation; do not guess endpoints. Do not put unrelated API keys
  or credentials on the runner.
- Pin the MyForge checkout to the exact reviewed commit and inspect its
  dependency manifests and lockfiles before authentication. Generated project
  content is also untrusted input.
- Have an operator present to review the project, tool effects, and evidence.
  Keep the test data synthetic and the repository disposable.

The GitHub CLI's current `gh auth login --help` states that its minimum token
scopes include `repo`, `read:org`, and `gist`, and that it can fall back to a
plain-text token file if no credential store is available. These facts make a
personal account or a normal developer token unsuitable. Use a disposable
identity with no valuable data or permissions; do not try to make a personal
token safe by hiding it in an environment variable or an ad-hoc broker.

**Stop here** if the runner or dedicated identity is unavailable. Leave live
scenarios not run and Phase 4 blocked; do not use personal credentials as a
substitute.

## 2. Prepare the runner before login

1. Provision the ephemeral runner, verify the isolation and network policy, and
   start with a clean user profile. Ensure the OS credential store is available
   before using GitHub CLI. If `gh auth login` falls back to plaintext storage,
   stop and fix the runner.
2. Clone or fetch the reviewed MyForge commit while unauthenticated, then record
   its full commit ID. Do not copy the existing developer worktree or its
   credentials into the runner.
3. Install and build the local packages before login, so dependency resolution
   and build issues are found without a live credential:

   ```bash
   npm ci --prefix scripts/forge-launcher
   npm run build --prefix scripts/forge-launcher
   npm ci --prefix templates/skills/forge-execution-adapter
   npm ci --prefix templates/skills/forge-workflow-engine
   ```

   Review package lifecycle scripts before approving them. In particular, do
   not treat an install that skipped a native install script as proof of native
   runtime support.
4. Create an empty, disposable target directory outside the MyForge checkout.
   Bootstrap it with the reviewed launcher. The target directory must exist
   first:

   ```bash
   export MYFORGE=/path/to/reviewed/myforge-sdk
   export TEST_ROOT=/path/to/ephemeral/phase4
   export PROJECT="$TEST_ROOT/fresh-project"
   mkdir -p "$PROJECT"

   forge() {
     node "$MYFORGE/scripts/forge-launcher/dist/cli.js" "$@"
   }

   forge bootstrap "$PROJECT" --harness agents --init-git
   forge --help
   ```

   Use literal ephemeral paths for the runner you're operating; do not reuse a
   real project or mount a host home directory into this environment.
5. Before login, ensure no token-bearing environment variables or unrelated
   secrets are present. This check reports only whether one of the listed
   variable names exists, not its value:

   ```bash
   if env | cut -d= -f1 | grep -Eq '^(GH_TOKEN|GH_ENTERPRISE_TOKEN|GITHUB_TOKEN|COPILOT_GITHUB_TOKEN|COPILOT_TOKEN|ACTIONS_RUNTIME_TOKEN)$'; then
     echo "Remove token-bearing environment variables before continuing." >&2
     exit 1
   fi
   ```

## 3. Authenticate only the disposable identity

Use the browser-based flow inside the isolated runner. The browser must sign in
as the dedicated test identity, not an already logged-in personal account:

```bash
gh auth login --hostname github.com --web
gh auth status --hostname github.com
gh api user --jq '.login'
```

Check the account locally, but do not save or paste the login name, raw status
output, token, or browser/device code into the evidence report. Never use
`gh auth status --show-token`, `gh auth token`, `--with-token`, or
`--insecure-storage` during this procedure. Do not export GitHub credentials as
environment variables. The verification commands confirm identity/auth state;
they do not make the SDK runtime a security boundary.

## 4. Run the approved live scenarios

Use the scenario definitions and representative cases approved in
[Phase 0](phase-0-requirements-and-parity.md). Keep all changes and outputs
inside the disposable project. `engine-run` invokes `npm install` for the
bootstrapped adapter and engine before starting; inspect their manifests and
lockfiles before each authenticated run or resume. Keep harness activity
logging off because it may capture project content.

### Fresh-project journey

Run the reviewed interview and artifact stages, stopping for the normal human
review before derivation or execution:

```bash
forge sdk-idea --repo "$PROJECT"
forge sdk-prd --repo "$PROJECT"
# Review and approve the authored requirements before continuing.
forge sdk-team --repo "$PROJECT"
forge sdk-skills --repo "$PROJECT"
forge compile-manifest --repo "$PROJECT"
forge engine-run --repo "$PROJECT" --harness copilot-sdk --yes --no-auto-commit --run-validation --no-log-harness-activity
```

Use the exact phase-approved prompt and runtime decisions; do not infer model,
usage, or platform support from a successful response. Confirm the validated
build, task gates, audit state, and final handoff in the disposable project.

### Incremental feature

Author a small, testable feature that is part of the approved Phase 0 scenario.
Review its requirements before generating the updated team/skills and manifest:

```bash
forge sdk-feature-prd --repo "$PROJECT" --prompt "Describe the approved small feature here"
# Review and approve the feature requirements.
forge sdk-feature-increment-continue --repo "$PROJECT"
forge engine-run --repo "$PROJECT" --harness copilot-sdk --yes --no-auto-commit --run-validation --no-log-harness-activity
```

The continuation command performs SDK team/skill generation and compiles the
manifest. Verify the feature uses the expected normal validation and review
gates.

### Failure, recovery, and human review

Use a fixture with a deterministic, reversible failure; do not introduce a
failure against external services or valuable data. Record the failed outcome,
correct only the fixture cause, and re-run the same `engine-run` command to
exercise recovery. Verify previously completed task IDs and outputs are
preserved, and that retries, audit entries, and final state accurately describe
the attempts.

Include a task with a real human-review contract. Confirm the engine pauses at
the review gate, that the reviewer can inspect the evidence and record an
approval or rejection, and that execution proceeds only according to that
record. SDK tool auto-approval is not human-review approval.

### Existing-project compatibility and resume

Use a separate sanitized copy of a representative project, not the fresh
project or any customer repository. Seed and record the saved authoring
settings, completed task IDs, and history before the run. Exercise only the
reviewed resume/compatibility path, then compare those values afterward. Do not
perform or imply automatic migration. For example, set
`COMPAT_PROJECT="$TEST_ROOT/compatibility-project"` to the path of that
sanitized copy, then use it consistently for the compatibility and engine
resume checks:

```bash
forge engine-run --repo "$COMPAT_PROJECT" --harness copilot-sdk --yes --no-auto-commit --run-validation --no-log-harness-activity
```

If testing an interrupted SDK authoring session, resume it explicitly with its
recorded session ID:

```bash
forge sdk-resume --session-id "<recorded-test-session-id>" --repo "$COMPAT_PROJECT"
```

The session ID is test data, not a credential; do not include unrelated
session logs or prompt content in the release evidence.

## 5. Run clean-install and platform checks

Use a fresh runner and clean checkout for each approved OS/architecture
combination: Linux x64, Linux arm64, Windows x64, macOS x64, and macOS arm64.
Select exact Node.js versions for each combination, including the approved
lower-bound versions `20.19.0` and `22.12.0` and any additional versions in the
reviewed matrix. A passing result at one version does not prove the entire
`^20.19.0` or `>=22.12.0` range; record each exact version per row. Run clean
package installs for the launcher, execution adapter, and workflow engine,
then the relevant typechecks, tests, and local SDK runtime scenario. The local
synthetic scenario is not authenticated live acceptance.

Review native install scripts before approval and approve only the specific
reviewed script needed for that matrix run. If a script is not approved or the
native runtime does not execute, record native-runtime execution as not run;
do not make a support claim for that combination. The current Linux arm64
record is partial: the `koffi` install script was not approved, and only the
local synthetic runtime was exercised.

Run the repository's offline package checks from the MyForge checkout:

```bash
npm run typecheck --prefix scripts/forge-launcher
npm test --prefix scripts/forge-launcher
npm run build --prefix scripts/forge-launcher
npm run typecheck --prefix templates/skills/forge-execution-adapter
npm test --prefix templates/skills/forge-execution-adapter
npm run typecheck --prefix templates/skills/forge-workflow-engine
npm test --prefix templates/skills/forge-workflow-engine
```

## 6. Record, review, and clean up

Update [SDK Release Evidence](../sdk-release-evidence.md) with the MyForge
commit, package/SDK versions, Node.js version, OS/architecture, install-script
outcome, scenario commands, pass/fail/blocked/not-run result, and sanitized
evidence reference. Record the authentication method and that the identity was
disposable; do not record its login name, token, device code, prompts, raw model
transcripts, private repository URL, or sensitive project content.

Before publishing evidence, inspect the diff and attachments for secrets and
private identifiers. Keep passing, failed, blocked, skipped, and not-run cases
distinct. Update the checklist in [Phase 4](phase-4-acceptance.md) only when
evidence supports the outcome; update the roadmap status only at the phase exit
gate. Never mark an untested OS/architecture/Node/native-runtime combination
as supported.

After evidence has been safely retained, revoke the dedicated identity's
authorization from GitHub and destroy the ephemeral runner and disposable
repositories. `gh auth logout` removes local CLI configuration but does not
invalidate the token; perform the provider-side revocation before treating
cleanup as complete.
