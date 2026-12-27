export const DEFAULT_CONFIG = {
  bgBlack: '#0a0a0a',
  bgGray: '#4a4a4a',
  t1: 'TÍTULO PRINCIPAL',
  align1: 'center',
  color1: '#ffffff',
  t2: 'Subtítulo secundario',
  align2: 'center',
  color2: '#d4d4d4'
};

// Sanitización estricta de colores Hex (#RGB, #RRGGBB, #RRGGBBAA)
function sanitizeColor(val, fallback) {
  if (typeof val === 'string') {
    const clean = val.trim();
    if (/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/.test(clean)) {
      return clean;
    }
  }
  return fallback;
}

// Escape estricto XML 1.0
function escapeXML(str) {
  return String(str)
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

// Normaliza y valida los datos recibidos por la API
export function normalizeConfig(raw = {}) {
  const data = raw && typeof raw === 'object' ? raw : {};
  const validAligns = ['left', 'center', 'right'];
  const align1 = String(data.align1 || '').toLowerCase().trim();
  const align2 = String(data.align2 || '').toLowerCase().trim();

  return {
    bgBlack: sanitizeColor(data.bgBlack, DEFAULT_CONFIG.bgBlack),
    bgGray:  sanitizeColor(data.bgGray,  DEFAULT_CONFIG.bgGray),
    t1:      data.t1 !== undefined ? String(data.t1).slice(0, 80) : DEFAULT_CONFIG.t1,
    align1:  validAligns.includes(align1) ? align1 : DEFAULT_CONFIG.align1,
    color1:  sanitizeColor(data.color1,  DEFAULT_CONFIG.color1),
    t2:      data.t2 !== undefined ? String(data.t2).slice(0, 120) : DEFAULT_CONFIG.t2,
    align2:  validAligns.includes(align2) ? align2 : DEFAULT_CONFIG.align2,
    color2:  sanitizeColor(data.color2,  DEFAULT_CONFIG.color2)
  };
}

// Genera el string SVG completo
export function renderBannerSVG(rawConfig) {
  const CONFIG = normalizeConfig(rawConfig);

  // Parámetros del lienzo y animación (modificables libremente)
  const WIDTH = 320;
  const HEIGHT = 240;
  const CELL_SIZE = 40;
  const LOOP_PERIOD = CELL_SIZE * 2;
  const ROTATION_DURATION = '4.2s';
  const DIAGONAL_DURATION = '2.2s';
  const MARGIN_X = 16;
  const MAX_TEXT_WIDTH = WIDTH - MARGIN_X * 2;

  // 1. Cuadrícula en 2 tonos con giro horario sincronizado
  const squares = [];
  for (let y = -LOOP_PERIOD; y < HEIGHT + LOOP_PERIOD; y += CELL_SIZE) {
    for (let x = -LOOP_PERIOD; x < WIDTH + LOOP_PERIOD; x += CELL_SIZE) {
      const col = Math.round(x / CELL_SIZE);
      const row = Math.round(y / CELL_SIZE);
      const isGray = Math.abs(col + row) % 2 === 0;

      const fill = isGray ? CONFIG.bgBlack : CONFIG.bgBlack;
      const stroke = isGray ? CONFIG.bgGray : CONFIG.bgGray;
      const cx = x + CELL_SIZE / 2;
      const cy = y + CELL_SIZE / 2;

      squares.push(
        `<rect x="${x}" y="${y}" width="${CELL_SIZE}" height="${CELL_SIZE}" fill="${fill}" stroke="${stroke}" stroke-width="1">` +
        `<animateTransform attributeName="transform" type="rotate" from="0 ${cx} ${cy}" to="360 ${cx} ${cy}" dur="${ROTATION_DURATION}" repeatCount="indefinite" />` +
        `</rect>`
      );
    }
  }

  // 2. Métricas tipográficas y posicionamiento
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

  const primarySize = fitFontSize(CONFIG.t1, 64, 14, 0.58);
  const secondarySize = fitFontSize(CONFIG.t2, 16, 10, 0.54);

  const pos1 = getTextAnchor(CONFIG.align1);
  const pos2 = getTextAnchor(CONFIG.align2);

  const hasT1 = CONFIG.t1.trim().length > 0;
  const hasT2 = CONFIG.t2.trim().length > 0;

  const y1 = hasT2 ? (HEIGHT / 2) - 12 : (HEIGHT / 2);
  const y2 = hasT1 ? y1 + (primarySize / 2) + 18 : (HEIGHT / 2);

  const buildTextLayer = (text, x, y, size, weight, color, anchor) => {
    const safeText = escapeXML(text);
    const baseAttrs = `font-family="Arial, Helvetica, sans-serif" font-weight="${weight}" font-size="${size}px" text-anchor="${anchor}" dy=".35em"`;
    return [
      `<text x="${x + 2}" y="${y + 2}" fill="#000000" fill-opacity="0.85" ${baseAttrs}>${safeText}</text>`,
      `<text x="${x}" y="${y}" fill="${color}" ${baseAttrs}>${safeText}</text>`
    ].join('\n  ');
  };

  const text1SVG = hasT1
    ? buildTextLayer(CONFIG.t1, pos1.x, y1, primarySize, 'bold', CONFIG.color1, pos1.anchor)
    : '';

  const text2SVG = hasT2
    ? buildTextLayer(CONFIG.t2, pos2.x, y2, secondarySize, 'normal', CONFIG.color2, pos2.anchor)
    : '';

  // 3. Ensamblaje SVG final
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
    '  <g clip-path="url(#bounds)">',
    '    <g>',
    `      <animateTransform attributeName="transform" type="translate" from="0 0" to="${LOOP_PERIOD} ${LOOP_PERIOD}" dur="${DIAGONAL_DURATION}" repeatCount="indefinite" />`,
    `      ${squares.join('')}`,
    '    </g>',
    '  </g>',
    text1SVG ? `  ${text1SVG}` : '',
    text2SVG ? `  ${text2SVG}` : '',
    '</svg>'
  ].filter(Boolean).join('\n');
}
