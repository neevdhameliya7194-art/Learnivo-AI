/**
 * Build-time import rewrites that keep the website's first download small (ADR-144).
 *
 * Metro (the bundler) does not drop unused exports, so importing one name from a package's index
 * file bundles everything that index re-exports. Two indexes were costly:
 *  - lucide-react-native: every icon (~2.3 MB) for the ~100 the app uses;
 *  - @learnivo/shared: all 135 modules (labs, quizzes, schemas) on every screen.
 * Each plugin maps exported names to the one file that defines them and rewrites
 * `import { a, b } from 'pkg'` into imports of those files. Names it cannot map stay on the
 * original import, so a miss only costs size, never correctness. Tested in test/babel-plugins.test.ts.
 */
/* global __dirname */
const fs = require('fs');
const path = require('path');

const slash = (p) => p.split(path.sep).join('/');

/**
 * The installed package's dist/esm folder, found by walking up node_modules folders from here
 * (not require.resolve: Jest maps the package to a mock, and its "exports" hide package.json).
 */
function lucideEsmDir() {
  for (let d = __dirname; ; d = path.dirname(d)) {
    const dir = path.join(d, 'node_modules', 'lucide-react-native', 'dist', 'esm');
    if (fs.existsSync(path.join(dir, 'lucide-react-native.mjs'))) return dir;
    if (path.dirname(d) === d) throw new Error('lucide-react-native not found');
  }
}

let lucide = null;
/** Lucide name (including aliases such as AlarmCheck) → absolute icon file. */
function lucideIconFiles() {
  if (lucide) return lucide;
  lucide = new Map();
  try {
    const dir = lucideEsmDir();
    const src = fs.readFileSync(path.join(dir, 'lucide-react-native.mjs'), 'utf8');
    const line = /export \{([^}]*)\} from '\.\/icons\/([a-z0-9-]+)\.mjs';/g;
    for (let m; (m = line.exec(src)); ) {
      const file = slash(path.join(dir, 'icons', `${m[2]}.mjs`));
      for (const part of m[1].split(',')) {
        const name = part.trim().match(/^default as ([A-Za-z0-9_]+)$/)?.[1];
        if (name) lucide.set(name, { file, kind: 'default' });
      }
    }
  } catch {
    // Package layout changed: keep the normal import (bigger, but correct).
  }
  return lucide;
}

let shared = null;
/** @learnivo/shared value export → absolute module file, read from the index's `export *` lines. */
function sharedExportFiles() {
  if (shared) return shared;
  shared = new Map();
  try {
    const dir = path.join(__dirname, '..', 'packages', 'shared', 'src');
    const index = fs.readFileSync(path.join(dir, 'index.ts'), 'utf8');
    for (const m of index.matchAll(/^export \* from '\.\/([A-Za-z0-9_-]+)';$/gm)) {
      const file = slash(path.join(dir, `${m[1]}.ts`));
      const src = fs.readFileSync(file, 'utf8');
      // Values only: types and interfaces are erased by TypeScript before bundling.
      for (const e of src.matchAll(/^export (?:declare )?(?:async )?(?:function\*?|const|let|var|class|enum) ([A-Za-z0-9_$]+)/gm)) {
        if (!shared.has(e[1])) shared.set(e[1], { file, kind: 'named' });
      }
      // Re-exports such as `export { a, b as c };` or `export { a } from './x';` (not `export type {…}`):
      // the name is a value of this file too, so importing it from here is equivalent.
      for (const e of src.matchAll(/^export \{([^}]*)\}(?: from '[^']+')?;/gm)) {
        for (const part of e[1].split(',')) {
          const spec = part.trim();
          if (!spec || spec.startsWith('type ')) continue;
          const name = spec.split(/\s+as\s+/).pop().trim();
          if (/^[A-Za-z0-9_$]+$/.test(name) && !shared.has(name)) shared.set(name, { file, kind: 'named' });
        }
      }
    }
  } catch {
    shared = new Map();
  }
  return shared;
}

function rewriteImports(source, table) {
  return ({ types: t }) => ({
    name: `learnivo-split-${source}`,
    visitor: {
      ImportDeclaration(p) {
        if (p.node.source.value !== source || p.node.importKind === 'type') return;
        const files = table();
        const keep = [];
        const split = [];
        for (const s of p.node.specifiers) {
          const imported = t.isImportSpecifier(s) ? (t.isIdentifier(s.imported) ? s.imported.name : s.imported.value) : null;
          const hit = imported && s.importKind !== 'type' ? files.get(imported) : undefined;
          if (!hit) keep.push(s);
          else if (hit.kind === 'default') split.push(t.importDeclaration([t.importDefaultSpecifier(t.identifier(s.local.name))], t.stringLiteral(hit.file)));
          else split.push(t.importDeclaration([t.importSpecifier(t.identifier(s.local.name), t.identifier(imported))], t.stringLiteral(hit.file)));
        }
        if (!split.length) return;
        if (keep.length) {
          p.node.specifiers = keep;
          p.insertAfter(split);
        } else p.replaceWithMultiple(split);
      },
    },
  });
}

module.exports = {
  lucideIconFiles,
  sharedExportFiles,
  lucideSingleIcons: rewriteImports('lucide-react-native', lucideIconFiles),
  sharedSingleModules: rewriteImports('@learnivo/shared', sharedExportFiles),
};
