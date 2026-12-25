import js from '@eslint/js';
import playwright from 'eslint-plugin-playwright';
import globals from 'globals';

export default [
  { ignores: ['node_modules/', 'playwright-report/', 'test-results/', 'reports/'] },
  js.configs.recommended,
  {
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      globals: { ...globals.node, ...globals.browser },
    },
  },
  {
    ...playwright.configs['flat/recommended'],
    files: ['specs/**/*.js', 'fixtures/**/*.js'],
    rules: {
      ...playwright.configs['flat/recommended'].rules,
      // Funções auxiliares que concentram asserções.
      'playwright/expect-expect': [
        'warn',
        { assertFunctionNames: ['expectTotals', 'expectInert', 'checkA11y'] },
      ],
    },
  },
];
