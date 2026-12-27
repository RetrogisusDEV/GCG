import { renderBannerSVG } from '../lib/renderer.js';

function decodePayload(rawData) {
  if (!rawData || typeof rawData !== 'string') return {};

  try {
    return JSON.parse(rawData);
  } catch {
    try {
      let base64 = rawData.replace(/-/g, '+').replace(/_/g, '/');
      while (base64.length % 4 !== 0) {
        base64 += '=';
      }
      const decoded = Buffer.from(base64, 'base64').toString('utf8');
      return JSON.parse(decoded);
    } catch {
      return {};
    }
  }
}

export default function handler(req, res) {
  try {
    const rawUrl = req.url || '';
    const queryIndex = rawUrl.indexOf('?');
    const searchParams = new URLSearchParams(queryIndex !== -1 ? rawUrl.slice(queryIndex) : '');
    
    const config = decodePayload(searchParams.get('data'));
    const svg = renderBannerSVG(config);
    const svgBuffer = Buffer.from(svg, 'utf8');

    res.writeHead(200, {
      'Content-Type': 'image/svg+xml; charset=utf-8',
      'Content-Length': svgBuffer.length,
      'Cache-Control': 'public, max-age=3600',
      'Access-Control-Allow-Origin': '*'
    });
    res.end(svgBuffer);
  } catch (err) {
    res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Error: ' + (err && err.message ? err.message : String(err)));
  }
}
