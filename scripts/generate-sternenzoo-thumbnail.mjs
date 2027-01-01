#!/usr/bin/env node
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

const W = 1280;
const H = 720;

// Kanal-Design-Konzept Palette
const GOLD = '#e8bc72';
const GOLD_BRIGHT = '#f6d086';
const BLUE = '#4da6ff';
const BLUE_LIGHT = '#7cc4ff';
const IVORY = '#efe6d6';
const ORANGE = '#ff7a59';
const RED_SOFT = '#ff5f6d';
const SLATE = '#8ea0ba';

async function run() {
  const inputPath = path.join(ROOT, 'src/assets/images/sternenzoo-ngc6888-plate.jpg');
  const outPath = path.join(ROOT, 'src/assets/images/ep33-thumbnail.png');

  // 721 x 600 -> crop 721 x 406 centered vertically on NGC 6888 (top = 97)
  const baseBuf = await sharp(inputPath)
    .extract({ left: 0, top: 97, width: 721, height: 406 })
    .resize(W, H, { fit: 'cover' })
    .modulate({ brightness: 0.92, saturation: 1.08 })
    .linear(1.06, -4)
    .sharpen(0.8)
    .png()
    .toBuffer();

  // WR 136 sits inside NGC 6888 center: approx (372, 286) in 721x600 -> (660, 336) in 1280x720
  const wrX = 660;
  const wrY = 336;

  // Placeholder foreground star upper-left (illustrating Gaia foreground extreme / White Dwarf concept)
  const fgX = 332;
  const fgY = 236;

  const svg = Buffer.from(`
<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <filter id="text-shadow" x="-15%" y="-15%" width="140%" height="140%">
      <feDropShadow dx="0" dy="4" stdDeviation="8" flood-color="#020408" flood-opacity="0.96" />
    </filter>
    <linearGradient id="scrim-bl" x1="0%" y1="100%" x2="54%" y2="38%">
      <stop offset="0%" stop-color="#04060c" stop-opacity="0.92" />
      <stop offset="56%" stop-color="#04060c" stop-opacity="0.54" />
      <stop offset="100%" stop-color="#04060c" stop-opacity="0" />
    </linearGradient>
    <linearGradient id="scrim-top" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#04060c" stop-opacity="0.62" />
      <stop offset="100%" stop-color="#04060c" stop-opacity="0" />
    </linearGradient>
  </defs>

  <rect x="0" y="0" width="${W}" height="170" fill="url(#scrim-top)" />
  <rect x="0" y="0" width="${W}" height="${H}" fill="url(#scrim-bl)" />

  <!-- Callout 1: WR 136 (Wolf-Rayet central star inside Crescent Nebula NGC 6888) -->
  <g filter="url(#text-shadow)" font-family="Inter, Segoe UI, DejaVu Sans, sans-serif">
    <circle cx="${wrX}" cy="${wrY}" r="22" fill="none" stroke="${ORANGE}" stroke-width="2.6" />
    <circle cx="${wrX}" cy="${wrY}" r="31" fill="none" stroke="${RED_SOFT}" stroke-opacity="0.38" stroke-width="1.2" />
    <line x1="${wrX + 16}" y1="${wrY - 16}" x2="884" y2="178" stroke="${ORANGE}" stroke-width="2.2" />
    <g transform="translate(894, 160)">
      <text x="0" y="0" fill="${ORANGE}" font-size="28" font-weight="800" letter-spacing="0.4">WR 136</text>
      <text x="0" y="26" fill="${IVORY}" font-size="18" font-weight="600" opacity="0.92">Wolf-Rayet-Stern</text>
    </g>
  </g>

  <!-- Callout 2: Example Foreground Gaia Extreme (placeholder marker until own capture) -->
  <g filter="url(#text-shadow)" font-family="Inter, Segoe UI, DejaVu Sans, sans-serif">
    <circle cx="${fgX}" cy="${fgY}" r="19" fill="none" stroke="${BLUE}" stroke-width="2.4" />
    <circle cx="${fgX}" cy="${fgY}" r="27" fill="none" stroke="${BLUE_LIGHT}" stroke-opacity="0.35" stroke-width="1.1" />
    <line x1="${fgX - 15}" y1="${fgY - 15}" x2="254" y2="160" stroke="${BLUE_LIGHT}" stroke-width="2.1" />
    <g transform="translate(54, 128)">
      <text x="0" y="0" fill="${BLUE_LIGHT}" font-size="26" font-weight="800" font-variant-numeric="tabular-nums">674 km/s?</text>
      <text x="0" y="24" fill="${IVORY}" font-size="16" font-weight="600" opacity="0.88">Gaia-Ausreisser · WDs</text>
    </g>
  </g>

  <!-- Subtle Concept / Vorschau tag (top right) -->
  <text x="1236" y="44" text-anchor="end" fill="${SLATE}" font-family="Inter, Segoe UI, DejaVu Sans, sans-serif" font-size="13" font-weight="600" letter-spacing="2.2" opacity="0.65">PLATZHALTER · VORSCHAU</text>

  <!-- Bottom-Left Title Block (Vertical Gold Bar #e8bc72) -->
  <g transform="translate(54, 492)" filter="url(#text-shadow)">
    <rect x="0" y="4" width="6" height="164" rx="2" fill="${GOLD}" />
    <text x="24" y="28" fill="${GOLD_BRIGHT}" font-family="Inter, Segoe UI, DejaVu Sans, sans-serif" font-size="19" font-weight="700" letter-spacing="2.5">SICHELNEBEL · MILCHSTRASSE</text>
    <text x="22" y="102" fill="${IVORY}" font-family="Inter, Segoe UI, DejaVu Sans, sans-serif" font-size="74" font-weight="800" letter-spacing="-1.5">Extreme</text>
    <text x="22" y="168" fill="${IVORY}" font-family="Inter, Segoe UI, DejaVu Sans, sans-serif" font-size="74" font-weight="800" letter-spacing="-1.5">Sterne.</text>
  </g>

  <!-- Bottom-Right strictly empty for YouTube timestamp -->
</svg>
`);

  await sharp(baseBuf)
    .composite([{ input: svg, top: 0, left: 0 }])
    .png()
    .toFile(outPath);

  console.log(`Generated ${outPath}`);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
