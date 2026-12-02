export function sdkRuntimeEnvironment(
  repoRoot: string,
  inheritedEnvironment: NodeJS.ProcessEnv = process.env,
): NodeJS.ProcessEnv {
  const environment: NodeJS.ProcessEnv = { ...inheritedEnvironment, PWD: repoRoot };
  delete environment.COPILOT_CLI_PATH;
  return environment;
}
