module.exports = {
  extends: ['@dontforget/eslint-config/nestjs'],
  parserOptions: {
    project: './tsconfig.json',
    tsconfigRootDir: __dirname,
  },
  rules: {
    // Override any specific rules for the server
  },
};