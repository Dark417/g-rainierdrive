// Dev-server middleware serving data/cache/* at /scenery/* for open-data scenery (Tasks P2-8).
// Returns 200 { available: false } for /scenery/manifest.json when cache is absent so the browser logs no 404 error.
import { existsSync, readFileSync, statSync } from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { extname, resolve, sep } from 'node:path';
import type { Plugin } from 'vite';

const PREFIX = '/scenery/';
const MIME: Record<string, string> = {
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
};

export function sceneryCachePlugin(): Plugin {
  const cacheRoot = resolve(import.meta.dirname, '../../data/cache');
  const handler = (req: IncomingMessage, res: ServerResponse, next: () => void): void => {
    const url = req.url?.split('?')[0] ?? '';
    if (!url.startsWith(PREFIX)) return next();
    const rel = decodeURIComponent(url.slice(PREFIX.length));
    const file = resolve(cacheRoot, rel);
    if (file !== cacheRoot && !file.startsWith(cacheRoot + sep)) {
      res.statusCode = 403;
      res.end('forbidden');
      return;
    }
    if (!existsSync(file) || !statSync(file).isFile()) {
      if (rel === 'manifest.json') {
        res.statusCode = 200;
        res.setHeader('content-type', 'application/json');
        res.end(JSON.stringify({ available: false }));
        return;
      }
      // Missing cache tile/cell: 204 tells open-data.ts to fall back without browser 404 console errors (FB1).
      res.statusCode = 204;
      res.end();
      return;
    }
    res.statusCode = 200;
    res.setHeader('content-type', MIME[extname(file).toLowerCase()] ?? 'application/octet-stream');
    res.setHeader('cache-control', 'public, max-age=3600');
    res.end(readFileSync(file));
  };
  return {
    name: 'rd-scenery-cache',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use(handler);
    },
    configurePreviewServer(server) {
      server.middlewares.use(handler);
    },
  };
}
