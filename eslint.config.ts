// https://docs.expo.dev/guides/using-eslint/
// ESLint loads this TypeScript config through jiti.
import { defineConfig, globalIgnores } from 'eslint/config';
import expoConfig from 'eslint-config-expo/flat';

import local from './eslint-rules';

export default defineConfig([
  expoConfig,
  globalIgnores(['dist/*', '.expo/*']),
  {
    // Dialogs go through useConfirm and useNotice (src/components/confirm-dialog.tsx), drawn in the
    // app's colors, and working in the browser too.
    files: ['src/**/*.{js,jsx,ts,tsx}'],
    rules: {
      'no-alert': 'error',
      'no-restricted-imports': [
        'error',
        {
          paths: [
            {
              name: 'react-native',
              importNames: ['Alert'],
              message:
                "Use useConfirm or useNotice (src/components/confirm-dialog.tsx): Alert takes Expo Go's theme on Android, and does nothing on the web.",
            },
          ],
        },
      ],
    },
  },
  {
    // Language codes are allowed only in each language's folder, the registry, and tests.
    files: ['src/**/*.{js,jsx,ts,tsx}'],
    ignores: [
      'src/languages/*/**',
      'src/languages/registry.ts',
      '**/*.test.{js,jsx,ts,tsx}',
      '**/__tests__/**',
    ],
    plugins: { local },
    rules: {
      'local/no-language-literals': 'error',
    },
  },
]);
