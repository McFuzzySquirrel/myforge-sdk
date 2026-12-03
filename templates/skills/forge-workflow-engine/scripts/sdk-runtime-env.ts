export class UnsupportedSdkRuntimeError extends Error {}

export function assertSupportedSdkNodeRuntime(version = process.versions.node): void {
  const [major = 0, minor = 0] = version.split(".").map(Number);
  if (!(major === 20 && minor >= 19 || major === 22 && minor >= 12 || major > 22)) {
    throw new UnsupportedSdkRuntimeError(
      "The experimental Copilot SDK requires Node.js ^20.19.0 or >=22.12.0.",
    );
  }
}

export function sdkRuntimeEnvironment(
  repoRoot: string,
  inheritedEnvironment: NodeJS.ProcessEnv = process.env,
): NodeJS.ProcessEnv {
  const environment: NodeJS.ProcessEnv = { ...inheritedEnvironment, PWD: repoRoot };
  delete environment.COPILOT_CLI_PATH;
  return environment;
}
