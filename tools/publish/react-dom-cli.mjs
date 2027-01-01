#!/usr/bin/env node
/**
 * Generates the @blitzts/react-dom npm package: the DOM host configuration
 * adapter that binds the statically compiled React 19 reconciler to @blitzts/dom
 * (Blitz C ABI). Ships uncompiled `.ts` sources with `"scriptc": { "source": true }`.
 *
 * Usage:
 *   node tools/publish/react-dom-cli.mjs
 *   node tools/publish/react-dom-cli.mjs --pack
 *   node tools/publish/react-dom-cli.mjs --scope @blitzts --version 19.3.7 --publish --yes
 */
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";

const ROOT = path.resolve(import.meta.dirname, "../..");
const SRC = path.join(ROOT, "dom-adapter");
const OUT = path.join(ROOT, "dist/npm/react-dom");
const FILES = ["client.ts", "host-config.ts", "index.ts"];

function parseArgs(argv) {
  const args = { scope: "@blitzts", version: "19.3.15", tag: "latest", registry: "", access: "public", publish: false, pack: false, yes: false };
  const flags = new Set(["publish", "pack", "yes"]);
  for (let i = 2; i < argv.length; i++) {
    const raw = argv[i];
    if (!raw.startsWith("--")) continue;
    const key = raw.slice(2);
    if (flags.has(key)) args[key] = true;
    else if (i + 1 < argv.length) args[key] = argv[++i];
    else throw new Error(`Missing value for --${key}`);
  }
  return args;
}

function main() {
  const args = parseArgs(process.argv);
  const scope = args.scope ? (args.scope.startsWith("@") ? args.scope : `@${args.scope}`) : "";
  const pkgName = scope ? `${scope}/react-dom` : "react-dom";
  const coreName = scope ? `${scope}/react` : "react";
  fs.rmSync(OUT, { recursive: true, force: true });
  fs.mkdirSync(OUT, { recursive: true });
  for (const name of FILES) fs.copyFileSync(path.join(SRC, name), path.join(OUT, name));
  fs.copyFileSync(path.join(ROOT, "LICENSE"), path.join(OUT, "LICENSE"));
  fs.writeFileSync(path.join(OUT, "README.md"), `# ${pkgName}\n\nReactDOM client and DOM host configuration for the statically compiled React 19 reconciler, bound to \`@blitzts/dom\` (Blitz C ABI). Ships uncompiled \`.ts\` sources only, 0 \`any\`, 0 \`__DEV__\`.\n\n\`\`\`bash\nnpm install ${pkgName}@${args.version} ${coreName}@${args.version} @blitzts/dom@0.3.0\n\`\`\`\n`);

  const pkgJson = {
    name: pkgName,
    version: args.version,
    description: "ReactDOM client + DOM host config for scriptc AOT + Blitz DOM.",
    keywords: ["react", "react-dom", "scriptc", "blitz", "typescript"],
    homepage: "https://github.com/blitzts-projects/react",
    license: "MIT",
    type: "module",
    main: "./index.ts",
    types: "./index.ts",
    scriptc: { source: true },
    exports: {
      ".": "./index.ts",
      "./client": "./client.ts",
      "./host-config": "./host-config.ts",
      "./package.json": "./package.json",
    },
    files: ["LICENSE", "README.md", "**/*.ts"],
    sideEffects: false,
    dependencies: { [coreName]: `^${args.version}`, "@blitzts/dom": "^0.3.0" },
    repository: { type: "git", url: "https://github.com/blitzts-projects/react.git", directory: "dist/npm/react-dom" },
  };
  fs.writeFileSync(path.join(OUT, "package.json"), JSON.stringify(pkgJson, null, 2) + "\n");

  const anyRe = /:\s*any\b|<any>|as any\b|Array<any>|any\[\]/;
  for (const name of FILES) {
    const text = fs.readFileSync(path.join(OUT, name), "utf8");
    if (anyRe.test(text)) { console.error(`${name}: contains \`any\``); process.exitCode = 1; return; }
    if (text.includes("__DEV__")) { console.error(`${name}: contains \`__DEV__\``); process.exitCode = 1; return; }
  }
  console.log(`Generated ${pkgName}@${args.version}: ${FILES.length} native .ts files, 0 \`any\`, 0 \`__DEV__\`.`);
  if (args.pack || args.publish) {
    const npmArgs = args.pack ? ["pack", "--dry-run", OUT] : ["publish", OUT, "--tag", args.tag, "--access", args.access];
    if (args.registry) npmArgs.push("--registry", args.registry);
    if (args.publish && args.yes) npmArgs.push("--yes");
    const r = spawnSync("npm", npmArgs, { stdio: "inherit" });
    if (r.status !== 0) process.exitCode = r.status || 1;
  }
}

main();
