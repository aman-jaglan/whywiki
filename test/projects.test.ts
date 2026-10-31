import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { commits, freshWiki, read } from "./helpers.js";

describe("projects", () => {
  it("creates a project, indexes it, logs it and commits", async () => {
    const wiki = await freshWiki();
    await wiki.createProject({ name: "side-app", description: "My app", repos: ["git@github.com:aman/side-app.git"] });
    expect(wiki.listProjects()).toEqual([
      { name: "side-app", description: "My app", repos: ["git@github.com:aman/side-app.git"] },
    ]);
    expect(read(wiki.root, "index.md")).toContain("## Projects\n- [[projects/side-app/index]] — My app");
    expect(read(wiki.root, "log.md")).toContain("## [2026-10-31] project | side-app — created");
    expect(fs.existsSync(path.join(wiki.root, "projects/side-app/open-loops/.gitkeep"))).toBe(true);
    expect((await commits(wiki.root))[0]).toBe("project: side-app — created");
  });

  it("finds a project by any form of its remote", async () => {
    const wiki = await freshWiki();
    await wiki.createProject({ name: "side-app", repos: ["git@github.com:aman/side-app.git"] });
    expect(wiki.findProject("https://github.com/Aman/side-app")?.name).toBe("side-app");
    expect(wiki.findProject("https://github.com/aman/other")).toBeNull();
  });

  it("rejects duplicate and invalid names", async () => {
    const wiki = await freshWiki();
    await wiki.createProject({ name: "app" });
    await expect(wiki.createProject({ name: "app" })).rejects.toThrow(/already exists/);
    await expect(wiki.createProject({ name: "../x" })).rejects.toThrow(/Invalid project name/);
  });
});
