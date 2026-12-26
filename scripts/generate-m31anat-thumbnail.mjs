#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

const GOLD = '#e8bc72';
const GOLD_BRIGHT = '#f5d495';
const IVORY = '#f6f2e9';

function escXml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function makeSliceMaskSvg(w, h, xTopLeft, xTopRight, xBotLeft, xBotRight) {
  const pts = `${xTopLeft},0 ${xTopRight},0 ${xBotRight},${h} ${xBotLeft},${h}`;
  return Buffer.from(
    `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg">
      <polygon points="${pts}" fill="#ffffff" />
    </svg>`,
  );
}

async function applyMask(imgBuf, maskSvg) {
  const masked = await sharp(imgBuf)
    .ensureAlpha()
    .composite([{ input: maskSvg, blend: 'dest-in' }])
    .png()
    .toBuffer();
  return masked;
}

async function buildLayerVariants(baseBuf, w, h) {
  // 1) Natural LRGB
  const lrgb = await sharp(baseBuf)
    .modulate({ brightness: 1.0, saturation: 1.12 })
    .linear(1.06, -4)
    .png()
    .toBuffer();

  // 2) H-alpha emission look: isolate bright red/magenta structures on deep dark background
  const halpha = await sharp(baseBuf)
    .recomb([
      [1.45, -0.35, -0.25],
      [0.12, 0.08, 0.0],
      [0.32, -0.08, 0.14],
    ])
    .linear(1.38, -28)
    .modulate({ brightness: 1.05, saturation: 1.3 })
    .png()
    .toBuffer();

  // 3) Dust lanes look: high-contrast warm amber monochrome emphasizing dark filaments
  const dust = await sharp(baseBuf)
    .greyscale()
    .linear(1.48, -32)
    .recomb([
      [1.18, 0, 0],
      [0.86, 0, 0],
      [0.44, 0, 0],
    ])
    .toColourspace('srgb')
    .png()
    .toBuffer();

  // 4) Color/temperature look: pixel-wise false-color mapping (bright core warm gold -> fainter arms cool cyan/blue)
  const { data: raw, info } = await sharp(baseBuf)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const out = Buffer.alloc(raw.length);
  for (let i = 0; i < raw.length; i += info.channels) {
    const r = raw[i] / 255;
    const g = raw[i + 1] / 255;
    const b = raw[i + 2] / 255;
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;
    // Push mid-low values toward blue-cyan (young outer arms), high values toward warm amber (old core)
    const t = Math.min(1, Math.max(0, (lum - 0.04) / 0.72));
    const dark = Math.pow(t, 0.78);

    let nr, ng, nb;
    if (t < 0.42) {
      const k = t / 0.42;
      nr = 0.04 + k * 0.16;
      ng = 0.12 + k * 0.46;
      nb = 0.28 + k * 0.68;
    } else if (t < 0.72) {
      const k = (t - 0.42) / 0.30;
      nr = 0.20 + k * 0.76;
      ng = 0.58 + k * 0.20;
      nb = 0.96 - k * 0.58;
    } else {
      const k = (t - 0.72) / 0.28;
      nr = 0.96 + k * 0.04;
      ng = 0.78 + k * 0.14;
      nb = 0.38 + k * 0.28;
    }

    const gain = Math.min(1.15, dark * 1.18 + 0.02);
    out[i] = Math.round(Math.min(255, nr * gain * 255));
    out[i + 1] = Math.round(Math.min(255, ng * gain * 255));
    out[i + 2] = Math.round(Math.min(255, nb * gain * 255));
    out[i + 3] = 255;
  }

  const color = await sharp(out, {
    raw: { width: info.width, height: info.height, channels: info.channels },
  })
    .png()
    .toBuffer();

  return { lrgb, halpha, dust, color };
}

