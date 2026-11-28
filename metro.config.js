// https://docs.expo.dev/guides/customizing-metro/
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// .sql files are imported as strings (see metro.transformer.js).
config.resolver.sourceExts.push('sql');
config.transformer.babelTransformerPath = require.resolve('./metro.transformer.js');

module.exports = config;
