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
