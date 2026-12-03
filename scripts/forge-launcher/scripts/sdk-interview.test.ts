import assert from "node:assert/strict";
import test from "node:test";
import { createServer } from "node:http";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { CopilotClient, CreateSessionOptions, ResumeSessionOptions } from "@microsoft/copilot-sdk";
import {
  runSdkFeaturePrdInterview,
  runSdkIdeaInterview,
  runSdkPrdInterview,
  runSdkResumeInterview,
} from "./console/sdk-interview.ts";
import { sdkRuntimeEnvironment } from "./sdk-runtime-env.ts";

test("SDK interview handles approval, questions and multiple conversation turns", async () => {
  const answers = ["y", "2", "use TypeScript", "/exit"];
  const output: string[] = [];
  const prompts: string[] = [];
  let config: CreateSessionOptions | undefined;
  let disconnected = false;
  const session = {
    on: () => () => {},
    disconnect: async () => { disconnected = true; },
    sendAndWait: async ({ prompt }: { prompt: string }) => {
      prompts.push(prompt);
      if (prompts.length === 1) {
        assert.ok(config?.permissions?.onRequest);
        assert.ok(config.interaction?.onUserInputRequest);
        const approved = await config.permissions.onRequest(
          { kind: "shell", commands: ["pwd"] } as never, { sessionId: "s" },
        );
        assert.deepEqual(approved, { kind: "approve-once", approvedInteractively: true });
        const answer = await config.interaction.onUserInputRequest(
          { question: "Which?", choices: ["A", "B"], allowFreeform: false }, { sessionId: "s" },
        );
        assert.deepEqual(answer, { answer: "B", wasFreeform: false });
      }
      return { data: { content: "Question from assistant" } };
    },
  };
  const client = {
    createSession: async (value: CreateSessionOptions) => { config = value; return session; },
  } as unknown as Pick<CopilotClient, "createSession">;
  await runSdkPrdInterview(client, "/project", ["/project/.github/skills"], {
    ask: async () => answers.shift() ?? "",
    write: (text) => output.push(text),
  });
  assert.equal(config?.workingDirectory, "/project");
  assert.match(prompts[0]!, /forge-build-prd/);
  assert.equal(prompts[1], "use TypeScript");
  assert.ok(output.some((text) => text.includes("Question from assistant")));
  assert.equal(disconnected, true);
});

test("SDK interview streams assistant deltas without duplicating the completed response", async () => {
  const output: string[] = [];
  const handlers = new Map<string, (event: never) => void>();
  let disconnected = false;
  const client = {
    createSession: async () => ({
      on: (name: string, handler: (event: never) => void) => {
        handlers.set(name, handler);
        return () => {};
      },
      disconnect: async () => { disconnected = true; },
      sendAndWait: async () => {
        handlers.get("assistant.message_delta")?.({ data: { deltaContent: "streamed response" } } as never);
        return { data: { content: "complete response" } };
      },
    }),
  } as unknown as Pick<CopilotClient, "createSession">;

  await runSdkPrdInterview(client, "/project", [], {
    ask: async () => "/exit",
    write: (text) => output.push(text),
  });

  assert.ok(output.includes("streamed response"));
  assert.ok(!output.includes("complete response"));
  assert.equal(disconnected, true);
});

test("SDK interview fails on session errors or missing assistant responses", async (t) => {
  for (const failure of ["session error", "missing response"] as const) {
    await t.test(failure, async () => {
      const handlers = new Map<string, (event: never) => void>();
      let disconnected = false;
      const client = {
        createSession: async () => ({
          on: (name: string, handler: (event: never) => void) => {
            handlers.set(name, handler);
            return () => {};
          },
          disconnect: async () => { disconnected = true; },
          sendAndWait: async () => {
            if (failure === "session error") {
              handlers.get("session.error")?.({ data: { message: "runtime failed" } } as never);
              return { data: { content: "must not report success" } };
            }
            return undefined;
          },
        }),
      } as unknown as Pick<CopilotClient, "createSession">;

      await assert.rejects(runSdkPrdInterview(client, "/project", [], {
        ask: async () => "/exit",
        write: () => {},
      }), failure === "session error" ? /runtime failed/ : /returned no assistant response/);
      assert.equal(disconnected, true);
    });
  }
});

