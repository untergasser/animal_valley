#!/usr/bin/env node
/*
 * Writes three.js: the library Three.js as one ordinary script. Only needed for another version
 * of Three.js. Set it in package.json, then:
 *
 *     npm install
 *     npm run build:three
 *
 * The package consists of modules, and browsers load no modules under file:// (double-click).
 * So every module becomes a function here: what it imports comes from the modules before it, what
 * it exports is returned. Only the comments are removed, the code itself stays as it is.
 */
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.join(__dirname, '..');
const PACKAGE = path.join(ROOT, 'node_modules', 'three');
const MODULES = [             // each one only imports from those above it
  'build/three.core.js',
  'build/three.module.js',
  'examples/jsm/controls/OrbitControls.js',
];

const IMPORT = /^import \{([^}]*)\} from '[^']*';$/gm;
const PASSED_ON = /^export \{[^}]*\} from '[^']*';$/gm;
const EXPORT = /^export \{([^}]*)\};$/gm;
const COMMENT_BLOCK = /^[ \t]*\/\*(?:(?!\*\/)[^])*\*\/[ \t]*\n/gm;
const COMMENT_LINE = /^[ \t]*\/\/.*\n/gm;

/** "A, B as C" from an import or export becomes "A, B: C" or, the other way round, "A, C: B". */
function nameList(list, isExport) {
  const names = [];
  for (const entry of list.split(',')) {
    const [inside, outside] = entry.trim().split(' as ');
    if (inside === '') {
      continue;               // after the last comma
    }
    if (outside === undefined) {
      names.push(inside);
    } else if (isExport) {
      names.push(outside + ': ' + inside);
    } else {
      names.push(inside + ': ' + outside);
    }
  }
  return names.join(', ');
}

/** The module as a function that adds its exports to THREE. */
function convert(file) {
  const source = fs.readFileSync(path.join(PACKAGE, file), 'utf8');
  const code = source
    .replace(COMMENT_BLOCK, '')
    .replace(COMMENT_LINE, '')
    .replace(/\n{2,}/g, '\n')
    .replace(PASSED_ON, '')
    .replace(IMPORT, (statement, names) => `const { ${nameList(names, false)} } = THREE;`)
    .replace(EXPORT, (statement, names) => `return { ${nameList(names, true)} };`);
  if (/^\s*(import|export)\b/m.test(code)) {
    throw new Error('Unknown kind of import or export in ' + file);
  }
  return `// ${file}\nObject.assign(THREE, (() => {\n${code.trim()}\n})());\n`;
}

const { version } = JSON.parse(fs.readFileSync(path.join(PACKAGE, 'package.json'), 'utf8'));
const script = `/**
 * @license
 * Three.js ${version}, https://threejs.org
 * Copyright 2010-2026 Three.js Authors
 * SPDX-License-Identifier: MIT, see three.LICENSE.txt
 *
 * Written by tools/build_three.js, do not edit.
 */
const THREE = {};
(() => {
'use strict';
${MODULES.map(convert).join('')}})();
`;

// Before it replaces the old file: does it run, and is it the right version?
const { REVISION, WebGLRenderer, OrbitControls } = vm.runInNewContext(script + 'THREE');
if (version.split('.')[1] !== REVISION || !WebGLRenderer || !OrbitControls) {
  throw new Error('The new three.js does not work');
}
fs.writeFileSync(path.join(ROOT, 'three.js'), script);
fs.copyFileSync(path.join(PACKAGE, 'LICENSE'), path.join(ROOT, 'three.LICENSE.txt'));
console.log(`three.js: version ${version}, ${Math.round(script.length / 1024)} KB`);
