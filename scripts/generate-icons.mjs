import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const OUT_DIR = path.join(process.cwd(), 'frontend', 'public', 'icons');
fs.mkdirSync(OUT_DIR, { recursive: true });

// Minimal pure-Node PNG encoder (RGB -> PNG) so no native image libs are needed on Windows.
function crc32(buf) {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc ^= buf[i];
    for (let j = 0; j < 8; j++) {
      crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function drawIconPng(size, maskable = false) {
  const raw = Buffer.alloc(size * (size * 3 + 1));
  const cx = size / 2;
  const cy = size / 2;
  const scale = maskable ? 0.72 : 0.92;
  const rBg = 0x1b, gBg = 0x43, bBg = 0x32; // forest green #1B4332
  const rCream = 0xfa, gCream = 0xf6, bCream = 0xef; // warm cream #FAF6EF
  const rAmber = 0xc9, gAmber = 0x7a, bAmber = 0x2b; // warm amber #C97A2B

  for (let y = 0; y < size; y++) {
    const rowStart = y * (size * 3 + 1);
    raw[rowStart] = 0; // filter byte
    for (let x = 0; x < size; x++) {
      const nx = (x - cx) / (size * 0.5 * scale);
      const ny = (y - cy) / (size * 0.5 * scale);

      let r = rBg, g = gBg, b = bBg;

      // Simple flame teardrop silhouette centered inside safe area
      const flameDist = Math.hypot(nx * 1.15, (ny - 0.12) * 0.85);
      const tipCut = ny < -0.1 ? Math.abs(nx) < (ny + 0.72) * 0.72 : true;
      const isOuterFlame = (flameDist < 0.56 && ny >= -0.08) || (ny >= -0.72 && ny < -0.08 && tipCut && Math.abs(nx) < 0.56);

      // Inner cream heart/glow
      const innerDist = Math.hypot(nx * 1.35, (ny - 0.25) * 1.05);
      const isInnerGlow = innerDist < 0.28;

      if (isOuterFlame) {
        r = rAmber;
        g = gAmber;
        b = bAmber;
      }
      if (isInnerGlow) {
        r = rCream;
        g = gCream;
        b = bCream;
      }

      const px = rowStart + 1 + x * 3;
      raw[px] = r;
      raw[px + 1] = g;
      raw[px + 2] = b;
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // RGB color type
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  return Buffer.concat([
    signature,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', zlib.deflateSync(raw)),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

// Save source SVG alongside generated PNG icons
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <rect width="512" height="512" rx="96" fill="#1B4332"/>
  <path d="M256 96c58 76 112 132 112 204a112 112 0 1 1-224 0c0-72 54-128 112-204z" fill="#C97A2B"/>
  <path d="M256 232c28 36 52 64 52 98a52 52 0 1 1-104 0c0-34 24-62 52-98z" fill="#FAF6EF"/>
</svg>
`;
fs.writeFileSync(path.join(OUT_DIR, 'icon.svg'), svg, 'utf8');
fs.writeFileSync(path.join(OUT_DIR, 'pwa-192x192.png'), drawIconPng(192, false));
fs.writeFileSync(path.join(OUT_DIR, 'pwa-512x512.png'), drawIconPng(512, false));
fs.writeFileSync(path.join(OUT_DIR, 'maskable-512x512.png'), drawIconPng(512, true));
console.log('Generated icons in frontend/public/icons/: icon.svg, pwa-192x192.png, pwa-512x512.png, maskable-512x512.png');
