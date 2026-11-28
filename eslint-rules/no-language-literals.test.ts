import { RuleTester } from 'eslint';

import rule from './no-language-literals';

const ruleTester = new RuleTester({
  languageOptions: {
    ecmaVersion: 'latest',
    sourceType: 'module',
    parserOptions: { ecmaFeatures: { jsx: true } },
  },
});

const error = { messageId: 'languageLiteral' };

ruleTester.run('no-language-literals', rule, {
  valid: [
    "const word = 'hello';",
    "const word = 'ok';",
    "const route = 'settings';",
    // Not ISO 639 languages, though shaped like one.
    "const size = 'md';",
    "const unit = 'px';",
    // Uppercase-first: constants, not language codes.
    "const answer = 'OK';",
    "const k = 'KO';",
    // The script or region must be real too.
    "const s = 'zh-XX';",
    "const s = 'zh-Abcd';",
    // The unknown language names no language, so shared code may use it.
    "const lang = 'und';",
    "const lang = 'und-Hani';",
    "const lang = lesson.language ?? 'und';",
    // Core terms that happen to be codes ('new' is Newari, 'id' Indonesian).
    "const status = 'new';",
    "const columns = ['id', 'title'];",
    // Variants are out of scope.
    "const s = 'en-hello';",
    // Module names are not languages, even when they look like one ('os' is Ossetic).
    "import os from 'os';",
    "const os = require('os');",
    'const s = `${prefix}ko`;',
  ],
  invalid: [
    { code: "const lang = 'ko';", errors: [error] },
    { code: "const lang = 'zh';", errors: [error] },
    { code: "const lang = 'yue';", errors: [error] },
    { code: "const lang = 'zh-TW';", errors: [error] },
    { code: "const lang = 'zh-Hant-TW';", errors: [error] },
    { code: "const lang = 'zh-Hant';", errors: [error] },
    { code: "const lang = 'es-419';", errors: [error] },
    // Old data writes tags with underscores.
    { code: "const lang = 'zh_TW';", errors: [error] },
    // Deprecated codes are still languages ('iw' is Hebrew).
    { code: "const lang = 'iw';", errors: [error] },
    // Real codes that are also words are reported; silence them with an eslint-disable comment.
    { code: "const size = 'sm';", errors: [error] },
    { code: 'const lang = `ja`;', errors: [error] },
    { code: "if (lesson.language === 'en') {}", errors: [error] },
    { code: "const voices = { 'th': [] };", errors: [error] },
    { code: '<Text lang="ko" />;', errors: [error] },
  ],
});
