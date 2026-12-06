// Icons are decorative in tests; lucide ships .mjs which Jest can't load as CommonJS.
const React = require('react');
module.exports = new Proxy(
  { __esModule: true },
  { get: (target, name) => (name in target ? target[name] : function Icon() { return React.createElement('View', null); }) },
);
