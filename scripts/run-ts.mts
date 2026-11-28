// Runs a TypeScript script from the repo root with the app's `@/` import alias, through jiti:
//   node scripts/run-ts.mts scripts/<script>.ts [args…]
// Node strips this file's types itself; jiti handles the script and the app code it imports.
import { createJiti } from 'jiti';

const root = process.cwd().replaceAll('\\', '/');
const jiti = createJiti(import.meta.url, { alias: { '@/': `${root}/src/` } });

const [, , script, ...args] = process.argv;
if (!script) {
  console.error('Usage: node scripts/run-ts.mts <script.ts> [args…]');
  process.exit(1);
}
process.argv = [process.argv[0], script, ...args];
await jiti.import(`${root}/${script}`);
