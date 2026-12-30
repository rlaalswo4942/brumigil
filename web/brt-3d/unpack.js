/* 사람·브루미 자료(a/*.bin)를 푼다. 만드는 쪽은 web/server/pack-3d.mjs */
'use strict';
const Unpack = {
  // 브라우저에 든 압축 풀기를 쓰고, 그게 없는 옛 휴대폰에서는 아래 inflate 로 푼다
  async load(r) { const b = await r.arrayBuffer(); if (window.DecompressionStream) try { return this.read(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer()); } catch (e) { } return this.read(this.inflate(new Uint8Array(b))); },
  // 머리말(JSON)과 숫자 줄들. 줄 모양: [종류, 줄 수, 칸 수, 앞 숫자와의 차이인가, 풀었을 때 칸 수, 곱할 수(없으면 1)]
  read(buf) {
    const n = new DataView(buf).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), B = new Uint8Array(buf, 4 + n), T = { Int8Array, Uint8Array, Int16Array, Uint16Array, Float32Array }; let at = 0;
    h.s = h.s.map(([t, rows, w, d, o, m = 1]) => {
      const a = new T[t](rows * o), N = rows * w, z = a.BYTES_PER_ELEMENT, hi = at + N; let i = at; at += N * z;
      if (z > 2) { const q = new Uint8Array(a.buffer); for (let k = 0; k < w; k++) for (let r = 0; r < rows; r++, i++) for (let e = 0; e < z; e++) q[(r * o + k) * z + e] = B[i + e * N]; }
      else for (let k = 0; k < w; k++) for (let r = 0, j = k, v = 0; r < rows; r++, i++, j += o) { const x = z > 1 ? B[i] | B[i + N] << 8 : B[i]; v = d ? v + (x >> 1 ^ -(x & 1)) : x; a[j] = v * m; }
      return a;
    }); return h;
  },
  inflate(s) {
    let p = 2, bit = 0, nb = 0, out = new Uint8Array(s.length * 5), n = 0; const need = k => { while (nb < k) { bit |= s[p++] << nb; nb += 8; } const v = bit & (1 << k) - 1; bit >>>= k; nb -= k; return v; };
    const room = k => { if (n + k > out.length) { const b = new Uint8Array(Math.max(n + k, out.length * 2)); b.set(out); out = b; } };
    const tree = l => { const c = new Uint16Array(16), f = new Uint16Array(16), y = new Uint16Array(l.length); for (const x of l) c[x]++; c[0] = 0; for (let i = 1; i < 16; i++) f[i] = f[i - 1] + c[i - 1]; l.forEach((x, i) => { if (x) y[f[x]++] = i; }); return { c, y }; };
    const sym = t => { let code = 0, first = 0, at = 0; for (let i = 1; i < 16; i++) { code |= need(1); const c = t.c[i]; if (code - first < c) return t.y[at + code - first]; at += c; first = first + c << 1; code <<= 1; } throw Error('inflate'); };
    const LB = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258], LE = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0], DB = [1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577], O = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15];
    for (let end = 0; !end;) {
      end = need(1); const k = need(2); if (!k) { bit = nb = 0; const l = s[p] | s[p + 1] << 8; p += 4; room(l); out.set(s.subarray(p, p + l), n); n += l; p += l; continue; }
      let L, D; if (k === 1) { L = tree([...Array(288)].map((_, i) => i < 144 ? 8 : i < 256 ? 9 : i < 280 ? 7 : 8)); D = tree(Array(30).fill(5)); }
      else { const a = need(5) + 257, b = need(5) + 1, c = need(4) + 4, q = Array(19).fill(0), l = []; for (let i = 0; i < c; i++) q[O[i]] = need(3); const t = tree(q); while (l.length < a + b) { const x = sym(t); if (x < 16) l.push(x); else for (let v = x === 16 ? l[l.length - 1] : 0, r = x === 16 ? 3 + need(2) : x === 17 ? 3 + need(3) : 11 + need(7); r--;) l.push(v); } L = tree(l.slice(0, a)); D = tree(l.slice(a)); }
      for (let x; (x = sym(L)) !== 256;) { if (x < 256) { room(1); out[n++] = x; continue; } x -= 257; const len = LB[x] + need(LE[x]), y = sym(D), far = DB[y] + need(y < 4 ? 0 : (y >> 1) - 1); room(len); for (let i = 0; i < len; i++, n++) out[n] = out[n - far]; }
    }
    return out.buffer.slice(0, n);
  },
};
