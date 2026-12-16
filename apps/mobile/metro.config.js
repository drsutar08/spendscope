// Expo SDK 52+ detects npm workspaces automatically; this file only makes the
// shared package's TypeScript source explicit so Metro watches it.
const { getDefaultConfig } = require('expo/metro-config');
const path = require('path');

const projectRoot = __dirname;
const workspaceRoot = path.resolve(projectRoot, '../..');
const config = getDefaultConfig(projectRoot);

config.watchFolders = [workspaceRoot];
config.resolver.nodeModulesPaths = [
  path.resolve(projectRoot, 'node_modules'),
  path.resolve(workspaceRoot, 'node_modules'),
];
config.resolver.extraNodeModules = {
  '@bsa/core': path.resolve(workspaceRoot, 'packages/core'),
};

module.exports = config;
