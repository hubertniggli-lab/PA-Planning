#!/usr/bin/env node
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

const W = 1280;
const H = 720;
const GOLD = '#e8bc72';
const GOLD_BRIGHT = '#f5d495';
const BLUE = '#8ecbff';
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

// Smooth synthetic quasar light curve (illustrative shape for concept thumbnail)
function curveVal(xNorm) {
  const peak1 = Math.exp(-Math.pow((xNorm - 0.32) / 0.085, 2)) * 1.0;
  const shoulder = Math.exp(-Math.pow((xNorm - 0.45) / 0.11, 2)) * 0.46;
  const ripple1 = Math.sin(xNorm * 22) * 0.045;
  const ripple2 = Math.cos(xNorm * 11 + 0.8) * 0.055;
  return peak1 + shoulder + ripple1 + ripple2;
}

function buildCurvePath(x0, x1, yBase, amp, shiftPx, steps = 160) {
  const pts = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const x = x0 + t * (x1 - x0);
    const val = curveVal((x - shiftPx - x0) / (x1 - x0));
    const y = yBase - val * amp;
    pts.push(`${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`);
  }
  return pts.join(' ');
}

function buildSvg() {
  const rand = mulberry32(20290501);
  const stars = [];
  const palette = ['#dce8ff', '#eef2ff', '#fff6e8', '#ffe3b8', '#c7dcff'];

  for (let i = 0; i < 420; i++) {
    const x = rand() * W;
    const y = rand() * H;
    const u = rand();
    const r = u > 0.985 ? 2.0 + rand() * 0.9 : u > 0.92 ? 1.1 + rand() * 0.6 : 0.4 + rand() * 0.7;
    const op = u > 0.92 ? 0.55 + rand() * 0.2 : 0.12 + rand() * 0.32;
    const col = palette[Math.floor(rand() * palette.length)];
    stars.push(`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(2)}" fill="${col}" fill-opacity="${op.toFixed(2)}" />`);
  }

  // Plot region shifted right to make room for a clean, compact A/B loupe top-left
  const plotX0 = 340;
  const plotX1 = 1180;
  const yBaseA = 360;
  const yBaseB = 420;
  const amp = 172;
  const shiftPx = 290; // visual representation of the 417-day delay

  const peakAx = plotX0 + 0.32 * (plotX1 - plotX0);
  const peakBx = peakAx + shiftPx;
  const peakAy = yBaseA - curveVal(0.32) * amp;
  const peakBy = yBaseB - curveVal(0.32) * amp;

  const pathA = buildCurvePath(plotX0, plotX1, yBaseA, amp, 0);
  const pathB = buildCurvePath(plotX0, plotX1, yBaseB, amp, shiftPx);

  // Sample epoch dots along both curves (evokes monthly observations)
  const dotsA = [];
  const dotsB = [];
  for (let x = plotX0 + 35; x < plotX1 - 25; x += 56) {
    const vA = curveVal((x - plotX0) / (plotX1 - plotX0));
    const vB = curveVal((x - shiftPx - plotX0) / (plotX1 - plotX0));
    const yA = yBaseA - vA * amp;
    const yB = yBaseB - vB * amp;
    if (x < 850) {
      dotsA.push(`<circle cx="${x.toFixed(1)}" cy="${yA.toFixed(1)}" r="4.0" fill="${GOLD_BRIGHT}" fill-opacity="0.92" stroke="#050811" stroke-width="1.3" />`);
    }
    if (x > 540) {
      dotsB.push(`<circle cx="${x.toFixed(1)}" cy="${yB.toFixed(1)}" r="4.0" fill="${BLUE}" fill-opacity="0.92" stroke="#050811" stroke-width="1.3" />`);
    }
  }

  // Subtle vertical grid lines
  const gridLines = [];
  for (let x = plotX0; x <= plotX1; x += 140) {
    gridLines.push(`<line x1="${x}" y1="112" x2="${x}" y2="458" stroke="#ffffff" stroke-opacity="0.06" stroke-width="1" />`);
  }

  // Horizontal grid lines
  for (let y = 148; y <= 448; y += 75) {
    gridLines.push(`<line x1="${plotX0}" y1="${y}" x2="${plotX1}" y2="${y}" stroke="#ffffff" stroke-opacity="0.06" stroke-width="1" />`);
  }

  // Compact A/B zoom loupe top-left
  const lx = 176;
  const ly = 248;
  const lr = 96;
  const ax = lx - 16;
  const ay = ly - 34;
  const bx = lx + 14;
  const by = ly + 32;
  const startAy = yBaseA - curveVal(0) * amp;
  const startBy = yBaseB - curveVal(-shiftPx / (plotX1 - plotX0)) * amp;

  const eyebrow = 'Q0957+561 · A VS. B';
  const line1 = '417 Tage';
  const line2 = 'später.';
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
      <radialGradient id="bg" cx="56%" cy="38%" r="76%">
        <stop offset="0%" stop-color="#111a2c" />
        <stop offset="52%" stop-color="#070b14" />
        <stop offset="100%" stop-color="#03050a" />
      </radialGradient>
      <radialGradient id="glowGoldPt" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="#ffffff" stop-opacity="1" />
        <stop offset="30%" stop-color="${GOLD_BRIGHT}" stop-opacity="0.88" />
        <stop offset="100%" stop-color="${GOLD}" stop-opacity="0" />
      </radialGradient>
      <radialGradient id="glowBluePt" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="#ffffff" stop-opacity="1" />
        <stop offset="30%" stop-color="${BLUE}" stop-opacity="0.88" />
        <stop offset="100%" stop-color="${BLUE}" stop-opacity="0" />
      </radialGradient>
      <filter id="glowA" x="-20%" y="-20%" width="140%" height="140%">
        <feGaussianBlur stdDeviation="5" result="b" />
        <feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
      </filter>
      <filter id="glowB" x="-20%" y="-20%" width="140%" height="140%">
        <feGaussianBlur stdDeviation="5" result="b" />
        <feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
      </filter>
      <filter id="text-shadow" x="-15%" y="-15%" width="140%" height="140%">
        <feDropShadow dx="0" dy="3" stdDeviation="6" flood-color="#000000" flood-opacity="0.92" />
      </filter>
      <linearGradient id="scrim-bl" x1="0%" y1="100%" x2="54%" y2="42%">
        <stop offset="0%" stop-color="#03050a" stop-opacity="0.95" />
        <stop offset="60%" stop-color="#03050a" stop-opacity="0.54" />
        <stop offset="100%" stop-color="#03050a" stop-opacity="0" />
      </linearGradient>
      <marker id="arrowR" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
        <path d="M 0 1.5 L 8.5 5 L 0 8.5 z" fill="${IVORY}" />
      </marker>
    </defs>

    <rect width="${W}" height="${H}" fill="url(#bg)" />
    ${stars.join('\n')}
    ${gridLines.join('\n')}

    <!-- Axes labels -->
    <text x="${plotX1}" y="484" text-anchor="end" fill="${IVORY}" fill-opacity="0.45" font-family="Ubuntu Mono, DejaVu Sans Mono, monospace" font-size="18" letter-spacing="2">ZEIT →</text>

    <!-- Connector curves from A & B in loupe to light curves A(t) & B(t) -->
    <path d="M ${ax + 16} ${ay} C 265 ${ay}, 280 ${startAy}, ${plotX0} ${startAy}" fill="none" stroke="${GOLD}" stroke-width="2" stroke-opacity="0.55" stroke-dasharray="5 5" />
    <path d="M ${bx + 16} ${by} C 265 ${by}, 285 ${startBy}, ${plotX0} ${startBy}" fill="none" stroke="${BLUE}" stroke-width="2" stroke-opacity="0.55" stroke-dasharray="5 5" />

    <!-- Compact A/B loupe (top-left) -->
    <circle cx="${lx}" cy="${ly}" r="${lr}" fill="#050811" fill-opacity="0.9" stroke="${GOLD}" stroke-width="2.0" stroke-opacity="0.82" />
    <circle cx="${lx}" cy="${ly}" r="${lr - 8}" fill="none" stroke="${GOLD}" stroke-width="0.8" stroke-opacity="0.22" stroke-dasharray="3 5" />

    <!-- Faint lensing galaxy G1 between/near B -->
    <ellipse cx="${lx + 9}" cy="${ly + 16}" rx="18" ry="11" fill="${GOLD}" fill-opacity="0.18" />

    <!-- Point A (gold) & Point B (blue) -->
    <circle cx="${ax}" cy="${ay}" r="24" fill="url(#glowGoldPt)" />
    <circle cx="${ax}" cy="${ay}" r="5.5" fill="#ffffff" />
    <circle cx="${bx}" cy="${by}" r="20" fill="url(#glowBluePt)" />
    <circle cx="${bx}" cy="${by}" r="4.8" fill="#eef7ff" />
    <text x="${ax - 24}" y="${ay - 6}" text-anchor="end" fill="${GOLD_BRIGHT}" font-family="Ubuntu Mono, DejaVu Sans Mono, monospace" font-size="22" font-weight="700">A</text>
    <text x="${bx - 24}" y="${by + 18}" text-anchor="end" fill="${BLUE}" font-family="Ubuntu Mono, DejaVu Sans Mono, monospace" font-size="22" font-weight="700">B</text>

    <!-- Light curves A(t) (gold) & B(t) (blue, shifted 417 days right) -->
    <path d="${pathA}" fill="none" stroke="${GOLD}" stroke-width="4.2" stroke-opacity="0.95" filter="url(#glowA)" />
    <path d="${pathB}" fill="none" stroke="${BLUE}" stroke-width="4.2" stroke-opacity="0.95" filter="url(#glowB)" />

    <!-- Monthly observation markers -->
    ${dotsA.join('\n')}
    ${dotsB.join('\n')}

    <!-- Dashed vertical guides for the two peaks -->
    <line x1="${peakAx}" y1="112" x2="${peakAx}" y2="${peakAy}" stroke="${GOLD_BRIGHT}" stroke-width="1.5" stroke-opacity="0.65" stroke-dasharray="5 5" />
    <line x1="${peakBx}" y1="112" x2="${peakBx}" y2="${peakBy}" stroke="${BLUE}" stroke-width="1.5" stroke-opacity="0.65" stroke-dasharray="5 5" />

    <!-- Curve labels -->
    <text x="${peakAx - 18}" y="${peakAy - 14}" text-anchor="end" fill="${GOLD_BRIGHT}" font-family="Ubuntu Mono, DejaVu Sans Mono, monospace" font-size="24" font-weight="700" letter-spacing="2">A(t)</text>
    <text x="${peakBx + 18}" y="${peakBy - 14}" text-anchor="start" fill="${BLUE}" font-family="Ubuntu Mono, DejaVu Sans Mono, monospace" font-size="24" font-weight="700" letter-spacing="2">B(t)</text>

    <!-- Horizontal time-delay bracket between Peak A and Peak B -->
    <line x1="${peakAx + 10}" y1="130" x2="${peakBx - 10}" y2="130" stroke="${IVORY}" stroke-width="2.4" marker-start="url(#arrowR)" marker-end="url(#arrowR)" />
    <rect x="${Math.round((peakAx + peakBx) / 2 - 98)}" y="106" width="196" height="44" rx="6" fill="#070b14" fill-opacity="0.96" stroke="${GOLD}" stroke-opacity="0.62" stroke-width="1.4" />
    <text x="${Math.round((peakAx + peakBx) / 2)}" y="136" text-anchor="middle" fill="${IVORY}" font-family="Ubuntu Mono, DejaVu Sans Mono, monospace" font-size="24" font-weight="700" letter-spacing="1.5">Δt = 417 d</text>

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
  const outPath = path.join(ROOT, 'src/assets/images/ep29-thumbnail.png');
  await sharp(buildSvg()).png({ compressionLevel: 9 }).toFile(outPath);
  console.log(`Generated PHOTON417 light-curve thumbnail (${W}x${H}) -> ${path.relative(ROOT, outPath)}`);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
