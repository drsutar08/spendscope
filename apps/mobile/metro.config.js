// Expo's defaults already handle npm workspaces: they watch the repo root and resolve the shared
// @bsa/core package (its "main" is the TypeScript source) through the root node_modules.
const { getDefaultConfig } = require('expo/metro-config');

module.exports = getDefaultConfig(__dirname);
