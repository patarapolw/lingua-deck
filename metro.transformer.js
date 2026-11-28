// Lets the app import .sql files as strings: `import v1 from './migrations/v1.sql'`.
// Wraps Expo's own Babel transformer, as https://docs.expo.dev/versions/latest/config/metro/
// describes. After changing this file, start Metro once with `pnpm start --clear`; edits to a .sql
// file rebuild on their own, since each is its own module.
const upstreamTransformer = require('@expo/metro-config/babel-transformer');

module.exports.transform = async ({ src, filename, options }) => {
  if (filename.endsWith('.sql')) {
    src = `export default ${JSON.stringify(src)};`;
  }
  return upstreamTransformer.transform({ src, filename, options });
};
