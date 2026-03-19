/**
 * React Native configuration for monorepo
 * https://github.com/react-native-community/cli/blob/master/docs/configuration.md
 */

const path = require('path');

const projectRoot = __dirname;
const workspaceRoot = path.resolve(projectRoot, '../..');

module.exports = {
  root: projectRoot,
  dependencies: {
    // Exclude problematic dependencies that might cause issues with Expo Go
    '@react-native-firebase/app': {
      platforms: {
        android: {
          sourceDir: '../node_modules/@react-native-firebase/app/android',
          packageImportPath: 'io.invertase.firebase',
        },
      },
    },
  },
  // Ensure proper project structure recognition
  project: {
    ios: {},
    android: {},
  },
};