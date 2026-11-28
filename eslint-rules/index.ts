import type { ESLint } from 'eslint';

import noLanguageLiterals from './no-language-literals';

/** Project-specific ESLint rules, registered as the `local` plugin in eslint.config.ts. */
const plugin: ESLint.Plugin = {
  rules: {
    'no-language-literals': noLanguageLiterals,
  },
};

export default plugin;
