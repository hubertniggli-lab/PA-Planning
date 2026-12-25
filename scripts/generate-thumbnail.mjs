#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

const configArg = process.argv[2] || 'thumbnails/ep02-geminiden.json';
const configPath = path.isAbsolute(configArg) ? configArg : path.join(ROOT, configArg);

if (!fs.existsSync(configPath)) {
  console.error(`Thumbnail config not found: ${configPath}`);
  process.exit(1);
}

const cfg = JSON.parse(fs.readFileSync(configPath, 'utf8'));
const W = cfg.width ?? 1280;
const H = cfg.height ?? 720;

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

function buildSyntheticStarfieldSvg(sf) {
  const rand = mulberry32(sf.seed ?? 202703);
  const count = sf.starCount ?? 950;
  const exclude = sf.emptyZones ?? [];
  const palette = ['#dce8ff', '#eef2ff', '#fff6e8', '#ffe3b8', '#ffd29d', '#c7dcff'];

  const stars = [];
  for (let i = 0; i < count; i++) {
    const x = rand() * W;
    const y = rand() * H;
    let blocked = false;
    for (const z of exclude) {
      if (Math.hypot(x - z.x, y - z.y) < z.r) {
        blocked = true;
        break;
      }
    }
    if (blocked) continue;

    // Realistic power-law brightness distribution
    const u = rand();
    const r = u > 0.992 ? 2.8 + rand() * 1.4 : u > 0.95 ? 1.5 + rand() * 0.9 : 0.45 + rand() * 0.95;
    const opacity = u > 0.95 ? 0.85 + rand() * 0.15 : 0.25 + rand() * 0.55;
    const color = palette[Math.floor(rand() * palette.length)];

    if (r > 2.2) {
      stars.push(
        `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(r * 3.4).toFixed(1)}" fill="${color}" fill-opacity="0.16" />`,
      );
    }
    stars.push(
      `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(2)}" fill="${color}" fill-opacity="${opacity.toFixed(2)}" />`,
    );
  }

  // Optional featured target star (e.g. Barnard's Star: warm orange-red M4V dwarf)
  if (sf.targetStar) {
    const ts = sf.targetStar;
    stars.push(`
      <g>
        <circle cx="${ts.x}" cy="${ts.y}" r="36" fill="${ts.haloColor ?? '#ff9c54'}" fill-opacity="0.16" />
        <circle cx="${ts.x}" cy="${ts.y}" r="18" fill="${ts.haloColor ?? '#ffb878'}" fill-opacity="0.34" />
        <circle cx="${ts.x}" cy="${ts.y}" r="7.5" fill="${ts.coreColor ?? '#ffe4c4'}" />
        <circle cx="${ts.x}" cy="${ts.y}" r="3.6" fill="#ffffff" />
      </g>
    `);
  }

  // Optional subtle ghost star outline (e.g. faint 1950 archival echo)
  if (sf.ghostStar) {
    const gs = sf.ghostStar;
    stars.push(
      `<circle cx="${gs.x}" cy="${gs.y}" r="6" fill="none" stroke="${IVORY}" stroke-opacity="0.22" stroke-width="1.2" stroke-dasharray="2 3" />`,
    );
  }

  return Buffer.from(`
    <svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <radialGradient id="sky-bg" cx="62%" cy="38%" r="72%">
          <stop offset="0%" stop-color="#131c30" />
          <stop offset="52%" stop-color="#0b101d" />
          <stop offset="100%" stop-color="#06080f" />
        </radialGradient>
        <radialGradient id="mw-band" cx="68%" cy="48%" r="48%">
          <stop offset="0%" stop-color="#2c3e66" stop-opacity="0.22" />
          <stop offset="60%" stop-color="#1b2440" stop-opacity="0.08" />
          <stop offset="100%" stop-color="#06080f" stop-opacity="0" />
        </radialGradient>
      </defs>
      <rect width="${W}" height="${H}" fill="url(#sky-bg)" />
      <rect width="${W}" height="${H}" fill="url(#mw-band)" />
      ${stars.join('\n')}
    </svg>
  `);
}

function buildSyntheticStarTrailsSvg(st) {
  const rand = mulberry32(st.seed ?? 20270101);
  const cx = st.cx ?? 810;
  const cy = st.cy ?? 350;
  const arcDeg = st.arcDeg ?? 62;
  const count = st.trailCount ?? 260;
  const palette = ['#dce8ff', '#eef2ff', '#fff6e8', '#ffe3b8', '#c7dcff', '#a8c6ff'];

  const arcPath = (radius, startDeg, endDeg) => {
    const a1 = (startDeg * Math.PI) / 180;
    const a2 = (endDeg * Math.PI) / 180;
    const x1 = cx + radius * Math.cos(a1);
    const y1 = cy + radius * Math.sin(a1);
    const x2 = cx + radius * Math.cos(a2);
    const y2 = cy + radius * Math.sin(a2);
    const largeArc = Math.abs(endDeg - startDeg) > 180 ? 1 : 0;
    return `M ${x1.toFixed(1)} ${y1.toFixed(1)} A ${radius.toFixed(1)} ${radius.toFixed(1)} 0 ${largeArc} 1 ${x2.toFixed(1)} ${y2.toFixed(1)}`;
  };

  const trails = [];
  for (let i = 0; i < count; i++) {
    const r = 34 + Math.pow(rand(), 0.78) * 900;
    const startDeg = rand() * 360;
    const u = rand();
    const width = u > 0.96 ? 2.6 + rand() * 1.1 : u > 0.85 ? 1.5 + rand() * 0.7 : 0.75 + rand() * 0.75;
    const opacity = u > 0.92 ? 0.65 + rand() * 0.25 : 0.16 + rand() * 0.42;
    const color = palette[Math.floor(rand() * palette.length)];
    const d = arcPath(r, startDeg, startDeg + arcDeg);
    trails.push(
      `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width.toFixed(2)}" stroke-opacity="${opacity.toFixed(2)}" stroke-linecap="round" />`,
    );
  }

  // Highlighted bright Polaris arc (clearly orbiting AROUND the empty pole)
  let polarisMarkup = '';
  if (st.polaris) {
    const p = st.polaris;
    const pr = p.radius ?? 148;
    const ps = p.startDeg ?? -118;
    const pe = ps + (p.arcDeg ?? arcDeg);
    const aEnd = (pe * Math.PI) / 180;
    const px = cx + pr * Math.cos(aEnd);
    const py = cy + pr * Math.sin(aEnd);
    const d = arcPath(pr, ps, pe);
    polarisMarkup = `
      <g>
        <path d="${d}" fill="none" stroke="#ffe7be" stroke-width="11" stroke-opacity="0.18" stroke-linecap="round" />
        <path d="${d}" fill="none" stroke="#fff3da" stroke-width="4.4" stroke-opacity="0.96" stroke-linecap="round" />
        <circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="22" fill="${GOLD}" fill-opacity="0.24" />
        <circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="10.5" fill="none" stroke="${GOLD_BRIGHT}" stroke-width="2.4" />
        <circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="5.2" fill="#ffffff" />
      </g>
    `;
  }

  return Buffer.from(`
    <svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <radialGradient id="pole-bg" cx="${((cx / W) * 100).toFixed(1)}%" cy="${((cy / H) * 100).toFixed(1)}%" r="76%">
          <stop offset="0%" stop-color="#192847" />
          <stop offset="42%" stop-color="#0d1526" />
          <stop offset="100%" stop-color="#05070d" />
        </radialGradient>
      </defs>
      <rect width="${W}" height="${H}" fill="url(#pole-bg)" />
      ${trails.join('\n')}
      ${polarisMarkup}
    </svg>
  `);
}

function buildSyntheticSolarEclipseSvg(ec) {
  const rand = mulberry32(ec.seed ?? 20270802);
  const cx = ec.cx ?? 868;
  const cy = ec.cy ?? 356;
  const sunR = ec.sunRadius ?? 118;

  // Fine background stars (clearer further from the corona)
  const stars = [];
  const palette = ['#dce8ff', '#eef2ff', '#fff6e8', '#ffe3b8'];
  for (let i = 0; i < (ec.starCount ?? 520); i++) {
    const x = rand() * W;
    const y = rand() * H;
    const dist = Math.hypot(x - cx, y - cy);
    if (dist < sunR * 1.45) continue;
    const u = rand();
    const r = u > 0.99 ? 2.6 + rand() * 1.0 : u > 0.94 ? 1.4 + rand() * 0.8 : 0.45 + rand() * 0.85;
    const fade = Math.min(1, (dist - sunR * 1.35) / 140);
    const opacity = (u > 0.94 ? 0.78 + rand() * 0.2 : 0.25 + rand() * 0.5) * fade;
    const color = palette[Math.floor(rand() * palette.length)];
    stars.push(
      `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(2)}" fill="${color}" fill-opacity="${opacity.toFixed(2)}" />`,
    );
  }

  // Subtle asymmetric equatorial corona streamers
  const streamers = [];
  for (const angDeg of [-14, 166, 12, 192, -32, 148, 38, -142]) {
    const rad = (angDeg * Math.PI) / 180;
    const len = sunR * (2.2 + (Math.abs(angDeg % 180) < 30 ? 0.8 : 0.05) + rand() * 0.4);
    const spread = 16 + rand() * 14;
    const p1x = cx + Math.cos(rad - (spread * Math.PI) / 180) * sunR;
    const p1y = cy + Math.sin(rad - (spread * Math.PI) / 180) * sunR;
    const p2x = cx + Math.cos(rad + (spread * Math.PI) / 180) * sunR;
    const p2y = cy + Math.sin(rad + (spread * Math.PI) / 180) * sunR;
    const tipX = cx + Math.cos(rad) * len;
    const tipY = cy + Math.sin(rad) * len;
    streamers.push(
      `<path d="M ${p1x.toFixed(1)} ${p1y.toFixed(1)} Q ${(cx + Math.cos(rad) * sunR * 1.7).toFixed(1)} ${(cy + Math.sin(rad) * sunR * 1.7).toFixed(1)} ${tipX.toFixed(1)} ${tipY.toFixed(1)} Q ${(cx + Math.cos(rad) * sunR * 1.55).toFixed(1)} ${(cy + Math.sin(rad) * sunR * 1.55).toFixed(1)} ${p2x.toFixed(1)} ${p2y.toFixed(1)} Z" fill="url(#corona-streamer)" opacity="${(0.14 + rand() * 0.1).toFixed(2)}" />`,
    );
  }

  // Highlighted deflected star near solar limb (true vs. apparent position!)
  const starAngle = ((-38) * Math.PI) / 180;
  const trueR = sunR + 58;
  const appR = sunR + 132;
  const tx = cx + Math.cos(starAngle) * trueR;
  const ty = cy + Math.sin(starAngle) * trueR;
  const ax = cx + Math.cos(starAngle) * appR;
  const ay = cy + Math.sin(starAngle) * appR;

  return Buffer.from(`
    <svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <radialGradient id="eclipse-bg" cx="${((cx / W) * 100).toFixed(1)}%" cy="${((cy / H) * 100).toFixed(1)}%" r="74%">
          <stop offset="0%" stop-color="#192338" />
          <stop offset="32%" stop-color="#0d1322" />
          <stop offset="72%" stop-color="#070a12" />
          <stop offset="100%" stop-color="#040509" />
        </radialGradient>
        <radialGradient id="corona-outer" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="#fff4d6" stop-opacity="0.72" />
          <stop offset="34%" stop-color="#f5d495" stop-opacity="0.46" />
          <stop offset="60%" stop-color="#9fb4d6" stop-opacity="0.16" />
          <stop offset="100%" stop-color="#070a12" stop-opacity="0" />
        </radialGradient>
        <radialGradient id="corona-streamer" cx="50%" cy="50%" r="55%">
          <stop offset="0%" stop-color="#fff3d2" stop-opacity="0.75" />
          <stop offset="100%" stop-color="#b8cce8" stop-opacity="0" />
        </radialGradient>
        <radialGradient id="diamond-glow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="#ffffff" stop-opacity="0.95" />
          <stop offset="35%" stop-color="#ffe7b0" stop-opacity="0.55" />
          <stop offset="100%" stop-color="#e8bc72" stop-opacity="0" />
        </radialGradient>
        <filter id="ec-glow" x="-40%" y="-40%" width="180%" height="180%">
          <feGaussianBlur stdDeviation="5" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
        <filter id="ec-txt" x="-20%" y="-20%" width="140%" height="140%">
          <feDropShadow dx="0" dy="3" stdDeviation="7" flood-color="#000000" flood-opacity="0.9" />
        </filter>
      </defs>
      <rect width="${W}" height="${H}" fill="url(#eclipse-bg)" />
      ${stars.join('\n')}
      ${streamers.join('\n')}
      <circle cx="${cx}" cy="${cy}" r="${(sunR * 2.85).toFixed(1)}" fill="url(#corona-outer)" />
      <circle cx="${cx}" cy="${cy}" r="${(sunR + 10).toFixed(1)}" fill="none" stroke="#fff3d6" stroke-width="14" stroke-opacity="0.45" filter="url(#ec-glow)" />
      <circle cx="${cx}" cy="${cy}" r="${(sunR + 2).toFixed(1)}" fill="none" stroke="#ffffff" stroke-width="3.2" stroke-opacity="0.92" />
      <circle cx="${cx}" cy="${cy}" r="${sunR}" fill="#05060a" />
      <circle cx="${(cx - sunR * 0.72).toFixed(1)}" cy="${(cy + sunR * 0.69).toFixed(1)}" r="26" fill="url(#diamond-glow)" />

      <!-- Abgelenkter Stern: wahre vs. scheinbare Position (symbolisch überhöht) -->
      <g>
        <circle cx="${tx.toFixed(1)}" cy="${ty.toFixed(1)}" r="13" fill="none" stroke="${IVORY}" stroke-width="2.2" stroke-dasharray="4 3" stroke-opacity="0.82" />
        <circle cx="${tx.toFixed(1)}" cy="${ty.toFixed(1)}" r="3.4" fill="${IVORY}" fill-opacity="0.85" />
        <line x1="${(tx + Math.cos(starAngle) * 16).toFixed(1)}" y1="${(ty + Math.sin(starAngle) * 16).toFixed(1)}" x2="${(ax - Math.cos(starAngle) * 18).toFixed(1)}" y2="${(ay - Math.sin(starAngle) * 18).toFixed(1)}" stroke="${GOLD_BRIGHT}" stroke-width="3.2" stroke-dasharray="7 5" stroke-linecap="round" filter="url(#ec-glow)" />
        <circle cx="${ax.toFixed(1)}" cy="${ay.toFixed(1)}" r="20" fill="${GOLD}" fill-opacity="0.24" />
        <circle cx="${ax.toFixed(1)}" cy="${ay.toFixed(1)}" r="11" fill="none" stroke="${GOLD_BRIGHT}" stroke-width="2.6" filter="url(#ec-glow)" />
        <circle cx="${ax.toFixed(1)}" cy="${ay.toFixed(1)}" r="5" fill="#fffaf0" />
        <text x="${(ax + 24).toFixed(1)}" y="${(ay - 10).toFixed(1)}" fill="${GOLD_BRIGHT}" font-family="Ubuntu Mono, DejaVu Sans Mono, monospace" font-size="34" font-weight="700" letter-spacing="2" filter="url(#ec-txt)">1,75″</text>
      </g>
    </svg>
  `);
}

