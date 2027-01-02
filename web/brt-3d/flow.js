/* 신호와 차의 흐름: 신호 순서, 차선별 주행, 버스 정차. 계산만 하므로 화면과 일꾼(mill.js)이 같이 쓴다 */
'use strict';
/* 신호 순서 (순서와 시간은 체험용 가정)
   직진 → 좌회전·유턴 → 버스 전용 우회전 → 교차도로 직진 → 교차도로 좌회전 */
const PHASES = [
  { mv: ['nsT', 'brtT', 'pedEW'], g: 18, name: '기린대로 직진' },
  { mv: ['nsL'], g: 9, name: '좌회전·유턴' },
  { mv: ['brtR'], g: 8, name: '버스 전용 우회전' },
  { mv: ['ewT', 'pedNS'], g: 17, name: '교차도로 직진 · 보행자 횡단' },
  { mv: ['ewL'], g: 7, name: '교차도로 좌회전' },
];
const YEL = 3, RED = 1, CYCLE = PHASES.reduce((s, p) => s + p.g + YEL + RED, 0);
const HELD = new Set(['ewT', 'ewL', 'nsL', 'ewR']);
const Signal = {
  t: 0, off: { N: 0, S: 41, M: 0 },
  phase(node) { let u = (((this.t + this.off[node]) % CYCLE) + CYCLE) % CYCLE; for (let i = 0; i < PHASES.length; i++) { const L = PHASES[i].g + YEL + RED; if (u < L) return { i, u, L }; u -= L; } return { i: 0, u: 0, L: 22 }; },
  // 색과 남은 시간. 한 화면 안에서 같은 신호를 여러 번 물어도 한 번만 계산한다
  memo: new Map(), mt: -1,
  get(node, mv) { if (this.mt !== this.t) { this.mt = this.t; this.memo.clear(); } const k = node + mv; let s = this.memo.get(k); if (!s) this.memo.set(k, s = this.ask(node, mv)); return s; },
  ask(node, mv) {
    if (node === 'M') { const p = this.get('N', 'pedNS'); if (mv === 'pedNS') return p; const q = this.phase('N'); const left = this.until('N', 'pedNS'); if (q.i === 3) return { c: 'r', left: q.L - q.u }; return left <= YEL + RED ? { c: left > RED ? 'y' : 'r', left } : { c: 'g', left: left - YEL - RED }; }
    const { i, u } = this.phase(node), P = PHASES[i];
    if (P.mv.includes(mv)) { const g = mv === 'pedNS' || mv === 'pedEW' ? P.g - 1 : P.g; if (u < g) return { c: 'g', left: g - u }; if (u < P.g + YEL && mv[0] !== 'p') return { c: 'y', left: P.g + YEL - u }; }
    return { c: 'r', left: this.until(node, mv) };
  },
  until(node, mv) { const { i, u, L } = this.phase(node); let s = L - u; for (let k = 1; k <= PHASES.length; k++) { const P = PHASES[(i + k) % PHASES.length]; if (P.mv.includes(mv)) return s; s += P.g + YEL + RED; } return s; },
  // 원하는 신호가 sec 초 뒤 켜지도록 시각을 맞춘다 (체험 시작 때만)
  align(node, mv, sec) { let s = 0; for (const P of PHASES) { if (P.mv.includes(mv)) break; s += P.g + YEL + RED; } this.off[node] = s - sec - this.t; this.mt = -1; },
};

