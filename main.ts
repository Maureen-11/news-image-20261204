// news-image-20261204 entry: copy the finished front page to the output.
// Run locally with:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// In the grader it runs with no network, Node 22, and /output as the
// destination. The picture itself is entry.png beside this file; this
// program only moves it, checks it is a real PNG inside the limits,
// and proves the copy is byte-for-byte the same as the source.

import { copyFileSync, existsSync, mkdirSync, readFileSync, statSync } from "node:fs";
import { createHash } from "node:crypto";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const MAX_BYTES = 1048576;
const MAX_SIDE = 1024;
const PNG_MAGIC = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

function here(): string {
  return dirname(fileURLToPath(import.meta.url));
}

function sha256Of(path: string): string {
  return createHash("sha256").update(readFileSync(path)).digest("hex");
}

function readPngSize(bytes: Buffer): { width: number; height: number } {
  // PNG header: 8 magic bytes, then a 25-byte IHDR chunk.
  // Width lives at bytes 16..19, height at 20..23, big-endian.
  if (bytes.length < 24) throw new Error("entry.png is too short to be a PNG");
  for (let i = 0; i < PNG_MAGIC.length; i++) {
    if (bytes[i] !== PNG_MAGIC[i]) throw new Error("entry.png is not a PNG file");
  }
  if (bytes.toString("ascii", 12, 16) !== "IHDR") {
    throw new Error("entry.png has no IHDR chunk where a PNG must have one");
  }
  return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
}

function main(): void {
  const root = here();
  const source = join(root, "entry.png");
  if (!existsSync(source)) throw new Error(`missing ${source}`);

  const bytes = readFileSync(source);
  if (bytes.length > MAX_BYTES) {
    throw new Error(`entry.png is ${bytes.length} bytes, over the ${MAX_BYTES} cap`);
  }
  const size = readPngSize(bytes);
  if (size.width > MAX_SIDE || size.height > MAX_SIDE) {
    throw new Error(`entry.png is ${size.width}x${size.height}, over the ${MAX_SIDE} cap`);
  }
  // A whole PNG ends with the 12-byte IEND chunk; refuse a truncated file.
  const tail = bytes.subarray(bytes.length - 12);
  if (tail.toString("ascii", 4, 8) !== "IEND") {
    throw new Error("entry.png does not end with an IEND chunk");
  }

  const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
  mkdirSync(outDir, { recursive: true });
  const target = join(outDir, "entry.png");
  copyFileSync(source, target);

  const copied = statSync(target).size;
  if (copied !== bytes.length) {
    throw new Error(`copy came out ${copied} bytes, source was ${bytes.length}`);
  }
  const digest = sha256Of(target);
  if (digest !== sha256Of(source)) throw new Error("copy hash does not match source");
  console.log(`wrote ${target} (${copied} bytes, ${size.width}x${size.height}, sha256 ${digest})`);
}

main();
