module.exports = {
  extends: ['@dontforget/eslint-config'],
  parserOptions: {
    project: './tsconfig.json',
  },
  overrides: [
    {
      files: ['**/*.test.ts', '**/*.spec.ts'],
      env: {
        node: true,
        jest: true,
      },
      rules: {
        // Jest globals (describe/it/expect/beforeEach) are typed as `any`
        // without `@types/jest` resolution; the type-aware unsafe-* rules
        // fire on every assertion. These patterns are safe in test code.
        '@typescript-eslint/no-unsafe-call': 'off',
        '@typescript-eslint/no-unsafe-member-access': 'off',
        '@typescript-eslint/no-unsafe-assignment': 'off',
        '@typescript-eslint/no-unsafe-argument': 'off',
        '@typescript-eslint/no-explicit-any': 'off',
        '@typescript-eslint/unbound-method': 'off',
      },
    },
  ],
};
