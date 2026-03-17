/**
 * Generates all required Tauri icon sizes from a source PNG.
 *
 * Usage:
 *   node scripts/generate-icons.mjs [path/to/source.png]
 *
 * Requires: @tauri-apps/cli installed (npm install --save-dev @tauri-apps/cli@2)
 *
 * If no source PNG is provided, a placeholder indigo square is created.
 */

import { execSync }    from "child_process";
import { writeFileSync, mkdirSync, existsSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";
import zlib from "zlib";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT      = join(__dirname, "..");
const ICONS_DIR = join(ROOT, "src-tauri", "icons");
const ASSETS    = join(ROOT, "assets");

mkdirSync(ICONS_DIR, { recursive: true });
mkdirSync(ASSETS,    { recursive: true });

// ── Minimal PNG writer (no external deps) ─────────────────────────────────
function crc32(buf) {
  let crc = 0xffffffff;
  const table = [];
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let j = 0; j < 8; j++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    table[i] = c;
  }
  for (const byte of buf) crc = table[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const typeBytes = Buffer.from(type);
  const body      = Buffer.concat([typeBytes, data]);
  const len       = Buffer.allocUnsafe(4); len.writeUInt32BE(data.length);
  const crcBuf    = Buffer.allocUnsafe(4); crcBuf.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crcBuf]);
}

function makePNG(size, r, g, b) {
  const signature = Buffer.from([0x89, 80, 78, 71, 13, 10, 26, 10]);

  // IHDR
  const ihdrData = Buffer.allocUnsafe(13);
  ihdrData.writeUInt32BE(size, 0);
  ihdrData.writeUInt32BE(size, 4);
  ihdrData[8]  = 8;  // bit depth
  ihdrData[9]  = 2;  // color type: truecolor
  ihdrData[10] = 0;  // compression
  ihdrData[11] = 0;  // filter
  ihdrData[12] = 0;  // interlace

  // Raw image data: one filter byte (0 = None) + RGB per row
  const raw = Buffer.allocUnsafe(size * (1 + size * 3));
  for (let y = 0; y < size; y++) {
    raw[y * (1 + size * 3)] = 0;
    for (let x = 0; x < size; x++) {
      const off = y * (1 + size * 3) + 1 + x * 3;
      raw[off]     = r;
      raw[off + 1] = g;
      raw[off + 2] = b;
    }
  }

  const compressed = zlib.deflateSync(raw);
  return Buffer.concat([
    signature,
    chunk("IHDR", ihdrData),
    chunk("IDAT", compressed),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

// ── Main ──────────────────────────────────────────────────────────────────
const sourcePng = process.argv[2] ?? join(ASSETS, "app-icon.png");

if (!existsSync(sourcePng)) {
  // Create a 1024×1024 indigo (#4f46e5) placeholder
  console.log("Creating placeholder icon (indigo square)…");
  writeFileSync(sourcePng, makePNG(1024, 0x4f, 0x46, 0xe5));
  console.log(`  → ${sourcePng}`);
}

console.log("Generating all Tauri icon sizes…");
try {
  execSync(`npx tauri icon "${sourcePng}"`, {
    cwd: ROOT,
    stdio: "inherit",
  });
  console.log("✓ Icons generated in src-tauri/icons/");
} catch (e) {
  console.error("Icon generation failed:", e.message);
  process.exit(1);
}
