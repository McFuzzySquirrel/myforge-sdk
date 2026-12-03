import assert from "node:assert/strict";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { createServer } from "node:http";
import test from "node:test";
import type { CreateSessionOptions } from "@microsoft/copilot-sdk";
import type { AgentDescriptor, ManifestTask } from "../types.ts";
import { prepareTaskRequest } from "../request.ts";
import { tempDir } from "../test-support.ts";
import { CopilotSdkAdapter } from "./copilot-sdk-adapter.ts";
import { sdkRuntimeEnvironment, UnsupportedSdkRuntimeError } from "../sdk-runtime-env.ts";
import { runEngine } from "../engine.ts";
import type { ExecutionManifest } from "../types.ts";

type Factory = NonNullable<ConstructorParameters<typeof CopilotSdkAdapter>[0]>;

function fixture(t: import("node:test").TestContext) {
  const root = tempDir(t, "forge-sdk-");
  mkdirSync(join(root, ".github", "skills"), { recursive: true });
  const agent: AgentDescriptor = {
    name: "writer", path: ".github/agents/writer.md", description: "", expertise: [],
    collaboration: [], constraints: [], rawBody: "Writer persona",
  };
  const task: ManifestTask = {
    id: "T1", title: "Write output", description: "Write the output", dependencies: [],
    expectedOutputs: ["result.txt"], validationCommands: [], approvalRequired: false, sourceLines: [],
  };
  return { root, request: prepareTaskRequest({ agent, task, repoRoot: root, timeoutMs: 2000 }) };
}

function fake(root: string, options: {
  hang?: boolean;
  delayStart?: number;
  delaySession?: number;
  onCreateStarted?: () => void;
  startError?: Error;
  sessionError?: string;
  stopErrors?: Error[];
} = {}) {
  const calls: string[] = [];
  let config: Record<string, unknown> | undefined;
  let prompt = "";
  let releaseHang: (() => void) | undefined;
  const approveAll: NonNullable<CreateSessionOptions["permissions"]>["onRequest"] = () => ({ kind: "approve-once" });
  const session = {
    sessionId: "session-1",
    on: (_event: string, handler: (event: { data: { message: string } }) => void) => {
      if (options.sessionError) handler({ data: { message: options.sessionError } });
      return () => {};
    },
    abort: async () => { calls.push("abort"); releaseHang?.(); },
    sendAndWait: async (value: { prompt: string }) => {
      prompt = value.prompt;
      if (options.hang) return new Promise((_, reject) => {
        releaseHang = () => reject(new Error("aborted"));
      });
      writeFileSync(join(root, "result.txt"), "done");
      return { data: { content: "Task completed" } };
    },
  };
  const client = {
    start: async () => {
      calls.push("start");
      if (options.delayStart) {
        await new Promise((resolve) => setTimeout(resolve, options.delayStart));
        calls.push("start-complete");
      }
      if (options.startError) throw options.startError;
    },
    stop: async () => { calls.push("stop"); return options.stopErrors ?? []; },
    forceStop: async () => { calls.push("forceStop"); },
    createSession: async (value: Record<string, unknown>) => {
      calls.push("create");
      options.onCreateStarted?.();
      if (options.delaySession) await new Promise((resolve) => setTimeout(resolve, options.delaySession));
      config = value;
      return session;
    },
    resumeSession: async (id: string, value: Record<string, unknown>) => { calls.push(`resume:${id}`); config = value; return session; },
  };
  const factory: Factory = async () => ({ client, approveAll }) as unknown as Awaited<ReturnType<Factory>>;
  return { factory, calls, config: () => config, prompt: () => prompt, approveAll };
}

test("SDK transport failures are retryable and release the runtime", async (t) => {
  const { root, request } = fixture(t);
  const sdk = fake(root);
  const factory: Factory = async (repoRoot) => {
    const built = await sdk.factory(repoRoot);
    return {
      ...built,
      client: {
        ...built.client,
        createSession: async (...args) => {
          const session = await built.client.createSession(...args);
          session.sendAndWait = async () => { throw new Error("model unavailable"); };
          return session;
        },
      },
    };
  };
  const result = await new CopilotSdkAdapter(factory).invoke(request);
  assert.equal(result.success, false);
  assert.equal(result.failureKind, "retryable");
  assert.match(result.errorMessage!, /model unavailable/);
  assert.deepEqual(sdk.calls, ["start", "create", "stop"]);
});

