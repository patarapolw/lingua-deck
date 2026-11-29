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

// expo-sqlite on the web runs SQLite as WebAssembly in a worker, which imports a .wasm file.
// https://docs.expo.dev/versions/v58.0.0/sdk/sqlite/#web-setup
config.resolver.assetExts.push('wasm');
// The worker needs SharedArrayBuffer, which browsers allow only on cross-origin isolated pages.
// These headers cover the dev server; app.json sets them for the exported server.
// Metro types `server` as read-only, so it gets a writable view of the same type.
type ServerConfig = typeof config.server;
const server: { -readonly [K in keyof ServerConfig]: ServerConfig[K] } = config.server;
server.enhanceMiddleware =
  (middleware) =>
  (req: unknown, res: { setHeader: (name: string, value: string) => void }, next: unknown) => {
    res.setHeader('Cross-Origin-Embedder-Policy', 'credentialless');
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
    return (middleware as (...args: unknown[]) => void)(req, res, next);
  };

export default config;
