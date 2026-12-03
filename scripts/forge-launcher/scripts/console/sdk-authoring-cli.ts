import { existsSync } from "node:fs";
import { join } from "node:path";
import path from "node:path";
import { createInterface } from "node:readline/promises";
import { stdin, stdout } from "node:process";
import { fileURLToPath } from "node:url";
import { recordAuthoringStageSuccess } from "../authoring-state.ts";
import { detectHarnessRoot } from "./paths.ts";
import { validateAuthoredPrd } from "../prd-validation.ts";
import { assertSupportedSdkNodeRuntime, sdkRuntimeEnvironment } from "../sdk-runtime-env.ts";
import { runSdkPrdInterview } from "./sdk-interview.ts";

export async function runSdkPrdAuthoring(repoRoot = process.cwd()): Promise<void> {
  assertSupportedSdkNodeRuntime();
  const directories = [".github/skills", ".agents/skills", ".claude/skills", ".opencode/skills"]
    .map((directory) => join(repoRoot, directory)).filter(existsSync);
  if (!directories.some((directory) => existsSync(join(directory, "forge-build-prd", "SKILL.md")))) {
    throw new Error("The forge-build-prd skill was not found. Bootstrap this project before starting the interview.");
  }
  const { CopilotClient, RuntimeConnection } = await import("@microsoft/copilot-sdk");
  const client = new CopilotClient({
    mode: "coding-agent",
    runtime: RuntimeConnection.forSpawnedStdio({ workingDirectory: repoRoot, env: sdkRuntimeEnvironment(repoRoot) }),
  });
  const rl = createInterface({ input: stdin, output: stdout });
  let promptQueue = Promise.resolve();
  const ask = (question: string): Promise<string> => {
    const answer = promptQueue.then(() => rl.question(question));
    promptQueue = answer.then(() => undefined, () => undefined);
    return answer;
  };
  const stop = () => {
    rl.close();
    void client.forceStop().then(() => process.exit(143), (error: unknown) => {
      console.error("SDK cleanup failed:", error);
      process.exit(1);
    });
  };
  process.once("SIGTERM", stop);
  process.once("SIGINT", stop);
  try {
    await client.start();
    await runSdkPrdInterview(client, repoRoot, directories, { ask, write: (text) => stdout.write(text) });
    const outputs = await validateAuthoredPrd(repoRoot);
    const harnessRoot = detectHarnessRoot(repoRoot);
    if (!harnessRoot) throw new Error("Could not resolve the project harness root after PRD validation.");
    recordAuthoringStageSuccess(repoRoot, "prd", outputs, harnessRoot);
  } finally {
    process.off("SIGTERM", stop);
    process.off("SIGINT", stop);
    rl.close();
    const errors = await client.stop();
    if (errors.length) throw new Error(`SDK cleanup failed: ${errors.map((error) => error.message).join("; ")}`);
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  void runSdkPrdAuthoring().catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  });
}
