// P2-1: tools/lib/png.ts decodes 8-bit RGB / RGBA PNGs with every filter type.
import { deflateSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { decodePng } from '../../tools/lib/png';

function crc32(b: Buffer): number {
  let c = ~0;
  for (const x of b) { c ^= x; for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1)); }
  return ~c >>> 0;
}
function chunk(type: string, body: Buffer): Buffer {
  const head = Buffer.alloc(8); head.writeUInt32BE(body.length, 0); head.write(type, 4, 'latin1');
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(Buffer.concat([head.subarray(4), body])), 0);
  return Buffer.concat([head, body, crc]);
}
/** Encode `pixels` (w*h*ch bytes) with filter type `filters[y]` on row y. */
function encode(w: number, h: number, ch: number, pixels: Uint8Array, filters: number[]): Buffer {
  const stride = w * ch, rows: Buffer[] = [];
  const at = (y: number, i: number) => (y < 0 || i < 0 ? 0 : pixels[y * stride + i]);
  for (let y = 0; y < h; y++) {
    const row = Buffer.alloc(stride + 1); row[0] = filters[y];
    for (let i = 0; i < stride; i++) {
      const a = at(y, i - ch), b = at(y - 1, i), c = at(y - 1, i - ch), x = at(y, i);
      const pa = Math.abs(b - c), pb = Math.abs(a - c), pc = Math.abs(a + b - 2 * c);
      const pred = [0, a, b, (a + b) >> 1, pa <= pb && pa <= pc ? a : pb <= pc ? b : c][filters[y]];
      row[i + 1] = (x - pred) & 255;
    }
    rows.push(row);
  }
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = ch === 3 ? 2 : 6;
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(Buffer.concat(rows))), chunk('IEND', Buffer.alloc(0))]);
}

describe('tools/lib/png', () => {
  for (const ch of [3, 4]) {
    it(`decodes a 4x4 ${ch === 3 ? 'RGB' : 'RGBA'} image, filters 0 to 3`, () => {
      const pixels = new Uint8Array(4 * 4 * ch).map((_, i) => (i * 37 + (i >> 2) * 101 + 11) & 255);
      const png = decodePng(encode(4, 4, ch, pixels, [0, 1, 2, 3]));
      expect(png).toMatchObject({ width: 4, height: 4, channels: ch });
      expect(Array.from(png.data)).toEqual(Array.from(pixels));
    });
    it(`decodes the Paeth filter on a ${ch === 3 ? 'RGB' : 'RGBA'} image`, () => {
      const pixels = new Uint8Array(4 * 4 * ch).map((_, i) => (i * 53 + 7) & 255);
      const png = decodePng(encode(4, 4, ch, pixels, [4, 4, 1, 4]));
      expect(Array.from(png.data)).toEqual(Array.from(pixels));
    });
  }
  it('uses each of the five filters once in a 5-row image', () => {
    const pixels = new Uint8Array(4 * 5 * 3).map((_, i) => (i * 91 + 3) & 255);
    expect(Array.from(decodePng(encode(4, 5, 3, pixels, [0, 1, 2, 3, 4])).data)).toEqual(Array.from(pixels));
  });
  it('rejects a non-PNG', () => {
    expect(() => decodePng(new Uint8Array(20))).toThrow();
  });
});
