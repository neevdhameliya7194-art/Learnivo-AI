/**
 * Expo config plugin: lets the Android native build work on Windows.
 *
 * Windows limits paths to 260 characters. React Native's generated code for
 * react-native-gesture-handler produces CMake object folders of ~280 characters, and the
 * Ninja bundled with the Android SDK cannot create them. CMAKE_OBJECT_PATH_MAX=250 makes
 * CMake replace over-long object folder names with a short hash (the build output is the
 * same). Only affects native builds (`npm run build:apk`); Expo Go and web are unaffected.
 */
const { withAppBuildGradle } = require('expo/config-plugins');

const LINE = '        externalNativeBuild { cmake { arguments "-DCMAKE_OBJECT_PATH_MAX=250" } }';

module.exports = function withShortCmakePaths(config) {
  return withAppBuildGradle(config, (cfg) => {
    const src = cfg.modResults.contents;
    if (!src.includes('CMAKE_OBJECT_PATH_MAX')) {
      const anchor = /(\n(\s*)defaultConfig \{\n)/;
      if (!anchor.test(src)) throw new Error('withShortCmakePaths: defaultConfig block not found in app/build.gradle');
      cfg.modResults.contents = src.replace(anchor, `$1${LINE}\n`);
    }
    return cfg;
  });
};