test("SDK interview resumes explicitly without replaying pending work", async () => {
  const output: string[] = [];
  const prompts: string[] = [];
  let resumedId: string | undefined;
  let resumeConfig: ResumeSessionOptions | undefined;
  let disconnected = false;
  const client = {
    createSession: async () => { throw new Error("resume must not create a new session"); },
    resumeSession: async (sessionId: string, config: ResumeSessionOptions) => {
      resumedId = sessionId;
      resumeConfig = config;
      return {
        sessionId,
        on: () => () => {},
        disconnect: async () => { disconnected = true; },
        sendAndWait: async ({ prompt }: { prompt: string }) => {
          prompts.push(prompt);
          return { data: { content: "Session summary" } };
        },
      };
    },
  } as unknown as Pick<CopilotClient, "createSession" | "resumeSession">;

  await runSdkResumeInterview(client, "/project", ["/project/.agents/skills"], {
    ask: async () => "/exit",
    write: (text) => output.push(text),
  }, "session-456");

  assert.equal(resumedId, "session-456");
  assert.equal(resumeConfig?.workingDirectory, "/project");
  assert.equal(resumeConfig?.allowTranscriptRecovery, false);
  assert.equal(resumeConfig?.continuePendingWork, false);
  assert.match(prompts[0]!, /Continue this interrupted authoring session/);
  assert.ok(output.some((text) => text.includes("SDK session ID: session-456")));
  assert.ok(output.some((text) => text.includes("does not validate artifacts or mark a stage complete")));
  assert.equal(disconnected, true);
});

test("SDK interview rejects denied permissions and disconnects on errors", async () => {
  let disconnected = false;
  const client = {
    createSession: async (config: CreateSessionOptions) => ({
      on: () => () => {},
      disconnect: async () => { disconnected = true; },
      sendAndWait: async () => {
        const result = await config.permissions!.onRequest!({ kind: "shell" } as never, { sessionId: "s" });
        assert.deepEqual(result, { kind: "reject" });
        throw new Error("model unavailable");
      },
    }),
  } as unknown as Pick<CopilotClient, "createSession">;
  await assert.rejects(runSdkPrdInterview(client, "/project", [], {
    ask: async () => "n",
    write: () => {},
  }), /model unavailable/);
  assert.equal(disconnected, true);
});

test("SDK feature interview uses the requested feature journey and disconnects on exit", async () => {
  const output: string[] = [];
  let prompt = "";
  let disconnected = false;
  const client = {
    createSession: async () => ({
      on: () => () => {},
      disconnect: async () => { disconnected = true; },
      sendAndWait: async (request: { prompt: string }) => {
        prompt = request.prompt;
        return { data: { content: "Feature interview ready." } };
      },
    }),
  } as unknown as Pick<CopilotClient, "createSession">;

  await runSdkFeaturePrdInterview(client, "/project", ["/project/.agents/skills"], {
    ask: async () => "/exit",
    write: (text) => output.push(text),
  }, "add billing support");

  assert.match(prompt, /forge-build-feature-prd/);
  assert.match(prompt, /add billing support/);
  assert.match(prompt, /docs\/features/);
  assert.match(prompt, /Do not modify saved runner settings, existing Idea\/source files, agent\/skill content, or execution state/);
  assert.ok(output.some((text) => text.includes("feature interview")));
  assert.equal(disconnected, true);
});

test("SDK idea interview requires confirmation before the skill writes its compatibility artifacts", async () => {
  let prompt = "";
  const client = {
    createSession: async () => ({
      sessionId: "idea-session",
      on: () => () => {},
      disconnect: async () => {},
      sendAndWait: async (request: { prompt: string }) => {
        prompt = request.prompt;
        return { data: { content: "Idea interview ready." } };
      },
    }),
  } as unknown as Pick<CopilotClient, "createSession">;

  await runSdkIdeaInterview(client, "/project", ["/project/.agents/skills"], {
    ask: async () => "/exit",
    write: () => {},
  });

  assert.match(prompt, /forge-grill-idea/);
  assert.match(prompt, /Do not write files until I confirm/);
  assert.match(prompt, /root IDEA\.md compatibility copy/);
  assert.match(prompt, /Do not author the PRD/);
});

