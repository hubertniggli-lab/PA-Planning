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
const IVORY = '#f6f2e9';
const CYAN = '#9ad4ff';

async function run() {
  const inputPath = path.join(ROOT, 'src/assets/images/beweis-m33-plate.jpg');
  const outPath = path.join(ROOT, 'src/assets/images/ep30-thumbnail.png');

  // Crop cleanly to 16:9 (1225x689) from y=76 to center M33 and remove bottom-left edge pixel artifact
  const baseBuf = await sharp(inputPath)
    .extract({ left: 0, top: 76, width: 1225, height: 689 })
    .resize(W, H, { fit: 'cover' })
    .modulate({ brightness: 0.96, saturation: 1.12 })
    .linear(1.06, -5)
    .png()
    .toBuffer();

  // Prominent warm orange foreground star upper-left of M33 (NGC 604)
  const starX = 314;
  const starY = 250;
  // Distant point marker in upper-right dark field
  const qsoX = 995;
  const qsoY = 175;

  const svg = Buffer.from(`
<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <filter id="text-shadow" x="-15%" y="-15%" width="140%" height="140%">
      <feDropShadow dx="0" dy="3" stdDeviation="6" flood-color="#000000" flood-opacity="0.92" />
    </filter>
    <linearGradient id="scrim-bl" x1="0%" y1="100%" x2="54%" y2="38%">
      <stop offset="0%" stop-color="#05070c" stop-opacity="0.92" />
      <stop offset="56%" stop-color="#05070c" stop-opacity="0.52" />
      <stop offset="100%" stop-color="#05070c" stop-opacity="0.0" />
    </linearGradient>
    <linearGradient id="scrim-top" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#05070c" stop-opacity="0.55" />
      <stop offset="100%" stop-color="#05070c" stop-opacity="0.0" />
    </linearGradient>
  </defs>

  <rect x="0" y="0" width="${W}" height="180" fill="url(#scrim-top)" />
  <rect x="0" y="0" width="${W}" height="${H}" fill="url(#scrim-bl)" />

  <!-- Callout 1: Warm foreground star -> ~5.000 °C -->
  <g filter="url(#text-shadow)">
    <circle cx="${starX}" cy="${starY}" r="22" fill="none" stroke="${CYAN}" stroke-width="2.6" />
    <circle cx="${starX}" cy="${starY}" r="31" fill="none" stroke="${CYAN}" stroke-opacity="0.35" stroke-width="1.2" />
    <line x1="${starX - 18}" y1="${starY - 16}" x2="246" y2="176" stroke="${CYAN}" stroke-width="2.2" />
    <text x="296" y="112" text-anchor="end" fill="${CYAN}" font-family="Ubuntu Mono, DejaVu Sans Mono, monospace" font-size="22" font-weight="700" letter-spacing="2.8">STERN</text>
    <text x="296" y="158" text-anchor="end" fill="${IVORY}" font-family="Ubuntu Sans, Ubuntu, DejaVu Sans, sans-serif" font-size="46" font-weight="700" letter-spacing="-0.8">~5.000 °C</text>
  </g>

  <!-- Callout 2: Distant point -> ~10 Mrd. Lj. -->
  <g filter="url(#text-shadow)">
    <circle cx="${qsoX}" cy="${qsoY}" r="20" fill="none" stroke="${GOLD}" stroke-width="2.6" />
    <circle cx="${qsoX}" cy="${qsoY}" r="29" fill="none" stroke="${GOLD}" stroke-opacity="0.35" stroke-width="1.2" />
    <line x1="${qsoX + 18}" y1="${qsoY + 12}" x2="1082" y2="255" stroke="${GOLD}" stroke-width="2.2" />
    <text x="1226" y="294" text-anchor="end" fill="${GOLD_BRIGHT}" font-family="Ubuntu Mono, DejaVu Sans Mono, monospace" font-size="22" font-weight="700" letter-spacing="2.8">QUASAR?</text>
    <text x="1226" y="342" text-anchor="end" fill="${GOLD}" font-family="Ubuntu Sans, Ubuntu, DejaVu Sans, sans-serif" font-size="44" font-weight="700" letter-spacing="-0.8">~10 Mrd. Lj.</text>
  </g>

  <!-- Channel typography bottom-left -->
  <rect x="54" y="476" width="5" height="176" rx="2.5" fill="${GOLD}" />
  <text x="76" y="502" fill="${GOLD_BRIGHT}" font-family="Ubuntu Mono, DejaVu Sans Mono, monospace" font-size="25" font-weight="700" letter-spacing="3.2" filter="url(#text-shadow)">SPEKTRUM · DISTANZ · ZEIT</text>
  <text x="76" y="572" fill="${IVORY}" font-family="Ubuntu Sans, Ubuntu, DejaVu Sans, sans-serif" font-size="76" font-weight="700" letter-spacing="-1.6" filter="url(#text-shadow)">1 Foto.</text>
  <text x="76" y="646" fill="${GOLD}" font-family="Ubuntu Sans, Ubuntu, DejaVu Sans, sans-serif" font-size="76" font-weight="700" letter-spacing="-1.6" filter="url(#text-shadow)">3 Beweise.</text>

  <!-- Subtle gold border -->
  <rect x="14" y="14" width="${W - 28}" height="${H - 28}" fill="none" stroke="${GOLD}" stroke-opacity="0.24" stroke-width="1.2" rx="4" />
</svg>`);

  await sharp(baseBuf)
    .composite([{ input: svg, top: 0, left: 0 }])
    .png({ compressionLevel: 9 })
    .toFile(outPath);

  console.log(`Generated BEWEIS M33 concept thumbnail (${W}x${H}) -> src/assets/images/ep30-thumbnail.png`);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
