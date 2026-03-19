module.exports = {
  extends: ['@dontforget/eslint-config/react-native'],
  parserOptions: {
    project: './tsconfig.json',
    tsconfigRootDir: __dirname,
  },
  rules: {
    // Override any specific rules for the mobile app
  },
};