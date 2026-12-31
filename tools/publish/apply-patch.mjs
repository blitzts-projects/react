/**
 * Applies a unified diff to a generated TypeScript source string.
 *
 * Hunks are located by exact context match (preferring the recorded line
 * number, then searching forward from the previous hunk), so a vendor update
 * that shifts line numbers still applies cleanly. Any missing hunk throws
 * immediately instead of silently producing a partially patched file.
 */
export function applyUnifiedPatch(source, patchText, label) {
  const trailingNewline = source.endsWith("\n");
  const lines = source.replace(/\n$/, "").split("\n");
  const patchLines = patchText.replace(/\n$/, "").split("\n");
  let cursor = 0;
  let i = 0;
  while (i < patchLines.length) {
    if (!patchLines[i].startsWith("@@ ")) {
      i++;
      continue;
    }
    const m = patchLines[i].match(/^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/);
    if (!m) throw new Error(`Malformed hunk header in ${label}: ${patchLines[i]}`);
    const oldStart = Number(m[1]) - 1;
    i++;
    const oldLines = [];
    const newLines = [];
    while (i < patchLines.length && !patchLines[i].startsWith("@@ ")) {
      const pl = patchLines[i];
      if (pl.startsWith(" ")) {
        oldLines.push(pl.slice(1));
        newLines.push(pl.slice(1));
      } else if (pl.startsWith("-")) {
        oldLines.push(pl.slice(1));
      } else if (pl.startsWith("+")) {
        newLines.push(pl.slice(1));
      } else if (pl.startsWith("\\")) {
        i++;
        continue;
      } else {
        throw new Error(`Malformed patch line in ${label}: ${pl}`);
      }
      i++;
    }
    const matches = (pos) =>
      pos >= cursor && pos + oldLines.length <= lines.length &&
      oldLines.every((l, k) => lines[pos + k] === l);
    let idx = -1;
    if (matches(oldStart)) idx = oldStart;
    else {
      for (let k = cursor; k <= lines.length - oldLines.length; k++) {
        if (matches(k)) {
          idx = k;
          break;
        }
      }
    }
    if (idx < 0) throw new Error(`Failed to apply hunk at old line ${oldStart + 1} for ${label}`);
    lines.splice(idx, oldLines.length, ...newLines);
    cursor = idx + newLines.length;
  }
  return lines.join("\n") + (trailingNewline ? "\n" : "");
}
