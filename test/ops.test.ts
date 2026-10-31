import path from "node:path";
import { describe, expect, it } from "vitest";
import { callOperation } from "../src/ops.js";
import { Wiki } from "../src/wiki.js";
import { freshWiki, tempDir } from "./helpers.js";

describe("callOperation", () => {
  it("returns strings as-is and other results as JSON", async () => {
    const wiki = await freshWiki();
    expect(await callOperation(wiki, "read_rules", {})).toBe(wiki.readRules());
    expect(await callOperation(wiki, "list_projects", {})).toBe("[]");
    expect(await callOperation(wiki, "find_project", { remote: "x" })).toBe("null");
  });

  it("rejects invalid input with a readable message", async () => {
    const wiki = await freshWiki();
    await expect(callOperation(wiki, "find_project", {})).rejects.toThrow(/remote/);
    await expect(callOperation(wiki, "nope", {})).rejects.toThrow(/Unknown operation/);
  });

  it("refuses to run without an initialized wiki", async () => {
    const wiki = new Wiki(path.join(tempDir(), "wiki"));
    await expect(callOperation(wiki, "list_projects", {})).rejects.toThrow(/No wiki at/);
  });
});
