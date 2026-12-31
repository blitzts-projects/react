#!/usr/bin/env node
/**
 * Apply scriptc-specific static adjustments to the generated TypeScript tree.
 *
 * Copies `generated/` -> `src/` and applies the minimal set of known fixes:
 *   1. Resolve React's bundler alias for ReactFiberConfig.dom.js
 *   2. Break circular imports by materializing static internals objects
 *   3. Keep `globals.d.ts` at the workspace root (already committed separately)
 */
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const from = path.join(root, "generated");
const to = path.join(root, "src");

fs.rmSync(to, { recursive: true, force: true });
fs.cpSync(from, to, { recursive: true });

function replace(rel, content) {
  const p = path.join(to, rel);
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, content);
}

// 1. Official bundler alias: react-reconciler/src/forks/ReactFiberConfig.dom.js
replace(
  "react-reconciler/src/ReactFiberConfig.ts",
  `// Official React bundler alias: ReactFiberConfig.dom.js resolves to the DOM
// host config plus the browser console config.
export * from 'react-dom-bindings/src/client/ReactFiberConfigDOM';
export * from 'react-client/src/ReactClientConsoleConfigBrowser';
`,
);

// 2. Break circular imports caused by `import * as React from 'react'` and
//    `import * as ReactDOM from 'react-dom'` in the shared internals modules.
replace(
  "shared/ReactSharedInternals.ts",
  `/** Static internals object: avoids the circular \`react\` import in scriptc. */
export interface SharedInternals {
  H: unknown;
  A: unknown;
  T: unknown;
  S: unknown;
  G: unknown;
  C: unknown;
  asyncContext: unknown;
  getCurrentStack: () => unknown;
  TaintRegistryValues: unknown;
  TaintRegistryPendingRequests: unknown;
  TaintRegistryObjects: unknown;
  TaintRegistryByteLengths: unknown;
}

const ReactSharedInternals: SharedInternals = {
  H: null,
  A: null,
  T: null,
  S: null,
  G: null,
  C: null,
  asyncContext: null,
  getCurrentStack: () => null,
  TaintRegistryValues: null,
  TaintRegistryPendingRequests: null,
  TaintRegistryObjects: null,
  TaintRegistryByteLengths: null,
};

export default ReactSharedInternals;
`,
);

replace(
  "shared/ReactDOMSharedInternals.ts",
  `/** Static internals object: avoids the circular \`react-dom\` import in scriptc. */
export interface ReactDOMInternals {
  d: Record<string, (...args: unknown[]) => unknown>;
  p: number;
  findDOMNode: (componentOrElement: unknown) => unknown;
}

const ReactDOMSharedInternals: ReactDOMInternals = {
  d: {},
  p: 0,
  findDOMNode: () => null,
};

export default ReactDOMSharedInternals;
`,
);

console.log("postprocess: generated -> src (alias + circular import fixes applied)");
