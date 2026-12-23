import js from '@eslint/js';
import ts from 'typescript-eslint';
import vue from 'eslint-plugin-vue';

export default [
  { ignores: ['dist/**'] },
  js.configs.recommended,
  ...ts.configs.recommended,
  ...vue.configs['flat/essential'],
  { files: ['**/*.vue'], languageOptions: { parserOptions: { parser: ts.parser } }, rules: { 'no-undef': 'off' } },
  {
    files: ['test/*.mjs'],
    languageOptions: {
      globals: {
        process: 'readonly', URL: 'readonly', setTimeout: 'readonly', console: 'readonly',
        localStorage: 'readonly', document: 'readonly', window: 'readonly',
      },
    },
  },
];
