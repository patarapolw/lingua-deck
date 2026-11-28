// Lets the app import .sql files as strings: `import v1 from './migrations/v1.sql'`.
// Wraps Expo's own Babel transformer, as https://docs.expo.dev/versions/latest/config/metro/
// describes. Metro's workers load this file with Node's own type stripping (Node 24). After
// changing it, start Metro once with `pnpm start --clear`; edits to a .sql file rebuild on their
// own, since each is its own module.
import { createRequire } from 'node:module';

type TransformArgs = { src: string; filename: string; options: unknown };
type Transformer = { transform(args: TransformArgs): Promise<unknown> };

// @expo/metro-config isn't a direct dependency (pnpm keeps it inside expo's own folder), so it is
// resolved from expo, as expo/metro-config itself does.
const fromExpo = createRequire(import.meta.resolve('expo/package.json'));
const upstream = fromExpo('@expo/metro-config/babel-transformer') as Transformer;

export async function transform({ src, filename, options }: TransformArgs): Promise<unknown> {
  if (filename.endsWith('.sql')) {
    src = `export default ${JSON.stringify(src)};`;
  }
  return upstream.transform({ src, filename, options });
}
