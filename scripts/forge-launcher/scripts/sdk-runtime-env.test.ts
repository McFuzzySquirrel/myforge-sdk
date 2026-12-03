import assert from "node:assert/strict";
import test from "node:test";
import { assertSupportedSdkNodeRuntime, sdkRuntimeEnvironment, UnsupportedSdkRuntimeError } from "./sdk-runtime-env.ts";

test("SDK runtime accepts the documented Node.js boundaries", () => {
  for (const version of ["20.19.0", "20.20.0", "22.12.0", "23.0.0"]) {
    assert.doesNotThrow(() => assertSupportedSdkNodeRuntime(version));
  }
});

test("SDK runtime rejects Node.js versions outside the documented range", () => {
  for (const version of ["18.20.0", "20.18.9", "21.7.0", "22.11.0"]) {
    assert.throws(
      () => assertSupportedSdkNodeRuntime(version),
      (error: unknown) => error instanceof UnsupportedSdkRuntimeError
        && error.message.includes("^20.19.0 or >=22.12.0"),
    );
  }
});

test("SDK runtime uses the pinned bundle instead of an inherited CLI path", () => {
  const environment = sdkRuntimeEnvironment("/project", {
    COPILOT_CLI_PATH: "/custom/copilot",
    COPILOT_TOKEN: "preserved",
  });

  assert.equal(environment.COPILOT_CLI_PATH, undefined);
  assert.equal(environment.COPILOT_TOKEN, "preserved");
  assert.equal(environment.PWD, "/project");
});
