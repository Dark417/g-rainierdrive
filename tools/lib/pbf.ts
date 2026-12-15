// Minimal OpenStreetMap PBF reader for the fetch tools (no dependency): dense nodes and ways, zlib blobs only.
// Format: https://wiki.openstreetmap.org/wiki/PBF_Format. Node ids, refs and coordinates stay exact below 2^53.
import { closeSync, fstatSync, openSync, readSync } from 'node:fs';
import { inflateSync } from 'node:zlib';

class Reader {
  pos: number;
  constructor(readonly buf: Uint8Array, start = 0, readonly end = buf.length) { this.pos = start; }
  more(): boolean { return this.pos < this.end; }
  varint(): number {
    let r = 0, s = 1, b: number;
    do { b = this.buf[this.pos++]; r += (b & 0x7f) * s; s *= 128; } while (b & 0x80);
    return r;
  }
  svarint(): number { const n = this.varint(); return n % 2 === 1 ? -(n + 1) / 2 : n / 2; }
  /** [start, end) of a length-delimited field. */
  span(): [number, number] { const n = this.varint(); const s = this.pos; this.pos += n; return [s, s + n]; }
  skip(wire: number): void {
    if (wire === 0) this.varint();
    else if (wire === 1) this.pos += 8;
    else if (wire === 2) { const n = this.varint(); this.pos += n; }
    else if (wire === 5) this.pos += 4;
    else throw new Error(`pbf: wire type ${wire}`);
  }
}

function packed(buf: Uint8Array, [s, e]: [number, number], signed: boolean): number[] {
  const r = new Reader(buf, s, e);
  const out: number[] = [];
  while (r.more()) out.push(signed ? r.svarint() : r.varint());
  return out;
}

export interface PbfHandlers {
  /** Called once per node with id and degrees. */
  node?(id: number, lat: number, lon: number): void;
  /** Called once per way; `tag(key)` decodes on demand. */
  way?(id: number, refs: () => number[], tag: (key: string) => string | undefined): void;
}

const decoder = new TextDecoder();

function block(data: Uint8Array, h: PbfHandlers): { sawWays: boolean } {
  const r = new Reader(data);
  const strings: [number, number][] = [];
  const groups: [number, number][] = [];
  let gran = 100, latOff = 0, lonOff = 0;
  while (r.more()) {
    const key = r.varint(), f = key >> 3, w = key & 7;
    if (f === 1 && w === 2) {
      const [s, e] = r.span();
      const st = new Reader(data, s, e);
      while (st.more()) { const k = st.varint(); if (k >> 3 === 1) strings.push(st.span()); else st.skip(k & 7); }
    } else if (f === 2 && w === 2) groups.push(r.span());
    else if (f === 17) gran = r.varint();
    else if (f === 19) latOff = r.varint(); // int64; 0 in Geofabrik extracts
    else if (f === 20) lonOff = r.varint();
    else r.skip(w);
  }
  const str = (i: number): string => decoder.decode(data.subarray(strings[i][0], strings[i][1]));
  const index = new Map<string, number>();
  const idx = (k: string): number => {
    let v = index.get(k);
    if (v === undefined) { v = -1; for (let i = 0; i < strings.length; i++) if (str(i) === k) { v = i; break; } index.set(k, v); }
    return v;
  };
  let sawWays = false;
  for (const [gs, ge] of groups) {
    const g = new Reader(data, gs, ge);
    while (g.more()) {
      const key = g.varint(), f = key >> 3, w = key & 7;
      if (f === 2 && w === 2) {
        const [s, e] = g.span();
        if (!h.node) continue;
        const d = new Reader(data, s, e);
        let ids: [number, number] | null = null, lats: [number, number] | null = null, lons: [number, number] | null = null;
        while (d.more()) {
          const k = d.varint();
          if (k >> 3 === 1) ids = d.span(); else if (k >> 3 === 8) lats = d.span(); else if (k >> 3 === 9) lons = d.span(); else d.skip(k & 7);
        }
        if (!ids || !lats || !lons) continue;
        const ri = new Reader(data, ids[0], ids[1]), rl = new Reader(data, lats[0], lats[1]), ro = new Reader(data, lons[0], lons[1]);
        let id = 0, la = 0, lo = 0;
        while (ri.more()) {
          id += ri.svarint(); la += rl.svarint(); lo += ro.svarint();
          h.node(id, (latOff + gran * la) * 1e-9, (lonOff + gran * lo) * 1e-9);
        }
      } else if (f === 3 && w === 2) {
        sawWays = true;
        const [s, e] = g.span();
        if (!h.way) continue;
        const wr = new Reader(data, s, e);
        let id = 0;
        let keys: [number, number] | null = null, vals: [number, number] | null = null, refs: [number, number] | null = null;
        while (wr.more()) {
          const k = wr.varint();
          if (k >> 3 === 1) id = wr.varint(); else if (k >> 3 === 2) keys = wr.span(); else if (k >> 3 === 3) vals = wr.span(); else if (k >> 3 === 8) refs = wr.span(); else wr.skip(k & 7);
        }
        let kv: { k: number[]; v: number[] } | null = null;
        const tag = (name: string): string | undefined => {
          const want = idx(name);
          if (want < 0 || !keys || !vals) return undefined;
          kv ??= { k: packed(data, keys, false), v: packed(data, vals, false) };
          const at = kv.k.indexOf(want);
          return at < 0 ? undefined : str(kv.v[at]);
        };
        const refList = (): number[] => {
          if (!refs) return [];
          const out = packed(data, refs, true);
          for (let i = 1; i < out.length; i++) out[i] += out[i - 1];
          return out;
        };
        h.way(id, refList, tag);
      } else g.skip(w);
    }
  }
  return { sawWays };
}

/**
 * Reads every data block of `path` in file order and calls the handlers. `nodesOnly` stops at the first block with
 * ways (files are sorted nodes, ways, relations). Returns the number of blocks read.
 */
export function scanPbf(path: string, h: PbfHandlers, opts: { nodesOnly?: boolean } = {}): number {
  const fd = openSync(path, 'r');
  const size = fstatSync(fd).size;
  const head = Buffer.alloc(4);
  let pos = 0, blocks = 0;
  try {
    while (pos < size) {
      readSync(fd, head, 0, 4, pos);
      const hl = head.readUInt32BE(0);
      const hb = Buffer.alloc(hl);
      readSync(fd, hb, 0, hl, pos + 4);
      const hr = new Reader(hb);
      let type = '', dataSize = 0;
      while (hr.more()) {
        const k = hr.varint();
        if (k >> 3 === 1) { const [s, e] = hr.span(); type = decoder.decode(hb.subarray(s, e)); } else if (k >> 3 === 3) dataSize = hr.varint(); else hr.skip(k & 7);
      }
      const bb = Buffer.alloc(dataSize);
      readSync(fd, bb, 0, dataSize, pos + 4 + hl);
      pos += 4 + hl + dataSize;
      if (type !== 'OSMData') continue;
      const br = new Reader(bb);
      let raw: Uint8Array | null = null;
      while (br.more()) {
        const k = br.varint();
        if (k >> 3 === 1) { const [s, e] = br.span(); raw = bb.subarray(s, e); } else if (k >> 3 === 3) { const [s, e] = br.span(); raw = inflateSync(bb.subarray(s, e)); } else br.skip(k & 7);
      }
      if (!raw) throw new Error(`pbf: unsupported blob compression at byte ${pos}`);
      blocks++;
      const { sawWays } = block(raw, h);
      if (opts.nodesOnly && sawWays) break;
    }
  } finally {
    closeSync(fd);
  }
  return blocks;
}
