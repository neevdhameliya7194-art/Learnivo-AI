// Website build only (metro.config.js, ADR-144): react-native-gesture-handler loads Reanimated and
// Worklets inside try/catch as optional extras. Learnivo's gestures run in plain JavaScript
// (runOnJS), so on the website these are reported as missing instead of adding ~700 KB.
throw new Error('Not included in the website build');
