import tseslint from '@typescript-eslint/eslint-plugin';
import tsparser from '@typescript-eslint/parser';
import importPlugin from 'eslint-plugin-import';

const importBoundaries = {
  // Restrictions encoding the import boundary chart from
  // agentlab_mvp_docs/03_REPO_STRUCTURE.md section 8.
  zones: [
    {
      target: './packages/domain',
      from: [
        './packages/runtime',
        './packages/providers',
        './packages/tools',
        './packages/memory',
        './packages/evals',
        './packages/db',
        './packages/ui',
        './packages/test-utils',
        './apps',
      ],
      message: 'packages/domain must not import other internal packages.',
    },
    {
      target: './apps/web',
      from: ['./packages/runtime', './packages/db', './apps/api'],
      message: 'apps/web must not import runtime, db, or api code.',
    },
    {
      target: './packages/providers',
      from: ['./packages/runtime', './apps'],
      message: 'providers must not depend on runtime or apps.',
    },
    {
      target: './packages/tools',
      from: ['./packages/runtime', './apps'],
      message: 'tools must not depend on runtime or apps.',
    },
    {
      target: './packages/memory',
      from: ['./packages/runtime', './apps'],
      message: 'memory must not depend on runtime or apps.',
    },
    {
      target: './packages/evals',
      from: ['./packages/runtime', './apps'],
      message: 'evals must not depend on runtime or apps.',
    },
    {
      target: './packages/db',
      from: ['./packages/runtime', './apps/web'],
      message: 'db must not depend on runtime or web.',
    },
  ],
};

export default [
  {
    ignores: ['**/dist/**', '**/node_modules/**', '**/.turbo/**', '**/coverage/**'],
  },
  {
    files: ['**/*.ts', '**/*.tsx'],
    languageOptions: {
      parser: tsparser,
      parserOptions: {
        ecmaVersion: 2022,
        sourceType: 'module',
        ecmaFeatures: { jsx: true },
      },
    },
    plugins: {
      '@typescript-eslint': tseslint,
      import: importPlugin,
    },
    rules: {
      'no-unused-vars': 'off',
      '@typescript-eslint/no-unused-vars': [
        'warn',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
      'import/no-restricted-paths': ['error', importBoundaries],
      'no-console': 'off',
    },
  },
];
