// Tests run in Node, but this package compiles with no Node types (its code must run in the app
// and on Workers too). These are the only Node APIs tests use, to read fixture files.
declare module 'node:fs' {
  export function readFileSync(path: string): Uint8Array;
  export function readFileSync(path: string, encoding: 'utf8'): string;
}
declare module 'node:path' {
  export function join(...parts: string[]): string;
}
declare const __dirname: string;
