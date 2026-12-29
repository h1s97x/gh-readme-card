import { afterEach, describe, expect, it } from "vitest";
import { getConfig, loadConfigFromEnv } from "../src/common/config.ts";

describe("loadConfigFromEnv", () => {
  afterEach(() => {
    loadConfigFromEnv();
  });

  it("collects non-empty PAT_n variables in order", () => {
    loadConfigFromEnv({ PAT_1: "one", PAT_2: " ", PAT_3: "three" });
    expect(getConfig().pats).toStrictEqual([
      { name: "PAT_1", value: "one" },
      { name: "PAT_3", value: "three" },
    ]);
  });

  it("falls back to INPUT_TOKEN when no PAT_n is set", () => {
    loadConfigFromEnv({ INPUT_TOKEN: "action-token" });
    expect(getConfig().pats).toStrictEqual([
      { name: "INPUT_TOKEN", value: "action-token" },
    ]);
  });

  it("prefers PAT_n over INPUT_TOKEN when both are set", () => {
    loadConfigFromEnv({ INPUT_TOKEN: "action-token", PAT_1: "manual" });
    expect(getConfig().pats).toStrictEqual([
      { name: "PAT_1", value: "manual" },
    ]);
  });
});
