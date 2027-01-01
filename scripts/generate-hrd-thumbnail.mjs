#!/usr/bin/env node
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

const W = 1280;
const H = 720;

// Kanal-Design-Konzept Palette
const BG_INNER = '#070b14';
const BG_OUTER = '#04060c';
const GOLD = '#e8bc72';
const GOLD_BRIGHT = '#f6d086';
const BLUE = '#4da6ff';
const BLUE_LIGHT = '#7cc4ff';
const IVORY = '#efe6d6';
const ORANGE = '#ff7a59';
const RED_SOFT = '#ff5f6d';
const SLATE = '#8ea0ba';

// Deterministic PRNG (Mulberry32)
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function gaussian(rand) {
  const u = 1 - rand();
  const v = rand();
  return Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v);
}

// Evaluate a smooth cubic polyline / spline helper
function mainSequencePoint(t) {
  // t = 0 (hot bright top-left) -> 1 (cool faint bottom-right)
  const x = 505 + t * 560;
  const y = 115 + Math.pow(t, 1.18) * 440;
  return [x, y];
}

function colorForTemp(t) {
  // t = 0 (hot blue) -> 0.45 (ivory) -> 0.78 (gold) -> 1.0 (orange-red)
  if (t < 0.35) return BLUE_LIGHT;
  if (t < 0.62) return IVORY;
  if (t < 0.82) return GOLD;
  return ORANGE;
}

