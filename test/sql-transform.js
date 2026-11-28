// Jest's version of metro.transformer.js: a .sql file becomes a module whose default export is
// its text.
module.exports = {
  process(src) {
    return { code: `module.exports = { __esModule: true, default: ${JSON.stringify(src)} };` };
  },
};
