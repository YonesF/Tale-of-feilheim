'use strict';
/**
 * Hands the built game to its window over game://app/ (T-130, D-110). A page opened straight from the disk may not load
 * its own scripts, and the opening film needs answers for parts of a file. Plain Node, no Electron, so
 * tests/desktop-window.test.ts asks it directly.
 */
const { createReadStream } = require('node:fs');
const { stat } = require('node:fs/promises');
const path = require('node:path');
const { Readable } = require('node:stream');

const SCHEME = 'game';
const ORIGIN = `${SCHEME}://app`;

const TYPES = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.txt': 'text/plain; charset=utf-8',
  '.webm': 'video/webm',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
};

/** Where players of a shared world are introduced to each other (T-143). Must match src/game/net/webrtc.ts. */
const BROKERS = ['wss://broker.emqx.io:8084', 'wss://broker.hivemq.com:8884'];

/** The page may use the game's own files, and the brokers once the player asks for a shared world, and nothing else. Panels set sizes inline, and the world map paints into a blob. */
const POLICY = [
  "default-src 'none'",
  "script-src 'self'",
  "worker-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  "media-src 'self'",
  `connect-src 'self' ${BROKERS.join(' ')}`,
  "base-uri 'none'",
  "form-action 'none'",
  "frame-ancestors 'none'",
].join('; ');

/** The file an address names inside `root`, or null when it names anything else. */
function fileFor(root, pathname) {
  let name;
  try {
    name = decodeURIComponent(pathname);
  } catch {
    return null;
  }
  // Windows reads `\` as `/`, and `:` would name a drive or a file's hidden stream.
  if (/[\0\\:]/.test(name)) return null;
  const file = path.join(root, name === '/' ? 'index.html' : name);
  return file.startsWith(root + path.sep) ? file : null;
}

/** Answers requests with the files under `folder`, whole or in part. */
function createServer(folder) {
  const root = path.resolve(folder);
  return async function serve(request) {
    const url = new URL(request.url);
    if (request.method !== 'GET' && request.method !== 'HEAD') return new Response(null, { status: 405 });
    const file = url.host === 'app' ? fileFor(root, url.pathname) : null;
    const info = file && (await stat(file).catch(() => null));
    if (!info?.isFile()) return new Response('Not found', { status: 404 });

    const headers = {
      'accept-ranges': 'bytes',
      'content-security-policy': POLICY,
      'content-type': TYPES[path.extname(file).toLowerCase()] ?? 'application/octet-stream',
      'x-content-type-options': 'nosniff',
    };
    let start = 0;
    let end = info.size - 1;
    const part = /^bytes=(\d*)-(\d*)$/.exec(request.headers.get('range') ?? '');
    const partial = Boolean(part && (part[1] || part[2]));
    if (partial) {
      if (!part[1]) start = Math.max(0, info.size - Number(part[2]));
      else {
        start = Number(part[1]);
        if (part[2]) end = Math.min(end, Number(part[2]));
      }
      if (start > end) return new Response(null, { status: 416, headers: { 'content-range': `bytes */${info.size}` } });
      headers['content-range'] = `bytes ${start}-${end}/${info.size}`;
    }
    headers['content-length'] = String(end - start + 1);
    const body = request.method === 'HEAD' || end < start ? null : Readable.toWeb(createReadStream(file, { start, end }));
    return new Response(body, { status: partial ? 206 : 200, headers });
  };
}

module.exports = { BROKERS, ORIGIN, SCHEME, createServer };