function buildSyntheticMoonLibrationSvg(ml) {
  const rand = mulberry32(ml.seed ?? 20271215);
  const cx = ml.cx ?? 860;
  const cy = ml.cy ?? 356;
  const R = ml.radius ?? 218;

  // Fine background stars
  const stars = [];
  for (let i = 0; i < (ml.starCount ?? 480); i++) {
    const x = rand() * W;
    const y = rand() * H;
    if (Math.hypot(x - cx, y - cy) < R * 1.15) continue;
    const u = rand();
    const r = u > 0.99 ? 2.4 + rand() : u > 0.94 ? 1.3 + rand() * 0.7 : 0.4 + rand() * 0.8;
    const opacity = u > 0.94 ? 0.72 + rand() * 0.22 : 0.2 + rand() * 0.45;
    stars.push(
      `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(2)}" fill="#e8eeff" fill-opacity="${opacity.toFixed(2)}" />`,
    );
  }

  // Stylized clean lunar latitude/longitude grid (deliberate scientific diagram aesthetic!)
  const meridians = [-0.62, -0.32, 0, 0.32, 0.62].map((f) => {
    const rx = Math.max(2, Math.abs(f) * R);
    return `<ellipse cx="${cx}" cy="${cy}" rx="${rx.toFixed(1)}" ry="${R}" fill="none" stroke="${IVORY}" stroke-opacity="0.18" stroke-width="1.3" />`;
  });
  const parallels = [-0.60, -0.30, 0, 0.30, 0.60].map((f) => {
    const py = cy + f * R;
    const hw = Math.sqrt(Math.max(0, R * R - (f * R) * (f * R)));
    return `<line x1="${(cx - hw).toFixed(1)}" y1="${py.toFixed(1)}" x2="${(cx + hw).toFixed(1)}" y2="${py.toFixed(1)}" stroke="${IVORY}" stroke-opacity="0.18" stroke-width="1.3" />`;
  });

  // Ghost shifted moon limbs (illustrating left/right libration wobble)
  const shift = Math.round(R * 0.145);

  return Buffer.from(`
    <svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <radialGradient id="moon-bg" cx="${((cx / W) * 100).toFixed(1)}%" cy="${((cy / H) * 100).toFixed(1)}%" r="72%">
          <stop offset="0%" stop-color="#19243b" />
          <stop offset="44%" stop-color="#0b101b" />
          <stop offset="100%" stop-color="#05070c" />
        </radialGradient>
        <radialGradient id="moon-halo" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="#e8e2d5" stop-opacity="0.18" />
          <stop offset="62%" stop-color="#d6a55c" stop-opacity="0.06" />
          <stop offset="100%" stop-color="#05070c" stop-opacity="0" />
        </radialGradient>
        <radialGradient id="moon-sphere" cx="42%" cy="38%" r="64%">
          <stop offset="0%" stop-color="#4e535c" />
          <stop offset="56%" stop-color="#2c313a" />
          <stop offset="100%" stop-color="#161a22" />
        </radialGradient>
        <clipPath id="moon-clip"><circle cx="${cx}" cy="${cy}" r="${R}" /></clipPath>
        <filter id="ml-glow" x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="4" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>
      <rect width="${W}" height="${H}" fill="url(#moon-bg)" />
      ${stars.join('\n')}
      <circle cx="${cx}" cy="${cy}" r="${(R * 1.65).toFixed(1)}" fill="url(#moon-halo)" />

      <!-- Wackel-Konturen (Libration links/rechts) -->
      <circle cx="${cx - shift}" cy="${cy}" r="${R}" fill="rgba(232,188,114,0.06)" stroke="${GOLD_BRIGHT}" stroke-opacity="0.52" stroke-width="2.6" stroke-dasharray="9 7" />
      <circle cx="${cx + shift}" cy="${cy}" r="${R}" fill="rgba(232,188,114,0.06)" stroke="${GOLD_BRIGHT}" stroke-opacity="0.52" stroke-width="2.6" stroke-dasharray="9 7" />

      <!-- Hauptmond (saubere Kugeldarstellung + Gradnetz) -->
      <g clip-path="url(#moon-clip)">
        <circle cx="${cx}" cy="${cy}" r="${R}" fill="url(#moon-sphere)" />
        ${meridians.join('\n')}
        ${parallels.join('\n')}
        <!-- Subtile goldene Zusatz-Sicheln links & rechts (sichtbare Extra-Fläche!) -->
        <path d="M ${cx - R} ${cy - R} L ${cx - R + 38} ${cy - R} A ${R * 0.94} ${R * 1.05} 0 0 0 ${cx - R + 38} ${cy + R} L ${cx - R} ${cy + R} Z" fill="${GOLD}" fill-opacity="0.28" />
        <path d="M ${cx + R} ${cy - R} L ${cx + R - 38} ${cy - R} A ${R * 0.94} ${R * 1.05} 0 0 1 ${cx + R - 38} ${cy + R} L ${cx + R} ${cy + R} Z" fill="${GOLD}" fill-opacity="0.28" />
      </g>

      <!-- Feiner Rand + vertikale Polachse + Doppelpfeil für die Kippbewegung -->
      <circle cx="${cx}" cy="${cy}" r="${R}" fill="none" stroke="${IVORY}" stroke-opacity="0.82" stroke-width="2.6" />
      <line x1="${cx}" y1="${cy - R - 18}" x2="${cx}" y2="${cy + R + 18}" stroke="${IVORY}" stroke-opacity="0.32" stroke-width="1.6" stroke-dasharray="5 5" />
      <g filter="url(#ml-glow)">
        <line x1="${cx - 52}" y1="${cy + R + 44}" x2="${cx + 52}" y2="${cy + R + 44}" stroke="${GOLD_BRIGHT}" stroke-width="3.8" stroke-linecap="round" />
        <path d="M ${cx - 38} ${cy + R + 33} L ${cx - 52} ${cy + R + 44} L ${cx - 38} ${cy + R + 55}" fill="none" stroke="${GOLD_BRIGHT}" stroke-width="3.8" stroke-linecap="round" stroke-linejoin="round" />
        <path d="M ${cx + 38} ${cy + R + 33} L ${cx + 52} ${cy + R + 44} L ${cx + 38} ${cy + R + 55}" fill="none" stroke="${GOLD_BRIGHT}" stroke-width="3.8" stroke-linecap="round" stroke-linejoin="round" />
      </g>
    </svg>
  `);
}

function buildSyntheticAnalemmaSvg(an) {
  const cx = an.cx ?? 860;
  const cy = an.cy ?? 350;
  const tiltDeg = an.tiltDeg ?? -28;
  const radTilt = (tiltDeg * Math.PI) / 180;

  // Accurate Solar Analemma parametric model:
  // Declination delta(M) & Equation of Time EoT(M)
  const sampleCount = 36;
  const curveSteps = 180;
  const eotAndDecl = (day) => {
    const B = ((2 * Math.PI) / 365) * (day - 81);
    // Equation of time in minutes (+16.4 to -14.2 min)
    const eot = 9.87 * Math.sin(2 * B) - 7.53 * Math.cos(B) - 1.5 * Math.sin(B);
    // Declination in degrees (+23.44 to -23.44)
    const decl = 23.44 * Math.sin(B);
    // Convert to x/y in pixels (intentionally slightly exaggerated x for crystal clarity)
    const lx = eot * 6.8;
    const ly = -decl * 9.8;
    return [
      cx + lx * Math.cos(radTilt) - ly * Math.sin(radTilt),
      cy + lx * Math.sin(radTilt) + ly * Math.cos(radTilt),
    ];
  };

  const pathPts = [];
  for (let i = 0; i <= curveSteps; i++) {
    const day = (i / curveSteps) * 365;
    const [x, y] = eotAndDecl(day);
    pathPts.push(`${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`);
  }

  const sunDots = [];
  for (let i = 0; i < sampleCount; i++) {
    const day = (i / sampleCount) * 365;
    const [x, y] = eotAndDecl(day);
    sunDots.push(
      `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="11" fill="${GOLD}" fill-opacity="0.24" />`,
      `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="5.2" fill="#fff7e2" stroke="${GOLD_BRIGHT}" stroke-width="1.2" />`,
    );
  }

  // Soft reference meridian line
  const [xTop, yTop] = [
    cx - (-245) * Math.sin(radTilt),
    cy + (-245) * Math.cos(radTilt),
  ];
  const [xBot, yBot] = [
    cx - 245 * Math.sin(radTilt),
    cy + 245 * Math.cos(radTilt),
  ];

  return Buffer.from(`
    <svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="an-sky" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="#0b162c" />
          <stop offset="58%" stop-color="#172d52" />
          <stop offset="86%" stop-color="#2b3d59" />
          <stop offset="100%" stop-color="#3d2b22" />
        </linearGradient>
        <radialGradient id="an-glow" cx="${((cx / W) * 100).toFixed(1)}%" cy="${((cy / H) * 100).toFixed(1)}%" r="48%">
          <stop offset="0%" stop-color="#f5d495" stop-opacity="0.18" />
          <stop offset="100%" stop-color="#0b162c" stop-opacity="0" />
        </radialGradient>
        <filter id="an-blur" x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="3.5" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>
      <rect width="${W}" height="${H}" fill="url(#an-sky)" />
      <rect width="${W}" height="${H}" fill="url(#an-glow)" />
      <path d="M 0 622 Q 260 598 520 628 T 1040 606 L 1280 618 L 1280 720 L 0 720 Z" fill="#070910" />
      <line x1="${xTop.toFixed(1)}" y1="${yTop.toFixed(1)}" x2="${xBot.toFixed(1)}" y2="${yBot.toFixed(1)}" stroke="${IVORY}" stroke-opacity="0.24" stroke-width="1.8" stroke-dasharray="6 6" />
      <path d="${pathPts.join(' ')} Z" fill="none" stroke="${GOLD_BRIGHT}" stroke-opacity="0.34" stroke-width="2.4" filter="url(#an-blur)" />
      ${sunDots.join('\n')}
      <text x="${(xTop - 18).toFixed(1)}" y="${(yTop + 20).toFixed(1)}" text-anchor="end" fill="${IVORY}" fill-opacity="0.82" font-family="Ubuntu Mono, DejaVu Sans Mono, monospace" font-size="24" font-weight="700" letter-spacing="2">JUNI</text>
      <text x="${(xBot + 22).toFixed(1)}" y="${(yBot - 16).toFixed(1)}" fill="${GOLD_BRIGHT}" font-family="Ubuntu Mono, DejaVu Sans Mono, monospace" font-size="24" font-weight="700" letter-spacing="2">DEZ</text>
    </svg>
  `);
}

