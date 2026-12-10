// Dev-server endpoint behind F9 / __rd.report: POST /__rd/report writes debug/<YYMMDD-HHMMSS>/ in this repo.
// Dev only (configureServer never runs in a build). Local only, size-capped, shape-checked; the directory name is
// generated here, never taken from the request.
import { mkdirSync, writeFileSync } from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { resolve } from 'node:path';
import type { Plugin } from 'vite';

const URL_PATH = '/__rd/report';
const MAX_BODY = 12 * 1024 * 1024;
const MAX_NOTE = 2000;
const MAX_STEPS = 600;
const LOCAL_HOST = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/;
const PNG_PREFIX = 'data:image/png;base64,';
const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47]);

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Returns the parsed payload, or a reason string. Exported for tests. */
export function parseReport(raw: unknown): { note: string; state: Record<string, unknown>; replay: Record<string, unknown>; png: Buffer } | string {
  if (!isObj(raw)) return 'body must be an object';
  const { note, state, replay, screenshot } = raw;
  if (typeof note !== 'string' || note.length > MAX_NOTE) return 'bad note';
  if (!isObj(state) || typeof state.speed !== 'number') return 'bad state';
  if (!isObj(replay) || typeof replay.seed !== 'number' || typeof replay.scene !== 'string' || !isObj(replay.spawn)) return 'bad replay';
  if (!Array.isArray(replay.inputs) || replay.inputs.length > MAX_STEPS || !replay.inputs.every(isObj)) return 'bad replay inputs';
  if (typeof screenshot !== 'string' || !screenshot.startsWith(PNG_PREFIX)) return 'bad screenshot';
  const png = Buffer.from(screenshot.slice(PNG_PREFIX.length), 'base64');
  if (png.length < 8 || !png.subarray(0, 4).equals(PNG_MAGIC)) return 'screenshot is not a PNG';
  return { note, state, replay, png };
}

function stamp(d = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${p(d.getFullYear() % 100)}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
}

function send(res: ServerResponse, status: number, body: object): void {
  res.statusCode = status;
  res.setHeader('content-type', 'application/json');
  res.end(JSON.stringify(body));
}

/** Local-only check: the Host header and, when present, the Origin must be this machine. */
function isLocal(req: IncomingMessage): boolean {
  if (!LOCAL_HOST.test(req.headers.host ?? '')) return false;
  const origin = req.headers.origin;
  if (origin === undefined) return true;
  try {
    return LOCAL_HOST.test(new URL(origin).host);
  } catch {
    return false;
  }
}

export function reportPlugin(): Plugin {
  const debugRoot = resolve(import.meta.dirname, '../../debug');
  return {
    name: 'rd-report',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use(URL_PATH, (req, res, next) => {
        if (req.url !== '/' && req.url !== '') return next();
        if (req.method !== 'POST') return send(res, 405, { error: 'POST only' });
        if (!isLocal(req) || req.headers['x-rd-report'] !== '1') return send(res, 403, { error: 'local requests only' });
        if (!(req.headers['content-type'] ?? '').startsWith('application/json')) return send(res, 415, { error: 'json only' });
        const chunks: Buffer[] = [];
        let size = 0;
        let tooBig = false;
        req.on('data', (c: Buffer) => {
          size += c.length;
          if (size > MAX_BODY) tooBig = true;
          else chunks.push(c);
        });
        req.on('end', () => {
          if (tooBig) return send(res, 413, { error: 'body too large' });
          let parsed: ReturnType<typeof parseReport>;
          try {
            parsed = parseReport(JSON.parse(Buffer.concat(chunks).toString('utf8')));
          } catch {
            return send(res, 400, { error: 'invalid json' });
          }
          if (typeof parsed === 'string') return send(res, 400, { error: parsed });
          try {
            mkdirSync(debugRoot, { recursive: true });
            const base = stamp();
            let dir = '';
            for (let n = 1; n < 100 && !dir; n++) {
              const candidate = resolve(debugRoot, n === 1 ? base : `${base}-${n}`);
              try {
                mkdirSync(candidate); // fails if it exists: two reports in one second get -2, -3, ...
                dir = candidate;
              } catch (e) {
                if ((e as NodeJS.ErrnoException).code !== 'EEXIST') throw e;
              }
            }
            if (!dir) return send(res, 500, { error: 'no free directory name' });
            writeFileSync(resolve(dir, 'screenshot.png'), parsed.png);
            writeFileSync(resolve(dir, 'state.json'), JSON.stringify(parsed.state, null, 2));
            writeFileSync(resolve(dir, 'replay.json'), JSON.stringify(parsed.replay));
            writeFileSync(resolve(dir, 'note.txt'), parsed.note + '\n');
            send(res, 200, { dir });
          } catch (e) {
            send(res, 500, { error: String(e) });
          }
        });
      });
    },
  };
}
