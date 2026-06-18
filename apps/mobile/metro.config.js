const { getDefaultConfig } = require('@react-native/metro-config');
const path = require('node:path');

// Monorepo setup: Metro must watch the workspace root so it can resolve
// `@dontforget/shared` and the hoisted root node_modules.
const projectRoot = __dirname;
const monorepoRoot = path.resolve(projectRoot, '../..');

const config = getDefaultConfig(projectRoot);

config.watchFolders = [monorepoRoot];
config.resolver.nodeModulesPaths = [
  path.resolve(projectRoot, 'node_modules'),
  path.resolve(monorepoRoot, 'node_modules'),
];

module.exports = config;
