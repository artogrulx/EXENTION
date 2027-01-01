import js from '@eslint/js';
import globals from 'globals';

export default [
  { ignores: ['vendor/', 'dist/', 'playwright-report/', 'test-results/'] },
  js.configs.recommended,
  {
    languageOptions: { globals: { ...globals.browser, chrome: 'readonly' } },
    rules: {
      eqeqeq: 'error',
      'no-eval': 'error',
      'no-implied-eval': 'error',
      'no-var': 'error',
      'prefer-const': 'error',
    },
  },
  { files: ['tests/**', '*.config.js'], languageOptions: { globals: globals.node } },
];
