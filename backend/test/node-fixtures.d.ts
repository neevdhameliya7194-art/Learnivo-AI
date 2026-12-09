// Tests run in Node, but the Worker compiles with no Node types (its code must run on Cloudflare).
// These are the only Node APIs the tests use: reading a local file and one environment variable.
declare module 'node:fs' {
  export function readFileSync(path: string, encoding: 'utf8'): string;
  export function existsSync(path: string): boolean;
  const fs: { readFileSync: typeof readFileSync; existsSync: typeof existsSync };
  export default fs;
}
declare module 'node:path' {
  export function join(...parts: string[]): string;
  const path: { join: typeof join };
  export default path;
}
declare const __dirname: string;
declare const process: { env: Record<string, string | undefined> };
