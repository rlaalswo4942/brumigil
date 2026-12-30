/* 거리 모양 다듬기: 삼각형 목록을 받아 구역으로 나누고, 점을 합치고, 보는 쪽에 따라 차례를 매긴다.
   계산만 하는 일이라 화면과 따로 도는 일꾼(Worker)에게 맡긴다. 이 파일 하나를 화면과 일꾼이 같이 쓴다 */
'use strict';
const Mill = {
  X: 29, Z: 640, Y: 4, // 길에 있을 때 눈이 있을 수 있는 자리: 큰길과, 버스 우회전 길
  // j: { a: [자리, 방향, 색, 무늬], n: 자리 숫자 개수, how: 'whole' 통째로 | 'few' 가까운 곳과 먼 곳 둘로 | 'many' 구역마다, two: 양면을 그리는 외벽, cast: 그림자 }
  run(j) {
    const P = j.a[0], n = j.n / 9; if (j.how === 'whole') return [this.pack(j, null, n, j.far)];
    // 구역은 처음 나온 차례대로 둔다
    const id = new Uint8Array(n), few = j.how === 'few', at = new Int16Array(256).fill(-1), keys = [], sum = [];
    for (let t = 0, i = 0; t < n; t++, i += 9) {
      const x = (P[i] + P[i + 3] + P[i + 6]) / 3, z = (P[i + 2] + P[i + 5] + P[i + 8]) / 3, k = Math.abs(x) > 470 || z < -650 || z > 700 ? 100 + (few ? 0 : (z < -650 ? 0 : z > 700 ? 2 : 4) + (x < 0 ? 0 : 1)) : few ? 0 : Math.floor((z + 650) / 225) * 2 + (x < 0 ? 0 : 1);
      let q = at[k]; if (q < 0) { q = at[k] = keys.push(k) - 1; sum.push(0); } id[t] = q; sum[q]++;
    }
    const l = sum.map(k => new Uint32Array(k)); sum.fill(0); for (let t = 0; t < n; t++) { const q = id[t]; l[q][sum[q]++] = t; }
    return l.map((t, i) => this.pack(j, t, t.length, keys[i] >= 100));
  },
  // 삼각형 목록을 가벼운 모양으로 묶는다: 네모는 꼭짓점을 나눠 쓰고, 방향·색은 작은 숫자로 담는다
  pack(j, l, n, far) {
    const [P, N, C, U] = j.a, src = new Uint32Array(n * 3), ix = new Uint32Array(n * 3); let v = 0;
    for (let t = 0, o = 0; t < n; t++, o += 3) {
      const s = (l ? l[t] : t) * 3;
      for (let q = 0; q < 3; q++) {
        const b = s + q, y = b * 3, w = b * 2, p0 = P[y], p1 = P[y + 1], p2 = P[y + 2]; let hit = -1;
        if (t) for (let e = o - 3; e < o; e++) { const a = src[ix[e]], x = a * 3; if (P[x] === p0 && P[x + 1] === p1 && P[x + 2] === p2 && N[x] === N[y] && N[x + 1] === N[y + 1] && N[x + 2] === N[y + 2] && U[a * 2] === U[w] && U[a * 2 + 1] === U[w + 1] && C[x] === C[y] && C[x + 1] === C[y + 1] && C[x + 2] === C[y + 2]) { hit = ix[e]; break; } }
        if (hit < 0) { hit = v; src[v++] = b; } ix[o + q] = hit;
      }
    }
    const p = new Float32Array(v * 3), no = new Int8Array(v * 4), co = new Uint16Array(v * 4), u = new Float32Array(v * 2);
    for (let i = 0; i < v; i++) { const s = src[i]; for (let q = 0, a = s * 3, d = i * 3, e = i * 4; q < 3; q++, a++, d++, e++) { p[d] = P[a]; const n = N[a] * 127, c = C[a] * 65535 + .5; no[e] = n < 0 ? n - .5 : n + .5; co[e] = c > 65535 ? 65535 : c; } co[i * 4 + 3] = 65535; u[i * 2] = U[s * 2]; u[i * 2 + 1] = U[s * 2 + 1]; }
    const g = { far: !!far, p, no, co, u, ball: this.ball(p) }; this.sort(g, ix, v, j.two); if (j.cast && !far) g.shade = this.shade(p, ix, v); return g;
  },
  // 모두를 감싸는 공: 화면 밖인지 볼 때 쓴다
  ball(p) {
    let a = 1 / 0, b = a, c = a, d = -a, e = d, f = d; for (let i = 0; i < p.length; i += 3) { const x = p[i], y = p[i + 1], z = p[i + 2]; if (x < a) a = x; if (y < b) b = y; if (z < c) c = z; if (x > d) d = x; if (y > e) e = y; if (z > f) f = z; }
    const X = (a + d) * .5, Y = (b + e) * .5, Z = (c + f) * .5; let r = 0; for (let i = 0; i < p.length; i += 3) { const x = X - p[i], y = Y - p[i + 1], z = Z - p[i + 2], q = x * x + y * y + z * z; if (q > r) r = q; } return [X, Y, Z, Math.sqrt(r)];
  },
  // 삼각형을 어느 쪽을 보는지에 따라 차례대로 담는다. 쓰는 쪽은 city.js 의 Still
  sort(g, ix, v, two) {
    const p = g.p, no = g.no, n = ix.length / 3, air = new Uint8Array(n), road = new Uint8Array(n), { X, Y, Z } = this; let side = 0; for (let i = 0; i < p.length; i += 3) side += p[i]; side = side < 0 ? -1 : 1; let ax = 1e9, nz = -1e9, sz = 1e9; // 면마다 안 보이기 시작하는 자리
    for (let j = 0; j < n; j++) {
      const a = ix[j * 3] * 3, b = ix[j * 3 + 1] * 3, d = ix[j * 3 + 2] * 3, ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], wx = p[d] - p[a], wy = p[d + 1] - p[a + 1], wz = p[d + 2] - p[a + 2]; let x = uy * wz - uz * wy, y = uz * wx - ux * wz, z = ux * wy - uy * wx; const l = Math.sqrt(x * x + y * y + z * z); air[j] = 3; road[j] = 1; if (l < 1e-9) continue;
      const top = Math.max(p[a + 1], p[b + 1], p[d + 1]), t = ix[j * 3] * 4; x /= l; y /= l; z /= l; if (x * no[t] + y * no[t + 1] + z * no[t + 2] <= 0) continue;
      if (y < -.9999) { if (top < .5) air[j] = road[j] = 9; else if (top < 19) air[j] = 0; continue; } // 땅에 붙은 밑면은 아무도 못 본다
      const e = x * p[a] + y * p[a + 1] + z * p[a + 2] - .01, h = Math.max(0, y) * Y; if (Math.abs(x) * X + Math.abs(z) * Z + h <= e && Math.max(x * 160, x * -30) + Math.max(z * -316, z * -284) + h <= e) road[j] = 9;
      if (two && top - Math.min(p[a + 1], p[b + 1], p[d + 1]) < 1.1) continue; // 옥상 난간은 안쪽 면도 보인다
      if (x * side > .99999) { air[j] = 1; ax = Math.min(ax, p[a] * side); } else if (z < -.99999) { air[j] = 2; if (road[j] < 9) road[j] = 0; nz = Math.max(nz, p[a + 2]); } else if (z > .99999) { air[j] = 4; if (road[j] < 9) road[j] = 2; sz = Math.min(sz, p[a + 2]); }
    }
    Object.assign(g, { side, ax, nz, sz, air: this.put(ix, air, 5, v), road: this.put(ix, road, 3, v) });
  },
  // 삼각형을 칸(id)대로 모으고, 칸마다 어디서 시작하는지 적는다
  put(ix, id, N, v) {
    const n = id.length, at = new Uint32Array(N + 1); for (let j = 0; j < n; j++) if (id[j] < N) at[id[j] + 1]++; for (let k = 0; k < N; k++) at[k + 1] += at[k]; const go = at.slice(), i = new (v < 65536 ? Uint16Array : Uint32Array)(at[N] * 3);
    for (let j = 0; j < n; j++) if (id[j] < N) { const q = go[id[j]]++ * 3; i[q] = ix[j * 3]; i[q + 1] = ix[j * 3 + 1]; i[q + 2] = ix[j * 3 + 2]; } return { i, at };
  },
  // 그림자용: 남북 16m 띠마다 모으고, 띠마다 어디까지 퍼져 있는지도 적어 둔다
  shade(p, ix, v) {
    const n = ix.length / 3; let z0 = 1e9, z1 = -1e9; for (let i = 2; i < p.length; i += 3) { if (p[i] < z0) z0 = p[i]; if (p[i] > z1) z1 = p[i]; }
    const N = Math.max(1, Math.ceil((z1 - z0) / 16)), id = new Uint16Array(n), B = new Float32Array(N * 6); for (let k = 0; k < N; k++) { B[k * 6] = B[k * 6 + 1] = B[k * 6 + 2] = 1e9; B[k * 6 + 3] = B[k * 6 + 4] = B[k * 6 + 5] = -1e9; }
    for (let j = 0; j < n; j++) { let i = ix[j * 3] * 3; const b = (id[j] = Math.min(N - 1, (p[i + 2] - z0) / 16 | 0)) * 6; for (let q = 0; q < 3; q++) { if (q) i = ix[j * 3 + q] * 3; const x = p[i], y = p[i + 1], z = p[i + 2]; if (x < B[b]) B[b] = x; if (x > B[b + 3]) B[b + 3] = x; if (y < B[b + 1]) B[b + 1] = y; if (y > B[b + 4]) B[b + 4] = y; if (z < B[b + 2]) B[b + 2] = z; if (z > B[b + 5]) B[b + 5] = z; } }
    const s = this.put(ix, id, N, v); s.box = Array.from({ length: N }, (_, k) => B.subarray(k * 6, k * 6 + 6)).map(b => [(b[0] + b[3]) / 2, (b[1] + b[4]) / 2, (b[2] + b[5]) / 2, (b[3] - b[0]) / 2, (b[4] - b[1]) / 2, (b[5] - b[2]) / 2]); return s;
  },

  /* ---------- 화면 쪽: 일꾼에게 맡기기 ----------
     설계(plan.js)를 하는 일꾼 하나와, 모양을 다듬고 차를 미리 달리게 하는 일꾼 하나. 더 늘리면 서로 밀려서 오히려 느려진다.
     일꾼을 못 쓰는 곳(막힌 페이지, 옛 브라우저)에서는 crew 와 far 가 비어, 화면이 같은 코드로 직접 한다 */
  crew: null, wait: new Map(), id: 0, far: null,
  open(low) {
    const n = (navigator.hardwareConcurrency || 2) - 1; let off = 0; try { off = sessionStorage.getItem('mill'); } catch (e) { } if (!window.Worker || off) return;
    const fail = () => { try { sessionStorage.setItem('mill', 'off'); } catch (e) { return; } location.reload(); }; // 하던 일을 잃은 때만: 일꾼 없이 다시 연다
    try {
      const three = document.querySelector('link[href*="three"]'); if (n > 1 && three) {
        const w = new Worker('mill.js'), f = this.far = { parts: [], out: null }; let got = 0; f.near = new Promise(r => { f.set = v => { if (!got) { got = 1; r(v); if (!v) w.terminate(); } }; }); f.rest = new Promise(r => { f.end = r; }); setTimeout(f.set, 12000, null);
        w.onmessage = e => { const { near, part, rest } = e.data || {}; if (near) f.set(near); else if (part) f.out ? f.out(...part) : f.parts.push(part); else if (rest) { w.terminate(); f.end(rest); } }; w.onerror = () => got ? fail() : f.set(null); w.postMessage({ plot: { low, three: three.href } });
      }
      if (n > 0) { const w = new Worker('mill.js'); w.onmessage = e => { if (!e.data) { this.crew = w; return; } const { id, out } = e.data, f = this.wait.get(id); this.wait.delete(id); f(out); }; w.onerror = () => { this.crew = null; if (this.wait.size) fail(); }; }
    } catch (e) { }
  },
  ask(m, move) { return new Promise(r => { const id = ++this.id; this.wait.set(id, r); this.crew.postMessage({ id, ...m }, move); }); },
  send(j) { return this.crew ? this.ask({ j }, j.a.map(a => a.buffer)) : Promise.resolve(this.run(j)); }, // 넘긴 숫자판(j.a)은 다시 쓸 수 없다
  flow(j) { return this.crew ? this.ask({ flow: j }) : Promise.resolve(Flow.warm(j)); },
  close() { if (this.crew) this.crew.terminate(); this.crew = null; },
};
// 일꾼 쪽
if (typeof window === 'undefined' && typeof self !== 'undefined' && self.postMessage) {
  self.onmessage = async e => {
    const { id, j, flow, plot } = e.data, all = l => l.map(a => a.buffer);
    if (flow) return self.postMessage({ id, out: Flow.warm(flow) });
    if (j) { const out = Mill.run(j); return self.postMessage({ id, out }, all(out.flatMap(g => [g.p, g.no, g.co, g.u, g.air.i, g.road.i, ...(g.shade ? [g.shade.i] : [])]))); }
    try { importScripts(plot.three, 'plan.js'); } catch (e) { setTimeout(() => { throw e; }); return; } // 못 받으면 화면이 직접 하도록 알린다
    const { near, rest } = await plotCity(plot.low, () => { }); self.postMessage({ near }, all([...Object.values(near), ...near.lens.map(q => q[1])].flatMap(b => b && b.a || []))); seed = 515;
    self.postMessage({ rest: await rest((k, b, o) => self.postMessage({ part: [k, b, o] }, all(b.a)), { over: () => false }) });
  };
  importScripts('flow.js'); self.postMessage(0); // 준비됐다고 알린다
} else if (typeof window !== 'undefined') Mill.open(PRE.low);
