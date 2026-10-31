// Normalizes https, ssh and scp-style git remotes to host/path.
export function normalizeRemote(url: string): string {
  let s = url.trim().toLowerCase();
  const scp = /^(?:[^@/]+@)?([^:/]+):(?!\/)(.+)$/.exec(s);
  if (!s.includes("://") && scp) s = `${scp[1]}/${scp[2]}`;
  else s = s.replace(/^[a-z+]+:\/\//, "").replace(/^[^@/]+@/, "");
  return s.replace(/\/+$/, "").replace(/\.git$/, "");
}
