/**
 * Integration check: the npm patch table still matches the pinned packages.
 * Never writes to /workspace/openidea/node_modules; works on a temp copy.
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { PATCHES, applyPatches } from "./patch-npm.mjs";

const realRoot = "/workspace/openidea/node_modules";
const pnpmDir = path.join(realRoot, ".pnpm");

function resolveReal(pkg) {
  const direct = path.join(realRoot, pkg);
  if (fs.existsSync(direct)) return direct;
  const key = pkg.replace("/", "+");
  for (const ent of fs.readdirSync(pnpmDir)) {
    if (ent === key || ent.startsWith(key + "@")) {
      const candidate = path.join(pnpmDir, ent, "node_modules", pkg);
      if (fs.existsSync(candidate)) return candidate;
    }
  }
  throw new Error(`missing real package: ${pkg}`);
}

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "blitz-npm-patch-"));
try {
  for (const pkg of [...new Set(PATCHES.map((p) => p.pkg))]) {
    const src = fs.realpathSync(resolveReal(pkg));
    const dst = path.join(tmp, pkg);
    fs.mkdirSync(path.dirname(dst), { recursive: true });
    fs.cpSync(src, dst, { recursive: true, dereference: false });
  }
  const applied = applyPatches(tmp);
  assert.equal(applied, PATCHES.length, "every patch must match exactly once");
  assert.throws(() => applyPatches(tmp), /expected 1 match/, "patch drift detection must fire");
  console.log(`npm patch table verified: ${applied} patches`);
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}
