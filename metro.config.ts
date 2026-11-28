// https://docs.expo.dev/guides/customizing-metro/
// Metro loads a TypeScript config with Node's own type stripping (Node 24), so only syntax Node
// can strip is allowed here, and imports name their files in full.
import { getDefaultConfig } from 'expo/metro-config';
import { fileURLToPath } from 'node:url';

const config = getDefaultConfig(import.meta.dirname);

// .sql files are imported as strings (see metro.transformer.ts).
config.resolver.sourceExts.push('sql');
// Expo's type for `transformer` reduces to `never` (two of the types it joins disagree on
// enableBabelRCLookup), so the one property set here gets its own type.
const transformer: { babelTransformerPath: string } = config.transformer;
transformer.babelTransformerPath = fileURLToPath(import.meta.resolve('./metro.transformer.ts'));

export default config;
