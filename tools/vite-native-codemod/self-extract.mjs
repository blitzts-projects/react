/**
 * Pack a scriptc-built native executable into a single self-extracting file.
 *
 * The launcher decodes a compressed payload into a content-addressed cache on
 * first run and execv()s the uncompressed executable, so distribution size and
 * warm-start latency are both optimal. No runtime dependency on xz or gzip:
 * the decoder is loaded via dlopen (liblzma.so.5 / libz.so.1).
 */
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import zlib from "node:zlib";

export const TRAILER_SIZE = 72;
const TRAILER_MAGIC = Buffer.from("BLITZSE1", "ascii");
const ALGO_XZ = 1;
const ALGO_ZLIB = 2;

function findCompiler() {
  for (const cc of ["cc", "gcc", "clang"]) {
    const r = spawnSync(cc, ["--version"], { stdio: "ignore" });
    if (r.status === 0) return cc;
  }
  return null;
}

function hasXz() {
  const r = spawnSync("xz", ["--version"], { stdio: "ignore" });
  return r.status === 0;
}

function compressPayload(binary, preferXz) {
  if (preferXz && hasXz()) {
    const r = spawnSync("xz", ["-6", "-c"], { input: binary, maxBuffer: binary.length * 2 });
    if (r.status === 0 && r.stdout.length > 0 && r.stdout.length < binary.length) {
      return { payload: r.stdout, algorithm: ALGO_XZ, name: "xz" };
    }
  }
  return { payload: zlib.deflateSync(binary, { level: 9 }), algorithm: ALGO_ZLIB, name: "deflate" };
}

export function buildTrailer({ payloadSize, originalSize, sha256, algorithm }) {
  const t = Buffer.alloc(TRAILER_SIZE);
  TRAILER_MAGIC.copy(t, 0);
  t[8] = 1; // version
  t[9] = algorithm;
  t.writeBigUInt64LE(BigInt(payloadSize), 12);
  t.writeBigUInt64LE(BigInt(originalSize), 20);
  Buffer.from(sha256, "hex").copy(t, 28);
  return t;
}

export function parseTrailer(buf) {
  if (buf.length < TRAILER_SIZE || !buf.subarray(0, 8).equals(TRAILER_MAGIC)) return null;
  return {
    version: buf[8],
    algorithm: buf[9],
    payloadSize: Number(buf.readBigUInt64LE(12)),
    originalSize: Number(buf.readBigUInt64LE(20)),
    sha256: buf.subarray(28, 60).toString("hex"),
  };
}

/**
 * @param {{ binaryPath: string, outPath: string, preferXz?: boolean }} opts
 */
export function packSelfExtract(opts) {
  const launcherSrc = path.join(import.meta.dirname, "self-extract-launcher.c");
  const cc = findCompiler();
  if (!cc) {
    throw new Error("self-extract packing requires a C compiler (cc/gcc/clang); pass --no-self-extract to emit a plain --strip binary");
  }
  const binary = fs.readFileSync(opts.binaryPath);
  const sha256 = crypto.createHash("sha256").update(binary).digest("hex");
  const { payload, algorithm, name } = compressPayload(binary, opts.preferXz !== false);
  const trailer = buildTrailer({
    payloadSize: payload.length,
    originalSize: binary.length,
    sha256,
    algorithm,
  });

  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "blitzts-pack-"));
  try {
    const launcher = path.join(tmp, "launcher");
    const linkArgs = process.platform === "linux" ? ["-ldl"] : [];
    const r = spawnSync(cc, ["-O2", "-o", launcher, launcherSrc, ...linkArgs], { stdio: "pipe" });
    if (r.status !== 0) {
      throw new Error(`launcher compile failed: ${r.stderr?.toString() || cc + " exited " + r.status}`);
    }
    const launcherBin = fs.readFileSync(launcher);
    const packed = Buffer.concat([launcherBin, payload, trailer]);
    fs.mkdirSync(path.dirname(path.resolve(opts.outPath)), { recursive: true });
    fs.writeFileSync(opts.outPath, packed);
    fs.chmodSync(opts.outPath, 0o755);
    return {
      outPath: opts.outPath,
      size: packed.length,
      originalSize: binary.length,
      payloadSize: payload.length,
      algorithm: name,
      cacheKey: sha256,
    };
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}