/* ---------- 달리기 ---------- */
const none = [];
// 앞이 gap 만큼 남았을 때 낼 수 있는 빠르기. u: 앞에 있는 것의 빠르기
const brake = (vt, gap, u) => { if (gap <= 0) return Math.min(vt, 0); const q = u * u + 4.6 * gap; return q > vt * vt * 1.000001 ? vt : Math.min(vt, Math.sqrt(q)); };
const Flow = {
  step(lanes, obstacles, dt) {
    // 내 버스가 네거리 안에 있으면 옆길과 좌회전 차는 초록불이어도 다 빠져나갈 때까지 기다린다. 서로 앞을 막고 멈추지 않게 한다
    const held = {}; for (const o of obstacles) if (o.back > 6) for (const n of ['N', 'S']) { const f = o.z - NODES[n], b = f - (o.dz || 0) * o.back; if (Math.abs(o.x) < 30 && Math.min(f, b) < 15 && Math.max(f, b) > -15) held[n] = 1; }
    const now = new Map(), sig = q => { const k = q.key || (q.key = q.node + q.mv); let s = now.get(k); if (!s) now.set(k, s = held[q.node] && HELD.has(q.mv) ? { c: 'r' } : Signal.get(q.node, q.mv)); return s; }; // 같은 신호는 한 번만 묻는다
    for (const L of lanes) {
      const V = L.veh, len = L.path.len; if (!L.on) continue;
      const ob = !obstacles.length ? none : obstacles.map(o => { if (!L.bb) { L.bb = [1e9, 1e9, -1e9, -1e9]; for (let s = 0; s <= len; s += 2) { const q = L.path.at(s); L.bb = [Math.min(L.bb[0], q.x), Math.min(L.bb[1], q.z), Math.max(L.bb[2], q.x), Math.max(L.bb[3], q.z)]; } } const m = o.w + o.back; if (o.x < L.bb[0] - m || o.x > L.bb[2] + m || o.z < L.bb[1] - m || o.z > L.bb[3] + m) return null; // 앞을 가로질러 가는 차는 빨리 지나가도 선 차로 보고 기다린다. 차의 앞, 가운데, 뒤를 모두 보고 가장 먼저 닿는 곳에서 멈춘다
        let s = 1e9; for (let k = 0, n = o.back ? Math.ceil(o.back / 2.5) : 0; k <= n; k++) { const t = n ? o.back * k / n : 0, q = L.path.near(o.x - (o.dx || 0) * t, o.z - (o.dz || 0) * t); if (q.d < o.w && q.s < s) s = q.s; } if (s === 1e9) return null; if (!o.v || o.dx === undefined) return { s, v: o.v || 0 }; const a = L.path.at(s - 1), b = L.path.at(s + 1), l = Math.sqrt((b.x - a.x) ** 2 + (b.z - a.z) ** 2) || 1; return { s, v: o.v * Math.max(0, (o.dx * (b.x - a.x) + o.dz * (b.z - a.z)) / l) }; }).filter(Boolean);
      const st = L.stops, S = st.map(sig), M = st.length;
      for (let i = 0; i < V.length; i++) {
        const v = V[i]; let vt = L.v0 * (v.bus ? 1 : .92 + .16 * ((v.i || 0) % 7) / 7);
        const a = V[i - 1]; if (a) vt = brake(vt, a.s - a.L - 2 - v.s, a.v);
        if (ob.length) for (const o of ob) if (o.s > v.s - .5 && o.s - v.s < 60) vt = brake(vt, o.s - 2.2 - v.s, o.v);
        for (let k = 0; k < M; k++) { const g = st[k].s - v.s; if (g > -.6 && (S[k].c === 'r' || (S[k].c === 'y' && g > v.v * v.v / 8))) vt = brake(vt, Math.max(0, g), 0); }
        if (v.bus) {
          if (v.dwell > 0) { v.dwell -= dt; if (v.hold) v.dwell = Math.max(v.dwell, 2); vt = 0; v.door = Math.min(1, v.door + dt * .9); if (v.dwell < 1.3) v.door = Math.max(0, v.dwell / 1.3); if (v.dwell <= 0) { v.door = 0; v.at = null; } }
          else for (let k = 0; k < L.stations.length; k++) {
            const q = L.stations[k]; if (v.served >= k || v.s > q.fronts[0] + 2) continue; const g = q.fronts[0] - v.s; if (g < 120) vt = brake(vt, g, 0);
            if (v.v < .25) q.fronts.forEach((f, b) => { if (v.dwell <= 0 && Math.abs(f - v.s) < 1.8) { v.dwell = 9; v.served = k; v.at = { st: q.st, bay: b }; v.v = 0; } });
          }
        }
        v.v += Math.max(-7 * dt, Math.min(1.7 * dt, vt - v.v)); if (v.v < .02) v.v = 0; if (v.dwell > 0) v.v = 0; v.s += v.v * dt;
      }
      const f = V[0]; if (f && f.s > len + 4) { const last = V[V.length - 1]; if (V.length < 2 || last.s - last.L > 14) { V.shift(); f.s = 0; f.served = -1; V.push(f); } else { f.s = len + 5; f.v = 0; } }
    }
  },
  // 처음 2분: 체험을 열기 전에 차들이 자연스럽게 퍼지고 신호 앞에 서게 한다
  warm(j) { Signal.t = j.t; Signal.off = j.off; Signal.mt = -1; for (let i = 0; i < 400; i++) { Signal.t += .3; this.step(j.lanes, none, .3); } return { t: Signal.t, lanes: j.lanes.map(({ veh }) => ({ veh })) }; },
};
