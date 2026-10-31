export type Frontmatter = Record<string, string | string[]>;

// Parses flat `key: value` and `key: [a, b]` frontmatter.
export function parseFrontmatter(source: string): { data: Frontmatter; body: string } {
  const text = source.replace(/\r\n/g, "\n");
  const match = /^---\n([\s\S]*?)\n---\n?/.exec(text);
  if (!match) return { data: {}, body: text };
  const data: Frontmatter = {};
  for (const line of match[1].split("\n")) {
    const kv = /^([A-Za-z_][\w-]*):\s*(.*)$/.exec(line);
    if (!kv) continue;
    const raw = kv[2].trim();
    data[kv[1]] =
      raw.startsWith("[") && raw.endsWith("]")
        ? raw.slice(1, -1).split(",").map(unquote).filter(Boolean)
        : unquote(raw);
  }
  return { data, body: text.slice(match[0].length) };
}

// Serializes flat frontmatter.
export function stringifyFrontmatter(data: Frontmatter): string {
  const lines = Object.entries(data).map(([k, v]) =>
    Array.isArray(v) ? `${k}: [${v.join(", ")}]` : `${k}: ${v}`,
  );
  return `---\n${lines.join("\n")}\n---\n`;
}

function unquote(s: string): string {
  return s.trim().replace(/^["']|["']$/g, "");
}
