// Metro config: Expo's defaults plus one website-only rule (ADR-144).
const path = require('path');
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);
const unavailable = path.join(__dirname, 'src', 'web-stubs', 'unavailable.js');
const optional = new Set(['react-native-reanimated', 'react-native-worklets']);
const defaultResolve = config.resolver.resolveRequest;

config.resolver.resolveRequest = (context, moduleName, platform) => {
  // Gesture handler's optional Reanimated support is not used (gestures run on the JS thread).
  if (platform === 'web' && optional.has(moduleName) && /react-native-gesture-handler[\\/].*reanimatedWrapper/.test(context.originModulePath)) {
    return { type: 'sourceFile', filePath: unavailable };
  }
  return (defaultResolve ?? context.resolveRequest)(context, moduleName, platform);
};

module.exports = config;
