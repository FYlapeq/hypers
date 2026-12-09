// Tworzy ZASTĘPCZE pliki w assets/ (ikona + splash) z pikselowej owcy z gry.
// Podmień je na własne grafiki o tych samych nazwach i rozmiarach, potem `npm run assets`.
// Uruchomienie: node scripts/make-placeholder-assets.mjs
import { writeFileSync, mkdirSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const out = join(resolve(dirname(fileURLToPath(import.meta.url)), '..'), 'assets');
mkdirSync(out, { recursive: true });

// owca 16×16 z gry (owce/index.html, const SHEEP)
const SHEEP = ['', '', '', '......wWwwwWww..', '.....wwwwwwwwwW.', '.fff.wwWwwwwwwww', 'ffff.wwwwwwWwwww', 'fefffwwwwwwwwwWw', 'fffffwWwwwwwwwww', '.fff.wwwwwWwwww.', '.....wwWwwwwwWw.', '......ll....ll..', '......ll....ll..', '......ll....ll..', '.....ssssssssss.'];
const PAL = { w: [244, 242, 234, 255], W: [214, 209, 194, 255], f: [62, 48, 41, 255], e: [255, 255, 255, 255], l: [62, 48, 41, 255], s: [0, 0, 0, 60] };
const hex = (h, a = 255) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16), a];

const CRC = new Int32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c; });
const crc = (b) => { let c = -1; for (const x of b) c = CRC[(c ^ x) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; };
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td));
  return Buffer.concat([len, td, c]);
}
function png(size, bg, sheepPx) {
  const px = Buffer.alloc(size * size * 4);
  for (let i = 0; i < size * size; i++) px.set(bg, i * 4);
  if (sheepPx) {
    const cell = Math.floor(sheepPx / 16), off = Math.floor((size - cell * 16) / 2);
    SHEEP.forEach((row, y) => [...row.padEnd(16, '.')].forEach((ch, x) => {
      if (ch === '.') return; const c = PAL[ch];
      for (let yy = 0; yy < cell; yy++) for (let xx = 0; xx < cell; xx++) {
        const i = ((off + y * cell + yy) * size + off + x * cell + xx) * 4, a = c[3] / 255;
        for (let k = 0; k < 3; k++) px[i + k] = Math.round(c[k] * a + px[i + k] * (1 - a));
        px[i + 3] = Math.max(px[i + 3], c[3]);
      }
    }));
  }
  const raw = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y++) px.copy(raw, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4);
  const ih = Buffer.alloc(13); ih.writeUInt32BE(size, 0); ih.writeUInt32BE(size, 4); ih[8] = 8; ih[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ih), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

const files = {
  'icon-only.png': png(1024, hex('#5d9c37'), 704),            // iOS i starsze Androidy: pełna ikona, bez przezroczystości
  'icon-foreground.png': png(1024, [0, 0, 0, 0], 576),         // Android adaptive: warstwa przednia (owca w bezpiecznej strefie)
  'icon-background.png': png(1024, hex('#5d9c37')),            // Android adaptive: tło
  'splash.png': png(2732, hex('#e6eed3'), 384),                // ekran startowy: jasne, jednolite tło + mała owca
  'splash-dark.png': png(2732, hex('#131a11'), 384)            // ekran startowy w trybie ciemnym
};
for (const [name, buf] of Object.entries(files)) { writeFileSync(join(out, name), buf); console.log('assets/' + name, buf.length + ' B'); }
