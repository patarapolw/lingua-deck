// The parts of Node's built-in modules that tests and scripts use. The project doesn't load
// @types/node, so app code can't use Node APIs by accident.
declare module 'node:sqlite' {
  type Value = string | number | bigint | null | Uint8Array;

  export class StatementSync {
    run(...params: Value[]): { changes: number | bigint; lastInsertRowid: number | bigint };
    all(...params: Value[]): unknown[];
    get(...params: Value[]): unknown;
  }

  export class DatabaseSync {
    constructor(path: string);
    exec(sql: string): void;
    prepare(sql: string): StatementSync;
    close(): void;
  }
}

// The part of `node:fs` the scripts in scripts/ use.
declare module 'node:fs' {
  export function readFileSync(path: string): Uint8Array;
  export function readFileSync(path: string, encoding: 'utf8'): string;
  export function writeFileSync(path: string, data: string): void;
}

// The parts of `node:module`, `node:url` and `import.meta` that metro.config.ts and
// metro.transformer.ts use.
declare module 'node:module' {
  export function createRequire(path: string): (id: string) => unknown;
}

declare module 'node:url' {
  export function fileURLToPath(url: string): string;
}

interface ImportMeta {
  /** The directory of the current module (Node 20.11+). */
  dirname: string;
  /** Resolves a specifier to a URL, relative to the current module. */
  resolve(specifier: string): string;
}