function buildSyntheticSplitSatellitesSvg(cfg) {
  const rand = mulberry32(cfg.seed ?? 20270701);
  const splitX = cfg.splitX ?? Math.round(W / 2);
  const stars = [];
  const palette = ['#dce8ff', '#eef2ff', '#fff6e8', '#ffe3b8', '#c7dcff'];

  // Background stars across the whole sky
  const starCount = cfg.starCount ?? 950;
  for (let i = 0; i < starCount; i++) {
    const x = rand() * W;
    const y = rand() * (H * 0.86);
    const u = rand();
    const r = u > 0.992 ? 2.4 + rand() * 1.2 : u > 0.95 ? 1.3 + rand() * 0.8 : 0.4 + rand() * 0.85;
    const opacity = u > 0.95 ? 0.82 + rand() * 0.16 : 0.22 + rand() * 0.5;
    const color = palette[Math.floor(rand() * palette.length)];
    stars.push(
      `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(2)}" fill="${color}" fill-opacity="${opacity.toFixed(2)}" />`,
    );
  }

  // Helper to generate realistic satellite streak lines inside a half-frame
  const makeStreak = (minX, maxX, brightBias = false) => {
    // Dominant inclination bands like real LEO shells
    const band = rand();
    let angleDeg;
    if (band < 0.42) angleDeg = -28 + (rand() - 0.5) * 34;
    else if (band < 0.78) angleDeg = 26 + (rand() - 0.5) * 34;
    else if (band < 0.92) angleDeg = -6 + (rand() - 0.5) * 20;
    else angleDeg = 72 + (rand() - 0.5) * 24;

    const rad = (angleDeg * Math.PI) / 180;
    const cx = minX + rand() * (maxX - minX);
    const cy = rand() * (H * 0.84);
    const len = 180 + rand() * 680;
    const x1 = cx - Math.cos(rad) * len;
    const y1 = cy - Math.sin(rad) * len;
    const x2 = cx + Math.cos(rad) * len;
    const y2 = cy + Math.sin(rad) * len;

    const u = rand();
    const isBright = brightBias ? u > 0.84 : u > 0.5;
    const width = isBright ? 1.9 + rand() * 1.4 : 0.75 + rand() * 0.9;
    const opacity = isBright ? 0.62 + rand() * 0.34 : 0.22 + rand() * 0.36;
    const color = rand() > 0.32 ? '#f4f7ff' : '#ffe3ad';
    const glow = isBright
      ? `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${color}" stroke-width="${(width * 3.0).toFixed(1)}" stroke-opacity="${(opacity * 0.2).toFixed(2)}" stroke-linecap="round" />`
      : '';
    return `${glow}<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${color}" stroke-width="${width.toFixed(2)}" stroke-opacity="${opacity.toFixed(2)}" stroke-linecap="round" />`;
  };

  // Left half: realistic calm sky (just 2-3 delicate streaks)
  const leftStreaks = [];
  const leftCount = cfg.leftCount ?? 3;
  for (let i = 0; i < leftCount; i++) {
    const yBase = 140 + i * 135;
    const slope = i === 1 ? -0.34 : 0.28 + i * 0.08;
    const x1 = 40 + rand() * 80;
    const x2 = splitX - 10;
    const y1 = yBase;
    const y2 = yBase + (x2 - x1) * slope;
    leftStreaks.push(
      `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="#eef3ff" stroke-width="1.5" stroke-opacity="0.58" stroke-linecap="round" />`,
    );
  }

  // Right half: dense future constellation grid
  const rightStreaks = [];
  const rightCount = cfg.rightCount ?? 175;
  for (let i = 0; i < rightCount; i++) {
    rightStreaks.push(makeStreak(splitX, W, true));
  }

  // Crisp Swiss-style dark alpine ridge silhouette at bottom
  const ridgePoints = [
    [0, 588], [72, 566], [138, 578], [218, 540], [295, 558], [374, 520],
    [448, 548], [520, 532], [588, 558], [662, 542], [735, 502], [812, 536],
    [888, 492], [964, 528], [1042, 514], [1118, 544], [1196, 526], [1280, 552],
    [1280, 720], [0, 720],
  ];
  const ridgeD = ridgePoints.map(([x, y], i) => `${i === 0 ? 'M' : 'L'} ${x} ${y}`).join(' ') + ' Z';

  // Comparison labels (left & right)
  const leftLabel = cfg.leftLabel ?? 'HEUTE';
  const rightLabel = cfg.rightLabel ?? '1 MIO.';
  const labelY = cfg.labelY ?? 92;

  return Buffer.from(`
    <svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="sat-sky" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="#070a14" />
          <stop offset="56%" stop-color="#101a30" />
          <stop offset="86%" stop-color="#1d2438" />
          <stop offset="100%" stop-color="#2b2019" />
        </linearGradient>
        <radialGradient id="mw-diag" cx="42%" cy="38%" r="52%">
          <stop offset="0%" stop-color="#354a7a" stop-opacity="0.24" />
          <stop offset="55%" stop-color="#1b2644" stop-opacity="0.08" />
          <stop offset="100%" stop-color="#070a14" stop-opacity="0" />
        </radialGradient>
        <clipPath id="half-left"><rect x="0" y="0" width="${splitX}" height="${H}" /></clipPath>
        <clipPath id="half-right"><rect x="${splitX}" y="0" width="${W - splitX}" height="${H}" /></clipPath>
        <filter id="lbl-shadow" x="-20%" y="-20%" width="140%" height="140%">
          <feDropShadow dx="0" dy="3" stdDeviation="7" flood-color="#000000" flood-opacity="0.92" />
        </filter>
        <filter id="div-glow" x="-400%" y="-5%" width="900%" height="110%">
          <feGaussianBlur stdDeviation="3" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>
      <rect width="${W}" height="${H}" fill="url(#sat-sky)" />
      <rect width="${W}" height="${H}" fill="url(#mw-diag)" />
      ${stars.join('\n')}
      <g clip-path="url(#half-left)">${leftStreaks.join('\n')}</g>
      <g clip-path="url(#half-right)">${rightStreaks.join('\n')}</g>
      <path d="${ridgeD}" fill="#05070c" />
      <line x1="${splitX}" y1="0" x2="${splitX}" y2="${H}" stroke="${GOLD}" stroke-width="9" stroke-opacity="0.22" />
      <line x1="${splitX}" y1="0" x2="${splitX}" y2="${H}" stroke="${GOLD_BRIGHT}" stroke-width="2.6" stroke-opacity="0.95" />
      <rect x="64" y="${labelY - 40}" width="154" height="54" rx="8" fill="#070a12" fill-opacity="0.72" stroke="${IVORY}" stroke-opacity="0.32" stroke-width="1.4" />
      <text x="141" y="${labelY - 2}" text-anchor="middle" fill="${IVORY}" font-family="Ubuntu Mono, DejaVu Sans Mono, monospace" font-size="32" font-weight="700" letter-spacing="3.2" filter="url(#lbl-shadow)">${escXml(leftLabel)}</text>
      <rect x="${W - 64 - 186}" y="${labelY - 40}" width="186" height="54" rx="8" fill="#070a12" fill-opacity="0.78" stroke="${GOLD_BRIGHT}" stroke-opacity="0.75" stroke-width="1.8" />
      <text x="${W - 64 - 93}" y="${labelY - 2}" text-anchor="middle" fill="${GOLD_BRIGHT}" font-family="Ubuntu Mono, DejaVu Sans Mono, monospace" font-size="32" font-weight="700" letter-spacing="3.2" filter="url(#lbl-shadow)">${escXml(rightLabel)}</text>
    </svg>
  `);
}

