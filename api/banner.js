export default function handler(req, res) {
  const WIDTH = 320;
  const HEIGHT = 240;

  // ==========================================
  // CONFIGURACIÓN POR DEFECTO
  // ==========================================
  const DEFAULT_CONFIG = {
    bgBlack: '#0a0a0a',
    bgGray: '#4a4a4a',
    t1: 'TÍTULO PRINCIPAL',
    align1: 'center', // 'left', 'center', 'right'
    color1: '#ffffff',
    t2: 'Subtítulo secundario',
    align2: 'center', // 'left', 'center', 'right'
    color2: '#d4d4d4'
  };

  // ==========================================
  // PARSEO DE JSON / BASE64 DESDE ?data=
  // ==========================================
  function parseConfig(rawData) {
    if (!rawData) return { ...DEFAULT_CONFIG };

    let parsed = {};
    try {
      parsed = JSON.parse(rawData);
    } catch (e1) {
      try {
        const base64 = rawData.replace(/-/g, '+').replace(/_/g, '/');
        const decoded = Buffer.from(base64, 'base64').toString('utf-8');
        parsed = JSON.parse(decoded);
      } catch (e2) {
        return { ...DEFAULT_CONFIG };
      }
    }

    const validAligns = ['left', 'center', 'right'];
    const align1 = (parsed.align1 || '').toLowerCase();
    const align2 = (parsed.align2 || '').toLowerCase();

    return {
      bgBlack: sanitizeColor(parsed.bgBlack, DEFAULT_CONFIG.bgBlack),
      bgGray:  sanitizeColor(parsed.bgGray,  DEFAULT_CONFIG.bgGray),
      t1:      parsed.t1 !== undefined ? String(parsed.t1) : DEFAULT_CONFIG.t1,
      align1:  validAligns.includes(align1) ? align1 : DEFAULT_CONFIG.align1,
      color1:  sanitizeColor(parsed.color1,  DEFAULT_CONFIG.color1),
      t2:      parsed.t2 !== undefined ? String(parsed.t2) : DEFAULT_CONFIG.t2,
      align2:  validAligns.includes(align2) ? align2 : DEFAULT_CONFIG.align2,
      color2:  sanitizeColor(parsed.color2,  DEFAULT_CONFIG.color2)
    };
  }

  // Evita inyección XML en colores
  function sanitizeColor(val, fallback) {
    if (typeof val === 'string' && /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/.test(val.trim())) {
      return val.trim();
    }
    return fallback;
  }

  // Escapa caracteres especiales para XML/SVG válido
  function escapeXML(str) {
    return str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;');
  }

  const CONFIG = parseConfig(req.query.data);

  // ==========================================
  // GENERACIÓN DE LA CUADRÍCULA ANIMADA
  // ==========================================
  const CELL_SIZE = 40;
  const LOOP_PERIOD = CELL_SIZE * 2; // 80px para mantener alternancia perfecta
  let squaresSVG = '';

  for (let y = -LOOP_PERIOD; y < HEIGHT + LOOP_PERIOD; y += CELL_SIZE) {
    for (let x = -LOOP_PERIOD; x < WIDTH + LOOP_PERIOD; x += CELL_SIZE) {
      const col = Math.round(x / CELL_SIZE);
      const row = Math.round(y / CELL_SIZE);
      const isGray = Math.abs(col + row) % 2 === 0;

      const fill = isGray ? CONFIG.bgGray : CONFIG.bgBlack;
      const stroke = isGray ? CONFIG.bgBlack : CONFIG.bgGray;
      const cx = x + CELL_SIZE / 2;
      const cy = y + CELL_SIZE / 2;

      squaresSVG += `
        <rect x="${x}" y="${y}" width="${CELL_SIZE}" height="${CELL_SIZE}" fill="${fill}" stroke="${stroke}" stroke-width="1">
          <animateTransform
            attributeName="transform"
            type="rotate"
            from="0 ${cx} ${cy}"
            to="360 ${cx} ${cy}"
            dur="4.2s"
            repeatCount="indefinite" />
        </rect>`;
    }
  }

  // ==========================================
  // CÁLCULO DE POSICIÓN Y TAMAÑO DE TEXTOS
  // ==========================================
  const MARGIN_X = 16;
  const MAX_TEXT_WIDTH = WIDTH - MARGIN_X * 2;

  function getTextAnchor(align) {
    if (align === 'left') return { x: MARGIN_X, anchor: 'start' };
    if (align === 'right') return { x: WIDTH - MARGIN_X, anchor: 'end' };
    return { x: WIDTH / 2, anchor: 'middle' };
  }

  // Estimación de ancho de fuente Arial Bold (factor ~0.58 por carácter)
  let primarySize = 64;
  if (CONFIG.t1.length > 0) {
    const estimatedWidth = CONFIG.t1.length * primarySize * 0.58;
    if (estimatedWidth > MAX_TEXT_WIDTH) {
      primarySize = Math.max(12, Math.floor(MAX_TEXT_WIDTH / (CONFIG.t1.length * 0.58)));
    }
  }

  const pos1 = getTextAnchor(CONFIG.align1);
  const pos2 = getTextAnchor(CONFIG.align2);
  const y1 = CONFIG.t2 ? (HEIGHT / 2) - 12 : (HEIGHT / 2);
  const y2 = y1 + (primarySize / 2) + 18;

  const text1SVG = CONFIG.t1
    ? `<text x="${pos1.x}" y="${y1}" fill="${CONFIG.color1}" font-family="Arial, Helvetica, sans-serif" font-weight="bold" font-size="${primarySize}px" text-anchor="${pos1.anchor}" dominant-baseline="middle" filter="url(#shadow)">${escapeXML(CONFIG.t1)}</text>`
    : '';

  const text2SVG = CONFIG.t2
    ? `<text x="${pos2.x}" y="${y2}" fill="${CONFIG.color2}" font-family="Arial, Helvetica, sans-serif" font-weight="normal" font-size="16px" text-anchor="${pos2.anchor}" dominant-baseline="middle" filter="url(#shadow)">${escapeXML(CONFIG.t2)}</text>`
    : '';

  // ==========================================
  // ENSAMBLAJE DEL DOCUMENTO SVG FINAL
  // ==========================================
  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg width="${WIDTH}" height="${HEIGHT}" viewBox="0 0 ${WIDTH} ${HEIGHT}" xmlns="http://w3.org">
  <defs>
    <filter id="shadow" x="-20%" y="-20%" width="140%" height="140%">
      <feDropShadow dx="2" dy="2" stdDeviation="2.5" flood-color="#000000" flood-opacity="0.95" />
    </filter>
    <clipPath id="bounds">
      <rect width="${WIDTH}" height="${HEIGHT}" />
    </clipPath>
  </defs>

  <!-- Fondo base -->
  <rect width="${WIDTH}" height="${HEIGHT}" fill="${CONFIG.bgBlack}" />

  <!-- Grupo animado con desplazamiento diagonal infinito -->
  <g clip-path="url(#bounds)">
    <g>
      <animateTransform
        attributeName="transform"
        type="translate"
        from="0 0"
        to="${LOOP_PERIOD} ${LOOP_PERIOD}"
        dur="2.2s"
        repeatCount="indefinite" />
      ${squaresSVG}
    </g>
  </g>

  <!-- Textos superpuestos -->
  ${text1SVG}
  ${text2SVG}
</svg>`;

  // Cabeceras obligatorias para que GitHub lo acepte como imagen dinámica
  res.setHeader('Content-Type', 'image/svg+xml; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=60, s-maxage=60');
  res.status(200).send(svg);
}
