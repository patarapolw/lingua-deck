// Runs a TypeScript script from the repo root with the app's `@/` import alias, through jiti:
//   node scripts/run-ts.mts scripts/<script>.ts [args…]
// Node strips this file's types itself; jiti handles the script and the app code it imports,
// including `.sql` imports, which become their text as in metro.transformer.ts.
import { createJiti } from 'jiti';

const root = process.cwd().replaceAll('\\', '/');
const alias = { '@/': `${root}/src/` };
const plain = createJiti(import.meta.url, { alias });
const jiti = createJiti(import.meta.url, {
  alias,
  extensions: [
    '.js',
    '.mjs',
    '.cjs',
    '.ts',
    '.tsx',
    '.mts',
    '.cts',
    '.mtsx',
    '.ctsx',
    '.json',
    '.sql',
  ],
  transform: (options) =>
    options.filename?.endsWith('.sql')
      ? {
          code: `module.exports = { __esModule: true, default: ${JSON.stringify(options.source)} };`,
        }
      : { code: plain.transform(options) },
});

const [, , script, ...args] = process.argv;
if (!script) {
  console.error('Usage: node scripts/run-ts.mts <script.ts> [args…]');
  process.exit(1);
}
process.argv = [process.argv[0], script, ...args];
await jiti.import(`${root}/${script}`);
