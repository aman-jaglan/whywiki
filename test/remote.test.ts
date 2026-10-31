import { describe, expect, it } from "vitest";
import { normalizeRemote } from "../src/remote.js";

describe("normalizeRemote", () => {
  it.each([
    ["https://github.com/Aman/App.git", "github.com/aman/app"],
    ["git@github.com:aman/app.git", "github.com/aman/app"],
    ["ssh://git@github.com/aman/app", "github.com/aman/app"],
    ["https://user@gitlab.com/group/sub/app/", "gitlab.com/group/sub/app"],
    ["github.com/aman/app", "github.com/aman/app"],
  ])("%s → %s", (input, expected) => {
    expect(normalizeRemote(input)).toBe(expected);
  });
});
