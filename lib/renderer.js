export const ASPECT_RATIOS = {
  '4:3':   { width: 320, height: 240 },
  '16:9':  { width: 480, height: 270 },
  '21:9':  { width: 630, height: 270 },
  '3:1':   { width: 600, height: 200 },
  '8:1':   { width: 800, height: 100 },
  '1:1':   { width: 320, height: 320 },
  '16:10': { width: 384, height: 240 }
};

export const DEFAULT_CONFIG = {
  ar: '4:3',
  pattern: 'squares',
  moveSpeed: 1,
  rotSpeed: 1,
  shapeDir: 'cw',
  moveDir: 'down-right',
  bgBlack: '#0a0a0a',
  bgGray: '#4a4a4a',
  strokeColor: '#4a4a4a',
  strokeWidth: 1,
  strokeMode: 'auto',
  texts: [
    { text: 'TÍTULO PRINCIPAL', align: 'center', color: '#ffffff' },
    { text: 'Subtítulo secundario', align: 'center', color: '#d4d4d4' }
  ]
};

function sanitizeColor(val, fallback) {
  if (typeof val === 'string') {
    const clean = val.trim();
    if (/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/.test(clean)) {
      return clean;
    }
  }
  return fallback;
}

function escapeXML(str) {
  return String(str)
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function clampSpeed(val, fallback) {
  const n = parseFloat(val);
  if (Number.isNaN(n)) return fallback;
  return Math.min(3, Math.max(0.2, n));
}

export function normalizeConfig(raw = {}) {
  const data = raw && typeof raw === 'object' ? raw : {};
  const validAligns = ['left', 'center', 'right'];
  const validPatterns = ['squares', 'triangles', 'diamonds', 'hexagons', 'stripes'];
  const validShapeDirs = ['cw', 'ccw', 'none'];
  const validMoveDirs = ['down-right', 'down-left', 'up-right', 'up-left', 'none'];

  const ar = String(data.ar || '').trim();
  const pattern = String(data.pattern || '').toLowerCase().trim();
  const shapeDir = String(data.shapeDir || '').toLowerCase().trim();
  const moveDir = String(data.moveDir || '').toLowerCase().trim();

  const baseSpeed = clampSpeed(data.speed, 1);
  const moveSpeed = clampSpeed(data.moveSpeed ?? baseSpeed, 1);
  const rotSpeed = clampSpeed(data.rotSpeed ?? baseSpeed, 1);

  const strokeWidthRaw = parseFloat(data.strokeWidth);
  const strokeWidth = Number.isNaN(strokeWidthRaw) ? 1 : Math.min(6, Math.max(0, strokeWidthRaw));
  const strokeMode = data.strokeMode === 'custom' ? 'custom' : 'auto';
  const strokeColor = sanitizeColor(data.strokeColor, DEFAULT_CONFIG.bgGray);


  let rawTexts = Array.isArray(data.texts) && data.texts.length > 0
    ? data.texts.slice(0, 5)
    : DEFAULT_CONFIG.texts;

  while (rawTexts.length < 2) {
    rawTexts.push({ text: '', align: 'center', color: '#d4d4d4' });
  }

  const texts = rawTexts.map((item, i) => {
    const safe = item && typeof item === 'object' ? item : {};
    const align = String(safe.align || '').toLowerCase().trim();
    return {
      text: safe.text !== undefined ? String(safe.text).slice(0, 80) : '',
      align: validAligns.includes(align) ? align : 'center',
      color: sanitizeColor(safe.color, i === 0 ? '#ffffff' : '#d4d4d4')
    };
  });

  return {
    ar: Object.prototype.hasOwnProperty.call(ASPECT_RATIOS, ar) ? ar : DEFAULT_CONFIG.ar,
    pattern: validPatterns.includes(pattern) ? pattern : DEFAULT_CONFIG.pattern,
    moveSpeed,
    rotSpeed,
    shapeDir: validShapeDirs.includes(shapeDir) ? shapeDir : DEFAULT_CONFIG.shapeDir,
    moveDir: validMoveDirs.includes(moveDir) ? moveDir : DEFAULT_CONFIG.moveDir,
    bgBlack: sanitizeColor(data.bgBlack, DEFAULT_CONFIG.bgBlack),
    bgGray: sanitizeColor(data.bgGray, DEFAULT_CONFIG.bgGray),
    texts
  };
}

function rotateAnim(cx, cy, baseDur, speed, dir) {
  if (dir === 'none') return '';
  const to = dir === 'ccw' ? -360 : 360;
  const dur = (baseDur / speed).toFixed(2);
  return `<animateTransform attributeName="transform" type="rotate" from="0 ${cx} ${cy}" to="${to} ${cx} ${cy}" dur="${dur}s" repeatCount="indefinite" />`;
}

function wrapMove(inner, loopX, loopY, baseDur, speed, dir) {
  if (dir === 'none') return `<g>${inner}</g>`;
  let tx = loopX;
  let ty = loopY;
  if (dir === 'down-left') { tx = -loopX; ty = loopY; }
  else if (dir === 'up-right') { tx = loopX; ty = -loopY; }
  else if (dir === 'up-left') { tx = -loopX; ty = -loopY; }
  const dur = (baseDur / speed).toFixed(2);
  return `<g><animateTransform attributeName="transform" type="translate" from="0 0" to="${tx} ${ty}" dur="${dur}s" repeatCount="indefinite" />${inner}</g>`;
}

function buildPattern(W, H, cfg) {
  const cell = 40;
  const loop = cell * 2;
  const out = [];
  const stroke = cfg.strokeMode === 'custom' ? cfg.strokeColor : (isGray ? cfg.bgBlack : cfg.bgGray);

  if (cfg.pattern === 'stripes') {
    const sw = 28;
    const sloop = sw * 2;
    for (let x = -H - sloop * 2; x < W + H + sloop * 2; x += sw) {
      const isGray = Math.abs(Math.round(x / sw)) % 2 === 0;
      const fill = isGray ? cfg.bgGray : cfg.bgBlack;
      out.push(`<polygon points="${x},0 ${x + sw},0 ${x + sw - H},${H} ${x - H},${H}" fill="${fill}" />`);
    }
    return wrapMove(out.join(''), sloop, sloop, 1.4, cfg.moveSpeed, cfg.moveDir);
  }

  for (let y = -loop; y < H + loop; y += cell) {
    for (let x = -loop; x < W + loop; x += cell) {
      const col = Math.round(x / cell);
      const row = Math.round(y / cell);
      const isGray = Math.abs(col + row) % 2 === 0;
      const fill = isGray ? cfg.bgGray : cfg.bgBlack;
      const stroke = isGray ? cfg.bgBlack : cfg.bgGray;
      const cx = x + cell / 2;
      const cy = y + cell / 2;
      const anim = rotateAnim(cx, cy, 4.2, cfg.rotSpeed, cfg.shapeDir);

      if (cfg.pattern === 'diamonds') {
        out.push(`<polygon points="${cx},${y} ${x + cell},${cy} ${cx},${y + cell} ${x},${cy}" fill="${fill}" stroke="${stroke}" stroke-width="1">${anim}</polygon>`);
      } else if (cfg.pattern === 'triangles') {
        const pts = isGray
          ? `${cx},${y} ${x + cell},${y + cell} ${x},${y + cell}`
          : `${x},${y} ${x + cell},${y} ${cx},${y + cell}`;
        out.push(`<polygon points="${pts}" fill="${fill}" stroke="${stroke}" stroke-width="1">${anim}</polygon>`);
      } else if (cfg.pattern === 'hexagons') {
        const r = 20;
        const pts = Array.from({ length: 6 }, (_, i) => {
          const a = (Math.PI / 3) * i;
          return `${(cx + r * Math.cos(a)).toFixed(1)},${(cy + r * Math.sin(a)).toFixed(1)}`;
        }).join(' ');
        out.push(`<polygon points="${pts}" fill="${fill}" stroke="${stroke}" stroke-width="1">${anim}</polygon>`);
      } else {
        out.push(`<rect x="${x}" y="${y}" width="${cell}" height="${cell}" fill="${fill}" stroke="${stroke}" stroke-width="1">${anim}</rect>`);
      }
    }
  }
  return wrapMove(out.join(''), loop, loop, 2.2, cfg.moveSpeed, cfg.moveDir);
}

export function renderBannerSVG(rawConfig) {
  const cfg = normalizeConfig(rawConfig);
  const { width: W, height: H } = ASPECT_RATIOS[cfg.ar];
  const marginX = Math.max(16, Math.round(W * 0.05));
  const maxW = W - marginX * 2;
  const active = cfg.texts.map((t, i) => ({ ...t, i })).filter(t => t.text.trim().length > 0);
  const scale = H / 240;

  const sizes = active.map(item => {
    const cap = item.i === 0
      ? Math.round((active.length <= 2 ? 64 : 44) * scale)
      : Math.max(12, Math.round(16 * Math.min(1.25, scale)));
    const ratio = item.i === 0 ? 0.58 : 0.54;
    const est = item.text.length * cap * ratio;
    const size = est <= maxW ? cap : Math.max(11, Math.floor(maxW / (item.text.length * ratio)));
    return { ...item, size };
  });

  const gap = Math.max(6, Math.round(10 * scale));
  const totalH = sizes.reduce((acc, s, idx) => acc + s.size + (idx ? gap : 0), 0);
  let y = (H - totalH) / 2;

  const textSVG = sizes.map(item => {
    const cy = y + item.size / 2;
    y += item.size + gap;
    const x = item.align === 'left' ? marginX : item.align === 'right' ? W - marginX : W / 2;
    const anchor = item.align === 'left' ? 'start' : item.align === 'right' ? 'end' : 'middle';
    const weight = item.i === 0 ? 'bold' : 'normal';
    const safe = escapeXML(item.text);
    const attrs = `font-family="Arial, Helvetica, sans-serif" font-weight="${weight}" font-size="${item.size}px" text-anchor="${anchor}" dy=".35em"`;
    return [
      `<text x="${x + 2}" y="${(cy + 2).toFixed(1)}" fill="#000000" fill-opacity="0.85" ${attrs}>${safe}</text>`,
      `<text x="${x}" y="${cy.toFixed(1)}" fill="${item.color}" ${attrs}>${safe}</text>`
    ].join('\n  ');
  }).join('\n  ');

  const pattern = buildPattern(W, H, cfg);
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg">`,
    `  <defs><clipPath id="bounds"><rect width="${W}" height="${H}" /></clipPath></defs>`,
    `  <rect width="${W}" height="${H}" fill="${cfg.bgBlack}" />`,
    `  <g clip-path="url(#bounds)">${pattern}</g>`,
    textSVG ? `  ${textSVG}` : '',
    '</svg>'
  ].filter(Boolean).join('\n');
}