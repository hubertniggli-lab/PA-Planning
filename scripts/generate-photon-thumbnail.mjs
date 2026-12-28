#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

const W = 1280;
const H = 720;
const GOLD = '#e8bc72';
const GOLD_BRIGHT = '#f5d495';
const IVORY = '#f6f2e9';

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function buildSvg() {
  const rand = mulberry32(20270407);
  const stars = [];
  const palette = ['#dce8ff', '#eef2ff', '#fff6e8', '#ffe3b8', '#c7dcff'];

  for (let i = 0; i < 620; i++) {
    const x = rand() * W;
    const y = rand() * H;
    const u = rand();
    const r = u > 0.985 ? 2.1 + rand() * 1.1 : u > 0.92 ? 1.2 + rand() * 0.7 : 0.45 + rand() * 0.75;
    const op = u > 0.92 ? 0.75 + rand() * 0.2 : 0.2 + rand() * 0.48;
    const col = palette[Math.floor(rand() * palette.length)];
    stars.push(`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(2)}" fill="${col}" fill-opacity="${op.toFixed(2)}" />`);
  }

  // Stylized lensing paths from one source through curved spacetime toward two zoomed points A & B
  const lx = 860;
  const ly = 325;
  const lr = 168;

  const eyebrow = 'Q0957+561 · 6,17"';
  const line1 = 'Ein Quasar.';
  const line2 = 'Zwei Wege.';
  const x = 76;
  const baseY = 566;
  const fontSize = 72;
  const lineHeight = 78;
  const eyebrowSize = 35;
  const eyebrowOffset = Math.round(fontSize * 0.78) + 20;
  const ruleTop = baseY - (eyebrowOffset + Math.round(eyebrowSize * 0.78));
  const ruleHeight = baseY + lineHeight + 6 - ruleTop;

  const svg = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <radialGradient id="bg" cx="67%" cy="45%" r="72%">
        <stop offset="0%" stop-color="#101829" />
        <stop offset="48%" stop-color="#070b14" />
        <stop offset="100%" stop-color="#03050a" />
      </radialGradient>
      <radialGradient id="lensGlow" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="#f5d495" stop-opacity="0.22" />
        <stop offset="45%" stop-color="#6da4e8" stop-opacity="0.08" />
        <stop offset="100%" stop-color="#000000" stop-opacity="0" />
      </radialGradient>
      <radialGradient id="qsoCore" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="#ffffff" stop-opacity="1" />
        <stop offset="28%" stop-color="#cfe4ff" stop-opacity="0.88" />
        <stop offset="65%" stop-color="#6da4e8" stop-opacity="0.22" />
        <stop offset="100%" stop-color="#6da4e8" stop-opacity="0" />
      </radialGradient>
      <radialGradient id="galGlow" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="#ffe7b5" stop-opacity="0.95" />
        <stop offset="35%" stop-color="#e8bc72" stop-opacity="0.45" />
        <stop offset="100%" stop-color="#e8bc72" stop-opacity="0" />
      </radialGradient>
      <filter id="text-shadow" x="-15%" y="-15%" width="140%" height="140%">
        <feDropShadow dx="0" dy="3" stdDeviation="6" flood-color="#000000" flood-opacity="0.9" />
      </filter>
      <linearGradient id="scrim-bl" x1="0%" y1="100%" x2="65%" y2="25%">
        <stop offset="0%" stop-color="#03050a" stop-opacity="0.94" />
        <stop offset="55%" stop-color="#03050a" stop-opacity="0.52" />
        <stop offset="100%" stop-color="#03050a" stop-opacity="0" />
      </linearGradient>
    </defs>

    <rect width="${W}" height="${H}" fill="url(#bg)" />
    ${stars.join('\n')}

    <!-- Subtle edge-on NGC 3079 silhouette on left-center -->
    <g transform="translate(365, 290) rotate(-18)" opacity="0.72">
      <ellipse cx="0" cy="0" rx="165" ry="26" fill="#4f6fa3" fill-opacity="0.22" />
      <ellipse cx="0" cy="0" rx="112" ry="16" fill="#c9d6f0" fill-opacity="0.28" />
      <ellipse cx="0" cy="0" rx="46" ry="12" fill="#ffe6b8" fill-opacity="0.55" />
      <ellipse cx="0" cy="0" rx="16" ry="7" fill="#fff7e6" fill-opacity="0.82" />
    </g>

    <!-- Curved spacetime / gravitational lens arcs feeding into the loupe -->
    <path d="M 190 95 C 430 60, 620 130, ${lx - 26} ${ly - 58}" fill="none" stroke="${GOLD}" stroke-opacity="0.28" stroke-width="1.6" stroke-dasharray="6 8" />
    <path d="M 225 460 C 480 495, 650 450, ${lx + 24} ${ly + 56}" fill="none" stroke="#9ad4ff" stroke-opacity="0.28" stroke-width="1.6" stroke-dasharray="6 8" />

    <!-- Connector line from tiny field pair to golden zoom loupe -->
    <circle cx="570" cy="212" r="18" fill="none" stroke="${GOLD}" stroke-opacity="0.7" stroke-width="1.4" />
    <circle cx="567" cy="208" r="2.2" fill="#dcecff" />
    <circle cx="573" cy="216" r="2.0" fill="#dcecff" />
    <line x1="588" y1="216" x2="${lx - lr}" y2="${ly - 24}" stroke="${GOLD}" stroke-opacity="0.48" stroke-width="1.2" />
    <line x1="586" y1="224" x2="${lx - lr + 18}" y2="${ly + 60}" stroke="${GOLD}" stroke-opacity="0.32" stroke-width="1.2" />

    <!-- Golden zoom loupe showing Q0957+561 A & B + faint lensing galaxy G1 -->
    <circle cx="${lx}" cy="${ly}" r="${lr + 32}" fill="url(#lensGlow)" />
    <circle cx="${lx}" cy="${ly}" r="${lr}" fill="#050811" fill-opacity="0.86" stroke="${GOLD}" stroke-width="2.2" stroke-opacity="0.9" />
    <circle cx="${lx}" cy="${ly}" r="${lr - 10}" fill="none" stroke="${GOLD}" stroke-width="0.9" stroke-opacity="0.26" stroke-dasharray="4 6" />

    <!-- Subtle faint lensing galaxy G1 near B -->
    <ellipse cx="${lx + 16}" cy="${ly + 32}" rx="28" ry="18" fill="url(#galGlow)" opacity="0.58" />

    <!-- Twin Quasar Component A (north, brighter) & B (south, slightly fainter) -->
    <circle cx="${lx - 26}" cy="${ly - 58}" r="42" fill="url(#qsoCore)" />
    <circle cx="${lx - 26}" cy="${ly - 58}" r="7.5" fill="#ffffff" />
    <circle cx="${lx + 24}" cy="${ly + 56}" r="34" fill="url(#qsoCore)" />
    <circle cx="${lx + 24}" cy="${ly + 56}" r="6.2" fill="#eef5ff" />

    <!-- Measurement tick between A & B -->
    <line x1="${lx - 26}" y1="${ly - 58}" x2="${lx + 24}" y2="${ly + 56}" stroke="${GOLD}" stroke-width="1.2" stroke-opacity="0.6" stroke-dasharray="3 4" />
    <text x="${lx + 56}" y="${ly - 4}" fill="${GOLD_BRIGHT}" font-family="Ubuntu Mono, DejaVu Sans Mono, monospace" font-size="22" font-weight="700" letter-spacing="1.5">6,17"</text>
    <text x="${lx - 66}" y="${ly - 68}" fill="${IVORY}" font-family="Ubuntu Mono, DejaVu Sans Mono, monospace" font-size="20" font-weight="700">A</text>
    <text x="${lx + 42}" y="${ly + 76}" fill="${IVORY}" font-family="Ubuntu Mono, DejaVu Sans Mono, monospace" font-size="20" font-weight="700">B</text>
    <text x="${lx - 58}" y="${ly + 50}" fill="${GOLD}" fill-opacity="0.82" font-family="Ubuntu Mono, DejaVu Sans Mono, monospace" font-size="16">G1</text>

    <!-- Bottom-left scrim & channel typography -->
    <rect width="${W}" height="${H}" fill="url(#scrim-bl)" />
    <rect x="${x - 22}" y="${ruleTop}" width="5" height="${ruleHeight}" rx="2.5" fill="${GOLD}" />
    <text x="${x}" y="${baseY - eyebrowOffset}" fill="${GOLD_BRIGHT}" font-family="Ubuntu Mono, DejaVu Sans Mono, monospace" font-size="${eyebrowSize}" font-weight="700" letter-spacing="3.5" filter="url(#text-shadow)">${eyebrow}</text>
    <text x="${x}" y="${baseY}" fill="${IVORY}" font-family="Ubuntu Sans, Ubuntu, DejaVu Sans, sans-serif" font-size="${fontSize}" font-weight="700" letter-spacing="-1.4" filter="url(#text-shadow)">${line1}</text>
    <text x="${x}" y="${baseY + lineHeight}" fill="${GOLD}" font-family="Ubuntu Sans, Ubuntu, DejaVu Sans, sans-serif" font-size="${fontSize}" font-weight="700" letter-spacing="-1.4" filter="url(#text-shadow)">${line2}</text>

    <rect x="14" y="14" width="${W - 28}" height="${H - 28}" fill="none" stroke="${GOLD}" stroke-opacity="0.24" stroke-width="1.2" rx="4" />
  </svg>`;

  return Buffer.from(svg);
}

async function run() {
  const outPath = path.join(ROOT, 'src/assets/images/ep28-thumbnail.png');
  await sharp(buildSvg()).png({ compressionLevel: 9 }).toFile(outPath);
  console.log(`Generated PHOTON concept thumbnail (${W}x${H}) -> ${path.relative(ROOT, outPath)}`);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
