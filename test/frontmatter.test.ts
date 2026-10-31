import { describe, expect, it } from "vitest";
import { parseFrontmatter, stringifyFrontmatter } from "../src/frontmatter.js";

describe("frontmatter", () => {
  it("parses scalars and lists and returns the body", () => {
    const text = "---\nproject: app\ndescription: My app: v2\nrepos: [a, 'b']\n---\n# App\n";
    expect(parseFrontmatter(text)).toEqual({
      data: { project: "app", description: "My app: v2", repos: ["a", "b"] },
      body: "# App\n",
    });
  });

  it("returns empty data when there is no frontmatter", () => {
    expect(parseFrontmatter("# Hi\n")).toEqual({ data: {}, body: "# Hi\n" });
  });

  it("round-trips", () => {
    const data = { project: "app", repos: ["x", "y"], empty: [] };
    expect(parseFrontmatter(stringifyFrontmatter(data)).data).toEqual(data);
  });
});