test("SDK interview handles a real runtime question and permission using a local model", {
  skip: !((Number(process.versions.node.split(".")[0]) === 20 && Number(process.versions.node.split(".")[1]) >= 19)
    || (Number(process.versions.node.split(".")[0]) === 22 && Number(process.versions.node.split(".")[1]) >= 12)
    || Number(process.versions.node.split(".")[0]) > 22),
}, async (t) => {
  const root = mkdtempSync(join(tmpdir(), "forge-sdk-interview-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  let requests = 0;
  const server = createServer((incoming, response) => {
    let body = "";
    incoming.on("data", (chunk: Buffer) => { body += chunk.toString(); });
    incoming.on("end", () => {
      const { stream } = JSON.parse(body) as { stream?: boolean };
      requests++;
      const tool = requests === 1
        ? { name: "ask_user", arguments: JSON.stringify({ question: "What should the project do?" }) }
        : requests === 2 ? { name: "create", arguments: JSON.stringify({ path: join(root, "brief.txt"), file_text: "Track ideas" }) } : undefined;
      const toolCall = tool ? { id: `fixture-${requests}`, type: "function", function: tool } : undefined;
      const content = "Brief drafted.";
      if (stream) {
        response.writeHead(200, { "content-type": "text/event-stream" });
        response.write(`data: ${JSON.stringify({ id: "fixture", object: "chat.completion.chunk", created: 1, model: "test", choices: [{ index: 0, delta: toolCall ? { role: "assistant", tool_calls: [{ index: 0, ...toolCall }] } : { role: "assistant", content }, finish_reason: null }] })}\n\n`);
        response.end(`data: ${JSON.stringify({ id: "fixture", object: "chat.completion.chunk", created: 1, model: "test", choices: [{ index: 0, delta: {}, finish_reason: toolCall ? "tool_calls" : "stop" }] })}\n\ndata: [DONE]\n\n`);
      } else {
        response.writeHead(200, { "content-type": "application/json" });
        response.end(JSON.stringify({ id: "fixture", object: "chat.completion", created: 1, model: "test", choices: [{ index: 0, message: toolCall ? { role: "assistant", content: null, tool_calls: [toolCall] } : { role: "assistant", content }, finish_reason: toolCall ? "tool_calls" : "stop" }] }));
      }
    });
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  t.after(() => new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve())));
  const address = server.address();
  assert.ok(address && typeof address !== "string");
  const sdk = await import("@microsoft/copilot-sdk");
  const client = new sdk.CopilotClient({
    mode: "coding-agent",
    github: { useLoggedInUser: false },
    runtime: sdk.RuntimeConnection.forSpawnedStdio({
      workingDirectory: root,
      baseDirectory: join(root, ".copilot-test"),
      env: sdkRuntimeEnvironment(root),
    }),
  });
  const answers = ["Track ideas", "y", "/exit"];
  const prompts: string[] = [];
  const output: string[] = [];
  const localModelClient = {
    createSession: (config: CreateSessionOptions) => client.createSession({
      ...config, model: "test", github: { capi: { enabled: false } },
      inference: { defaultProvider: "local", providers: [{ name: "local", type: "openai", baseUrl: `http://127.0.0.1:${address.port}/v1`, apiKey: "fixture" }] },
    }),
    resumeSession: (sessionId: string, config: ResumeSessionOptions) => client.resumeSession(sessionId, {
      ...config, model: "test", github: { capi: { enabled: false } },
      inference: { defaultProvider: "local", providers: [{ name: "local", type: "openai", baseUrl: `http://127.0.0.1:${address.port}/v1`, apiKey: "fixture" }] },
    }),
  };
  try {
    await client.start();
    await runSdkPrdInterview(localModelClient, root, [], {
      ask: async (question) => { prompts.push(question); return answers.shift() ?? "/exit"; },
      write: (text) => output.push(text),
    });
    assert.equal(readFileSync(join(root, "brief.txt"), "utf8"), "Track ideas");
    assert.ok(prompts.some((prompt) => prompt.includes("What should the project do?")));
    assert.ok(prompts.some((prompt) => prompt.includes("Approve this request")));
    const sessionId = output.join("").match(/SDK session ID: ([^\r\n]+)/)?.[1];
    assert.ok(sessionId, "new SDK interviews expose a resumable session ID");
    await runSdkResumeInterview(localModelClient, root, [], {
      ask: async () => "/exit",
      write: (text) => output.push(text),
    }, sessionId);
    assert.ok(output.some((text) => text.includes("Resuming an experimental Copilot SDK authoring conversation")));
    assert.ok(requests >= 4, "resuming continues the conversation through the local model runtime");
  } finally {
    const errors = await client.stop();
    assert.deepEqual(errors, []);
  }
});
