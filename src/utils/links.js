// Erkennt Roh-URLs in Freitext und zerlegt ihn in Text- und Link-Teile.
const URL_RE = /\b((?:https?:\/\/|www\.)[^\s<>"']+)/gi;
const TRAILING = /[.,;:!?)\]}»“”'"]+$/;

export function splitLinks(text = '') {
  const parts = [];
  let last = 0;
  for (const m of String(text).matchAll(URL_RE)) {
    let raw = m[1];
    const trail = raw.match(TRAILING)?.[0] || '';
    if (trail) raw = raw.slice(0, -trail.length);
    if (m.index > last) parts.push({ type: 'text', text: text.slice(last, m.index) });
    const href = raw.startsWith('http') ? raw : `https://${raw}`;
    let label = raw;
    try {
      label = new URL(href).hostname.replace(/^www\./, '');
    } catch {
      /* ungültige URL → Rohtext als Label */
    }
    parts.push({ type: 'link', href, label });
    last = m.index + m[1].length - trail.length;
  }
  if (last < text.length) parts.push({ type: 'text', text: text.slice(last) });
  return parts.length ? parts : [{ type: 'text', text }];
}
