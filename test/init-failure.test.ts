import fs from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import { tempDir } from "./helpers.js";

vi.mock("../src/git.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../src/git.js")>()),
  commitAll: async () => {
    throw new Error("disk full");
  },
}));

const { initWiki } = await import("../src/init.js");

describe("initWiki failure", () => {
  it("removes a half-created wiki so the next init starts clean", async () => {
    const root = path.join(tempDir(), "wiki");
    await expect(initWiki(root)).rejects.toThrow("disk full");
    expect(fs.existsSync(root)).toBe(false);
  });
});
