import type { Rule } from 'eslint';

import { describeTag, isLanguageCode } from './language-tags';

/** A string that names a module, such as `import x from 'os'` or `require('os')`, is not a language. */
function isModuleSource(node: Rule.Node): boolean {
  const parent = node.parent;
  if (!parent) return false;
  switch (parent.type) {
    case 'ImportDeclaration':
    case 'ExportNamedDeclaration':
    case 'ExportAllDeclaration':
    case 'ImportExpression':
      return parent.source === node;
    case 'CallExpression':
      return (
        parent.callee.type === 'Identifier' &&
        parent.callee.name === 'require' &&
        parent.arguments[0] === node
      );
    default:
      return false;
  }
}

const rule: Rule.RuleModule = {
  meta: {
    type: 'problem',
    docs: {
      description:
        'Keep language codes inside src/languages/<language>/ and the language registry, so shared code never assumes a language.',
    },
    messages: {
      languageLiteral:
        "'{{text}}' is a language code ({{name}}). Pass the language in, or move this into src/languages/.",
    },
    schema: [],
  },
  create(context) {
    function check(node: Rule.Node, text: unknown) {
      if (typeof text !== 'string' || !isLanguageCode(text)) return;
      context.report({
        node,
        messageId: 'languageLiteral',
        data: { text, name: describeTag(text) },
      });
    }

    return {
      Literal(node) {
        if (!isModuleSource(node)) check(node, node.value);
      },
      TemplateLiteral(node) {
        if (node.expressions.length === 0) check(node, node.quasis[0].value.cooked);
      },
    };
  },
};

export default rule;
