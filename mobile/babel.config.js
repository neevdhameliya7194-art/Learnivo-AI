/**
 * Babel config: Expo's default preset plus two import rewrites that keep bundles small
 * (see babel-plugins.js and ADR-144). Unit tests keep the original imports, because Jest maps
 * lucide-react-native to a lightweight mock.
 */
const { lucideSingleIcons, sharedSingleModules } = require('./babel-plugins');

module.exports = function (api) {
  const test = api.env('test');
  api.cache.using(() => (test ? 'test' : 'app'));
  return {
    presets: ['babel-preset-expo'],
    plugins: test ? [] : [lucideSingleIcons, sharedSingleModules],
  };
};
