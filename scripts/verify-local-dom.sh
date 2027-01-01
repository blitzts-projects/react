#!/usr/bin/env bash
# Verify starter templates against the locally generated @blitzts/dom package
# BEFORE publishing it. Override CORE_DIR / DOM_DIST for custom checkouts.
set -euo pipefail
REACT_ROOT="$(cd "$(dirname "$0")/.." && pwd)"
CORE_DIR="${CORE_DIR:-/workspace/core}"
DOM_DIST="${DOM_DIST:-$CORE_DIR/dist/npm/dom}"

# npm normalizes GitHub git dependencies to SSH; CI runners have no SSH key.
git config --global url."https://github.com/".insteadOf "ssh://git@github.com/"
git config --global url."https://github.com/".insteadOf "git@github.com:"

echo "=== Generating local @blitzts/dom ==="
(cd "$CORE_DIR" && node tools/publish/cli.mjs)

WORK="$(mktemp -d /tmp/blitzts-local-dom-XXXXXX)"
trap 'rm -rf "$WORK"' EXIT

for bundler in vite rsbuild; do
  for template in react vanilla; do
    dir="$WORK/$bundler-$template"
    echo "=== Local link check: $bundler / $template ==="
    node "$REACT_ROOT/tools/create-blitzts-app/cli.mjs" "$dir" \
      --bundler "$bundler" --template "$template" \
      --codemod "$REACT_ROOT/tools/vite-native-codemod/cli.mjs" >/dev/null
    (
      cd "$dir"
      node -e '
        const fs = require("node:fs");
        const pkg = JSON.parse(fs.readFileSync("package.json", "utf8"));
        const local = "file:" + process.argv[1];
        for (const section of ["dependencies", "devDependencies"]) {
          if (pkg[section] && pkg[section]["@blitzts/dom"]) {
            pkg[section]["@blitzts/dom"] = local;
          }
        }
        pkg.overrides = Object.assign({}, pkg.overrides, { "@blitzts/dom": local });
        fs.writeFileSync("package.json", JSON.stringify(pkg, null, 2) + "\n");
      ' "$DOM_DIST"
      npm install --allow-remote=all --allow-git=all --no-audit --no-fund >/dev/null
      cmp -s node_modules/@blitzts/dom/dom.ts "$DOM_DIST/dom.ts"
      npm run typecheck
      npm run native:check
    )
    test -z "$(find "$dir/.native" \( -name '*.js' -o -name '*.mjs' \))"
    echo "LOCAL DOM LINK OK: $bundler/$template"
  done
done