function buildOverlaySvg(cfg, boundaries) {
  const W = cfg.width;
  const H = cfg.height;
  const parts = [];

  parts.push(`<defs>
    <filter id="text-shadow" x="-15%" y="-15%" width="140%" height="140%">
      <feDropShadow dx="0" dy="3" stdDeviation="6" flood-color="#000000" flood-opacity="0.88" />
    </filter>
    <linearGradient id="scrim-bl" x1="0%" y1="100%" x2="65%" y2="28%">
      <stop offset="0%" stop-color="#05070c" stop-opacity="0.92" />
      <stop offset="52%" stop-color="#05070c" stop-opacity="0.56" />
      <stop offset="100%" stop-color="#05070c" stop-opacity="0.0" />
    </linearGradient>
    <linearGradient id="scrim-top" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#05070c" stop-opacity="0.72" />
      <stop offset="100%" stop-color="#05070c" stop-opacity="0.0" />
    </linearGradient>
  </defs>`);

  // Subtle top scrim for slice labels & bottom-left scrim for title text
  parts.push(`<rect x="0" y="0" width="${W}" height="104" fill="url(#scrim-top)" />`);
  parts.push(`<rect x="0" y="0" width="${W}" height="${H}" fill="url(#scrim-bl)" />`);

  // Diagonal divider lines between the 4 slices
  for (let i = 1; i < boundaries.length - 1; i++) {
    const b = boundaries[i];
    parts.push(
      `<line x1="${b.top}" y1="0" x2="${b.bot}" y2="${H}" stroke="#05070c" stroke-opacity="0.7" stroke-width="5" />`,
    );
    parts.push(
      `<line x1="${b.top}" y1="0" x2="${b.bot}" y2="${H}" stroke="${GOLD}" stroke-opacity="0.78" stroke-width="1.8" />`,
    );
  }

  // Slice labels along the top edge
  const labelColors = [IVORY, '#ff9aa8', GOLD_BRIGHT, '#9ad4ff'];
  for (let i = 0; i < cfg.slices.length; i++) {
    const leftTop = boundaries[i].top;
    const rightTop = boundaries[i + 1].top;
    const cx = Math.round((leftTop + rightTop) / 2);
    const label = cfg.slices[i].label;
    parts.push(
      `<text x="${cx}" y="48" text-anchor="middle" fill="${labelColors[i]}" font-family="Ubuntu Mono, DejaVu Sans Mono, monospace" font-size="22" font-weight="700" letter-spacing="3.2" filter="url(#text-shadow)">${escXml(label)}</text>`,
    );
  }

  // Channel typography (bottom-left, matching ep01–ep26)
  const { x, y: baseY, size: fontSize, lineHeight, eyebrow, eyebrowSize, line1, line2 } = cfg.text;
  const eyebrowOffset = Math.round(fontSize * 0.78) + 20;
  const ruleTop = baseY - (eyebrowOffset + Math.round(eyebrowSize * 0.78));
  const ruleBottom = baseY + lineHeight + 6;
  const ruleHeight = ruleBottom - ruleTop;

  parts.push(`<rect x="${x - 22}" y="${ruleTop}" width="5" height="${ruleHeight}" rx="2.5" fill="${GOLD}" />`);
  parts.push(
    `<text x="${x}" y="${baseY - eyebrowOffset}" fill="${GOLD_BRIGHT}" font-family="Ubuntu Mono, DejaVu Sans Mono, monospace" font-size="${eyebrowSize}" font-weight="700" letter-spacing="4" filter="url(#text-shadow)">${escXml(eyebrow)}</text>`,
  );
  parts.push(
    `<text x="${x}" y="${baseY}" fill="${IVORY}" font-family="Ubuntu Sans, Ubuntu, DejaVu Sans, sans-serif" font-size="${fontSize}" font-weight="700" letter-spacing="-1.4" filter="url(#text-shadow)">${escXml(line1)}</text>`,
  );
  parts.push(
    `<text x="${x}" y="${baseY + lineHeight}" fill="${GOLD}" font-family="Ubuntu Sans, Ubuntu, DejaVu Sans, sans-serif" font-size="${fontSize}" font-weight="700" letter-spacing="-1.4" filter="url(#text-shadow)">${escXml(line2)}</text>`,
  );

  // Subtle gold frame
  parts.push(
    `<rect x="14" y="14" width="${W - 28}" height="${H - 28}" fill="none" stroke="${GOLD}" stroke-opacity="0.24" stroke-width="1.2" rx="4" />`,
  );

  return Buffer.from(
    `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg">${parts.join('\n')}</svg>`,
  );
}

async function run() {
  const cfgPath = path.join(ROOT, process.argv[2] || 'thumbnails/ep27-m31anat.json');
  const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
  const W = cfg.width;
  const H = cfg.height;

  let srcPipe = sharp(path.join(ROOT, cfg.input));
  if (cfg.extract) srcPipe = srcPipe.extract(cfg.extract);
  const baseBuf = await srcPipe
    .resize(W, H, { fit: 'cover', position: 'centre' })
    .png()
    .toBuffer();

  const variants = await buildLayerVariants(baseBuf, W, H);

  // 4 clean slanted slices cutting diagonally across M31 (unlabeled ep09 plate)
  const boundaries = [
    { top: 0, bot: 0 },
    { top: 530, bot: 370 },
    { top: 775, bot: 615 },
    { top: 1015, bot: 855 },
    { top: W, bot: W },
  ];

  const layers = [];
  for (let i = 0; i < cfg.slices.length; i++) {
    const mode = cfg.slices[i].mode;
    const b0 = boundaries[i];
    const b1 = boundaries[i + 1];
    const mask = makeSliceMaskSvg(W, H, b0.top, b1.top, b0.bot, b1.bot);
    const masked = await applyMask(variants[mode], mask);
    layers.push({ input: masked, top: 0, left: 0 });
  }

  layers.push({ input: buildOverlaySvg(cfg, boundaries), top: 0, left: 0 });

  const outPath = path.join(ROOT, cfg.output);
  await sharp({
    create: { width: W, height: H, channels: 4, background: { r: 5, g: 7, b: 12, alpha: 1 } },
  })
    .composite(layers)
    .png({ compressionLevel: 9 })
    .toFile(outPath);

  console.log(`Generated M31ANAT layer-slice thumbnail (${W}x${H}) -> ${path.relative(ROOT, outPath)}`);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
