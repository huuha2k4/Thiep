import js from '@eslint/js';
import ts from 'typescript-eslint';

export default [
  { ignores: ['dist/**', 'src/generated/**'] },
  js.configs.recommended,
  ...ts.configs.recommended,
  {
    files: ['**/*.cjs'],
    languageOptions: {
      globals: {
        process: 'readonly', Buffer: 'readonly', console: 'readonly', fetch: 'readonly',
        setTimeout: 'readonly', URL: 'readonly', AbortSignal: 'readonly', require: 'readonly',
      },
    },
    rules: { '@typescript-eslint/no-require-imports': 'off' },
  },
];