test("SDK startup failures remain visible and release the runtime", async (t) => {
  const { root, request } = fixture(t);
  const sdk = fake(root, { startError: new Error("Copilot authentication required") });
  const result = await new CopilotSdkAdapter(sdk.factory).invoke(request);

  assert.equal(result.success, false);
  assert.match(result.errorMessage!, /Copilot authentication required/);
  assert.deepEqual(sdk.calls, ["start", "stop"]);
});

test("SDK runtime creation failures remain visible", async (t) => {
  const { request } = fixture(t);
  const result = await new CopilotSdkAdapter(async () => {
    throw new Error("Native SDK runtime is unavailable");
  }).invoke(request);

  assert.equal(result.success, false);
  assert.match(result.errorMessage!, /Native SDK runtime is unavailable/);
});

test("SDK configuration failures are observable and do not start a client", async (t) => {
  const { request } = fixture(t);
  const result = await new CopilotSdkAdapter(async () => {
    throw new UnsupportedSdkRuntimeError("Unsupported Node.js runtime");
  }).invoke(request);

  assert.equal(result.success, false);
  assert.equal(result.failureKind, "configuration");
  assert.match(result.errorMessage!, /Unsupported Node.js runtime/);
});

test("SDK session protocol errors cannot produce a successful task result", async (t) => {
  const { root, request } = fixture(t);
  const sdk = fake(root, { sessionError: "SDK protocol rejected the session" });
  const result = await new CopilotSdkAdapter(sdk.factory).invoke(request);

  assert.equal(result.success, false);
  assert.equal(result.outputFiles.length, 0);
  assert.match(result.errorMessage!, /SDK protocol rejected the session/);
});

test("SDK cleanup failures are visible and force-stop the runtime", async (t) => {
  const { root, request } = fixture(t);
  const sdk = fake(root, { stopErrors: [new Error("runtime did not stop cleanly")] });
  const result = await new CopilotSdkAdapter(sdk.factory).invoke(request);

  assert.equal(result.success, false);
  assert.match(result.errorMessage!, /runtime did not stop cleanly/);
  assert.deepEqual(sdk.calls, ["start", "create", "stop", "forceStop"]);
});

test("SDK adapter passes the task workspace and persona and returns output for engine gates", async (t) => {
  const { root, request } = fixture(t);
  const sdk = fake(root);
  const result = await new CopilotSdkAdapter(sdk.factory).invoke(request);
  assert.equal(result.success, true);
  assert.equal(result.sessionId, "session-1");
  assert.deepEqual(result.outputFiles, ["result.txt"]);
  assert.equal(result.stdout, "Task completed");
  assert.equal(sdk.config()?.workingDirectory, root);
  assert.deepEqual((sdk.config()?.skills as { directories: string[] }).directories, [join(root, ".github", "skills")]);
  const permissions = sdk.config()?.permissions;
  assert.ok(permissions && typeof permissions === "object" && "onRequest" in permissions);
  assert.equal(permissions.onRequest, sdk.approveAll);
  assert.match(sdk.prompt(), /execution file/);
  assert.match(readFileSync(join(root, "docs/artifacts/T1.md"), "utf8"), /Writer persona/);
  assert.deepEqual(sdk.calls, ["start", "create", "stop"]);
});

test("SDK adapter resumes phase sessions and stops an interrupted task", async (t) => {
  const { root, request } = fixture(t);
  const sdk = fake(root, { hang: true });
  const result = await new CopilotSdkAdapter(sdk.factory).invoke({
    ...request, sessionId: "prior", budget: { timeoutMs: 25 },
  });
  assert.equal(result.success, false);
  assert.equal(result.failureKind, "timeout");
  assert.deepEqual(sdk.calls, ["start", "resume:prior", "abort", "stop"]);
});

test("SDK adapter waits for delayed startup before stopping after cancellation", async (t) => {
  const { root, request } = fixture(t);
  const sdk = fake(root, { delayStart: 25 });
  const controller = new AbortController();
  const pending = new CopilotSdkAdapter(sdk.factory).invoke({ ...request, signal: controller.signal });

  await new Promise((resolve) => setTimeout(resolve, 5));
  controller.abort();
  const result = await pending;

  assert.equal(result.success, false);
  assert.equal(result.failureKind, "cancelled");
  assert.deepEqual(sdk.calls, ["start", "start-complete", "stop"]);
});

