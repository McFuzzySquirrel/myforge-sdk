import { existsSync } from "node:fs";
import { join, resolve } from "node:path";
import type { CopilotClient, CopilotSession, CreateSessionOptions } from "@microsoft/copilot-sdk";
import type { HarnessAdapter, SessionResumeStrategy, TaskAttemptRequest, TaskResult } from "../types.ts";
import { inlinePersona } from "../request.ts";
import { executionPrompt } from "../task-execution.ts";
import { assertSupportedSdkNodeRuntime, sdkRuntimeEnvironment, UnsupportedSdkRuntimeError } from "../sdk-runtime-env.ts";
import { stripProviderPrefix } from "./run.ts";

type Client = Pick<CopilotClient, "start" | "stop" | "forceStop" | "createSession" | "resumeSession">;
type Session = Pick<CopilotSession, "sessionId" | "on" | "sendAndWait" | "abort">;
type Factory = (repoRoot: string) => Promise<{ client: Client; approveAll: NonNullable<CreateSessionOptions["permissions"]>["onRequest"] }>;

const SDK_CLEANUP_TIMEOUT_MS = 5_000;

async function cleanupWithin<T>(operation: Promise<T>, message: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      operation,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error(message)), SDK_CLEANUP_TIMEOUT_MS);
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}

const createClient: Factory = async (repoRoot) => {
  assertSupportedSdkNodeRuntime();
  const { CopilotClient, RuntimeConnection, approveAll } = await import("@microsoft/copilot-sdk");
  return {
    client: new CopilotClient({
      mode: "coding-agent",
      runtime: RuntimeConnection.forSpawnedStdio({ workingDirectory: repoRoot, env: sdkRuntimeEnvironment(repoRoot) }),
    }),
    approveAll,
  };
};

/** Experimental SDK transport. Selecting this adapter approves task tool requests automatically. */
export class CopilotSdkAdapter implements HarnessAdapter {
  readonly name = "copilot-sdk";
  readonly supportsConcurrency = true;
  readonly capabilities = ["text", "repository-tools"] as const;
  readonly sessionStrategy: SessionResumeStrategy = {
    kind: "capture",
    resumeFlags: () => [],
    captureSessionId: (result) => result.sessionId,
  };

  constructor(private readonly factory: Factory = createClient) {}