function buildSvg() {
  const rand = mulberry32(20270101);

  // Faint background cosmos stars (non-competing atmosphere)
  const bgStars = [];
  for (let i = 0; i < 160; i++) {
    const x = rand() * W;
    const y = rand() * H;
    const r = 0.5 + rand() * 1.1;
    const op = 0.08 + rand() * 0.24;
    const c = rand() > 0.82 ? GOLD : rand() > 0.6 ? BLUE_LIGHT : IVORY;
    bgStars.push(`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(2)}" fill="${c}" opacity="${op.toFixed(2)}" />`);
  }

  // Background M31 field HRD cloud (representing the ~11,689 stars in faint layers)
  const fieldDots = [];
  for (let i = 0; i < 950; i++) {
    const t = Math.pow(rand(), 0.92);
    const [bx, by] = mainSequencePoint(t);
    const spread = 14 + t * 18;
    const x = bx + gaussian(rand) * spread;
    const y = by + gaussian(rand) * (spread * 0.85);
    if (x < 430 || x > 1220 || y < 55 || y > 600) continue;
    const r = 0.7 + rand() * 1.15;
    const op = 0.10 + rand() * 0.22;
    fieldDots.push(`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(2)}" fill="${colorForTemp(t)}" opacity="${op.toFixed(2)}" />`);
  }
  // Faint field Red Giant clump
  for (let i = 0; i < 130; i++) {
    const x = 900 + gaussian(rand) * 58;
    const y = 265 + gaussian(rand) * 48;
    const r = 0.9 + rand() * 1.3;
    const op = 0.12 + rand() * 0.22;
    fieldDots.push(`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(2)}" fill="${ORANGE}" opacity="${op.toFixed(2)}" />`);
  }

  // Population 1: M35 (~150 Myr, young steep blue main sequence)
  const m35Dots = [];
  for (let i = 0; i < 90; i++) {
    const t = 0.01 + Math.pow(rand(), 1.1) * 0.62;
    const [bx, by] = mainSequencePoint(t);
    const x = bx + gaussian(rand) * 5.2 - 3;
    const y = by + gaussian(rand) * 5.2 - 3;
    const r = 1.6 + (1 - t) * 2.1;
    m35Dots.push(`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(2)}" fill="${BLUE_LIGHT}" opacity="0.88" />`);
  }

  // Population 2: NGC 2158 (~2 Gyr, golden turn-off + giant branch)
  const ngcDots = [];
  for (let i = 0; i < 65; i++) {
    const t = 0.34 + rand() * 0.42;
    const [bx, by] = mainSequencePoint(t);
    const x = bx + gaussian(rand) * 5.0;
    const y = by + gaussian(rand) * 5.0;
    const r = 1.6 + rand() * 1.2;
    ngcDots.push(`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(2)}" fill="${GOLD_BRIGHT}" opacity="0.86" />`);
  }
  // NGC 2158 red giant clump
  for (let i = 0; i < 24; i++) {
    const u = rand();
    const x = 755 + u * 165 + gaussian(rand) * 8;
    const y = 265 - Math.pow(u, 1.3) * 58 + gaussian(rand) * 7;
    const r = 1.9 + rand() * 1.3;
    ngcDots.push(`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(2)}" fill="${GOLD_BRIGHT}" opacity="0.90" />`);
  }

  // Population 3: M13 (~12 Gyr, deep ancient turn-off + sweeping RGB + Horizontal Branch)
  const m13Dots = [];
  for (let i = 0; i < 55; i++) {
    const t = 0.52 + rand() * 0.36;
    const [bx, by] = mainSequencePoint(t);
    const x = bx + gaussian(rand) * 5.0 + 4;
    const y = by + gaussian(rand) * 5.0 + 2;
    const r = 1.5 + rand() * 1.1;
    m13Dots.push(`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(2)}" fill="${ORANGE}" opacity="0.84" />`);
  }
  // M13 sweeping Red Giant Branch
  for (let i = 0; i < 62; i++) {
    const u = rand();
    const x = 805 + u * 235 + gaussian(rand) * 6.5;
    const y = 345 - Math.pow(u, 0.85) * 185 + gaussian(rand) * 6.5;
    const r = 1.8 + u * 1.5;
    m13Dots.push(`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(2)}" fill="${u > 0.65 ? RED_SOFT : ORANGE}" opacity="0.92" />`);
  }
  // M13 Horizontal Branch arching left
  for (let i = 0; i < 34; i++) {
    const u = rand();
    const x = 885 - u * 170 + gaussian(rand) * 7;
    const y = 262 - Math.sin(u * Math.PI) * 18 + gaussian(rand) * 4.5;
    const r = 1.5 + rand() * 1.0;
    m13Dots.push(`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(2)}" fill="${u > 0.45 ? BLUE_LIGHT : IVORY}" opacity="0.82" />`);
  }

  // White Dwarfs (~65 in M31 foreground field)
  const wdDots = [];
  for (let i = 0; i < 42; i++) {
    const x = 518 + (rand() - 0.5) * 46;
    const y = 492 + (rand() - 0.5) * 40 + (x - 518) * 0.45;
    const r = 1.5 + rand() * 1.2;
    wdDots.push(`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(2)}" fill="${BLUE}" opacity="0.95" />`);
  }

  // Clean vector guide curves (isochrone feel passing cleanly through each population)
  const curveM35 = 'M 503 114 Q 588 192 718 320';
  const curveNgc = 'M 695 292 Q 748 262 935 202';
  const curveM13 = 'M 795 352 Q 860 322 1045 156';
  const curveHB = 'M 892 262 Q 805 240 715 266';

  return Buffer.from(`
<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <radialGradient id="bg" cx="62%" cy="46%" r="72%">
      <stop offset="0%" stop-color="${BG_INNER}" />
      <stop offset="65%" stop-color="#050810" />
      <stop offset="100%" stop-color="${BG_OUTER}" />
    </radialGradient>
    <radialGradient id="glow-blue" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="${BLUE_LIGHT}" stop-opacity="0.28" />
      <stop offset="100%" stop-color="${BLUE_LIGHT}" stop-opacity="0" />
    </radialGradient>
    <radialGradient id="glow-orange" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="${ORANGE}" stop-opacity="0.24" />
      <stop offset="100%" stop-color="${ORANGE}" stop-opacity="0" />
    </radialGradient>
    <filter id="glow-soft" x="-25%" y="-25%" width="150%" height="150%">
      <feGaussianBlur stdDeviation="4.5" result="blur" />
      <feMerge>
        <feMergeNode in="blur" />
        <feMergeNode in="SourceGraphic" />
      </feMerge>
    </filter>
    <filter id="text-shadow" x="-15%" y="-15%" width="140%" height="140%">
      <feDropShadow dx="0" dy="4" stdDeviation="8" flood-color="#020408" flood-opacity="0.95" />
    </filter>
    <linearGradient id="scrim-left" x1="0%" y1="0%" x2="45%" y2="0%">
      <stop offset="0%" stop-color="#04060c" stop-opacity="0.92" />
      <stop offset="68%" stop-color="#04060c" stop-opacity="0.62" />
      <stop offset="100%" stop-color="#04060c" stop-opacity="0" />
    </linearGradient>
  </defs>

  <!-- Canvas -->
  <rect width="${W}" height="${H}" fill="url(#bg)" />
  ${bgStars.join('\n  ')}

  <!-- Soft nebula-like data halos behind hot & giant zones -->
  <ellipse cx="565" cy="185" rx="145" ry="110" fill="url(#glow-blue)" />
  <ellipse cx="975" cy="215" rx="155" ry="125" fill="url(#glow-orange)" />

  <!-- Subtle HRD Coordinate Grid (scientific honesty, uncluttered) -->
  <g stroke="${SLATE}" stroke-opacity="0.16" stroke-width="1">
    <line x1="450" y1="88" x2="450" y2="578" stroke-opacity="0.28" />
    <line x1="450" y1="578" x2="1175" y2="578" stroke-opacity="0.28" />
    <line x1="450" y1="210" x2="1175" y2="210" stroke-dasharray="4 7" />
    <line x1="450" y1="335" x2="1175" y2="335" stroke-dasharray="4 7" />
    <line x1="450" y1="458" x2="1175" y2="458" stroke-dasharray="4 7" />
    <line x1="630" y1="88" x2="630" y2="578" stroke-dasharray="4 7" />
    <line x1="812" y1="88" x2="812" y2="578" stroke-dasharray="4 7" />
    <line x1="994" y1="88" x2="994" y2="578" stroke-dasharray="4 7" />
  </g>

  <!-- Subtle Axis Hints -->
  <g fill="${SLATE}" font-family="Inter, Segoe UI, DejaVu Sans, sans-serif" font-size="14" font-weight="600" letter-spacing="2" opacity="0.62">
    <text x="454" y="608" text-anchor="start">← HEISS</text>
    <text x="1165" y="608" text-anchor="end">KÜHL →</text>
    <text x="432" y="102" text-anchor="end" transform="rotate(-90 432 102)">HELL →</text>
  </g>

  <!-- Background Field Stars (M31 Vollmond) -->
  <g>${fieldDots.join('')}</g>

  <!-- Crisp Isochrone Guide Curves -->
  <g fill="none" stroke-linecap="round" filter="url(#glow-soft)">
    <path d="${curveM35}" stroke="${BLUE_LIGHT}" stroke-width="3.6" stroke-opacity="0.82" />
    <path d="${curveNgc}" stroke="${GOLD_BRIGHT}" stroke-width="3.4" stroke-opacity="0.85" />
    <path d="${curveM13}" stroke="${ORANGE}" stroke-width="3.6" stroke-opacity="0.88" />
    <path d="${curveHB}" stroke="${IVORY}" stroke-width="2.0" stroke-dasharray="5 6" stroke-opacity="0.58" />
  </g>

  <!-- Cluster Populations -->
  <g>${m35Dots.join('')}</g>
  <g>${ngcDots.join('')}</g>
  <g>${m13Dots.join('')}</g>
  <g>${wdDots.join('')}</g>

  <!-- White Dwarf Callout Ring -->
  <circle cx="518" cy="494" r="36" fill="none" stroke="${BLUE}" stroke-width="2.5" stroke-opacity="0.92" />
  <circle cx="518" cy="494" r="45" fill="none" stroke="${BLUE}" stroke-width="1.2" stroke-opacity="0.32" />

  <!-- Minimal Cluster Labels (clean glassless typography + shadow) -->
  <g filter="url(#text-shadow)" font-family="Inter, Segoe UI, DejaVu Sans, sans-serif">
    <!-- M35 -->
    <g transform="translate(556, 108)">
      <text x="0" y="0" fill="${BLUE_LIGHT}" font-size="26" font-weight="800" letter-spacing="0.5">M35</text>
      <text x="0" y="25" fill="${IVORY}" font-size="18" font-weight="600" opacity="0.88" font-variant-numeric="tabular-nums">~150 Mio. J.</text>
    </g>

    <!-- NGC 2158 -->
    <g transform="translate(760, 166)">
      <text x="0" y="0" fill="${GOLD_BRIGHT}" font-size="24" font-weight="800" letter-spacing="0.4">NGC 2158</text>
      <text x="0" y="24" fill="${IVORY}" font-size="18" font-weight="600" opacity="0.88" font-variant-numeric="tabular-nums">~2 Mrd. J.</text>
    </g>

    <!-- M13 -->
    <g transform="translate(1056, 148)">
      <text x="0" y="0" fill="${ORANGE}" font-size="26" font-weight="800" letter-spacing="0.5">M13</text>
      <text x="0" y="25" fill="${IVORY}" font-size="18" font-weight="600" opacity="0.88" font-variant-numeric="tabular-nums">~12 Mrd. J.</text>
    </g>

    <!-- Weisse Zwerge -->
    <g transform="translate(570, 502)">
      <text x="0" y="-4" fill="${BLUE_LIGHT}" font-size="19" font-weight="700">Weisse Zwerge</text>
      <text x="0" y="18" fill="${SLATE}" font-size="15" font-weight="600" font-variant-numeric="tabular-nums">65× im M31-Feld</text>
    </g>
  </g>

  <!-- Subtle Concept / Vorschau tag (top right, honest & unobtrusive) -->
  <text x="1236" y="44" text-anchor="end" fill="${SLATE}" font-family="Inter, Segoe UI, DejaVu Sans, sans-serif" font-size="13" font-weight="600" letter-spacing="2.2" opacity="0.50">KONZEPT · VORSCHAU</text>

  <!-- Subtle 3-photo hint pills (top left, minimalist Kanal-Design glass panel) -->
  <g transform="translate(54, 52)" font-family="Inter, Segoe UI, DejaVu Sans, sans-serif" font-size="14" font-weight="600">
    <rect x="0" y="0" width="322" height="122" rx="10" fill="rgba(10, 14, 24, 0.78)" stroke="rgba(148, 163, 184, 0.18)" stroke-width="1" />
    <circle cx="24" cy="29" r="5" fill="${BLUE_LIGHT}" />
    <text x="42" y="34" fill="${IVORY}" opacity="0.92">M35 + NGC 2158</text>
    <text x="300" y="34" text-anchor="end" fill="${SLATE}" font-size="12" opacity="0.8">1 Foto</text>
    <circle cx="24" cy="61" r="5" fill="${ORANGE}" />
    <text x="42" y="66" fill="${IVORY}" opacity="0.92">M13 · Herkules</text>
    <text x="300" y="66" text-anchor="end" fill="${SLATE}" font-size="12" opacity="0.8">~12 Mrd. J.</text>
    <circle cx="24" cy="93" r="5" fill="${BLUE}" />
    <text x="42" y="98" fill="${IVORY}" opacity="0.92">M31-Feld (Vollmond)</text>
    <text x="300" y="98" text-anchor="end" fill="${SLATE}" font-size="12" opacity="0.8">11'689 ★</text>
  </g>

  <!-- Bottom-Left Title Block (Vertical Gold Bar #e8bc72) -->
  <g transform="translate(54, 492)" filter="url(#text-shadow)">
    <rect x="0" y="4" width="6" height="164" rx="2" fill="${GOLD}" />
    <text x="24" y="28" fill="${GOLD}" font-family="Inter, Segoe UI, DejaVu Sans, sans-serif" font-size="20" font-weight="700" letter-spacing="3">3 FOTOS · 1 DIAGRAMM</text>
    <text x="22" y="96" fill="${IVORY}" font-family="Inter, Segoe UI, DejaVu Sans, sans-serif" font-size="74" font-weight="800" letter-spacing="-1.5">Alter</text>
    <text x="22" y="164" fill="${IVORY}" font-family="Inter, Segoe UI, DejaVu Sans, sans-serif" font-size="74" font-weight="800" letter-spacing="-1.5">lesbar.</text>
  </g>

  <!-- Bottom-Right strictly empty for YouTube timestamp -->
</svg>
`);
}

async function run() {
  const outPath = path.join(ROOT, 'src/assets/images/ep31-thumbnail.png');
  const svg = buildSvg();
  await sharp(svg)
    .resize(W, H)
    .png()
    .toFile(outPath);
  console.log(`Generated ${outPath}`);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
