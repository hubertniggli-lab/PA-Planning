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
const SLATE = '#8ea0ba';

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

// Smooth theoretical ZAMS curve (0.4 - 15 M_sun)
function zamsPoint(t) {
  // t = 0 (15 M_sun, hot/bright) -> 1 (0.4 M_sun, cool/faint)
  const x = 585 + t * 475;
  const y = 132 + Math.pow(t, 1.16) * 425;
  return [x, y];
}

function buildRandomWalk(cx, cy, maxR, seed) {
  const rand = mulberry32(seed);
  const pts = [`${cx.toFixed(1)},${cy.toFixed(1)}`];
  let x = cx;
  let y = cy;
  let r = 0;
  for (let i = 0; i < 34 && r < maxR; i++) {
    const angle = (rand() - 0.15) * Math.PI * 1.45 - 0.35; // gentle drift outward toward upper-right
    const step = 6 + rand() * 8;
    x += Math.cos(angle) * step;
    y += Math.sin(angle) * step;
    r = Math.hypot(x - cx, y - cy);
    if (r > maxR) {
      const k = maxR / r;
      x = cx + (x - cx) * k;
      y = cy + (y - cy) * k;
    }
    pts.push(`${x.toFixed(1)},${y.toFixed(1)}`);
  }
  return pts.join(' ');
}