test("SDK adapter waits for delayed session creation before stopping after cancellation", async (t) => {
  const { root, request } = fixture(t);
  let onCreateStarted: (() => void) | undefined;
  const creationStarted = new Promise<void>((resolve) => { onCreateStarted = resolve; });
  const sdk = fake(root, { delaySession: 25, onCreateStarted: () => onCreateStarted?.() });
  const controller = new AbortController();
  const pending = new CopilotSdkAdapter(sdk.factory).invoke({ ...request, signal: controller.signal });

  await creationStarted;
  controller.abort();
  const result = await pending;

  assert.equal(result.success, false);
  assert.equal(result.failureKind, "cancelled");
  assert.deepEqual(sdk.calls, ["start", "create", "stop"]);
});

test("SDK adapter does not start a runtime after cancellation during client creation", async (t) => {
  const { root, request } = fixture(t);
  const sdk = fake(root);
  const controller = new AbortController();
  const factory: Factory = async (repo) => {
    await new Promise((resolve) => setTimeout(resolve, 25));
    return sdk.factory(repo);
  };
  const pending = new CopilotSdkAdapter(factory).invoke({ ...request, signal: controller.signal });
  controller.abort();
  const result = await pending;
  assert.equal(result.failureKind, "cancelled");
  await new Promise((resolve) => setTimeout(resolve, 50));
  assert.deepEqual(sdk.calls, ["stop"]);
});

test("concurrent SDK tasks use their own workspaces", async (t) => {
  const first = fixture(t);
  const second = fixture(t);
  const firstSdk = fake(first.root);
  const secondSdk = fake(second.root);
  const factory: Factory = (repoRoot) => (repoRoot === first.root ? firstSdk : secondSdk).factory(repoRoot);
  const adapter = new CopilotSdkAdapter(factory);
  const results = await Promise.all([adapter.invoke(first.request), adapter.invoke(second.request)]);
  assert.ok(results.every((result) => result.success));
  assert.equal(firstSdk.config()?.workingDirectory, first.root);
  assert.equal(secondSdk.config()?.workingDirectory, second.root);
  assert.equal(readFileSync(join(first.root, "result.txt"), "utf8"), "done");
  assert.equal(readFileSync(join(second.root, "result.txt"), "utf8"), "done");
});

