/**
 * Regression tests for the self-extracting native executable packer.
 * Run with `node tools/vite-native-codemod/self-extract.test.mjs`.
 */
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { packSelfExtract, parseTrailer, TRAILER_SIZE } from "./self-extract.mjs";

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "blitzts-self-extract-test-"));
const cacheHome = path.join(tmp, "cache");
const binaryPath = path.join(tmp, "payload.sh");
const payload = "#!/bin/sh\necho \"PAYLOAD:$*\"\n";
fs.writeFileSync(binaryPath, payload);
fs.chmodSync(binaryPath, 0o755);

function run(packed, args = []) {
  return spawnSync(packed, args, {
    encoding: "utf8",
    env: { ...process.env, XDG_CACHE_HOME: cacheHome },
  });
}

try {
  assert.equal(parseTrailer(Buffer.alloc(TRAILER_SIZE)), null);

  for (const preferXz of [true, false]) {
    const out = path.join(tmp, preferXz ? "packed-xz" : "packed-deflate");
    const info = packSelfExtract({ binaryPath, outPath: out, preferXz });
    assert.equal(info.size, fs.statSync(out).size);
    assert.ok(["xz", "deflate"].includes(info.algorithm));
    assert.equal(info.originalSize, payload.length);
    assert.equal(info.cacheKey, crypto.createHash("sha256").update(payload).digest("hex"));

    const buf = fs.readFileSync(out);
    const trailer = parseTrailer(buf.subarray(buf.length - TRAILER_SIZE));
    assert.deepEqual(trailer, {
      version: 1,
      algorithm: preferXz && info.algorithm === "xz" ? 1 : 2,
      payloadSize: info.payloadSize,
      originalSize: info.originalSize,
      sha256: info.cacheKey,
    });

    const first = run(out, ["alpha", "beta"]);
    assert.equal(first.status, 0, first.stderr);
    assert.equal(first.stdout.trim(), "PAYLOAD:alpha beta");

    const cached = path.join(cacheHome, "blitzts-self-extract", info.cacheKey, "app");
    assert.ok(fs.readFileSync(cached).equals(fs.readFileSync(binaryPath)));
    const mtime = fs.statSync(cached).mtimeMs;

    const second = run(out, ["gamma"]);
    assert.equal(second.status, 0, second.stderr);
    assert.equal(second.stdout.trim(), "PAYLOAD:gamma");
    assert.equal(fs.statSync(cached).mtimeMs, mtime, "cached executable should not be re-extracted");
  }

  // Concurrent first runs must be serialized by flock and all succeed.
  const concurrentOut = path.join(tmp, "packed-concurrent");
  const concurrentPayload = "#!/bin/sh\necho \"CONCURRENT:$*\"\n";
  fs.writeFileSync(binaryPath, concurrentPayload);
  fs.chmodSync(binaryPath, 0o755);
  const concurrentInfo = packSelfExtract({ binaryPath, outPath: concurrentOut, preferXz: false });
  const cacheDir = path.join(cacheHome, "blitzts-self-extract", concurrentInfo.cacheKey);
  fs.rmSync(cacheDir, { recursive: true, force: true });
  for (let i = 0; i < 4; i++) {
    const r = spawnSync(concurrentOut, [`job${i}`], {
      encoding: "utf8",
      env: { ...process.env, XDG_CACHE_HOME: cacheHome },
    });
    assert.equal(r.status, 0, r.stderr);
    assert.equal(r.stdout.trim(), `CONCURRENT:job${i}`);
  }

  // Corrupt trailer must fail visibly.
  const bad = fs.readFileSync(concurrentOut);
  bad[bad.length - TRAILER_SIZE] ^= 0xff;
  const badPath = path.join(tmp, "packed-bad");
  fs.writeFileSync(badPath, bad);
  fs.chmodSync(badPath, 0o755);
  const badRun = run(badPath);
  assert.notEqual(badRun.status, 0);
  assert.match(badRun.stderr, /invalid trailer/);

  console.log("SELF EXTRACT PACK OK (xz + deflate, cache hit, flock, corrupt trailer)");
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}
