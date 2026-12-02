import assert from "node:assert/strict";
import test from "node:test";
import { sdkRuntimeEnvironment } from "./sdk-runtime-env.ts";

test("SDK runtime uses the pinned bundle instead of an inherited CLI path", () => {
  const environment = sdkRuntimeEnvironment("/project", {
    COPILOT_CLI_PATH: "/custom/copilot",
    COPILOT_TOKEN: "preserved",
  });

  assert.equal(environment.COPILOT_CLI_PATH, undefined);
  assert.equal(environment.COPILOT_TOKEN, "preserved");
  assert.equal(environment.PWD, "/project");
});
