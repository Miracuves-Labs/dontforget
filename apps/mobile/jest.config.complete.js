module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  setupFilesAfterEnv: ['<rootDir>/src/test/setup.ts'],
  testPathIgnorePatterns: [
    '<rootDir>/node_modules/',
    '<rootDir>/android/',
    '<rootDir>/ios/',
    '<rootDir>/e2e/',
  ],
  testMatch: ['<rootDir>/src/**/*.test.ts', '<rootDir>/src/**/*.test.tsx'],
  transform: {
    '^.+\\.(ts|tsx)$': 'ts-jest',
    '^.+\\.(js|jsx)$': 'babel-jest',
  },
  transformIgnorePatterns: [
    'node_modules/(?!(react-native|@react-native|@react-navigation|react-native-mmkv|react-native-quick-sqlite|@notifee|@react-native-firebase)/)',
  ],
  moduleFileExtensions: ['ts', 'tsx', 'js', 'jsx', 'json'],
  collectCoverage: true,
  collectCoverageFrom: [
    'src/**/*.{ts,tsx}',
    '!src/**/*.d.ts',
    '!src/test/**/*',
    '!src/**/__tests__/**/*',
    '!src/**/*.test.{ts,tsx}',
    // React components (screens, components, navigation, contexts) are
    // exercised by Maestro e2e (e2e/test-suite.yaml), not unit tests.
    // Including them here forces babel-jest to instrument JSX without
    // @babel/preset-react loaded, which crashes the coverage worker.
    '!src/screens/**/*',
    '!src/components/**/*',
    '!src/navigation/**/*',
    '!src/contexts/**/*',
    '!src/web/**/*',
    '!src/App.tsx',
    '!src/App.{full,simple}.tsx',
  ],
  coverageDirectory: 'coverage',
  coverageReporters: ['text', 'lcov', 'json-summary', 'html'],
  coverageThreshold: {
    // Per-directory thresholds only. No global threshold: Jest computes
    // the global aggregate across every instrumented file (including
    // untested ones like SettingsStore/api), which makes it misleading.
    // Raise these as coverage improves; do not lower without adding tests.
    './src/services/': {
      branches: 15,
      functions: 20,
      lines: 20,
      statements: 20,
    },
    './src/data/': {
      branches: 40,
      functions: 55,
      lines: 60,
      statements: 60,
    },
  },
  globals: {
    'ts-jest': {
      tsconfig: '<rootDir>/tsconfig.jest.json',
    },
  },
};
