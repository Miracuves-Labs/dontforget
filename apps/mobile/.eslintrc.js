module.exports = {
  root: true,
  extends: ['@dontforget/eslint-config/react-native'],
  parserOptions: {
    project: './tsconfig.json',
    tsconfigRootDir: __dirname,
  },
  // Don't lint build artifacts, native project files, or root config files
  // (they're outside tsconfig's include set and trip parserOptions.project).
  ignorePatterns: [
    'coverage/**',
    'dist/**',
    '.expo/**',
    'node_modules/**',
    'android/**',
    'ios/**',
    'e2e/**',
    'web-build/**',
    '*.js',
    '*.json',
    'vite.config.ts',
    'validate-2tap-core.ts',
    'demo-2tap-core.ts',
    'src/web/**',
    'src/test/**',
    'src/**/__tests__/**',
    'src/**/*.test.ts',
    'src/**/*.test.tsx',
    'src/**/*.spec.ts',
    'src/**/*.spec.tsx',
  ],
  rules: {
    // React Native style sheets use color literals and inline styles pervasively.
    // These rules fire on every style declaration without catching real bugs.
    'react-native/no-color-literals': 'off',
    'react-native/no-inline-styles': 'off',
    'react-native/sort-styles': 'off',
    'react-native/split-platform-components': 'off',

    // JSX text routinely includes apostrophes in user-facing copy.
    // Forcing HTML entities in RN Text is noise without value.
    'react/no-unescaped-entities': 'off',

    // Third-party RN SDKs (notifee, react-native-app-auth, react-native-mmkv,
    // react-native-purchases, etc.) return `any` from native bridges and
    // declare `async` wrappers around synchronous native calls.
    '@typescript-eslint/no-explicit-any': 'warn',
    '@typescript-eslint/no-unsafe-assignment': 'off',
    '@typescript-eslint/no-unsafe-member-access': 'off',
    '@typescript-eslint/no-unsafe-call': 'off',
    '@typescript-eslint/no-unsafe-argument': 'off',
    '@typescript-eslint/no-unsafe-return': 'off',
    '@typescript-eslint/require-await': 'off',
    '@typescript-eslint/restrict-template-expressions': 'off',
    '@typescript-eslint/prefer-nullish-coalescing': 'off',
    '@typescript-eslint/prefer-optional-chain': 'warn',

    // onPress / onSubmit handlers in RN frequently call async functions; the
    // misused-promises rule fires on every legitimate fire-and-forget handler.
    '@typescript-eslint/no-misused-promises': [
      'error',
      {
        checksVoidReturn: {
          attributes: false,
        },
      },
    ],
  },
  overrides: [
    {
      files: ['**/*.test.ts', '**/*.test.tsx', '**/*.spec.ts'],
      env: { node: true, jest: true },
      rules: {
        '@typescript-eslint/no-explicit-any': 'off',
        '@typescript-eslint/no-unsafe-call': 'off',
        '@typescript-eslint/no-unsafe-member-access': 'off',
        '@typescript-eslint/no-unsafe-assignment': 'off',
        '@typescript-eslint/no-unsafe-argument': 'off',
        '@typescript-eslint/no-unsafe-return': 'off',
        '@typescript-eslint/no-floating-promises': 'off',
        '@typescript-eslint/no-misused-promises': 'off',
        '@typescript-eslint/no-non-null-assertion': 'off',
        '@typescript-eslint/unbound-method': 'off',
        '@typescript-eslint/no-unused-vars': ['warn', { argsIgnorePattern: '^_' }],
      },
    },
  ],
};