function buildOverlaySvg(c) {
  const parts = [];

  parts.push(`
    <defs>
      <radialGradient id="scrim-bl" cx="18%" cy="88%" r="52%">
        <stop offset="0%" stop-color="#07080c" stop-opacity="0.88" />
        <stop offset="58%" stop-color="#07080c" stop-opacity="0.52" />
        <stop offset="100%" stop-color="#07080c" stop-opacity="0" />
      </radialGradient>
      <radialGradient id="scrim-tl" cx="18%" cy="16%" r="50%">
        <stop offset="0%" stop-color="#07080c" stop-opacity="0.82" />
        <stop offset="60%" stop-color="#07080c" stop-opacity="0.40" />
        <stop offset="100%" stop-color="#07080c" stop-opacity="0" />
      </radialGradient>
      <radialGradient id="vignette" cx="50%" cy="48%" r="68%">
        <stop offset="55%" stop-color="#000000" stop-opacity="0" />
        <stop offset="100%" stop-color="#05060a" stop-opacity="0.48" />
      </radialGradient>
      <filter id="gold-glow" x="-40%" y="-40%" width="180%" height="180%">
        <feGaussianBlur stdDeviation="4" result="blur" />
        <feMerge>
          <feMergeNode in="blur" />
          <feMergeNode in="SourceGraphic" />
        </feMerge>
      </filter>
      <filter id="text-shadow" x="-20%" y="-20%" width="140%" height="140%">
        <feDropShadow dx="0" dy="4" stdDeviation="10" flood-color="#000000" flood-opacity="0.85" />
      </filter>
    </defs>
  `);

  parts.push(`<rect width="${W}" height="${H}" fill="url(#vignette)" />`);

  const scrimPos = c.text?.position === 'top-left' ? 'scrim-tl' : 'scrim-bl';
  parts.push(`<rect width="${W}" height="${H}" fill="url(#${scrimPos})" />`);

  // Minimalist vector lines
  if (Array.isArray(c.vectors?.lines)) {
    for (const line of c.vectors.lines) {
      const dash = line.dashed ? 'stroke-dasharray="7 6"' : '';
      const opacity = line.opacity ?? 0.85;
      const stroke = line.color ?? GOLD;
      const width = line.width ?? 2.2;
      parts.push(
        `<line x1="${line.x1}" y1="${line.y1}" x2="${line.x2}" y2="${line.y2}" stroke="${stroke}" stroke-width="${width}" stroke-opacity="${opacity}" ${dash} stroke-linecap="round" />`,
      );
      if (line.dotAtEnd) {
        parts.push(
          `<circle cx="${line.x2}" cy="${line.y2}" r="3.5" fill="${GOLD_BRIGHT}" fill-opacity="0.92" />`,
        );
      }
      if (line.arrowAtEnd) {
        const angle = Math.atan2(line.y2 - line.y1, line.x2 - line.x1);
        const headLen = line.arrowSize ?? 18;
        const a1 = angle - Math.PI / 6.5;
        const a2 = angle + Math.PI / 6.5;
        const p1x = (line.x2 - headLen * Math.cos(a1)).toFixed(1);
        const p1y = (line.y2 - headLen * Math.sin(a1)).toFixed(1);
        const p2x = (line.x2 - headLen * Math.cos(a2)).toFixed(1);
        const p2y = (line.y2 - headLen * Math.sin(a2)).toFixed(1);
        parts.push(
          `<path d="M ${p1x} ${p1y} L ${line.x2} ${line.y2} L ${p2x} ${p2y}" fill="none" stroke="${stroke}" stroke-width="${width + 0.6}" stroke-linecap="round" stroke-linejoin="round" filter="url(#gold-glow)" />`,
        );
      }
    }
  }

  // Additional empty / reference circles (e.g. "1950" empty position!)
  if (Array.isArray(c.vectors?.circles)) {
    for (const circ of c.vectors.circles) {
      const r = circ.radius ?? 30;
      const dash = circ.dashed ? 'stroke-dasharray="7 5"' : '';
      parts.push(`<g filter="url(#gold-glow)">`);
      parts.push(
        `<circle cx="${circ.x}" cy="${circ.y}" r="${r}" fill="${circ.fill ?? 'rgba(232,188,114,0.06)'}" stroke="${circ.color ?? GOLD_BRIGHT}" stroke-width="${circ.width ?? 2.4}" ${dash} />`,
      );
      if (circ.crosshair) {
        const tick = 10;
        parts.push(
          `<line x1="${circ.x - r - tick}" y1="${circ.y}" x2="${circ.x - r + 4}" y2="${circ.y}" stroke="${circ.color ?? GOLD_BRIGHT}" stroke-width="1.8" stroke-linecap="round" />`,
          `<line x1="${circ.x + r - 4}" y1="${circ.y}" x2="${circ.x + r + tick}" y2="${circ.y}" stroke="${circ.color ?? GOLD_BRIGHT}" stroke-width="1.8" stroke-linecap="round" />`,
          `<line x1="${circ.x}" y1="${circ.y - r - tick}" x2="${circ.x}" y2="${circ.y - r + 4}" stroke="${circ.color ?? GOLD_BRIGHT}" stroke-width="1.8" stroke-linecap="round" />`,
          `<line x1="${circ.x}" y1="${circ.y + r - 4}" x2="${circ.x}" y2="${circ.y + r + tick}" stroke="${circ.color ?? GOLD_BRIGHT}" stroke-width="1.8" stroke-linecap="round" />`,
        );
      }
      parts.push(`</g>`);

      if (circ.label) {
        const lx = circ.x + (circ.labelOffsetX ?? r + 18);
        const ly = circ.y + (circ.labelOffsetY ?? 8);
        parts.push(
          `<text x="${lx}" y="${ly}" fill="${circ.labelColor ?? GOLD_BRIGHT}" font-family="Ubuntu Mono, DejaVu Sans Mono, monospace" font-size="${circ.labelSize ?? 28}" font-weight="700" letter-spacing="2.4" filter="url(#text-shadow)">${escXml(circ.label)}</text>`,
        );
        if (circ.sublabel) {
          parts.push(
            `<text x="${lx}" y="${ly + 28}" fill="${IVORY}" fill-opacity="0.82" font-family="Ubuntu Mono, DejaVu Sans Mono, monospace" font-size="18" letter-spacing="1.4" filter="url(#text-shadow)">${escXml(circ.sublabel)}</text>`,
          );
        }
      }
    }
  }

  // Focal reticle
  if (c.vectors?.reticle) {
    const r = c.vectors.reticle;
    const cx = r.x;
    const cy = r.y;
    const outer = r.radius ?? 26;
    const inner = Math.round(outer * 0.42);
    const tick = 10;

    parts.push(`<g filter="url(#gold-glow)">`);
    parts.push(
      `<circle cx="${cx}" cy="${cy}" r="${outer}" fill="rgba(232,188,114,0.08)" stroke="${GOLD_BRIGHT}" stroke-width="2" />`,
    );
    parts.push(
      `<circle cx="${cx}" cy="${cy}" r="${inner}" fill="none" stroke="${IVORY}" stroke-width="1.4" stroke-opacity="0.85" />`,
    );
    parts.push(`<circle cx="${cx}" cy="${cy}" r="3.2" fill="${GOLD_BRIGHT}" />`);
    parts.push(
      `<line x1="${cx - outer - tick}" y1="${cy}" x2="${cx - outer + 4}" y2="${cy}" stroke="${GOLD_BRIGHT}" stroke-width="1.8" stroke-linecap="round" />`,
      `<line x1="${cx + outer - 4}" y1="${cy}" x2="${cx + outer + tick}" y2="${cy}" stroke="${GOLD_BRIGHT}" stroke-width="1.8" stroke-linecap="round" />`,
      `<line x1="${cx}" y1="${cy - outer - tick}" x2="${cx}" y2="${cy - outer + 4}" stroke="${GOLD_BRIGHT}" stroke-width="1.8" stroke-linecap="round" />`,
      `<line x1="${cx}" y1="${cy + outer - 4}" x2="${cx}" y2="${cy + outer + tick}" stroke="${GOLD_BRIGHT}" stroke-width="1.8" stroke-linecap="round" />`,
    );
    parts.push(`</g>`);

    if (r.label) {
      const lx = cx + (r.labelOffsetX ?? outer + 18);
      const ly = cy + (r.labelOffsetY ?? -6);
      parts.push(
        `<text x="${lx}" y="${ly}" fill="${GOLD_BRIGHT}" font-family="Ubuntu Mono, DejaVu Sans Mono, monospace" font-size="26" font-weight="700" letter-spacing="2.6" filter="url(#text-shadow)">${escXml(r.label)}</text>`,
      );
      if (r.sublabel) {
        parts.push(
          `<text x="${lx}" y="${ly + 24}" fill="${IVORY}" fill-opacity="0.86" font-family="Ubuntu Mono, DejaVu Sans Mono, monospace" font-size="16" letter-spacing="1.4" filter="url(#text-shadow)">${escXml(r.sublabel)}</text>`,
        );
      }
    }
  }

  // Zoom-Lupe mit Pixelraster (z. B. Eigenbewegung Mai -> Sept.)
  if (c.vectors?.loupe) {
    const L = c.vectors.loupe;
    const cell = L.cell ?? 28;
    const grid = [];
    for (let gx = L.x - L.r; gx <= L.x + L.r; gx += cell) {
      grid.push(`<line x1="${gx}" y1="${L.y - L.r}" x2="${gx}" y2="${L.y + L.r}" stroke="${IVORY}" stroke-opacity="0.07" stroke-width="1"/>`);
    }
    for (let gy = L.y - L.r; gy <= L.y + L.r; gy += cell) {
      grid.push(`<line x1="${L.x - L.r}" y1="${gy}" x2="${L.x + L.r}" y2="${gy}" stroke="${IVORY}" stroke-opacity="0.07" stroke-width="1"/>`);
    }
    if (L.source) {
      const s = L.source;
      const ang = Math.atan2(L.y - s.y, L.x - s.x);
      const perp = ang + Math.PI / 2;
      for (const sign of [1, -1]) {
        const x1 = s.x + Math.cos(perp) * s.r * sign;
        const y1 = s.y + Math.sin(perp) * s.r * sign;
        const x2 = L.x + Math.cos(perp) * L.r * sign;
        const y2 = L.y + Math.sin(perp) * L.r * sign;
        parts.push(`<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${GOLD}" stroke-opacity="0.35" stroke-width="1.4"/>`);
      }
      parts.push(`<circle cx="${s.x}" cy="${s.y}" r="${s.r}" fill="none" stroke="${GOLD_BRIGHT}" stroke-width="2.4" filter="url(#gold-glow)"/>`);
    }
    parts.push(`<clipPath id="loupe-clip"><circle cx="${L.x}" cy="${L.y}" r="${L.r}"/></clipPath>`);
    parts.push(`<g clip-path="url(#loupe-clip)">
      <circle cx="${L.x}" cy="${L.y}" r="${L.r}" fill="#070a12" fill-opacity="0.96"/>
      ${grid.join('')}
    </g>`);
    const f = L.from;
    const t = L.to;
    if (L.style === 'pole') {
      // Frueheres Polzentrum (2027): blassweisses Fadenkreuz
      const r0 = Math.round(cell * 0.56);
      parts.push(`<g>
        <circle cx="${f.x}" cy="${f.y}" r="${r0}" fill="${IVORY}" fill-opacity="0.06" stroke="${IVORY}" stroke-opacity="0.65" stroke-width="2" stroke-dasharray="5 4"/>
        <line x1="${f.x - r0 - 9}" y1="${f.y}" x2="${f.x + r0 + 9}" y2="${f.y}" stroke="${IVORY}" stroke-opacity="0.55" stroke-width="1.5"/>
        <line x1="${f.x}" y1="${f.y - r0 - 9}" x2="${f.x}" y2="${f.y + r0 + 9}" stroke="${IVORY}" stroke-opacity="0.55" stroke-width="1.5"/>
        <circle cx="${f.x}" cy="${f.y}" r="3.2" fill="${IVORY}" fill-opacity="0.85"/>
      </g>`);
      // Neues Polzentrum (2028): goldenes Fadenkreuz
      const r1 = Math.round(cell * 0.62);
      parts.push(`<g filter="url(#gold-glow)">
        <circle cx="${t.x}" cy="${t.y}" r="${r1}" fill="rgba(232,188,114,0.10)" stroke="${GOLD_BRIGHT}" stroke-width="2.4"/>
        <line x1="${t.x - r1 - 11}" y1="${t.y}" x2="${t.x - r1 + 5}" y2="${t.y}" stroke="${GOLD_BRIGHT}" stroke-width="2" stroke-linecap="round"/>
        <line x1="${t.x + r1 - 5}" y1="${t.y}" x2="${t.x + r1 + 11}" y2="${t.y}" stroke="${GOLD_BRIGHT}" stroke-width="2" stroke-linecap="round"/>
        <line x1="${t.x}" y1="${t.y - r1 - 11}" x2="${t.x}" y2="${t.y - r1 + 5}" stroke="${GOLD_BRIGHT}" stroke-width="2" stroke-linecap="round"/>
        <line x1="${t.x}" y1="${t.y + r1 - 5}" x2="${t.x}" y2="${t.y + r1 + 11}" stroke="${GOLD_BRIGHT}" stroke-width="2" stroke-linecap="round"/>
        <circle cx="${t.x}" cy="${t.y}" r="4" fill="${GOLD_BRIGHT}"/>
      </g>`);
    } else {
      // Ghost (fruehere Position)
      parts.push(`<circle cx="${f.x}" cy="${f.y}" r="${cell * 0.55}" fill="${IVORY}" fill-opacity="0.10" stroke="${IVORY}" stroke-opacity="0.55" stroke-width="2" stroke-dasharray="5 4"/>`);
      // Aktuelle Position (roter Zwerg)
      parts.push(`<circle cx="${t.x}" cy="${t.y}" r="${cell * 1.5}" fill="#ff9a4f" fill-opacity="0.16"/>
        <circle cx="${t.x}" cy="${t.y}" r="${cell * 0.8}" fill="#ffae6b" fill-opacity="0.38"/>
        <circle cx="${t.x}" cy="${t.y}" r="${cell * 0.38}" fill="#ffe2bf"/>`);
    }
    // Pfeil
    const ang = Math.atan2(t.y - f.y, t.x - f.x);
    const ax1 = f.x + Math.cos(ang) * cell * 0.9;
    const ay1 = f.y + Math.sin(ang) * cell * 0.9;
    const ax2 = t.x - Math.cos(ang) * cell * 1.1;
    const ay2 = t.y - Math.sin(ang) * cell * 1.1;
    const hl = 18;
    parts.push(`<g filter="url(#gold-glow)">
      <line x1="${ax1.toFixed(1)}" y1="${ay1.toFixed(1)}" x2="${ax2.toFixed(1)}" y2="${ay2.toFixed(1)}" stroke="${GOLD_BRIGHT}" stroke-width="3.4" stroke-linecap="round"/>
      <path d="M ${(ax2 - hl * Math.cos(ang - 0.5)).toFixed(1)} ${(ay2 - hl * Math.sin(ang - 0.5)).toFixed(1)} L ${ax2.toFixed(1)} ${ay2.toFixed(1)} L ${(ax2 - hl * Math.cos(ang + 0.5)).toFixed(1)} ${(ay2 - hl * Math.sin(ang + 0.5)).toFixed(1)}" fill="none" stroke="${GOLD_BRIGHT}" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/>
    </g>`);
    const lbl = (p, txt, col) =>
      `<text x="${p.x + (p.labelDx ?? cell * 1.4)}" y="${p.y + (p.labelDy ?? 9)}" fill="${col}" font-family="Ubuntu Mono, DejaVu Sans Mono, monospace" font-size="${L.labelSize ?? 30}" font-weight="700" letter-spacing="2.4" filter="url(#text-shadow)">${escXml(txt)}</text>`;
    if (f.label) parts.push(lbl(f, f.label, IVORY));
    if (t.label) parts.push(lbl(t, t.label, GOLD_BRIGHT));
    parts.push(`<circle cx="${L.x}" cy="${L.y}" r="${L.r}" fill="none" stroke="${GOLD_BRIGHT}" stroke-width="4" filter="url(#gold-glow)"/>`);
    if (L.caption) {
      parts.push(`<text x="${L.x}" y="${L.y + L.r - 26}" text-anchor="middle" fill="${IVORY}" fill-opacity="0.6" font-family="Ubuntu Mono, DejaVu Sans Mono, monospace" font-size="17" letter-spacing="1.6">${escXml(L.caption)}</text>`);
    }
  }

  // Trochoiden-/Schleifenbahn (z. B. 1 Jahr Aberration + Praezession am Pol)
  if (c.vectors?.loop) {
    const lp = c.vectors.loop;
    const cx = lp.cx ?? 830;
    const cy = lp.cy ?? 365;
    const R = lp.radius ?? 145;
    const ry = lp.radiusY ?? Math.round(R * 0.9);
    const drift = lp.drift ?? 155;
    const steps = 160;
    const pts = [];
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const angle = lp.startAngle ?? -Math.PI * 0.72;
      const theta = angle + t * Math.PI * 2;
      const x = cx - drift / 2 + drift * t + R * Math.cos(theta);
      const y = cy + ry * Math.sin(theta);
      pts.push([x, y]);
    }
    const pathD = pts
      .map(([x, y], idx) => `${idx === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`)
      .join(' ');

    // Gestrichelte Drift-Linie von Start zu Ende (zeigt die offene Präzession)
    const pStart = pts[0];
    const pEnd = pts[pts.length - 1];
    parts.push(
      `<line x1="${pStart[0].toFixed(1)}" y1="${pStart[1].toFixed(1)}" x2="${pEnd[0].toFixed(1)}" y2="${pEnd[1].toFixed(1)}" stroke="${IVORY}" stroke-opacity="0.45" stroke-width="1.8" stroke-dasharray="6 6" />`,
    );

    // Glühende goldene Schleifen-Kurve
    parts.push(`<g filter="url(#gold-glow)">
      <path d="${pathD}" fill="none" stroke="${GOLD_BRIGHT}" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round" stroke-opacity="0.95" />
    </g>`);

    // 12 monatliche Messpunkte entlang der Bahn
    const numDots = lp.dots ?? 12;
    for (let i = 1; i < numDots; i++) {
      const idx = Math.round((i / numDots) * steps);
      const [dx, dy] = pts[idx];
      parts.push(
        `<circle cx="${dx.toFixed(1)}" cy="${dy.toFixed(1)}" r="5" fill="${IVORY}" fill-opacity="0.92" stroke="#0b101d" stroke-width="1.8" />`,
      );
    }

    // Startpunkt (2027, gestricheltes weisses Fadenkreuz)
    parts.push(`<g>
      <circle cx="${pStart[0].toFixed(1)}" cy="${pStart[1].toFixed(1)}" r="15" fill="rgba(246,242,233,0.08)" stroke="${IVORY}" stroke-width="2" stroke-dasharray="4 3" />
      <circle cx="${pStart[0].toFixed(1)}" cy="${pStart[1].toFixed(1)}" r="3.4" fill="${IVORY}" />
      <text x="${(pStart[0] - 24).toFixed(1)}" y="${(pStart[1] - 22).toFixed(1)}" text-anchor="end" fill="${IVORY}" font-family="Ubuntu Mono, DejaVu Sans Mono, monospace" font-size="24" font-weight="700" letter-spacing="2" filter="url(#text-shadow)">${escXml(lp.startLabel ?? '2027')}</text>
    </g>`);

    // Endpunkt (2028, leuchtendes goldenes Fadenkreuz)
    parts.push(`<g filter="url(#gold-glow)">
      <circle cx="${pEnd[0].toFixed(1)}" cy="${pEnd[1].toFixed(1)}" r="17" fill="rgba(232,188,114,0.16)" stroke="${GOLD_BRIGHT}" stroke-width="2.4" />
      <circle cx="${pEnd[0].toFixed(1)}" cy="${pEnd[1].toFixed(1)}" r="4.4" fill="${GOLD_BRIGHT}" />
    </g>`);
    parts.push(
      `<text x="${(pEnd[0] + 26).toFixed(1)}" y="${(pEnd[1] - 18).toFixed(1)}" fill="${GOLD_BRIGHT}" font-family="Ubuntu Mono, DejaVu Sans Mono, monospace" font-size="24" font-weight="700" letter-spacing="2" filter="url(#text-shadow)">${escXml(lp.endLabel ?? '2028')}</text>`,
    );
  }

  // Minimalistische Pyramiden-Draufsicht (leicht gegen wahre Nord-Achse verdreht)
  if (c.vectors?.pyramidTopDown) {
    const p = c.vectors.pyramidTopDown;
    const cx = p.cx ?? 880;
    const cy = p.cy ?? 410;
    const half = p.halfSize ?? 138;
    const deg = p.tiltDeg ?? -8.5;
    const axisLen = half + (p.axisPad ?? 58);

    // Wahre Nord-Achse (weiss, gestrichelt)
    parts.push(`<g>
      <line x1="${cx}" y1="${cy - axisLen}" x2="${cx}" y2="${cy + half + 32}" stroke="${IVORY}" stroke-opacity="0.6" stroke-width="2" stroke-dasharray="6 6" />
      <text x="${cx}" y="${cy - axisLen - 14}" text-anchor="middle" fill="${IVORY}" fill-opacity="0.88" font-family="Ubuntu Mono, DejaVu Sans Mono, monospace" font-size="20" font-weight="700" letter-spacing="2.4" filter="url(#text-shadow)">${escXml(p.northLabel ?? 'N')}</text>
    </g>`);

    // Verdrehte Pyramide in Draufsicht (Quadrat + 4 Gratlinien zur Spitze)
    parts.push(`<g transform="rotate(${deg} ${cx} ${cy})" filter="url(#gold-glow)">
      <rect x="${cx - half}" y="${cy - half}" width="${half * 2}" height="${half * 2}" fill="rgba(232,188,114,0.06)" stroke="${GOLD_BRIGHT}" stroke-width="3" rx="2" />
      <line x1="${cx - half}" y1="${cy - half}" x2="${cx + half}" y2="${cy + half}" stroke="${GOLD}" stroke-opacity="0.62" stroke-width="1.8" />
      <line x1="${cx + half}" y1="${cy - half}" x2="${cx - half}" y2="${cy + half}" stroke="${GOLD}" stroke-opacity="0.62" stroke-width="1.8" />
      <line x1="${cx}" y1="${cy - axisLen + 14}" x2="${cx}" y2="${cy}" stroke="${GOLD_BRIGHT}" stroke-opacity="0.85" stroke-width="2" stroke-dasharray="4 5" />
      <circle cx="${cx}" cy="${cy}" r="5.5" fill="${GOLD_BRIGHT}" />
    </g>`);

    // Kleiner Winkel-Bogen zwischen wahrer Nord-Achse und verdrehter Achse
    const rArc = half + 32;
    const rad = (deg * Math.PI) / 180;
    const x0 = cx;
    const y0 = cy - rArc;
    const x1 = cx + rArc * Math.sin(rad);
    const y1 = cy - rArc * Math.cos(rad);
    parts.push(
      `<path d="M ${x0.toFixed(1)} ${y0.toFixed(1)} A ${rArc} ${rArc} 0 0 ${deg < 0 ? 0 : 1} ${x1.toFixed(1)} ${y1.toFixed(1)}" fill="none" stroke="${GOLD_BRIGHT}" stroke-width="2.4" filter="url(#gold-glow)" />`,
    );
  }

  // Sonnenuntergang-Spiegelbild-Vergleich (Flach vs. Rund: gestrichelter "Geist"-Bogen)
  if (c.vectors?.sunsetMirror) {
    const s = c.vectors.sunsetMirror;
    const cx = s.cx ?? 898;
    const horizonY = s.horizonY ?? 358;
    const r = s.radius ?? 49;
    const sunCenterY = s.sunCenterY ?? horizonY - 20;
    const mirrorCenterY = horizonY + (horizonY - sunCenterY);
    const expectedBottomY = mirrorCenterY + r;
    const topY = sunCenterY - r;
    const label = s.ghostLabel ?? 'FLACH';
    const labelSize = s.ghostLabelSize ?? 22;
    const scale = s.highlightScale ?? 1.0;

    // Optional visual enlargement around the sun if requested
    const gr = r * scale;
    const gMirrorCenterY = horizonY + (horizonY - sunCenterY) * scale;
    const gExpectedBottomY = gMirrorCenterY + gr;

    // Subtile durchgehende Horizontlinie
    parts.push(
      `<line x1="0" y1="${horizonY}" x2="${W}" y2="${horizonY}" stroke="${IVORY}" stroke-opacity="0.34" stroke-width="1.5" />`,
    );

    // Clip-Bereich exakt unterhalb des Horizonts (Wasserfläche)
    parts.push(
      `<clipPath id="mirror-below"><rect x="0" y="${horizonY}" width="${W}" height="${H - horizonY}" /></clipPath>`,
    );

    // Flache-Erde-Spiegelbild als goldener gestrichelter Geisterbogen
    parts.push(`<g clip-path="url(#mirror-below)">
      <circle cx="${cx}" cy="${gMirrorCenterY.toFixed(1)}" r="${gr.toFixed(1)}" fill="rgba(232,188,114,0.10)" stroke="${GOLD_BRIGHT}" stroke-width="3.2" stroke-dasharray="9 6" stroke-linecap="round" filter="url(#gold-glow)" />
    </g>`);

    // Feiner Massstab rechts neben Sonne + Spiegelbild (zeigt Oben vs. Erwartet Unten)
    if (s.showBracket !== false) {
      const bx = cx + gr + 26;
      const gTopY = horizonY - (horizonY - topY) * scale;
      // Obere Hälfte (echte Sonne)
      parts.push(`<g opacity="0.88">
        <line x1="${bx - 6}" y1="${gTopY.toFixed(1)}" x2="${bx + 6}" y2="${gTopY.toFixed(1)}" stroke="${IVORY}" stroke-width="2" stroke-linecap="round" />
        <line x1="${bx}" y1="${gTopY.toFixed(1)}" x2="${bx}" y2="${horizonY}" stroke="${IVORY}" stroke-opacity="0.72" stroke-width="1.8" />
        <line x1="${bx - 6}" y1="${horizonY}" x2="${bx + 6}" y2="${horizonY}" stroke="${GOLD_BRIGHT}" stroke-width="2.2" stroke-linecap="round" />
      </g>`);
      // Untere Hälfte (erwartete Tiefe bei flacher Erde)
      parts.push(`<g filter="url(#gold-glow)">
        <line x1="${bx}" y1="${horizonY}" x2="${bx}" y2="${gExpectedBottomY.toFixed(1)}" stroke="${GOLD_BRIGHT}" stroke-width="2.2" stroke-dasharray="5 4" />
        <line x1="${bx - 6}" y1="${gExpectedBottomY.toFixed(1)}" x2="${bx + 6}" y2="${gExpectedBottomY.toFixed(1)}" stroke="${GOLD_BRIGHT}" stroke-width="2.2" stroke-linecap="round" />
      </g>`);
      // Dezenter Pfeil / Markierung auf die Lücke
      if (label) {
        parts.push(
          `<text x="${cx}" y="${(gExpectedBottomY + labelSize + 18).toFixed(1)}" text-anchor="middle" fill="${GOLD_BRIGHT}" font-family="Ubuntu Mono, DejaVu Sans Mono, monospace" font-size="${labelSize}" font-weight="700" letter-spacing="3.6" filter="url(#text-shadow)">${escXml(label)}</text>`,
        );
      }
    }
  }

  // Cepheiden-Overlay: V1-Fadenkreuz + pulsierende Lichtkurve + Distanzvergleich (z. B. 0,9 vs. 2,5 Mio. Lj.)
  if (c.vectors?.cepheid) {
    const cp = c.vectors.cepheid;
    const vx = cp.x ?? 890;
    const vy = cp.y ?? 260;
    const vr = cp.radius ?? 26;

    // Goldener V1-Zielkreis auf dem Spiralarm
    parts.push(`<g filter="url(#gold-glow)">
      <circle cx="${vx}" cy="${vy}" r="${vr}" fill="rgba(232,188,114,0.10)" stroke="${GOLD_BRIGHT}" stroke-width="2.8" />
      <line x1="${vx - vr - 12}" y1="${vy}" x2="${vx - vr + 4}" y2="${vy}" stroke="${GOLD_BRIGHT}" stroke-width="2.2" stroke-linecap="round" />
      <line x1="${vx + vr - 4}" y1="${vy}" x2="${vx + vr + 12}" y2="${vy}" stroke="${GOLD_BRIGHT}" stroke-width="2.2" stroke-linecap="round" />
      <line x1="${vx}" y1="${vy - vr - 12}" x2="${vx}" y2="${vy - vr + 4}" stroke="${GOLD_BRIGHT}" stroke-width="2.2" stroke-linecap="round" />
      <line x1="${vx}" y1="${vy + vr - 4}" x2="${vx}" y2="${vy + vr + 12}" stroke="${GOLD_BRIGHT}" stroke-width="2.2" stroke-linecap="round" />
      <circle cx="${vx}" cy="${vy}" r="4.2" fill="#fff7e6" />
    </g>`);
    if (cp.starLabel) {
      parts.push(
        `<text x="${vx + vr + 20}" y="${vy + 9}" fill="${GOLD_BRIGHT}" font-family="Ubuntu Mono, DejaVu Sans Mono, monospace" font-size="30" font-weight="700" letter-spacing="2.8" filter="url(#text-shadow)">${escXml(cp.starLabel)}</text>`,
      );
    }

    // Pulsierende Sägezahn-Cepheiden-Lichtkurve in sauberem Instrumenten-Panel (rechts unten)
    if (cp.curve) {
      const gx = cp.curve.x ?? 760;
      const gy = cp.curve.y ?? 636;
      const gw = cp.curve.width ?? 440;
      const gh = cp.curve.height ?? 98;
      const cycles = cp.curve.cycles ?? 2.25;
      const steps = 140;
      const padX = 22;
      const padTop = 36;
      const padBot = 18;
      const panelX = gx - padX;
      const panelY = gy - gh - padTop;
      const panelW = gw + padX * 2;
      const panelH = gh + padTop + padBot;

      const pts = [];
      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        const phase = (u * cycles) % 1;
        // Typische asymmetrische Cepheiden-Kurve: steiler Anstieg, langsamer Abfall
        let amp;
        if (phase < 0.22) amp = Math.pow(phase / 0.22, 0.7);
        else amp = Math.pow(1 - (phase - 0.22) / 0.78, 1.35);
        const px = gx + u * gw;
        const py = gy - amp * gh;
        pts.push(`${i === 0 ? 'M' : 'L'} ${px.toFixed(1)} ${py.toFixed(1)}`);
      }

      // Verbindungslinie von V1 zum Panel
      parts.push(
        `<line x1="${vx}" y1="${vy + vr + 14}" x2="${(panelX + panelW * 0.56).toFixed(1)}" y2="${panelY.toFixed(1)}" stroke="${GOLD}" stroke-opacity="0.5" stroke-width="2.2" stroke-dasharray="6 5" />`,
      );
      // Instrumenten-Panel mit feinem Raster
      parts.push(`<g>
        <rect x="${panelX}" y="${panelY}" width="${panelW}" height="${panelH}" rx="10" fill="#070a12" fill-opacity="0.76" stroke="${GOLD}" stroke-opacity="0.45" stroke-width="1.8" />
        <line x1="${gx}" y1="${(gy - gh * 0.5).toFixed(1)}" x2="${gx + gw}" y2="${(gy - gh * 0.5).toFixed(1)}" stroke="${IVORY}" stroke-opacity="0.10" stroke-width="1.2" stroke-dasharray="4 4" />
        <line x1="${gx}" y1="${gy}" x2="${gx + gw}" y2="${gy}" stroke="${IVORY}" stroke-opacity="0.22" stroke-width="1.4" />
        <text x="${gx}" y="${panelY + 26}" fill="${GOLD_BRIGHT}" fill-opacity="0.88" font-family="Ubuntu Mono, DejaVu Sans Mono, monospace" font-size="22" font-weight="700" letter-spacing="2.4">${escXml(cp.curve.label ?? 'LICHTKURVE · 31,4 T')}</text>
      </g>`);
      // Glühende Lichtkurve (doppellagig, deutlich dicker für Briefmarken-Sichtbarkeit)
      parts.push(`<g filter="url(#gold-glow)">
        <path d="${pts.join(' ')}" fill="none" stroke="${GOLD_BRIGHT}" stroke-width="5.2" stroke-linecap="round" stroke-linejoin="round" />
      </g>`);
    }

    // Grosser, klar lesbarer Distanzvergleich (oben links: 0,9 → 2,5 MIO.)
    if (cp.scale) {
      const sx = cp.scale.x ?? 76;
      const sy = cp.scale.y ?? 118;
      const sw = cp.scale.width ?? 450;
      const frac = cp.scale.wrongRatio ?? 0.36; // 0,9 / 2,5
      parts.push(`<g>
        <rect x="${sx - 20}" y="${sy - 68}" width="${sw + 40}" height="126" rx="10" fill="#070a12" fill-opacity="0.62" stroke="${IVORY}" stroke-opacity="0.14" stroke-width="1.2" />
        <text x="${sx}" y="${sy - 16}" fill="${IVORY}" fill-opacity="0.85" font-family="Ubuntu Mono, DejaVu Sans Mono, monospace" font-size="38" font-weight="700" letter-spacing="1.5" filter="url(#text-shadow)">${escXml(cp.scale.wrongLabel ?? '0,9')}</text>
        <text x="${sx + 108}" y="${sy - 18}" fill="${GOLD_BRIGHT}" font-family="Ubuntu Sans, Ubuntu, DejaVu Sans, sans-serif" font-size="34" font-weight="700">→</text>
        <text x="${sx + 158}" y="${sy - 16}" fill="${GOLD_BRIGHT}" font-family="Ubuntu Mono, DejaVu Sans Mono, monospace" font-size="40" font-weight="700" letter-spacing="1.5" filter="url(#text-shadow)">${escXml(cp.scale.rightLabel ?? '2,5 MIO. LJ.')}</text>
        <line x1="${sx}" y1="${sy + 20}" x2="${(sx + sw * frac).toFixed(1)}" y2="${sy + 20}" stroke="${IVORY}" stroke-opacity="0.85" stroke-width="7" stroke-linecap="round" />
        <line x1="${(sx + sw * frac).toFixed(1)}" y1="${sy + 20}" x2="${sx + sw}" y2="${sy + 20}" stroke="${GOLD}" stroke-opacity="0.28" stroke-width="14" stroke-dasharray="12 8" stroke-linecap="round" />
        <line x1="${(sx + sw * frac).toFixed(1)}" y1="${sy + 20}" x2="${sx + sw}" y2="${sy + 20}" stroke="${GOLD_BRIGHT}" stroke-width="6.5" stroke-dasharray="12 8" stroke-linecap="round" />
        <circle cx="${(sx + sw * frac).toFixed(1)}" cy="${sy + 20}" r="8" fill="${IVORY}" />
        <circle cx="${sx + sw}" cy="${sy + 20}" r="16" fill="${GOLD}" fill-opacity="0.24" />
        <circle cx="${sx + sw}" cy="${sy + 20}" r="9" fill="${GOLD_BRIGHT}" />
      </g>`);
    }
  }

  // Expansions-Konturen (z. B. M1 Krebsnebel 1955 vs. 2027)
  if (c.vectors?.expansionRings) {
    const er = c.vectors.expansionRings;
    const cx = er.cx ?? 790;
    const cy = er.cy ?? 365;
    const rot = er.rotateDeg ?? -12;
    const inRx = er.innerRx ?? 182;
    const inRy = er.innerRy ?? 155;
    const outRx = er.outerRx ?? 248;
    const outRy = er.outerRy ?? 210;

    parts.push(`<g transform="rotate(${rot} ${cx} ${cy})">`);
    // Innerer weisser Ring (Archiv 1955)
    parts.push(
      `<ellipse cx="${cx}" cy="${cy}" rx="${inRx}" ry="${inRy}" fill="none" stroke="${IVORY}" stroke-opacity="0.78" stroke-width="2.8" stroke-dasharray="10 7" />`,
    );
    // Aeusserer goldener Ring (heute 2027)
    parts.push(`<g filter="url(#gold-glow)">
      <ellipse cx="${cx}" cy="${cy}" rx="${outRx}" ry="${outRy}" fill="none" stroke="${GOLD_BRIGHT}" stroke-width="3.6" />
    </g>`);
    // 4 feine Expansions-Pfeile nach aussen
    const arrowAngles = er.arrowAngles ?? [-40, 22, 145, 215];
    for (const deg of arrowAngles) {
      const a = (deg * Math.PI) / 180;
      const x1 = cx + (inRx + 8) * Math.cos(a);
      const y1 = cy + (inRy + 8) * Math.sin(a);
      const x2 = cx + (outRx - 6) * Math.cos(a);
      const y2 = cy + (outRy - 6) * Math.sin(a);
      const dir = Math.atan2(y2 - y1, x2 - x1);
      const hl = 14;
      parts.push(`<g filter="url(#gold-glow)">
        <line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${GOLD_BRIGHT}" stroke-width="3" stroke-linecap="round" />
        <path d="M ${(x2 - hl * Math.cos(dir - 0.52)).toFixed(1)} ${(y2 - hl * Math.sin(dir - 0.52)).toFixed(1)} L ${x2.toFixed(1)} ${y2.toFixed(1)} L ${(x2 - hl * Math.cos(dir + 0.52)).toFixed(1)} ${(y2 - hl * Math.sin(dir + 0.52)).toFixed(1)}" fill="none" stroke="${GOLD_BRIGHT}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" />
      </g>`);
    }
    parts.push(`</g>`);

    // Klare Jahres-Labels (unrotiert, immer waagrecht lesbar)
    if (er.innerLabel) {
      const lx = er.innerLabelX ?? cx + inRx - 18;
      const ly = er.innerLabelY ?? cy - inRy + 28;
      parts.push(
        `<text x="${lx}" y="${ly}" fill="${IVORY}" font-family="Ubuntu Mono, DejaVu Sans Mono, monospace" font-size="32" font-weight="700" letter-spacing="2.4" filter="url(#text-shadow)">${escXml(er.innerLabel)}</text>`,
      );
    }
    if (er.outerLabel) {
      const lx = er.outerLabelX ?? cx + outRx - 10;
      const ly = er.outerLabelY ?? cy - outRy + 2;
      parts.push(
        `<text x="${lx}" y="${ly}" fill="${GOLD_BRIGHT}" font-family="Ubuntu Mono, DejaVu Sans Mono, monospace" font-size="36" font-weight="700" letter-spacing="2.6" filter="url(#text-shadow)">${escXml(er.outerLabel)}</text>`,
      );
    }
  }

  // Gauss-Bahnbestimmung: 3 Messpunkte -> kurzer Bogen -> gestrichelte Ellipse -> Vorhersage-Fadenkreuz
  if (c.vectors?.orbitArc) {
    const oa = c.vectors.orbitArc;
    const cx = oa.cx ?? 835;
    const cy = oa.cy ?? 350;
    const rx = oa.rx ?? 310;
    const ry = oa.ry ?? 188;
    const rot = oa.rotateDeg ?? -20;
    const radRot = (rot * Math.PI) / 180;

    const ptOnEllipse = (deg) => {
      const a = (deg * Math.PI) / 180;
      const lx = rx * Math.cos(a);
      const ly = ry * Math.sin(a);
      return [
        cx + lx * Math.cos(radRot) - ly * Math.sin(radRot),
        cy + lx * Math.sin(radRot) + ly * Math.cos(radRot),
      ];
    };

    // Volle extrapolierte Ellipse (gestrichelt, gold-gedimmt)
    parts.push(
      `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" transform="rotate(${rot} ${cx} ${cy})" fill="none" stroke="${GOLD}" stroke-opacity="0.46" stroke-width="2.6" stroke-dasharray="10 8" />`,
    );

    // Sonne im rechten Brennpunkt (subtle warm dot)
    const cFocal = Math.sqrt(Math.max(0, rx * rx - ry * ry)) * 0.45;
    const fx = cx + cFocal * Math.cos(radRot);
    const fy = cy + cFocal * Math.sin(radRot);
    parts.push(`<g>
      <circle cx="${fx.toFixed(1)}" cy="${fy.toFixed(1)}" r="22" fill="${GOLD}" fill-opacity="0.16" />
      <circle cx="${fx.toFixed(1)}" cy="${fy.toFixed(1)}" r="8" fill="#ffeec8" />
    </g>`);

    // Kurzer gemessener Bahnbogen (durchgezogen, leuchtend gold)
    const aStart = oa.arcStartDeg ?? -156;
    const aEnd = oa.arcEndDeg ?? -104;
    const segPts = [];
    for (let i = 0; i <= 40; i++) {
      const deg = aStart + (i / 40) * (aEnd - aStart);
      const [px, py] = ptOnEllipse(deg);
      segPts.push(`${i === 0 ? 'M' : 'L'} ${px.toFixed(1)} ${py.toFixed(1)}`);
    }
    parts.push(`<g filter="url(#gold-glow)">
      <path d="${segPts.join(' ')}" fill="none" stroke="${GOLD_BRIGHT}" stroke-width="5" stroke-linecap="round" />
    </g>`);

    // 3 gemessene Punkte auf dem kurzen Bogen
    const angles = oa.pointDegs ?? [-154, -129, -104];
    angles.forEach((deg, idx) => {
      const [px, py] = ptOnEllipse(deg);
      parts.push(`<g filter="url(#gold-glow)">
        <circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="15" fill="${GOLD}" fill-opacity="0.22" />
        <circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="7" fill="${GOLD_BRIGHT}" stroke="#070a12" stroke-width="2" />
      </g>`);
      if (idx === 0) {
        parts.push(
          `<text x="${(px - 22).toFixed(1)}" y="${(py + 8).toFixed(1)}" text-anchor="end" fill="${IVORY}" font-family="Ubuntu Mono, DejaVu Sans Mono, monospace" font-size="24" font-weight="700" letter-spacing="1.6" filter="url(#text-shadow)">1</text>`,
        );
      } else if (idx === 1) {
        parts.push(
          `<text x="${(px - 2).toFixed(1)}" y="${(py - 22).toFixed(1)}" text-anchor="middle" fill="${IVORY}" font-family="Ubuntu Mono, DejaVu Sans Mono, monospace" font-size="24" font-weight="700" letter-spacing="1.6" filter="url(#text-shadow)">2</text>`,
        );
      } else if (idx === 2) {
        parts.push(
          `<text x="${(px + 20).toFixed(1)}" y="${(py - 12).toFixed(1)}" fill="${IVORY}" font-family="Ubuntu Mono, DejaVu Sans Mono, monospace" font-size="24" font-weight="700" letter-spacing="1.6" filter="url(#text-shadow)">3</text>`,
        );
      }
    });

    // Vorhersage-Fadenkreuz weit vorne auf der Ellipse
    const predDeg = oa.predictDeg ?? 18;
    const [qx, qy] = ptOnEllipse(predDeg);
    parts.push(`<g filter="url(#gold-glow)">
      <circle cx="${qx.toFixed(1)}" cy="${qy.toFixed(1)}" r="26" fill="rgba(232,188,114,0.08)" stroke="${GOLD_BRIGHT}" stroke-width="2.8" stroke-dasharray="6 4" />
      <line x1="${(qx - 38).toFixed(1)}" y1="${qy.toFixed(1)}" x2="${(qx - 18).toFixed(1)}" y2="${qy.toFixed(1)}" stroke="${GOLD_BRIGHT}" stroke-width="2.2" />
      <line x1="${(qx + 18).toFixed(1)}" y1="${qy.toFixed(1)}" x2="${(qx + 38).toFixed(1)}" y2="${qy.toFixed(1)}" stroke="${GOLD_BRIGHT}" stroke-width="2.2" />
      <line x1="${qx.toFixed(1)}" y1="${(qy - 38).toFixed(1)}" x2="${qx.toFixed(1)}" y2="${(qy - 18).toFixed(1)}" stroke="${GOLD_BRIGHT}" stroke-width="2.2" />
      <line x1="${qx.toFixed(1)}" y1="${(qy + 18).toFixed(1)}" x2="${qx.toFixed(1)}" y2="${(qy + 38).toFixed(1)}" stroke="${GOLD_BRIGHT}" stroke-width="2.2" />
      <text x="${qx.toFixed(1)}" y="${(qy + 11).toFixed(1)}" text-anchor="middle" fill="${GOLD_BRIGHT}" font-family="Ubuntu Sans, Ubuntu, DejaVu Sans, sans-serif" font-size="32" font-weight="700">?</text>
    </g>`);
  }

  // Planck-Farbbogen (Rot -> Weiss -> Blau) vs. leere gruene Zone (EP 13)
  if (c.vectors?.planckArc) {
    const pa = c.vectors.planckArc;
    const x1 = pa.x1 ?? 560;
    const y1 = pa.y1 ?? 540;
    const cpx = pa.cpx ?? 840;
    const cpy = pa.cpy ?? 145;
    const x2 = pa.x2 ?? 1165;
    const y2 = pa.y2 ?? 405;

    // Gradient entlang der Kurve: Rot -> Orange -> Weiss -> Hellblau -> Blau
    parts.push(`<defs>
      <linearGradient id="planck-grad" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#ff6b4a" />
        <stop offset="28%" stop-color="#ffbe73" />
        <stop offset="56%" stop-color="#fff8ee" />
        <stop offset="80%" stop-color="#a8d1ff" />
        <stop offset="100%" stop-color="#5c9aff" />
      </linearGradient>
      <radialGradient id="green-void" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="#4ade80" stop-opacity="0.28" />
        <stop offset="65%" stop-color="#22c55e" stop-opacity="0.08" />
        <stop offset="100%" stop-color="#22c55e" stop-opacity="0" />
      </radialGradient>
    </defs>`);

    // Leere gruene Zone oben links ueber dem Scheitelpunkt der Kurve (deutlich abseits!)
    const gx = pa.greenX ?? 825;
    const gy = pa.greenY ?? 150;
    const gr = pa.greenR ?? 58;
    parts.push(`<g>
      <circle cx="${gx}" cy="${gy}" r="${(gr * 1.9).toFixed(1)}" fill="url(#green-void)" />
      <circle cx="${gx}" cy="${gy}" r="${gr}" fill="rgba(34,197,94,0.08)" stroke="#5fe08c" stroke-width="3" stroke-dasharray="8 6" />
      <text x="${gx}" y="${gy + 16}" text-anchor="middle" fill="#86efac" font-family="Ubuntu Sans, Ubuntu, DejaVu Sans, sans-serif" font-size="48" font-weight="700" filter="url(#text-shadow)">?</text>
      <text x="${gx}" y="${gy + gr + 34}" text-anchor="middle" fill="#86efac" fill-opacity="0.92" font-family="Ubuntu Mono, DejaVu Sans Mono, monospace" font-size="24" font-weight="700" letter-spacing="2.4" filter="url(#text-shadow)">GRÜN</text>
    </g>`);

    // Glühender Planck-Bogen
    const arcD = `M ${x1} ${y1} Q ${cpx} ${cpy} ${x2} ${y2}`;
    parts.push(`<path d="${arcD}" fill="none" stroke="url(#planck-grad)" stroke-width="16" stroke-opacity="0.22" stroke-linecap="round" />`);
    parts.push(`<path d="${arcD}" fill="none" stroke="url(#planck-grad)" stroke-width="6" stroke-linecap="round" />`);

    // Sterne / Temperaturpunkte entlang der quadratischen Bezier-Kurve
    const qPt = (t) => [
      (1 - t) * (1 - t) * x1 + 2 * (1 - t) * t * cpx + t * t * x2,
      (1 - t) * (1 - t) * y1 + 2 * (1 - t) * t * cpy + t * t * y2,
    ];
    const samples = [
      { t: 0.08, col: '#ff7050', r: 9, lbl: '3.500 K', dx: 42, dy: 46 },
      { t: 0.28, col: '#ffc47a', r: 7.5 },
      { t: 0.50, col: '#fff9ef', r: 12, lbl: '5.800 K', dx: 0, dy: 48, ring: true },
      { t: 0.72, col: '#b8daff', r: 7.5 },
      { t: 0.92, col: '#69a2ff', r: 9, lbl: '12.000 K', dx: -36, dy: 46 },
    ];
    for (const s of samples) {
      const [px, py] = qPt(s.t);
      if (s.ring) {
        parts.push(`<circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="22" fill="${s.col}" fill-opacity="0.20" stroke="${s.col}" stroke-opacity="0.75" stroke-width="2" />`);
      }
      parts.push(`<circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="${s.r * 2.2}" fill="${s.col}" fill-opacity="0.22" />`);
      parts.push(`<circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="${s.r}" fill="${s.col}" stroke="#070a12" stroke-width="1.8" />`);
      if (s.lbl) {
        parts.push(
          `<text x="${(px + (s.dx ?? 0)).toFixed(1)}" y="${(py + s.dy).toFixed(1)}" text-anchor="middle" fill="${s.col}" font-family="Ubuntu Mono, DejaVu Sans Mono, monospace" font-size="25" font-weight="700" letter-spacing="1.4" filter="url(#text-shadow)">${escXml(s.lbl)}</text>`,
        );
      }
    }
  }

  // Mars-Rückläufigkeits-Schleife (EP 16)
  if (c.vectors?.marsLoop) {
    const ml = c.vectors.marsLoop;
    const cx = ml.cx ?? 830;
    const cy = ml.cy ?? 338;

    // Dezente S-förmige retrograde Schleife (parametrisch von rechts-unten -> Schleife -> links-oben)
    const pts = [];
    const steps = 150;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps; // 0 .. 1
      const u = (t - 0.5) * 2; // -1 .. +1
      // Vorwärts-Drift mit deutlicher Rückwärtsschleife in der Mitte
      const x = cx - 320 * u + 235 * Math.sin(u * Math.PI * 1.15) * Math.exp(-u * u * 1.9);
      const y = cy + 95 * u - 145 * Math.sin(u * Math.PI) - 42 * Math.cos(u * Math.PI * 2);
      pts.push([x, y]);
    }

    // Wait: simpler unmistakable S-loop (prograde -> halt -> retrograde back -> halt -> prograde)
    const loopPts = [];
    for (let i = 0; i <= steps; i++) {
      const t = (i / steps) * 2 - 1; // -1 .. 1
      // Smooth classic planet loop: moves left-to-right overall, loops backwards in middle
      const x = cx + 275 * t - 260 * Math.sin(Math.PI * t) * Math.exp(-t * t * 1.8);
      const y = cy - 48 * t - 118 * Math.exp(-t * t * 5.2) + 52 * Math.sin(Math.PI * t) * Math.exp(-t * t * 2.5);
      loopPts.push([x, y]);
    }
    const pathD = loopPts
      .map(([x, y], i) => `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`)
      .join(' ');

    // Subtle faint Leo-like background constellation stick lines
    const leoLines = [
      [620, 480, 745, 445],
      [745, 445, 860, 465],
      [860, 465, 980, 410],
      [980, 410, 1085, 290],
      [1085, 290, 1030, 210],
      [1030, 210, 945, 195],
      [945, 195, 920, 265],
      [920, 265, 980, 410],
    ];
    for (const [x1, y1, x2, y2] of leoLines) {
      parts.push(`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#8fb3e8" stroke-opacity="0.16" stroke-width="1.6" />`);
    }

    // Glühende Schleife (Kupfer-Orange/Gold für Mars)
    parts.push(`<path d="${pathD}" fill="none" stroke="#ff7c43" stroke-width="15" stroke-opacity="0.22" stroke-linecap="round" stroke-linejoin="round" />`);
    parts.push(`<path d="${pathD}" fill="none" stroke="${GOLD_BRIGHT}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" />`);

    // Messpunkte entlang der Bahn
    const marks = [0.06, 0.22, 0.36, 0.64, 0.78, 0.94];
    for (const m of marks) {
      const idx = Math.round(m * steps);
      const [px, py] = loopPts[idx];
      parts.push(`<circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="6.5" fill="${IVORY}" stroke="#070a12" stroke-width="2" />`);
    }

    // Richtungspfeil in der Rückwärts-Phase (Mitte)
    const [ax1, ay1] = loopPts[Math.round(0.47 * steps)];
    const [ax2, ay2] = loopPts[Math.round(0.53 * steps)];
    const dir = Math.atan2(ay2 - ay1, ax2 - ax1);
    const hl = 17;
    parts.push(`<path d="M ${(ax2 - hl * Math.cos(dir - 0.52)).toFixed(1)} ${(ay2 - hl * Math.sin(dir - 0.52)).toFixed(1)} L ${ax2.toFixed(1)} ${ay2.toFixed(1)} L ${(ax2 - hl * Math.cos(dir + 0.52)).toFixed(1)} ${(ay2 - hl * Math.sin(dir + 0.52)).toFixed(1)}" fill="none" stroke="${GOLD_BRIGHT}" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round" filter="url(#gold-glow)" />`);

    // Leuchtende Mars-Scheibe im Maximum (Opposition: 19. Feb.)
    const [mx, my] = loopPts[Math.round(0.5 * steps)];
    parts.push(`<g>
      <circle cx="${mx.toFixed(1)}" cy="${(my - 28).toFixed(1)}" r="34" fill="#ff7043" fill-opacity="0.22" />
      <circle cx="${mx.toFixed(1)}" cy="${(my - 28).toFixed(1)}" r="15" fill="#ff8f5c" stroke="#ffe5cc" stroke-width="2" />
      <text x="${mx.toFixed(1)}" y="${(my - 60).toFixed(1)}" text-anchor="middle" fill="#ffb894" font-family="Ubuntu Mono, DejaVu Sans Mono, monospace" font-size="25" font-weight="700" letter-spacing="2.2" filter="url(#text-shadow)">FEB 2027</text>
    </g>`);

    // Start & Ende Labels (JAN / APR)
    const [sx, sy] = loopPts[Math.round(0.06 * steps)];
    const [ex, ey] = loopPts[Math.round(0.94 * steps)];
    parts.push(`<text x="${sx.toFixed(1)}" y="${(sy + 42).toFixed(1)}" text-anchor="middle" fill="${IVORY}" font-family="Ubuntu Mono, DejaVu Sans Mono, monospace" font-size="26" font-weight="700" letter-spacing="2.2" filter="url(#text-shadow)">JAN</text>`);
    parts.push(`<text x="${ex.toFixed(1)}" y="${(ey + 42).toFixed(1)}" text-anchor="middle" fill="${IVORY}" font-family="Ubuntu Mono, DejaVu Sans Mono, monospace" font-size="26" font-weight="700" letter-spacing="2.2" filter="url(#text-shadow)">APR</text>`);
  }

  // Zwei sich kreuzende Himmelsebenen + Schnittwinkel (z. B. Ekliptik vs. Milchstrasse, 60°)
  if (c.vectors?.planeCross) {
    const pc = c.vectors.planeCross;
    const ix = pc.ix ?? 676;
    const iy = pc.iy ?? 186;
    const mw = pc.mw ?? { x1: 690, y1: 18, x2: 330, y2: 650 };
    const ec = pc.ec ?? { x1: 640, y1: 120, x2: 960, y2: 610 };

    // Milchstrassen-Linie (weiss-blau)
    parts.push(`<line x1="${mw.x1}" y1="${mw.y1}" x2="${mw.x2}" y2="${mw.y2}" stroke="${IVORY}" stroke-opacity="0.82" stroke-width="3.6" stroke-dasharray="12 8" stroke-linecap="round" filter="url(#text-shadow)" />`);
    // Ekliptik-Linie (gold)
    parts.push(`<g filter="url(#gold-glow)">
      <line x1="${ec.x1}" y1="${ec.y1}" x2="${ec.x2}" y2="${ec.y2}" stroke="${GOLD_BRIGHT}" stroke-width="4.2" stroke-linecap="round" />
    </g>`);

    // Schnittpunkt-Kreis + 60°-Winkelbogen
    const aMw = Math.atan2(mw.y2 - mw.y1, mw.x2 - mw.x1);
    const aEc = Math.atan2(ec.y2 - ec.y1, ec.x2 - ec.x1);
    const rArc = pc.arcRadius ?? 108;
    const p1x = ix + rArc * Math.cos(aMw);
    const p1y = iy + rArc * Math.sin(aMw);
    const p2x = ix + rArc * Math.cos(aEc);
    const p2y = iy + rArc * Math.sin(aEc);
    parts.push(`<g filter="url(#gold-glow)">
      <circle cx="${ix}" cy="${iy}" r="7.5" fill="${GOLD_BRIGHT}" stroke="#070a12" stroke-width="2" />
      <path d="M ${p1x.toFixed(1)} ${p1y.toFixed(1)} A ${rArc} ${rArc} 0 0 0 ${p2x.toFixed(1)} ${p2y.toFixed(1)}" fill="rgba(232,188,114,0.14)" stroke="${GOLD_BRIGHT}" stroke-width="3.4" stroke-linecap="round" />
    </g>`);

    const midA = (aMw + aEc) / 2;
    const lx = ix + (rArc + 42) * Math.cos(midA);
    const ly = iy + (rArc + 42) * Math.sin(midA) + 12;
    parts.push(
      `<text x="${lx.toFixed(1)}" y="${ly.toFixed(1)}" text-anchor="middle" fill="${GOLD_BRIGHT}" font-family="Ubuntu Mono, DejaVu Sans Mono, monospace" font-size="38" font-weight="700" letter-spacing="1.6" filter="url(#text-shadow)">${escXml(pc.angleLabel ?? '60°')}</text>`,
    );
  }

  // Typography Block
  if (c.text) {
    const x = c.text.x ?? 62;
    const isTop = c.text.position === 'top-left';
    const baseY = c.text.y ?? (isTop ? 132 : 558);
    const fontSize = c.text.size ?? 82;
    const lineHeight = c.text.lineHeight ?? 86;

    const eyebrowSize = c.text.eyebrowSize ?? 28;
    const eyebrowOffset = Math.round(fontSize * 0.78) + 20;
    const ruleTop = baseY - (c.text.eyebrow ? eyebrowOffset + Math.round(eyebrowSize * 0.78) : Math.round(fontSize * 0.76));
    const ruleBottom = c.text.line2 ? baseY + lineHeight + 6 : baseY + 6;
    const ruleHeight = ruleBottom - ruleTop;
    parts.push(
      `<rect x="${x - 22}" y="${ruleTop}" width="5" height="${ruleHeight}" rx="2.5" fill="${GOLD}" />`,
    );

    if (c.text.eyebrow) {
      parts.push(
        `<text x="${x}" y="${baseY - eyebrowOffset}" fill="${GOLD_BRIGHT}" font-family="Ubuntu Mono, DejaVu Sans Mono, monospace" font-size="${eyebrowSize}" font-weight="700" letter-spacing="4" filter="url(#text-shadow)">${escXml(c.text.eyebrow.toUpperCase())}</text>`,
      );
    }

    if (c.text.line1) {
      parts.push(
        `<text x="${x}" y="${baseY}" fill="${IVORY}" font-family="Ubuntu Sans, Ubuntu, DejaVu Sans, sans-serif" font-size="${fontSize}" font-weight="700" letter-spacing="-1.4" filter="url(#text-shadow)">${escXml(c.text.line1)}</text>`,
      );
    }

    if (c.text.line2) {
      parts.push(
        `<text x="${x}" y="${baseY + lineHeight}" fill="${GOLD}" font-family="Ubuntu Sans, Ubuntu, DejaVu Sans, sans-serif" font-size="${fontSize}" font-weight="700" letter-spacing="-1.4" filter="url(#text-shadow)">${escXml(c.text.line2)}</text>`,
      );
    }
  }

  parts.push(
    `<rect x="14" y="14" width="${W - 28}" height="${H - 28}" fill="none" stroke="${GOLD}" stroke-opacity="0.22" stroke-width="1.2" rx="4" />`,
  );

  return Buffer.from(
    `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg">${parts.join('\n')}</svg>`,
  );
}

