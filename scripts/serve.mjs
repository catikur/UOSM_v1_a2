#!/usr/bin/env node
/**
 * Yerel gelistirme sunucusu (bagimliliksiz).
 * bundle.json'in gercekten cekilebildigini gormek icin gerekir;
 * file:// uzerinde fetch calismaz.
 *
 *   npm run serve  ->  http://localhost:4173
 *
 * Guvenlik:
 *  - Varsayilan olarak yalnizca bu bilgisayardan erisilir (127.0.0.1).
 *    Yerel agdaki baska bir cihazdan denemek icin: HOST=0.0.0.0 npm run serve
 *  - Proje klasoru disina cikilamaz; nokta ile baslayan dosya/klasorler
 *    (.git, .github, .env ...) sunulmaz.
 *  - Bozuk adresler sunucuyu dusurmez, 400 doner.
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT } from './lib/paths.mjs';

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.md': 'text/plain; charset=utf-8',
};

const SECURITY_HEADERS = {
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'no-referrer',
  'x-frame-options': 'DENY',
  'cache-control': 'no-store',
};

/**
 * Istek yolunu proje icindeki bir dosyaya cozer.
 * Gecersiz/yasak isteklerde { status } doner.
 */
export function resolveRequestPath(rawUrl, root = ROOT) {
  let urlPath;
  try {
    urlPath = decodeURIComponent(new URL(rawUrl, 'http://localhost').pathname);
  } catch {
    return { status: 400 };
  }
  if (urlPath.includes('\0')) return { status: 400 };

  const relative = urlPath === '/' ? 'index.html' : urlPath.replace(/^\/+/, '');
  const filePath = path.resolve(root, relative);
  const inside = path.relative(root, filePath);

  // Klasor disina cikis (".." veya baska surucu) yasak.
  if (!inside || inside.startsWith('..') || path.isAbsolute(inside)) return { status: 403 };
  // Gizli dosya/klasorler (.git, .env, .github ...) sunulmaz.
  if (inside.split(path.sep).some((part) => part.startsWith('.'))) return { status: 404 };

  return { status: 200, filePath };
}

export function createServer(root = ROOT) {
  return http.createServer((req, res) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.writeHead(405, { ...SECURITY_HEADERS, allow: 'GET, HEAD' }).end('Method Not Allowed');
      return;
    }
    const resolved = resolveRequestPath(req.url, root);
    if (resolved.status !== 200) {
      res.writeHead(resolved.status, SECURITY_HEADERS).end(http.STATUS_CODES[resolved.status]);
      return;
    }
    fs.stat(resolved.filePath, (error, stat) => {
      if (error || !stat.isFile()) { res.writeHead(404, SECURITY_HEADERS).end('Not Found'); return; }
      res.writeHead(200, {
        ...SECURITY_HEADERS,
        'content-type': TYPES[path.extname(resolved.filePath)] || 'application/octet-stream',
        'content-length': stat.size,
      });
      if (req.method === 'HEAD') { res.end(); return; }
      fs.createReadStream(resolved.filePath)
        .on('error', () => res.destroy())
        .pipe(res);
    });
  });
}

// Dogrudan calistirildiginda dinlemeye basla (testler yalnizca ice aktarir).
if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const PORT = Number(process.env.PORT || 4173);
  const HOST = process.env.HOST || '127.0.0.1';
  createServer().listen(PORT, HOST, () => {
    console.log(`http://${HOST === '0.0.0.0' ? 'localhost' : HOST}:${PORT}  (Ctrl+C ile durdurun)`);
  });
}