test("SDK adapter executes a file-writing task with a local synthetic model", {
  skip: !((Number(process.versions.node.split(".")[0]) === 20 && Number(process.versions.node.split(".")[1]) >= 19)
    || (Number(process.versions.node.split(".")[0]) === 22 && Number(process.versions.node.split(".")[1]) >= 12)
    || Number(process.versions.node.split(".")[0]) > 22),
}, async (t) => {
  const { root, request } = fixture(t);
  let requests = 0;
  const server = createServer((incoming, response) => {
    let body = "";
    incoming.on("data", (chunk: Buffer) => { body += chunk.toString(); });
    incoming.on("end", () => {
      const { stream } = JSON.parse(body) as { stream?: boolean };
      requests++;
      const first = requests % 2 === 1;
      const output = requests <= 2 ? "result.txt" : requests <= 4 ? "result2.txt" : "result3.txt";
      const toolCall = {
        id: "fixture-call", type: "function",
        function: { name: "create", arguments: JSON.stringify({ path: join(root, output), file_text: "verified" }) },
      };
      const content = 'Created result.\n```forge-result\n{"summary":"Created result.","unresolved":[]}\n```';
      if (stream) {
        response.writeHead(200, { "content-type": "text/event-stream" });
        response.write(`data: ${JSON.stringify({ id: "fixture", object: "chat.completion.chunk", created: 1, model: "test", choices: [{ index: 0, delta: first ? { role: "assistant", tool_calls: [{ index: 0, ...toolCall }] } : { role: "assistant", content }, finish_reason: null }] })}\n\n`);
        response.end(`data: ${JSON.stringify({ id: "fixture", object: "chat.completion.chunk", created: 1, model: "test", choices: [{ index: 0, delta: {}, finish_reason: first ? "tool_calls" : "stop" }] })}\n\ndata: [DONE]\n\n`);
      } else {
        response.writeHead(200, { "content-type": "application/json" });
        response.end(JSON.stringify({ id: "fixture", object: "chat.completion", created: 1, model: "test", choices: [{ index: 0, message: first ? { role: "assistant", content: null, tool_calls: [toolCall] } : { role: "assistant", content }, finish_reason: first ? "tool_calls" : "stop" }] }));
      }
    });
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  t.after(() => new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve())));
  const address = server.address();
  assert.ok(address && typeof address !== "string");
  const sdk = await import("@microsoft/copilot-sdk");
  const factory: Factory = async (repoRoot) => {
    const client = new sdk.CopilotClient({
      mode: "coding-agent",
      github: { useLoggedInUser: false },
      runtime: sdk.RuntimeConnection.forSpawnedStdio({
        workingDirectory: repoRoot,
        baseDirectory: join(root, ".copilot-test"),
        env: sdkRuntimeEnvironment(repoRoot),
      }),
    });
    const inference = {
      defaultProvider: "local",
      providers: [{ name: "local", type: "openai" as const, baseUrl: `http://127.0.0.1:${address.port}/v1`, apiKey: "fixture" }],
    };
    return {
      approveAll: sdk.approveAll,
      client: {
        start: () => client.start(),
        stop: () => client.stop(),
        forceStop: () => client.forceStop(),
        createSession: (config) => client.createSession({ ...config, model: "test", github: { capi: { enabled: false } }, inference }),
        resumeSession: (id, config) => client.resumeSession(id, { ...config, model: "test", github: { capi: { enabled: false } }, inference }),
      },
    };
  };
  const result = await new CopilotSdkAdapter(factory).invoke({ ...request, budget: { timeoutMs: 30_000 } });
  assert.equal(result.success, true, result.errorMessage);
  assert.ok(requests >= 2);
  assert.equal(readFileSync(join(root, "result.txt"), "utf8"), "verified");
  assert.deepEqual(result.outputFiles, ["result.txt"]);
  assert.ok(result.sessionId);
  const resumed = await new CopilotSdkAdapter(factory).invoke({
    ...request, task: { ...request.task, id: "T2", expectedOutputs: ["result2.txt"] },
    sessionId: result.sessionId, budget: { timeoutMs: 30_000 },
  });
  assert.equal(resumed.success, true, resumed.errorMessage);
  assert.equal(resumed.sessionId, result.sessionId);
  assert.equal(readFileSync(join(root, "result2.txt"), "utf8"), "verified");

  mkdirSync(join(root, ".github", "agents"), { recursive: true });
  mkdirSync(join(root, "docs", "features"), { recursive: true });
  writeFileSync(join(root, ".github", "agents", "writer.md"), "---\nname: writer\ndescription: Writes results.\n---\nWrite the requested result.\n");
  writeFileSync(join(root, "docs", "PRD.md"), "# Synthetic project\n## 14. Features\n| # | Feature | File | Dependencies |\n| 1 | Test | features/test.md | None |\n");
  writeFileSync(join(root, "docs", "features", "test.md"), "# Feature: Test\n\n## Phase 1: Test\n- Task T3: Write result\n");
  const task: ManifestTask = {
    id: "T3", title: "Write result", description: "Create result3.txt", ownerAgent: "writer",
    dependencies: [], expectedOutputs: ["result3.txt"],
    validationCommands: [`node -e "require('fs').accessSync('result3.txt')"`],
    approvalRequired: false, sourceLines: [],
    contract: { version: 1, kind: "implementation", requirements: ["Write result"], acceptanceCriteria: ["Result exists"], constraints: [], references: ["docs/PRD.md"] },
  };
  const manifest: ExecutionManifest = {
    version: "1.0", sourceLayout: "features", generatedAt: new Date().toISOString(),
    repoRoot: root, harnessRoot: ".github", prdPath: join(root, "docs", "PRD.md"),
    progressPath: join(root, "docs", "PROGRESS.md"), auditPath: join(root, "docs", "EXECUTION-AUDIT.jsonl"),
    validationCommands: [], approvalGates: { preflight: false, betweenPhases: false },
    phases: [{ id: "1", title: "Test", description: "", ownerAgents: ["writer"], dependencies: [], approvalRequired: false, tasks: [task] }],
    warnings: [],
  };
  const manifestPath = join(root, "docs", "EXECUTION-MANIFEST.json");
  writeFileSync(manifestPath, JSON.stringify(manifest));
  const state = await runEngine({
    repoRoot: root, manifestPath, statePath: join(root, "docs", "WORKFLOW-STATE.json"),
    progressPath: manifest.progressPath, auditPath: manifest.auditPath,
    artifactsPath: join(root, "docs", "artifacts"), controlPath: join(root, "docs", "engine-control.json"),
    pidPath: join(root, "docs", "engine.pid"), harness: new CopilotSdkAdapter(factory),
    maxRetries: 0, retryDelayMs: 0, heartbeatMs: 0, maxConcurrency: 1, sessionScope: "task",
    taskTimeoutMs: 30_000, allowNoop: false, runValidation: true, logHarnessActivity: false,
    autoCommit: false, pauseRequested: false,
  });
  assert.equal(state.tasks.T3?.status, "complete");
  assert.equal(readFileSync(join(root, "result3.txt"), "utf8"), "verified");
  assert.ok(requests >= 6);
});
