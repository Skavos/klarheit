/**
 * Klarheit — Minimaler, abgesicherter CalDAV-CORS-Proxy für Cloudflare Workers (Free Tier)
 *
 * Sicherheit:
 * - Erlaubt Anfragen nur von deiner GitHub-Pages-URL (+ lokalem Vite-Dev-Server).
 * - Leitet ausschließlich Pfade unter /remote.php/dav/ an deine Nextcloud weiter.
 * - Nutzt X-HTTP-Method-Override, damit Cloudflare Free Tier PROPFIND/REPORT nie blockiert.
 * - Speichert und loggt keinerlei Zugangsdaten.
 */

// Hier die Adresse deiner Nextcloud eintragen oder im Worker als Variable NEXTCLOUD_ORIGIN setzen.
const DEFAULT_NEXTCLOUD_ORIGIN = 'https://deine-nextcloud.example';

const ALLOWED_ORIGINS = new Set([
  'https://skavos.github.io',
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:4173'
]);

const ALLOWED_DAV_METHODS = new Set(['GET', 'PUT', 'DELETE', 'PROPFIND', 'REPORT']);

function buildCorsHeaders(origin) {
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers':
      'Authorization, Content-Type, Depth, If-Match, If-None-Match, Prefer, X-HTTP-Method-Override',
    'Access-Control-Expose-Headers': 'ETag, DAV, Content-Type',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin'
  };
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin') || '';

    if (!ALLOWED_ORIGINS.has(origin)) {
      return new Response('Forbidden origin', { status: 403 });
    }

    const corsHeaders = buildCorsHeaders(origin);

    // CORS Preflight
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders });
    }

    const url = new URL(request.url);
    if (!url.pathname.startsWith('/remote.php/dav/')) {
      return new Response('Forbidden path: only /remote.php/dav/ is allowed', {
        status: 403,
        headers: corsHeaders
      });
    }

    const upstreamMethod = (
      request.headers.get('X-HTTP-Method-Override') || request.method
    ).toUpperCase();

    if (!ALLOWED_DAV_METHODS.has(upstreamMethod)) {
      return new Response(`Method not allowed: ${upstreamMethod}`, {
        status: 405,
        headers: corsHeaders
      });
    }

    const nextcloudOrigin = (env && env.NEXTCLOUD_ORIGIN) || DEFAULT_NEXTCLOUD_ORIGIN;
    const targetUrl = `${nextcloudOrigin.replace(/\/+$/, '')}${url.pathname}${url.search}`;

    // Nur gezielt CalDAV-Header weiterleiten (kein Origin/Referer/Cookie -> kein CSRF-Konflikt)
    const upstreamHeaders = new Headers();
    const passHeaders = ['Authorization', 'Content-Type', 'Depth', 'If-Match', 'If-None-Match', 'Prefer'];
    for (const h of passHeaders) {
      const val = request.headers.get(h);
      if (val) upstreamHeaders.set(h, val);
    }

    const hasBody = upstreamMethod !== 'GET' && upstreamMethod !== 'DELETE';
    const bodyBuffer = hasBody ? await request.arrayBuffer() : null;

    try {
      const upstreamRes = await fetch(targetUrl, {
        method: upstreamMethod,
        headers: upstreamHeaders,
        body: bodyBuffer && bodyBuffer.byteLength > 0 ? bodyBuffer : undefined,
        redirect: 'follow'
      });

      const responseHeaders = new Headers(corsHeaders);
      for (const h of ['Content-Type', 'ETag', 'DAV']) {
        const val = upstreamRes.headers.get(h);
        if (val) responseHeaders.set(h, val);
      }

      return new Response(upstreamRes.body, {
        status: upstreamRes.status,
        statusText: upstreamRes.statusText,
        headers: responseHeaders
      });
    } catch (err) {
      return new Response(`Upstream error: ${err?.message || 'unknown'}`, {
        status: 502,
        headers: corsHeaders
      });
    }
  }
};
