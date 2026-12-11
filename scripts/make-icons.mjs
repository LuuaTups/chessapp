// Renders the app icons (knight on a green board corner) to public/icons with sharp.
import sharp from 'sharp';
import { mkdirSync } from 'node:fs';

const dir = new URL('../public/icons/', import.meta.url);
mkdirSync(dir, { recursive: true });

function svg(size, pad) {
  const s = size;
  const inner = s - pad * 2;
  const sq = inner / 4;
  let squares = '';
  for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) {
    squares += `<rect x="${pad + c * sq}" y="${pad + r * sq}" width="${sq}" height="${sq}" fill="${(r + c) % 2 ? '#769656' : '#eeeed2'}"/>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${s}" height="${s}" viewBox="0 0 ${s} ${s}">
  <rect width="${s}" height="${s}" fill="#262421"/>
  ${squares}
  <text x="50%" y="56%" text-anchor="middle" dominant-baseline="middle" font-family="DejaVu Sans, sans-serif" font-size="${inner * 0.78}" fill="#262421" stroke="#ffffff" stroke-width="${inner * 0.02}">♞</text>
</svg>`;
}

const jobs = [
  ['icon-192.png', 192, 0],
  ['icon-512.png', 512, 0],
  ['apple-touch-icon.png', 180, 0],
  ['icon-512-maskable.png', 512, 64],
];
for (const [name, size, pad] of jobs) {
  await sharp(Buffer.from(svg(size, pad))).png().toFile(new URL(name, dir).pathname);
}
console.log('icons done');