async function run() {
  const outputPath = path.join(ROOT, cfg.output);
  fs.mkdirSync(path.dirname(outputPath), { recursive: true });

  const overlaySvg = buildOverlaySvg(cfg);

  let basePipeline;
  if (cfg.input) {
    const inputPath = path.join(ROOT, cfg.input);
    basePipeline = sharp(inputPath);
    if (cfg.extract) basePipeline = basePipeline.extract(cfg.extract);
    if (cfg.rotate) basePipeline = sharp(await basePipeline.rotate(cfg.rotate).toBuffer());
    basePipeline = basePipeline
      .resize(W, H, {
        fit: 'cover',
        position: cfg.cropPosition ?? 'north',
      })
      .modulate({
        brightness: cfg.grade?.brightness ?? 1.02,
        saturation: cfg.grade?.saturation ?? 1.08,
      });
  } else if (cfg.syntheticStarfield) {
    basePipeline = sharp(buildSyntheticStarfieldSvg(cfg.syntheticStarfield));
  } else if (cfg.syntheticStarTrails) {
    basePipeline = sharp(buildSyntheticStarTrailsSvg(cfg.syntheticStarTrails));
  } else if (cfg.syntheticSplitSatellites) {
    basePipeline = sharp(buildSyntheticSplitSatellitesSvg(cfg.syntheticSplitSatellites));
  } else if (cfg.syntheticSolarEclipse) {
    basePipeline = sharp(buildSyntheticSolarEclipseSvg(cfg.syntheticSolarEclipse));
  } else if (cfg.syntheticMoonLibration) {
    basePipeline = sharp(buildSyntheticMoonLibrationSvg(cfg.syntheticMoonLibration));
  } else if (cfg.syntheticAnalemma) {
    basePipeline = sharp(buildSyntheticAnalemmaSvg(cfg.syntheticAnalemma));
  } else {
    throw new Error('Thumbnail config needs "input", "syntheticStarfield", "syntheticStarTrails", "syntheticSplitSatellites", "syntheticSolarEclipse", "syntheticMoonLibration", or "syntheticAnalemma".');
  }

  await basePipeline
    .composite([{ input: overlaySvg, top: 0, left: 0 }])
    .png({ compressionLevel: 9 })
    .toFile(outputPath);

  console.log(`Generated thumbnail (${W}x${H}) -> ${path.relative(ROOT, outputPath)}`);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
