export const ASPECT_RATIOS = {
  '4:3':   { width: 320, height: 240, label: '4:3 (320×240 - Default)' },
  '16:9':  { width: 480, height: 270, label: '16:9 (480×270 - Panorámico)' },
  '21:9':  { width: 630, height: 270, label: '21:9 (630×270 - Ultrawide)' },
  '3:1':   { width: 600, height: 200, label: '3:1 (600×200 - Banner GitHub)' },
  '8:1':   { width: 800, height: 100, label: '8:1 (800×100 - Separador)' },
  '1:1':   { width: 320, height: 320, label: '1:1 (320×320 - Cuadrado)' },
  '16:10': { width: 384, height: 240, label: '16:10 (384×240)' }
};

export const DEFAULT_CONFIG = {
  ar: '4:3',
  pattern: 'squares', // 'squares' | 'triangles' | 'diamonds' | 'hexagons' | 'stripes'
  moveSpeed: 1,       // 0.2 a 3.0
  rotSpeed: 1,        // 0.2 a 3.0
  shapeDir: 'cw',     // 'cw' | 'ccw' | 'none'
  moveDir: 'down-right', // 'down-right' | 'down-left' | 'up-right' | 'up-left' | 'none'
  bgBlack: '#0a0a0a',
  bgGray: '#4a4a4a',
  strokeMode: 'auto', // 'auto' | 'custom'
  strokeColor: '#4a4a4a',
  strokeWidth: 1,     // 0 a 6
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

function clampNumber(val, min, max, fallback) {
  const n = parseFloat(val);
  if (Number.isNaN(n)) return fallback;
  return Math.min(max, Math.max(min, n));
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
  const strokeMode = String(data.strokeMode || '').toLowerCase().trim() === 'custom' ? 'custom' : 'auto';

  const baseSpeed = clampNumber(data.speed, 0.2, 3.0, 1);
  const moveSpeed = clampNumber(data.moveSpeed ?? baseSpeed, 0.2, 3.0, 1);
  const rotSpeed = clampNumber(data.rotSpeed ?? baseSpeed, 0.2, 3.0, 1);
  const strokeWidth = clampNumber(data.strokeWidth, 0, 6, DEFAULT_CONFIG.strokeWidth);

  let rawTexts = [];
  if (Array.isArray(data.texts) && data.texts.length > 0) {
    rawTexts = data.texts.slice(0, 5);
  } else if (data.t1 !== undefined || data.t2 !== undefined) {
    rawTexts = [
      { text: data.t1 ?? DEFAULT_CONFIG.texts[0].text, align: data.align1, color: data.color1 },
      { text: data.t2 ?? DEFAULT_CONFIG.texts[1].text, align: data.align2, color: data.color2 }
    ];
  } else {
    rawTexts = DEFAULT_CONFIG.texts;
  }

  while (rawTexts.length < 2) {
    rawTexts.push({ text: '', align: 'center', color: '#d4d4d4' });
  }

  const texts = rawTexts.map((item, idx) => {
    const safe = item && typeof item === 'object' ? item : {};
    const align = String(safe.align || '').toLowerCase().trim();
    return {
      text: safe.text !== undefined ? String(safe.text).slice(0, 80) : '',
      align: validAligns.includes(align) ? align : 'center',
      color: sanitizeColor(safe.color, idx === 0 ? '#ffffff' : '#d4d4d4')
    };
  });

  const bgBlack = sanitizeColor(data.bgBlack, DEFAULT_CONFIG.bgBlack);
  const bgGray = sanitizeColor(data.bgGray, DEFAULT_CONFIG.bgGray);

  return {
    ar: Object.prototype.hasOwnProperty.call(ASPECT_RATIOS, ar) ? ar : DEFAULT_CONFIG.ar,
    pattern: validPatterns.includes(pattern) ? pattern : DEFAULT_CONFIG.pattern,
    moveSpeed,
    rotSpeed,
    shapeDir: validShapeDirs.includes(shapeDir) ? shapeDir : DEFAULT_CONFIG.shapeDir,
    moveDir: validMoveDirs.includes(moveDir) ? moveDir : DEFAULT_CONFIG.moveDir,
    bgBlack,
    bgGray,
    strokeMode,
    strokeColor: sanitizeColor(data.strokeColor, bgGray),
    strokeWidth,
    texts
  };
}

function getShapeRotationXML(cx, cy, baseDur, speed, shapeDir) {
  if (shapeDir === 'none') return '';
  const toAngle = shapeDir === 'ccw' ? -360 : 360;
  const dur = (baseDur / speed).toFixed(2);
  return `<animateTransform attributeName="transform" type="rotate" from="0 ${cx} ${cy}" to="${toAngle} ${cx} ${cy}" dur="${dur}s" repeatCount="indefinite" />`;
}

function wrapWithMovement(innerSVG, loopX, loopY, baseDur, speed, moveDir) {
  if (moveDir === 'none') return `<g>${innerSVG}</g>`;

  let tx = loopX;
  let ty = loopY;

  if (moveDir === 'down-left') {
    tx = -loopX;
    ty = loopY;
  } else if (moveDir === 'up-right') {
    tx = loopX;
    ty = -loopY;
  } else if (moveDir === 'up-left') {
    tx = -loopX;
    ty = -loopY;
  }

  const dur = (baseDur / speed).toFixed(2);
  return (
    '<g>' +
    `<animateTransform attributeName="transform" type="translate" from="0 0" to="${tx} ${ty}" dur="${dur}s" repeatCount="indefinite" />` +
    `${innerSVG}</g>`
  );
}

function getStrokeAttrs(cfg, fallbackColor) {
  if (cfg.strokeWidth <= 0) return '';
  const color = cfg.strokeMode === 'custom' ? cfg.strokeColor : fallbackColor;
  return ` stroke="${color}" stroke-width="${cfg.strokeWidth}"`;
}

function buildSquaresPattern(W, H, cfg) {
  const CELL = 40;
  const LOOP = CELL * 2;
  const shapes = [];

  for (let y = -LOOP; y < H + LOOP; y += CELL) {
    for (let x = -LOOP; x < W + LOOP; x += CELL) {
      const col = Math.round(x / CELL);
      const row = Math.round(y / CELL);
      const isGray = Math.abs(col + row) % 2 === 0;
      const fill = isGray ? cfg.bgGray : cfg.bgBlack;
      const strokeAttrs = getStrokeAttrs(cfg, isGray ? cfg.bgBlack : cfg.bgGray);
      const cx = x + CELL / 2;
      const cy = y + CELL / 2;
      const anim = getShapeRotationXML(cx, cy, 4.2, cfg.rotSpeed, cfg.shapeDir);

      shapes.push(`<rect x="${x}" y="${y}" width="${CELL}" height="${CELL}" fill="${fill}"${strokeAttrs}>${anim}</rect>`);
    }
  }
  return wrapWithMovement(shapes.join(''), LOOP, LOOP, 2.2, cfg.moveSpeed, cfg.moveDir);
}

function buildTrianglesPattern(W, H, cfg) {
  const SIZE = 40;
  const HALF = SIZE / 2;
  const LOOP = SIZE * 2;
  const shapes = [];

  for (let y = -LOOP; y < H + LOOP; y += SIZE) {
    const row = Math.round(y / SIZE);
    for (let x = -LOOP; x < W + LOOP; x += HALF) {
      const col = Math.round(x / HALF);
      const isUp = Math.abs(col + row) % 2 === 0;
      const fill = isUp ? cfg.bgGray : cfg.bgBlack;
      const strokeAttrs = getStrokeAttrs(cfg, isUp ? cfg.bgBlack : cfg.bgGray);

      let pts = '';
      let cx = 0;
      let cy = 0;

      if (isUp) {
        pts = `${x + HALF},${y} ${x + SIZE},${y + SIZE} ${x},${y + SIZE}`;
        cx = x + HALF;
        cy = y + (SIZE * 2) / 3;
      } else {
        pts = `${x},${y} ${x + SIZE},${y} ${x + HALF},${y + SIZE}`;
        cx = x + HALF;
        cy = y + SIZE / 3;
      }

      const anim = getShapeRotationXML(cx.toFixed(1), cy.toFixed(1), 4.5, cfg.rotSpeed, cfg.shapeDir);
      shapes.push(`<polygon points="${pts}" fill="${fill}"${strokeAttrs}>${anim}</polygon>`);
    }
  }
  return wrapWithMovement(shapes.join(''), LOOP, LOOP, 2.4, cfg.moveSpeed, cfg.moveDir);
}

function buildDiamondsPattern(W, H, cfg) {
  const SIZE = 40;
  const HALF = SIZE / 2;
  const LOOP = SIZE * 2;
  const shapes = [];

  for (let y = -LOOP; y < H + LOOP; y += SIZE) {
    for (let x = -LOOP; x < W + LOOP; x += SIZE) {
      const col = Math.round(x / SIZE);
      const row = Math.round(y / SIZE);
      const isGray = Math.abs(col + row) % 2 === 0;
      const fill = isGray ? cfg.bgGray : cfg.bgBlack;
      const strokeAttrs = getStrokeAttrs(cfg, isGray ? cfg.bgBlack : cfg.bgGray);
      const cx = x + HALF;
      const cy = y + HALF;
      const pts = `${cx},${y} ${x + SIZE},${cy} ${cx},${y + SIZE} ${x},${cy}`;
      const anim = getShapeRotationXML(cx, cy, 4.0, cfg.rotSpeed, cfg.shapeDir);

      shapes.push(`<polygon points="${pts}" fill="${fill}"${strokeAttrs}>${anim}</polygon>`);
    }
  }
  return wrapWithMovement(shapes.join(''), LOOP, LOOP, 2.5, cfg.moveSpeed, cfg.moveDir);
}

function buildHexagonsPattern(W, H, cfg) {
  const R = 24;
  const DX = R * 1.5;
  const DY = R * Math.sqrt(3);
  const LOOP_X = Number((DX * 2).toFixed(1));
  const LOOP_Y = Number((DY * 2).toFixed(1));
  const shapes = [];

  for (let col = -3; col < Math.ceil(W / DX) + 4; col++) {
    for (let row = -3; row < Math.ceil(H / DY) + 4; row++) {
      const cx = col * DX;
      const cy = row * DY + (Math.abs(col) % 2 === 1 ? DY / 2 : 0);
      const isGray = Math.abs(col + row) % 2 === 0;
      const fill = isGray ? cfg.bgGray : cfg.bgBlack;
      const strokeAttrs = getStrokeAttrs(cfg, isGray ? cfg.bgBlack : cfg.bgGray);

      const pts = [];
      for (let i = 0; i < 6; i++) {
        const rad = (Math.PI / 180) * (60 * i);
        pts.push(`${(cx + R * Math.cos(rad)).toFixed(1)},${(cy + R * Math.sin(rad)).toFixed(1)}`);
      }

      const anim = getShapeRotationXML(cx.toFixed(1), cy.toFixed(1), 5.5, cfg.rotSpeed, cfg.shapeDir);
      shapes.push(`<polygon points="${pts.join(' ')}" fill="${fill}"${strokeAttrs}>${anim}</polygon>`);
    }
  }
  return wrapWithMovement(shapes.join(''), LOOP_X, LOOP_Y, 3.0, cfg.moveSpeed, cfg.moveDir);
}

function buildStripesPattern(W, H, cfg) {
  const STRIPE_W = 28;
  const LOOP = STRIPE_W * 2;
  const shapes = [];

  for (let x = -H - LOOP * 2; x < W + H + LOOP * 2; x += STRIPE_W) {
    const idx = Math.round(x / STRIPE_W);
    const isGray = Math.abs(idx) % 2 === 0;
    const fill = isGray ? cfg.bgGray : cfg.bgBlack;
    const strokeAttrs = getStrokeAttrs(cfg, isGray ? cfg.bgBlack : cfg.bgGray);
    const pts = `${x},0 ${x + STRIPE_W},0 ${x + STRIPE_W - H},${H} ${x - H},${H}`;
    shapes.push(`<polygon points="${pts}" fill="${fill}"${strokeAttrs} />`);
  }
  return wrapWithMovement(shapes.join(''), LOOP, LOOP, 1.4, cfg.moveSpeed, cfg.moveDir);
}

export function renderBannerSVG(rawConfig) {
  const CONFIG = normalizeConfig(rawConfig);
  const { width: WIDTH, height: HEIGHT } = ASPECT_RATIOS[CONFIG.ar] || ASPECT_RATIOS['4:3'];

  const MARGIN_X = Math.max(16, Math.round(WIDTH * 0.05));
  const MAX_TEXT_WIDTH = WIDTH - MARGIN_X * 2;

  let patternLayer = '';
  switch (CONFIG.pattern) {
    case 'triangles':
      patternLayer = buildTrianglesPattern(WIDTH, HEIGHT, CONFIG);
      break;
    case 'diamonds':
      patternLayer = buildDiamondsPattern(WIDTH, HEIGHT, CONFIG);
      break;
    case 'hexagons':
      patternLayer = buildHexagonsPattern(WIDTH, HEIGHT, CONFIG);
      break;
    case 'stripes':
      patternLayer = buildStripesPattern(WIDTH, HEIGHT, CONFIG);
      break;
    case 'squares':
    default:
      patternLayer = buildSquaresPattern(WIDTH, HEIGHT, CONFIG);
      break;
  }

  const getTextAnchor = (align) => {
    if (align === 'left') return { x: MARGIN_X, anchor: 'start' };
    if (align === 'right') return { x: WIDTH - MARGIN_X, anchor: 'end' };
    return { x: WIDTH / 2, anchor: 'middle' };
  };

  const fitFontSize = (text, maxSize, minSize, charRatio) => {
    if (!text || text.length === 0) return maxSize;
    const estimatedWidth = text.length * maxSize * charRatio;
    if (estimatedWidth <= MAX_TEXT_WIDTH) return maxSize;
    return Math.max(minSize, Math.floor(MAX_TEXT_WIDTH / (text.length * charRatio)));
  };

  const activeItems = CONFIG.texts
    .map((t, index) => ({ ...t, index }))
    .filter((t) => t.text.trim().length > 0);

  const heightScale = HEIGHT / 240;
  const count = activeItems.length;
  const basePrimaryCap = count <= 2 ? 64 : count === 3 ? 48 : count === 4 ? 38 : 32;
  const baseSecondaryCap = count <= 3 ? 16 : 14;
  const primaryMaxCap = Math.round(basePrimaryCap * heightScale);
  const secondaryMaxCap = Math.max(12, Math.round(baseSecondaryCap * Math.min(1.25, heightScale)));
  const lineGap = Math.max(6, Math.round((count <= 2 ? 12 : count === 3 ? 10 : 8) * heightScale));

  const layoutItems = activeItems.map((item) => {
    const isPrimary = item.index === 0;
    const fontSize = isPrimary
      ? fitFontSize(item.text, primaryMaxCap, 14, 0.58)
      : fitFontSize(item.text, secondaryMaxCap, 10, 0.54);
    return {
      ...item,
      fontSize,
      weight: isPrimary ? 'bold' : 'normal',
      pos: getTextAnchor(item.align)
    };
  });

  const totalHeight = layoutItems.reduce((acc, item, idx) => acc + item.fontSize + (idx > 0 ? lineGap : 0), 0);
  let currentY = (HEIGHT - totalHeight) / 2;

  const textLayers = [];
  for (const item of layoutItems) {
    const centerY = currentY + item.fontSize / 2;
    const safeText = escapeXML(item.text);
    const baseAttrs = `font-family="Arial, Helvetica, sans-serif" font-weight="${item.weight}" font-size="${item.fontSize}px" text-anchor="${item.pos.anchor}" dy=".35em"`;
    textLayers.push(
      `<text x="${item.pos.x + 2}" y="${(centerY + 2).toFixed(1)}" fill="#000000" fill-opacity="0.85" ${baseAttrs}>${safeText}</text>`,
      `<text x="${item.pos.x}" y="${centerY.toFixed(1)}" fill="${item.color}" ${baseAttrs}>${safeText}</text>`
    );
    currentY += item.fontSize + lineGap;
  }

  const svgNamespace = ['http:', '', 'www.w3.org', '2000', 'svg'].join('/');

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    `<svg width="${WIDTH}" height="${HEIGHT}" viewBox="0 0 ${WIDTH} ${HEIGHT}" xmlns="${svgNamespace}">`,
    '  <defs>',
    '    <clipPath id="bounds">',
    `      <rect width="${WIDTH}" height="${HEIGHT}" />`,
    '    </clipPath>',
    '  </defs>',
    `  <rect width="${WIDTH}" height="${HEIGHT}" fill="${CONFIG.bgBlack}" />`,
    `  <g clip-path="url(#bounds)">${patternLayer}</g>`,
    textLayers.length ? `  ${textLayers.join('\n  ')}` : '',
    '</svg>'
  ].filter(Boolean).join('\n');
}