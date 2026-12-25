import js from '@eslint/js';
import pluginCypress from 'eslint-plugin-cypress';
import globals from 'globals';

export default [
  { ignores: ['node_modules/**', 'reports/**'] },
  js.configs.recommended,
  {
    files: ['cypress/**/*.js'],
    ...pluginCypress.configs.recommended,
  },
  {
    files: ['*.js', 'scripts/**/*.mjs'],
    languageOptions: { globals: globals.node },
  },
];
