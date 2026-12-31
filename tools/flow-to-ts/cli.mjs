#!/usr/bin/env node
/**
 * Batch Flow -> TypeScript converter for facebook/react sources.
 *
 * Usage:
 *   node tools/flow-to-ts/cli.mjs \
 *     --in vendor/facebook-react/packages \
 *     --out src \
 *     --packages react,react-dom
 */
import fs from "node:fs";
import path from "node:path";
import { convertFlowToTs } from "./converter.mjs";

function parseArgs(argv) {
  const args = {};
  for (let i = 2; i < argv.length; i++) {
    if (argv[i].startsWith("--")) {
      args[argv[i].slice(2)] = argv[i + 1];
      i++;
    }
  }
  return args;
}

function collectFiles(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === "__tests__" || entry.name === "node_modules" || entry.name === "__snapshots__") continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) collectFiles(full, out);
    else if (entry.name.endsWith(".js")) out.push(full);
  }
  return out;
}

const args = parseArgs(process.argv);
const inputRoot = path.resolve(args.in ?? "vendor/facebook-react/packages");
const outputRoot = path.resolve(args.out ?? "src");
const packages = (args.packages ?? "react,react-dom").split(",").filter(Boolean);

let converted = 0;
let failed = 0;
const failures = [];

for (const pkg of packages) {
  const files = collectFiles(path.join(inputRoot, pkg));
  for (const file of files) {
    const rel = path.relative(inputRoot, file).replace(/\.js$/, ".ts");
    const dest = path.join(outputRoot, rel);
    try {
      const source = fs.readFileSync(file, "utf8");
      const ts = convertFlowToTs(source, file);
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      fs.writeFileSync(dest, ts);
      converted++;
    } catch (err) {
      failed++;
      failures.push(`${rel}: ${err.message}`);
    }
  }
}

console.log(`Flow -> TS: ${converted} converted, ${failed} failed`);
if (failures.length) {
  console.error(failures.join("\n"));
  process.exitCode = 1;
}
