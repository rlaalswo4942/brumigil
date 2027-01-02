/* 차량: 모양, 차선, 놓는 자리. 신호와 달리는 계산은 flow.js 에 있다 */
'use strict';
/* ---------- 차량 모양 ---------- */
/* 승용차: 앞뒤 단면을 이어 둥글게 만든 차체. 앞범퍼가 z=0, 앞이 +z.
   pt=1 인 곳만 차 색을 입고, 유리·바퀴·등은 제 색을 지킨다 */
const carMat = () => carMat.m || (carMat.m = paintable(LOW ? new T.MeshPhongMaterial({ vertexColors: true, shininess: 70, specular: 0x66727a }) : new T.MeshStandardMaterial({ vertexColors: true, roughness: .24, metalness: .25, envMapIntensity: 1.1 })));
function paintable(m, posed) {
  m.onBeforeCompile = s => {
    if (posed) s.uniforms.tPose = { value: Pose.tex };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float pt;' + (posed ? Pose.glsl : '')).replace('#include <color_vertex>', posed ? 'vColor=mix(color,color*pose(2.).xyz,pt);' : '#ifdef USE_INSTANCING_COLOR\nvColor=mix(color,color*instanceColor.xyz,pt);\n#else\nvColor=color;\n#endif');
    if (posed) s.vertexShader = s.vertexShader.replace('#include <beginnormal_vertex>', 'vec4 cp=pose(0.);vec3 objectNormal=turnY(normal,cp.w);').replace('#include <begin_vertex>', 'vec3 transformed=turnY(position,cp.w)+cp.xyz;');
  };
  m.customProgramCacheKey = () => 'paint' + (posed ? 1 : 0); return m;
}
const posedDepth = () => { const m = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking }); m.onBeforeCompile = s => { s.uniforms.tPose = { value: Pose.tex }; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + Pose.glsl).replace('#include <begin_vertex>', 'vec4 cp=pose(0.);vec3 transformed=turnY(position,cp.w)+cp.xyz;'); }; m.customProgramCacheKey = () => 'posed'; return m; };
function carGeo(suv, far) {
  const key = (suv ? 1 : 0) + (far ? 2 : 0); if (carGeo.c && carGeo.c[key]) return carGeo.c[key];
  const b = new Batch(), pt = [], up = suv ? .13 : 0, lerp = (a, c, t) => a + (c - a) * t, prof = (P, z) => { for (let i = 1; i < P.length; i++) if (z <= P[i][0]) { const t = (z - P[i - 1][0]) / (P[i][0] - P[i - 1][0]); return lerp(P[i - 1][1], P[i][1], t); } return P[P.length - 1][1]; };
  // 앞에서 잰 거리 → 높이
  const deck = suv ? [[0, .74], [.1, .88], [.5, 1.0], [1.2, 1.08], [4.3, 1.14], [4.5, 1.1], [4.56, .8]] : [[0, .62], [.1, .74], [.5, .86], [1.2, .95], [3.8, 1.02], [4.35, 1.03], [4.5, .96], [4.56, .74]];
  const roof = suv ? [[0, 0], [1.12, 0], [1.13, 1.06], [1.95, 1.58], [2.4, 1.68], [3.4, 1.68], [4.02, 1.6], [4.44, 1.14], [4.45, 0], [5, 0]] : [[0, 0], [1.2, 0], [1.21, .95], [2.02, 1.39], [2.45, 1.46], [2.95, 1.45], [3.35, 1.36], [4.0, 1.03], [4.01, 0], [5, 0]];
  const wide = [[0, .7], [.06, .8], [.25, .875], [.7, .905], [3.8, .905], [4.3, .87], [4.5, .8], [4.56, .7]], low = [[0, .3], [.2, .22], [4.3, .22], [4.56, .34]];
  const Z = far ? [0, .1, .6, 1.2, 2.02, 2.95, suv ? 4.02 : 3.35, suv ? 4.44 : 4.0, 4.56] : [0, .04, .1, .25, .5, .85, 1.2, 1.45, 1.75, 2.02, 2.25, 2.45, 2.56, 2.64, 2.95, 3.15, 3.35, 3.6, ...(suv ? [3.8, 4.02, 4.2, 4.44] : [3.8, 4.0, 4.2, 4.35]), 4.5, 4.56];
  const ring = z => { const w = prof(wide, z), d = prof(deck, z), r = prof(roof, z), k = r > d ? Math.min(1, (r - d) / .4) : 0, y0 = prof(low, z), top = Math.max(d + .035 * (z < .1 ? 0 : 1), r), cb = w * lerp(.9, .895, k), rt = w * lerp(.72, .7, k), sh = d - .03; return [[w * .9, y0], [w * .985, y0 + .13], [w, lerp(y0, sh, .55)], [w * .992, lerp(y0, sh, .82)], [w * .95, sh], [cb, d + .008], [lerp(cb, rt, .86), lerp(d + .01, top, .87)], [rt * .84, lerp(d + .02, top, .985)], [0, top]].map(p => [p[0], p[1], -z, k]); };
  let G = Z.map(ring); if (far) G = G.map(r => [0, 2, 4, 5, 6, 8].map(i => r[i])); const M = G[0].length, idx = far ? [0, 2, 4, 5, 6, 8] : [0, 1, 2, 3, 4, 5, 6, 7, 8], sub = (a, c) => [a[0] - c[0], a[1] - c[1], a[2] - c[2]];
  const N = G.map((r, i) => r.map((p, j) => { const u = sub(G[Math.max(0, i - 1)][j], G[Math.min(G.length - 1, i + 1)][j]), v = sub(r[Math.min(M - 1, j + 1)], r[Math.max(0, j - 1)]), n = [v[1] * u[2] - v[2] * u[1], v[2] * u[0] - v[0] * u[2], v[0] * u[1] - v[1] * u[0]]; if (j === M - 1) n[0] = 0; const l = Math.hypot(...n) || 1; return n.map(q => q / l); }));
  const GL = col('#0f161b'), WH = col('#ffffff'), BK = col('#15181a');
  for (let i = 0; i < G.length - 1; i++) for (let j = 0; j < M - 1; j++) {
    const a = G[i][j], c = G[i + 1][j], cab = a[3] > .02 && c[3] > .02 || (a[3] > .3 || c[3] > .3), band = idx[j], slope = Math.abs(G[i][M - 1][1] - G[i + 1][M - 1][1]) / (Z[i + 1] - Z[i]), pillar = Z[i] === 2.56 || (suv && Z[i] === 3.35), scr = slope > .33;
    let k = 1; if (cab && band === 5) k = pillar ? 2 : a[3] < .25 && c[3] < .6 ? 1 : 0; if (cab && band >= 6 && scr) k = 0;
    const C = k === 1 ? WH : k ? BK : GL, Q = [[i, j], [i, j + 1], [i + 1, j + 1], [i, j], [i + 1, j + 1], [i + 1, j]];
    for (const s of [1, -1]) for (const [x, y] of s < 0 ? Q : [Q[2], Q[1], Q[0], Q[5], Q[4], Q[3]]) { const p = G[x][y], n = N[x][y]; b.p.push(p[0] * s, p[1], p[2]); b.n.push(n[0] * s, n[1], n[2]); b.c.push(C.r, C.g, C.b); b.u.push(0, 0); pt.push(k === 1 ? 1 : 0); }
  }
  for (const [e, s] of [[0, 1], [G.length - 1, -1]]) { const r = G[e], z = r[0][2], y0 = r[0][1]; for (let j = 0; j < M - 1; j++) for (const q of [1, -1]) { const t = [[0, y0, z], [r[j][0] * q, r[j][1], z], [r[j + 1][0] * q, r[j + 1][1], z]]; if (q * s < 0) t.reverse(); for (const p of t) { b.p.push(...p); b.n.push(0, 0, s); b.c.push(1, 1, 1); b.u.push(0, 0); pt.push(1); } } }
  const wAt = (z, y) => { const r = ring(z); for (let j = 1; j < 6; j++) if (y <= r[j][1] || j === 5) { const t = Math.max(0, Math.min(1, (y - r[j - 1][1]) / (r[j][1] - r[j - 1][1] || 1))); return lerp(r[j - 1][0], r[j][0], t); } };
  const skin = (zs, y0, y1, xi, c, e = .006) => { for (const s of [1, -1]) { const P = zs.map(z => [wAt(z, (y0 + y1) / 2) + e, -z]), f0 = zs[0] < 1; P.unshift([xi, f0 ? -zs[0] + e : -zs[0] - e]); if (P[1]) P[1][1] = P[0][1]; for (let i = 0; i < P.length - 1; i++) { const [a, z0] = P[i], [b1, z1] = P[i + 1], q = [[a * s, y0, z0], [b1 * s, y0, z1], [b1 * s, y1, z1], [a * s, y0, z0], [b1 * s, y1, z1], [a * s, y1, z0]]; if ((s > 0) !== f0) q.reverse(); const C = col(c), nx = Math.abs(z1 - z0), nz = Math.abs(b1 - a), l = Math.hypot(nx, nz) || 1; for (const p of q) { b.p.push(...p); b.n.push(s * nx / l, 0, (f0 ? 1 : -1) * nz / l); b.c.push(C.r, C.g, C.b); b.u.push(0, 0); pt.push(0); } } } };
  const H = up * .9, seg = far ? 8 : 18;
  for (const z of [-.92, -3.62]) for (const s of [-1, 1]) { const cy = (r, w, x, c, n = seg) => { const g = new T.CylinderBufferGeometry(r, r, w, n); g.rotateZ(Math.PI / 2); b.add(g, c, M4(s * x, .34, z)); }; if (!far) cy(.385, .1, .858, '#0b0c0d'); cy(.33, .2, .811, '#191b1c'); const cap = (r, x, c, n) => { const g = new T.CircleBufferGeometry(r, n); g.rotateY(s * Math.PI / 2); b.add(g, c, M4(s * x, .34, z)); }; if (far) cy(.225, .2, .816, '#a7adb1', 6); else { // 가까운 바퀴도 타이어 속에 묻힌 면은 만들지 않는다
      cap(.225, .916, '#a7adb1', 12); cap(.06, .92, '#3b3f42', 8); for (let i = 0; i < 5; i++) { const m = M4(s * .919, .34, z); m.multiply(new T.Matrix4().makeRotationX(i * Math.PI * .4)); const q = [[0, .07, -.028], [0, .2, -.028], [0, .2, .028], [0, .07, .028]].map(p => new T.Vector3(...p).applyMatrix4(m).toArray()); if (s < 0) q.reverse(); b.quad(...q, [s, 0, 0], '#6d7478'); } } }
  for (const s of [-1, 1]) {
    const f = (a, c, y, h, z0, z1, k) => b.box(Math.min(s * a, s * c), y, z0, Math.max(s * a, s * c), y + h, z1, k);
    
    if (!far) {  f(.88, 1.02, .98 + up, .12, -1.62, -1.46, '#23282b'); f(.905, .912, .84 + up, .025, -2.5, -2.3, '#7f878b'); f(.905, .912, .84 + up, .025, -3.4, -3.2, '#7f878b'); f(.907, .911, .34, .62 + up, -2.578, -2.57, '#1a1d1f'); f(.907, .911, .4, .54 + up, -1.5, -1.492, '#1a1d1f'); f(.86, .9, .2, .1, -3.2, -1.35, '#1d2022'); }
  }
  skin([0, .1, .3], .5 + H, .6 + H, .4, '#dfe6e8'); skin([4.56, 4.5, 4.3], .72 + up, .84 + up, .42, '#a5160f'); if (!far) { skin([0, .1, .2], .53 + H, .575 + H, .46, '#ffffff', .012); skin([0, .08], .33, .4, .5, '#1d2225'); }
  b.box(-.4, .5 + H, -.1, .4, .62 + H, .006, '#121517'); b.box(-.62, .3, -.12, .62, .4, .004, '#1a1d1f'); if (!far) { b.box(-.26, .42 + H * .3, 0, .26, .52 + H * .3, .014, '#e9ebe8'); b.box(-.26, .6 + up, -4.585, .26, .71 + up, -4.55, '#e9ebe8'); b.box(-.7, .24, -4.575, .7, .36, -4.5, '#1d2022'); }
  while (pt.length < b.p.length / 3) pt.push(0);
  const g = b.geometry(); g.setAttribute('pt', new T.Float32BufferAttribute(pt, 1)); g.deleteAttribute('uv'); return (carGeo.c = carGeo.c || {})[key] = weld(g);
}
/* ---------- 차선과 주행 ---------- */
const carSkins = () => { if (carSkins.m) return carSkins.m; const m = carSkins.m = { mat: paintable(carMat().clone(), 1), dep: posedDepth() }; ghost(m.mat, { cast: 1, dep: m.dep }); return m; };
// 차마다 가진 칸을 처음부터 똑같이 맞춰 둔다. 나중에 칸이 늘면 브라우저가 계산을 다시 준비하느라 느려진다
const vehicle = o => Object.assign({ s: .5, v: .5, L: 4.5, bus: false, suv: false, lane: null, g: null, i: 0, id: 0, x: .5, z: .5, dx: .5, dz: .5, ka: 0, kb: 0, dwell: 0, door: 0, served: -1, at: null, hold: false }, o);
const Traffic = {
  lanes: [], buses: [], obstacles: [],
  init(scene) {
    const add = (pts, stops, o = {}) => { const p = new Path(pts), L = { path: p, veh: [], v0: o.v0 || rnd(11.5, 13), stations: o.stations || [], on: true, id: o.id, bus: !!o.bus, side: o.side }; L.stops = stops.map(([x, z, node, mv]) => ({ s: p.near(x, z).s, node, mv })); L.stops.forEach((q, i) => { const [x, z] = stops[i]; const a = p.at(q.s), b = p.at(q.s + .1); q.s += (x - a.x) * (b.x - a.x) * 10 + (z - a.z) * (b.z - a.z) * 10; }); this.lanes.push(L); return L; };
    for (const d of [1, -1]) { // d=1 남향(서쪽), d=-1 북향(동쪽)
      const X = -d, [n1, n2] = d > 0 ? ['N', 'S'] : ['S', 'N'], mz = d > 0 ? -433 : -417;
      const mid = x => [x, mz, 'M', 'nsT'], st = (x, n, mv) => [x, NODES[n] - d * 25.6, n, mv];
      LANES.slice(1).forEach(x => add([[X * x, -d * 620], [X * x, d * 620]], [mid(X * x), st(X * x, 'N', 'nsT'), st(X * x, 'S', 'nsT')]));
      const lx = X * LANES[0], bez = (p, n = 14) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n, u = 1 - t, w = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t]; return [0, 1].map(k => w.reduce((q, f, j) => q + f * p[j][k], 0)); });
      // 마주 오는 좌회전 차와 겹치지 않도록 교차로 안쪽을 비켜 돈다
      const exit = d > 0 ? 425 : -425, tl = n => { const z = NODES[n]; return bez([[lx, z - d * 14], [lx, z - d * 6], [d * 2, z + d * 1.7], [d * 14, z + d * 1.7]]); };
      add([[lx, -d * 620], ...tl(n1), [exit, NODES[n1] + d * 1.7]], [...(n1 === 'N' ? [mid(lx)] : []), st(lx, n1, 'nsL')], { id: 'L' });
      // 교차도로에서 좌회전해 들어온 차: 다음 네거리에서 좌회전 / 북쪽(남쪽) 끝으로
      const into = n => { const z = NODES[n], e = z - d * 1.7; return [[exit, e], ...bez([[d * 14, e], [d * 5, e], [lx, z + d * 4], [lx, z + d * 14]])]; };
      const ewStop = n => [d > 0 ? 31.6 : -31.6, NODES[n] - d * 1.7, n, 'ewL'];
      add([...into(n1), ...tl(n2), [exit, NODES[n2] + d * 1.7]], [ewStop(n1), st(lx, n2, 'nsL')], { id: d < 0 ? 'NB1' : 'SB1' });
      add([...into(n2), [lx, d * 620]], [ewStop(n2), ...(n2 === 'N' ? [mid(lx)] : [])], { id: 'O' });
      // 버스
      this[d > 0 ? 'busSB' : 'busNB'] = add(busLane(d), [[X * BUSX, mz + (d > 0 ? .5 : -.5), 'M', 'brtT'], [X * BUSX, NODES.N - d * 25.4, 'N', 'brtT'], [X * BUSX, NODES.S - d * 25.4, 'S', 'brtT']], { bus: 1, v0: 13.2, stations: STATIONS.filter(s => s.dir === d).map(s => ({ st: s, fronts: s.fronts.map(z => 620 + d * z).sort((a, b) => b - a) })).sort((a, b) => a.fronts[0] - b.fronts[0]) });
    }
    for (const n of ['N', 'S']) for (const d of [1, -1]) for (const o of [5.05, 8.35, 11.65]) add([[-d * 425, NODES[n] + d * o], [d * 425, NODES[n] + d * o]], [[-d * 31.6, NODES[n] + d * o, n, 'ewT']], { side: 1 });
    // 차 채우기
    const cars = []; const paint = ['#aeb9c4', '#8d9aa8', '#c9d0d6', '#e9ecee', '#5e6872', '#30363c', '#e9ecee', '#7f8fa3', '#454c55', '#7a2f33'];
    for (const L of this.lanes) {
      if (L.bus) { for (let i = 0; i < 5; i++) { const g = makeBus(); const v = vehicle({ s: 1080 - i * 235 + (L === this.busSB ? 40 : 0), v: 8, L: 11, bus: true, g, lane: L }); L.veh.push(v); this.buses.push(v); } continue; }
      const gap = L.side ? 112 : L.id ? 78 : 66; for (let s = L.path.len - 8; s > 10; s -= rnd(gap * .5, gap * 1.5)) { if (L.stops.some(q => s - 5 < q.s + 28 && s > q.s)) continue; const v = vehicle({ s, v: 8, suv: rnd() < .45, lane: L }); L.veh.push(v); cars.push(v); }
    }
    this.cars = cars; const c = new T.Color(), { mat, dep } = carSkins();
    cars.forEach((v, i) => { v.i = i; v.id = Pose.slot(); c.set(pick(paint)).convertSRGBToLinear(); Pose.set(v.id, 2, c.r, c.g, c.b, 1); });
    this.sw = [0, 1].map(k => [0, 1, 1].map((q, i) => { const m = swarm(carGeo(k, q), mat, dep, cars.length); m.receiveShadow = !q; m.castShadow = i < 2; scene.add(m); return m; }));
    // 자연스러운 상태에서 시작하려고 미리 2분을 달려 둔다. 일꾼이 있으면 맡기고, 끝난 자리만 돌려받는다
    const lanes = this.lanes.map(L => ({ path: { len: L.path.len }, on: true, v0: L.v0, stops: L.stops, stations: L.stations.map((q, st) => ({ st, fronts: q.fronts })), veh: L.veh.map(({ s, v, L, bus, dwell, served, door, i }, n) => ({ s, v, L, bus, dwell, served, door, i, n })) }));
    this.going = Mill.flow({ lanes, t: Signal.t, off: Signal.off }).then(r => { Signal.t = r.t; r.lanes.forEach((q, k) => { const L = this.lanes[k], V = L.veh; L.veh = q.veh.map(({ n, s, v, dwell, served, door, at }) => { const o = Object.assign(V[n], { s, v }); if (o.bus) Object.assign(o, { dwell, served, door, at: at && { st: L.stations[at.st].st, bay: at.bay } }); return o; }); }); });
  },
  step(dt) { Flow.step(this.lanes, this.obstacles, dt); },
  A: { x: 0, z: 0, k: 0 }, B: { x: 0, z: 0, k: 0 },
  pose(v, L) { const a = L.path.at(v.s, v.ka, this.A), b = L.path.at(v.s - v.L * .8, v.kb, this.B); v.ka = a.k; v.kb = b.k; const dx = a.x - b.x, dz = a.z - b.z, k = Math.sqrt(dx * dx + dz * dz) || 1; v.x = a.x; v.z = a.z; v.dx = dx / k; v.dz = dz / k; },
  m: new T.Matrix4(), q: new T.Quaternion(), e: new T.Euler(), sc: new T.Vector3(), one: new T.Vector3(1, 1, 1), zero: new T.Vector3(0, 0, 0), pv: new T.Vector3(),
  pack: 0, turn: -1,
  draw(dt = .016) {
    const C = cam.position, high = Eye.high, re = (this.pack -= dt) <= 0 || this.turn !== Eye.turn, S = [[[], [], []], [[], [], []]], O = sun.target.position, sr = sun.shadow.camera.right * 1.5 + 8; if (re) { this.pack = .15; this.turn = Eye.turn; } const R0 = LOW ? 28 : 55, R1 = LOW ? 280 : 460;
    for (const L of this.lanes) for (const v of L.veh) {
      this.pose(v, L); const hide = !L.on || v.s < 0 || v.s > L.path.len + 2, dx = v.x - C.x, dz = v.z - C.z, d = Math.sqrt(dx * dx + dz * dz);
      if (v.bus) { v.g.position.set(v.x, 0, v.z); v.g.rotation.y = Math.atan2(v.dx, v.dz); v.g.userData.setDoor(v.door); v.g.visible = !hide && d < 620 && !Eye.out(dx, dz, 26); }
      else { Pose.set(v.id, 0, v.x, hide ? -50 : 0, v.z, Math.atan2(v.dx, v.dz)); if (re && !hide && d < R1 && !Eye.out(dx, dz, 14)) S[v.suv ? 1 : 0][(high ? Math.max(d, C.y) : d) < R0 ? 0 : Math.hypot(v.x - O.x, v.z - O.z) < sr ? 1 : 2].push(v.id); }
    }
    if (re) S.forEach((q, k) => q.forEach((l, i) => this.sw[k][i].userData.fill(l)));
  },
  lane(id) { return this.lanes.find(l => l.id === id); },
  // 앞을 막는 차까지의 거리 (직접 운전할 때)
  ahead(x, z, dx, dz, w = 1.7) { let best = { gap: 999, v: 0 }; for (const L of this.lanes) if (L.on) for (const v of L.veh) { const mx = v.x - v.dx * v.L / 2 - x, mz = v.z - v.dz * v.L / 2 - z, f = mx * dx + mz * dz, l = Math.abs(mx * dz - mz * dx); if (f > 0 && l < w && f - v.L / 2 < best.gap) best = { gap: f - v.L / 2, v: v.v * (v.dx * dx + v.dz * dz) }; } return best; },
  // 네모 두 개가 겹치는지: [앞 가운데 x, z, 진행 방향 dx, dz, 길이, 너비]
  hit(a, b) {
    const X = b[0] - b[2] * b[4] / 2 - a[0] + a[2] * a[4] / 2, Z = b[1] - b[3] * b[4] / 2 - a[1] + a[3] * a[4] / 2;
    for (let i = 0; i < 4; i++) { const q = i < 2 ? a : b, x = i & 1 ? -q[3] : q[2], z = i & 1 ? q[2] : q[3]; if (Math.abs(X * x + Z * z) > (Math.abs(a[2] * x + a[3] * z) * a[4] + Math.abs(a[2] * z - a[3] * x) * a[5] + Math.abs(b[2] * x + b[3] * z) * b[4] + Math.abs(b[2] * z - b[3] * x) * b[5]) / 2) return false; }
    return true;
  },
  box(v) { return [v.x, v.z, v.dx, v.dz, v.L, v.bus ? 2.55 : 1.85]; },
  // 이 네모에 다른 차가 있는지. t를 주면 옆에서 오는 차가 t초 뒤에 지나갈 자리까지 본다
  near(x, z, d) { const l = []; for (const L of this.lanes) if (L.on) for (const v of L.veh) if (Math.abs(v.x - x) + Math.abs(v.z - z) < d) l.push(v); return l; }, // 둘레의 차만 추려 at 에 넘기면 여러 번 물을 때 빠르다
  at(b, t, by) { for (const v of by || this.near(b[0], b[1], 34)) if (Math.abs(v.x - b[0]) + Math.abs(v.z - b[1]) < 34 && this.hit(b, t && Math.abs(v.dx * b[2] + v.dz * b[3]) < .94 ? (e => [v.x + v.dx * e, v.z + v.dz * e, v.dx, v.dz, v.L + e, 1.85])(v.v * t) : this.box(v))) return v; return null; },
  // 네거리에서 서로 막혀 꼼짝 못 할 때: 앞을 가로막고 선 차를 그 차로의 맨 뒤(보이지 않는 곳)로 돌려보낸다
  clear(x, z, dx, dz) { for (const L of this.lanes) if (L.on && !L.bus) for (const v of [...L.veh]) { const X = v.x - v.dx * v.L / 2 - x, Z = v.z - v.dz * v.L / 2 - z, f = X * dx + Z * dz, l = Math.abs(X * dz - Z * dx); if (f < -2 || f > 14 || l > 6 || v.v > .1 || v.dx * dx + v.dz * dz > .94) continue; const V = L.veh; V.splice(V.indexOf(v), 1); const e = V[V.length - 1]; v.s = e ? Math.min(0, e.s - e.L - 12) : 0; v.v = 6; V.push(v); } },
  busy(x, z0, z1) { return this.lanes.some(L => L.on && L.veh.some(v => Math.abs(v.x - x) < 1.4 && v.z > z0 - 6 && v.z < z1 + 6)); },
};