  async invoke(request: TaskAttemptRequest): Promise<TaskResult> {
    const started = Date.now();
    let client: Client | undefined;
    let session: Session | undefined;
    let failureKind: TaskResult["failureKind"] = "exception";
    let errorMessage: string | undefined;
    let stdout = "";
    let sessionId: string | undefined;
    let sdkError: string | undefined;
    let interruptedReason: string | undefined;
    let pendingOperation: Promise<unknown> | undefined;
    let sessionRequestActive = false;
    let abortRequest: Promise<void> | undefined;
    let abortFailure: string | undefined;
    let cancel: ((reason: Error) => void) | undefined;
    const interrupted = new Promise<never>((_, reject) => { cancel = reject; });
    const interrupt = (kind: "timeout" | "cancelled", reason: string) => {
      if (interruptedReason) return;
      failureKind = kind;
      interruptedReason = reason;
      if (session && sessionRequestActive && !abortRequest) {
        abortRequest = session.abort().catch((error: unknown) => {
          abortFailure = error instanceof Error ? error.message : String(error);
        });
      }
      cancel?.(new Error(reason));
    };
    const timeout = setTimeout(() => interrupt("timeout", "Task timed out"), request.budget.timeoutMs);
    const onAbort = () => interrupt("cancelled", "Task cancelled");
    request.signal?.addEventListener("abort", onAbort, { once: true });
    if (request.signal?.aborted) onAbort();
    try {
      await Promise.race([interrupted, (async () => {
        if (interruptedReason) throw new Error(interruptedReason);
        const factoryOperation = this.factory(request.repoRoot);
        pendingOperation = factoryOperation;
        const sdk = await factoryOperation;
        client = sdk.client;
        pendingOperation = undefined;
        if (interruptedReason) throw new Error(interruptedReason);
        const startOperation = client.start();
        pendingOperation = startOperation;
        await startOperation;
        pendingOperation = undefined;
        if (interruptedReason) throw new Error(interruptedReason);
        const directories = [".github/skills", ".agents/skills", ".claude/skills", ".opencode/skills"]
          .map((directory) => join(request.repoRoot, directory)).filter(existsSync);
        const config: CreateSessionOptions = {
          workingDirectory: request.repoRoot,
          enableConfigDiscovery: true,
          skills: { directories },
          permissions: { onRequest: sdk.approveAll },
          ...(request.effectiveModel ? { model: stripProviderPrefix(request.effectiveModel) } : {}),
        };
        const sessionOperation = request.sessionId
          ? client.resumeSession(request.sessionId, config)
          : client.createSession(config);
        pendingOperation = sessionOperation;
        try {
          session = await sessionOperation;
        } catch (error) {
          if (!interruptedReason) failureKind = "retryable";
          throw error;
        } finally {
          if (pendingOperation === sessionOperation) pendingOperation = undefined;
        }
        if (interruptedReason) throw new Error(interruptedReason);
        sessionId = session.sessionId;
        session.on("session.error", (event) => { sdkError = event.data.message; });
        if (request.logHarnessActivity) {
          session.on("assistant.message_delta", (event) => process.stdout.write(event.data.deltaContent));
        }
        const prompt = executionPrompt(request, inlinePersona(request));
        let response;
        sessionRequestActive = true;
        const responseOperation = session.sendAndWait({ prompt }, request.budget.timeoutMs);
        pendingOperation = responseOperation;
        try {
          response = await responseOperation;
        } catch (error) {
          if (!interruptedReason) failureKind = "retryable";
          throw error;
        } finally {
          sessionRequestActive = false;
          if (pendingOperation === responseOperation) pendingOperation = undefined;
        }
        if (sdkError !== undefined || !response) {
          failureKind = "retryable";
          throw new Error(sdkError || "Copilot SDK returned no assistant response");
        }
        stdout = response.data.content;
      })()]);
    } catch (error) {
      errorMessage = (error instanceof Error ? error.message : String(error)) || "Copilot SDK invocation failed";
      if (error instanceof UnsupportedSdkRuntimeError) failureKind = "configuration";
    } finally {
      clearTimeout(timeout);
      request.signal?.removeEventListener("abort", onAbort);
      try {
        if (pendingOperation) {
          await cleanupWithin(
            pendingOperation.then(() => undefined, () => undefined),
            "SDK operation did not settle before cleanup",
          );
        }
        if (client) {
          if (abortRequest) await cleanupWithin(abortRequest, "SDK session abort timed out");
          if (abortFailure) throw new Error(`SDK session abort failed: ${abortFailure}`);
          const errors = await cleanupWithin(client.stop(), "SDK cleanup timed out");
          if (errors.length) throw new Error(errors.map((error) => error.message).join("; "));
        }
      } catch (error) {
        failureKind = "exception";
        if (client) {
          try { await cleanupWithin(client.forceStop(), "SDK force cleanup timed out"); }
          catch (forceError) {
            errorMessage = `${errorMessage ?? "SDK cleanup failed"}; force stop failed: ${String(forceError)}`;
            failureKind = "exception";
          }
        }
        errorMessage = `${errorMessage ?? "SDK cleanup failed"}; cleanup: ${String(error)}`;
      }
    }
    return {
      success: !errorMessage,
      outputFiles: errorMessage ? [] : request.task.expectedOutputs.filter((path) => existsSync(resolve(request.repoRoot, path))),
      stdout,
      stderr: errorMessage ?? "",
      durationMs: Date.now() - started,
      ...(errorMessage ? { errorMessage, failureKind } : { sessionId }),
      usage: { source: "unavailable", note: "Copilot SDK usage not collected" },
    };
  }
}
