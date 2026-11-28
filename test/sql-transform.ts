// Jest's version of metro.transformer.ts: a .sql file becomes a module whose default export is its
// text. Jest loads this with Node's own type stripping (Node 24), and `require`s it, so `process`
// is a named export: a default export would end up one level too deep.
export function process(src: string): { code: string } {
  return { code: `module.exports = { __esModule: true, default: ${JSON.stringify(src)} };` };
}