function buildSvg() {
  const rand = mulberry32(20270202);

  // Ultra-quiet cosmos background stars
  const bgStars = [];
  for (let i = 0; i < 120; i++) {
    const x = rand() * W;
    const y = rand() * H;
    const r = 0.5 + rand() * 1.0;
    const op = 0.06 + rand() * 0.18;
    bgStars.push(`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(2)}" fill="${IVORY}" opacity="${op.toFixed(2)}" />`);
  }

  // Quiet desaturated Garten-HRD points (slate/cool blue so the single gold model curve owns the frame)
  const fieldDots = [];
  for (let i = 0; i < 1150; i++) {
    const t = Math.pow(rand(), 0.92);
    const [bx, by] = zamsPoint(t);
    const spread = 12 + t * 18;
    const x = bx + gaussian(rand) * spread;
    const y = by + gaussian(rand) * (spread * 0.85);
    if (x < 515 || x > 1190 || y < 78 || y > 590) continue;
    const r = 0.85 + rand() * 1.3;
    const op = 0.14 + rand() * 0.34;
    const col = rand() > 0.32 ? SLATE : BLUE_LIGHT;
    fieldDots.push(`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(2)}" fill="${col}" opacity="${op.toFixed(2)}" />`);
  }
  // Faint giant branch scatter (honestly NOT fitted by the 1D ZAMS equilibrium curve)
  for (let i = 0; i < 150; i++) {
    const x = 920 + gaussian(rand) * 56;
    const y = 268 + gaussian(rand) * 54;
    const r = 0.9 + rand() * 1.3;
    const op = 0.11 + rand() * 0.22;
    fieldDots.push(`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(2)}" fill="${SLATE}" opacity="${op.toFixed(2)}" />`);
  }

  // Build crisp SVG path for the single golden 1D-model ZAMS curve
  const curvePts = [];
  for (let i = 0; i <= 40; i++) {
    const t = i / 40;
    const [x, y] = zamsPoint(t);
    curvePts.push(`${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`);
  }
  const zamsPath = curvePts.join(' ');

  // 3 clean mass ticks along the curve: 15 M_sun, 1 M_sun, 0.4 M_sun
  const [x15, y15] = zamsPoint(0.04);
  const [x1, y1] = zamsPoint(0.56);
  const [x04, y04] = zamsPoint(0.95);

  // Subtle geometric star cross-section (top-left, restrained & crisp)
  const scx = 186;
  const scy = 212;
  const rwPoints = buildRandomWalk(scx, scy, 102, 42);

  return Buffer.from(`
<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <radialGradient id="bg" cx="62%" cy="46%" r="74%">
      <stop offset="0%" stop-color="${BG_INNER}" />
      <stop offset="68%" stop-color="#050810" />
      <stop offset="100%" stop-color="${BG_OUTER}" />
    </radialGradient>
    <radialGradient id="star-core" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#fff4d6" stop-opacity="0.95" />
      <stop offset="32%" stop-color="${GOLD_BRIGHT}" stop-opacity="0.65" />
      <stop offset="62%" stop-color="${ORANGE}" stop-opacity="0.28" />
      <stop offset="100%" stop-color="${ORANGE}" stop-opacity="0" />
    </radialGradient>
    <radialGradient id="curve-halo" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="${GOLD}" stop-opacity="0.16" />
      <stop offset="100%" stop-color="${GOLD}" stop-opacity="0" />
    </radialGradient>
    <filter id="glow-gold" x="-30%" y="-30%" width="160%" height="160%">
      <feGaussianBlur stdDeviation="5" result="blur" />
      <feMerge>
        <feMergeNode in="blur" />
        <feMergeNode in="SourceGraphic" />
      </feMerge>
    </filter>
    <filter id="text-shadow" x="-15%" y="-15%" width="140%" height="140%">
      <feDropShadow dx="0" dy="4" stdDeviation="8" flood-color="#020408" flood-opacity="0.95" />
    </filter>
  </defs>

  <!-- Canvas -->
  <rect width="${W}" height="${H}" fill="url(#bg)" />
  ${bgStars.join('\n  ')}

  <!-- Soft gold ambient halo behind ZAMS diagonal -->
  <ellipse cx="830" cy="340" rx="280" ry="210" transform="rotate(38 830 340)" fill="url(#curve-halo)" />

  <!-- Subtle Geometric Star Cross-Section (top-left) -->
  <g>
    <circle cx="${scx}" cy="${scy}" r="118" fill="url(#star-core)" />
    <!-- Outer envelope -->
    <circle cx="${scx}" cy="${scy}" r="102" fill="none" stroke="${GOLD}" stroke-opacity="0.42" stroke-width="1.8" />
    <!-- Radiative / Convective shell boundary -->
    <circle cx="${scx}" cy="${scy}" r="72" fill="none" stroke="${SLATE}" stroke-opacity="0.28" stroke-width="1.2" stroke-dasharray="4 5" />
    <!-- Fusion core -->
    <circle cx="${scx}" cy="${scy}" r="28" fill="none" stroke="${ORANGE}" stroke-opacity="0.82" stroke-width="1.8" />
    <circle cx="${scx}" cy="${scy}" r="7" fill="#fff4d6" />
    <!-- Subtle Photon Random-Walk path -->
    <polyline points="${rwPoints}" fill="none" stroke="${GOLD_BRIGHT}" stroke-width="1.7" stroke-opacity="0.86" stroke-linejoin="round" stroke-linecap="round" />
    <!-- Quiet label below cross-section -->
    <text x="${scx}" y="${scy + 136}" text-anchor="middle" fill="${SLATE}" font-family="Inter, Segoe UI, DejaVu Sans, sans-serif" font-size="13" font-weight="600" letter-spacing="2.2" opacity="0.72">1D-MODELL · 4 GLEICHUNGEN</text>
  </g>

  <!-- Subtle HRD Coordinate Grid (right side) -->
  <g stroke="${SLATE}" stroke-opacity="0.15" stroke-width="1">
    <line x1="518" y1="88" x2="518" y2="584" stroke-opacity="0.26" />
    <line x1="518" y1="584" x2="1175" y2="584" stroke-opacity="0.26" />
    <line x1="518" y1="212" x2="1175" y2="212" stroke-dasharray="4 7" />
    <line x1="518" y1="336" x2="1175" y2="336" stroke-dasharray="4 7" />
    <line x1="518" y1="460" x2="1175" y2="460" stroke-dasharray="4 7" />
    <line x1="682" y1="88" x2="682" y2="584" stroke-dasharray="4 7" />
    <line x1="846" y1="88" x2="846" y2="584" stroke-dasharray="4 7" />
    <line x1="1010" y1="88" x2="1010" y2="584" stroke-dasharray="4 7" />
  </g>

  <!-- Quiet Garten-HRD Data Cloud -->
  <g>${fieldDots.join('')}</g>

  <!-- Subtle data label for giant branch (honesty) -->
  <text x="995" y="254" fill="${SLATE}" font-family="Inter, Segoe UI, DejaVu Sans, sans-serif" font-size="13" font-weight="600" letter-spacing="1.4" opacity="0.52">ROTE RIESEN</text>

  <!-- THE HERO: Single sharp glowing golden 1D-Model Curve -->
  <g filter="url(#glow-gold)">
    <path d="${zamsPath}" fill="none" stroke="${GOLD_BRIGHT}" stroke-width="4.4" stroke-linecap="round" />
  </g>

  <!-- Clean Mass Markers along the Model Curve -->
  <g font-family="Inter, Segoe UI, DejaVu Sans, sans-serif" filter="url(#text-shadow)">
    <!-- 15 M_sun -->
    <circle cx="${x15.toFixed(1)}" cy="${y15.toFixed(1)}" r="6" fill="${BG_OUTER}" stroke="${GOLD_BRIGHT}" stroke-width="2.6" />
    <text x="${(x15 + 18).toFixed(1)}" y="${(y15 + 6).toFixed(1)}" fill="${GOLD_BRIGHT}" font-size="22" font-weight="700" font-variant-numeric="tabular-nums">15 M☉</text>

    <!-- 1 M_sun (Sonne) -->
    <circle cx="${x1.toFixed(1)}" cy="${y1.toFixed(1)}" r="7" fill="${BLUE}" stroke="${IVORY}" stroke-width="2.4" />
    <text x="${(x1 - 22).toFixed(1)}" y="${(y1 + 26).toFixed(1)}" text-anchor="end" fill="${BLUE_LIGHT}" font-size="20" font-weight="700" font-variant-numeric="tabular-nums">1 M☉ (Sonne)</text>

    <!-- 0.4 M_sun -->
    <circle cx="${x04.toFixed(1)}" cy="${y04.toFixed(1)}" r="5.5" fill="${BG_OUTER}" stroke="${GOLD_BRIGHT}" stroke-width="2.4" />
    <text x="${(x04 + 14).toFixed(1)}" y="${(y04 + 5).toFixed(1)}" fill="${GOLD_BRIGHT}" font-size="18" font-weight="700" font-variant-numeric="tabular-nums">0,4 M☉</text>

    <!-- Legend right top above plot -->
    <g transform="translate(868, 108)">
      <line x1="0" y1="0" x2="26" y2="0" stroke="${GOLD_BRIGHT}" stroke-width="3.6" stroke-linecap="round" />
      <text x="36" y="5" fill="${GOLD_BRIGHT}" font-size="15" font-weight="700" letter-spacing="1.2">EIGENES MODELL</text>
      <circle cx="13" cy="24" r="3.5" fill="${SLATE}" opacity="0.85" />
      <text x="36" y="29" fill="${SLATE}" font-size="14" font-weight="600" letter-spacing="1.0">GARTEN-HRD (M31-FELD)</text>
    </g>
  </g>

  <!-- Minimal Axis Hints -->
  <g fill="${SLATE}" font-family="Inter, Segoe UI, DejaVu Sans, sans-serif" font-size="13" font-weight="600" letter-spacing="2" opacity="0.58">
    <text x="522" y="612" text-anchor="start">← HEISS</text>
    <text x="1028" y="612" text-anchor="end">KÜHL →</text>
    <text x="500" y="102" text-anchor="end" transform="rotate(-90 500 102)">HELL →</text>
  </g>

  <!-- Subtle Concept / Vorschau tag (top right) -->
  <text x="1236" y="44" text-anchor="end" fill="${SLATE}" font-family="Inter, Segoe UI, DejaVu Sans, sans-serif" font-size="13" font-weight="600" letter-spacing="2.2" opacity="0.50">KONZEPT · VORSCHAU</text>

  <!-- Bottom-Left Title Block (Vertical Gold Bar #e8bc72) -->
  <g transform="translate(54, 492)" filter="url(#text-shadow)">
    <rect x="0" y="4" width="6" height="164" rx="2" fill="${GOLD}" />
    <text x="24" y="28" fill="${GOLD}" font-family="Inter, Segoe UI, DejaVu Sans, sans-serif" font-size="19" font-weight="700" letter-spacing="2.6">THEORIE VS. GARTENFOTO</text>
    <text x="22" y="102" fill="${IVORY}" font-family="Inter, Segoe UI, DejaVu Sans, sans-serif" font-size="78" font-weight="800" letter-spacing="-1.6">Passt</text>
    <text x="22" y="168" fill="${IVORY}" font-family="Inter, Segoe UI, DejaVu Sans, sans-serif" font-size="78" font-weight="800" letter-spacing="-1.6">es?</text>
  </g>

  <!-- Bottom-Right strictly empty for YouTube timestamp -->
</svg>
`);
}

async function run() {
  const outPath = path.join(ROOT, 'src/assets/images/ep32-thumbnail.png');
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
