import js from '@eslint/js';
import globals from 'globals';

export default [
  js.configs.recommended,
  { files: ['*.mjs'], languageOptions: { globals: globals.node } },
  { files: ['public/**/*.js'], languageOptions: { globals: globals.browser } },
  { files: ['public/sw.js'], languageOptions: { globals: globals.serviceworker } },
];
