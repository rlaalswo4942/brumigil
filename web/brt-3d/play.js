/* 체험: 화면, 카메라, 걷기, 버스 타기, 운전 */
'use strict';
const $ = id => document.getElementById(id), show = (id, v) => { const e = $(id); if (e.hidden === !!v) e.hidden = !v; };
// 글자가 그대로면 다시 쓰지 않는다. 같은 글자라도 다시 쓰면 브라우저가 화면 배치를 다시 계산한다
const write = (id, t) => { const e = $(id); t = String(t); if (e.textContent !== t) e.textContent = t; };
const TAU = Math.PI * 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), touch = matchMedia('(pointer:coarse)').matches, phone = matchMedia('(max-width:760px),(max-height:500px)'), calm = matchMedia('(prefers-reduced-motion:reduce)').matches;

let R, scene, cam, sun, hemi, sky, city, beacon, myBus, myCar;
const G = { mode: 'menu', time: 'dusk', t: 0, run: null, pause: false };
const orb = { x: 5.9, z: -325.5, y: 0, az: -.2185, el: .66, d: 128, h: 0 }, want = { ...orb };
const AERIAL = { n: { x: 5.9, z: -325.5, az: -.2185, el: .66, d: 128, fov: 57, h: 0 }, s: { x: 8, z: 319, az: .207, el: .601, d: 177, fov: 54, h: 0 } };
const me = { x: -24.5, z: -345, y: .15, yaw: 0, pitch: 0, push: 0, safe: [-24.5, -345], vx: 0, vz: 0, turn: null, foot: 0, bob: 0, qy: 0, qp: 0 }, look = { yaw: 0, pitch: 0, qy: 0, qp: 0 };
// 내 눈 자리(차 안 좌표): 카메라가 여기 놓이고, 브루미가 여기를 바라본다
const EYE = { ride: [-.08, 1.98, -3.5], open: [-3.4, 1.95, -11.4], bus: [.63, 1.84, -1.86], car: [.36, 1.27, -2.16] };
const key = {}, stick = { x: 0, y: 0 }, pedal = { go: 0, br: 0 };

/* ---------- 시간대 ---------- */
const TIMES = {
  day: { top: '#4a80b5', mid: '#9bbdd6', low: '#dbe4e8', fog: '#c3d1d9', sun: '#fff3df', si: 2.15, sky: '#c6d6e6', gr: '#8d8676', hi: .85, dir: [-.5, .72, -.42], win: 0, lamp: 0, exp: .92, near: 170, far: 1050, glow: .35, cov: .47, ca: .92, cl: '#ffffff', cd: '#a9b6c2', env: '#6f6e68', sil: '#8d9294', ei: .9 },
  dusk: { top: '#5f82a8', mid: '#c3bcb0', low: '#f0d6ab', fog: '#d9c9ae', sun: '#ffd09a', si: 2.3, sky: '#c4c9d6', gr: '#94836a', hi: .78, dir: [-.66, .25, -.62], win: .22, lamp: .35, exp: .95, near: 140, far: 980, glow: .6, cov: .52, ca: .85, cl: '#ffe6c2', cd: '#a7979a', env: '#6d6353', sil: '#8a7d70', ei: .85 },
  night: { top: '#070d1b', mid: '#14223a', low: '#36405a', fog: '#1a2438', sun: '#9db6e6', si: .5, sky: '#5a709c', gr: '#59503f', hi: .8, dir: [.4, .8, .3], win: 1, lamp: 1, exp: 1.12, near: 120, far: 900, glow: .1, cov: .54, ca: .7, cl: '#2e3a52', cd: '#121a2b', env: '#2a2824', sil: '#3a3a40', ei: .8 },
};
function setTime(k) {
  if (!ART['sky_' + k]) { loadPic('sky_' + k).then(() => setTime(k)); return; }
  G.time = k; const p = TIMES[k], S = makeSky(k, p, R);
  sky.material.map = S.map; sky.material.needsUpdate = true; if (!LOW) scene.environment = S.env; else city.facades.all.envMap = S.env;
  scene.fog.color.set(p.fog).convertSRGBToLinear(); scene.fog.near = p.near; scene.fog.far = p.far; sun.color.set(p.sun).convertSRGBToLinear(); sun.intensity = p.si; hemi.color.set(p.sky).convertSRGBToLinear(); hemi.groundColor.set(p.gr).convertSRGBToLinear(); hemi.intensity = p.hi; R.toneMappingExposure = p.exp;
  sun.userData.dir = new T.Vector3(...p.dir).normalize(); for (const f in city.facades) { city.facades[f].emissiveIntensity = p.win; city.facades[f].envMapIntensity = p.ei; } city.lampPts.material.opacity = p.lamp; city.lampPts.visible = p.lamp > 0; city.glowMat.color.setScalar(.75 + p.lamp * .5); city.poolMat.opacity = k === 'night' ? .34 : 0; city.signMat.emissiveIntensity = k === 'night' ? .72 : k === 'dusk' ? .16 : .04; R.shadowMap.needsUpdate = true;
  Bus.time(k);
  for (const b of ['day', 'dusk', 'night']) $('tm-' + b).setAttribute('aria-pressed', b === k); $('tm-i').setAttribute('d', { day: 'M12 8a4 4 0 1 1 0 8 4 4 0 0 1 0-8ZM12 2.500v2M12 19.500v2M2.500 12h2M19.500 12h2M5.300 5.300l1.400 1.400M17.300 17.300l1.400 1.400M5.300 18.700l1.400-1.400M17.300 6.700l1.400-1.400', dusk: 'M3 18h18M6.500 18a5.500 5.500 0 0 1 11 0M12 5v4M9.500 7L12 9.500 14.500 7M4 11.500l1.500 1.200M20 11.500l-1.500 1.200', night: 'M19.500 14.500A8 8 0 0 1 9.500 4.500a8 8 0 1 0 10 10Z' }[k]);
}

/* ---------- 걷기: 어디가 인도이고 어디가 차도인가 ---------- */
function zone(x, z) {
  const ax = Math.abs(x), W = (y, k = 'walk') => ({ k, y });
  if (ax < HALF && ax > 3.3 && ax < 7.2) { const s = x < 0 ? -1 : 1; for (const [q, a, b, k] of ISLANDS) if (q === s && z >= a && z <= b) { if (k === 'g') return { k: 'wall' }; if (k === 'p') { if (ax > 6.05) return { k: 'wall' }; if (ax < 3.6) return { k: 'road', y: 0 }; const st = STATIONS.find(q => q.side === s && z >= q.z0 && z <= q.z1), d = st.ramp > 0 ? st.z1 - z : z - st.z0, m = Math.abs(z - (st.z0 + st.z1) / 2); return ax > 4.85 && Math.abs(m - 3.4) < .16 || Math.abs(ax - 4.95) < .14 && m > .7 && m < 3.4 ? { k: 'wall' } : W(d < 3 ? .065 + .235 * d / 3 : .3); } return W(.06); } }
  if (ax >= HALF && ax < 21.75 && GREEN.some(([a, b]) => z > a - .2 && z < b + .2)) return { k: 'wall' }; // 화단과 난간
  for (const n of ['N', 'S']) { const dz = Math.abs(z - NODES[n]); if (dz < 14.2) { if (ax >= HALF + .2) return ax > 21.6 && ax < 28.4 ? { k: 'cross', y: 0, n, mv: 'pedEW' } : { k: 'road', y: 0 }; return { k: 'road', y: 0 }; } if (ax < HALF && dz > 15.4 && dz < 22.6) return { k: 'cross', y: 0, n, mv: 'pedNS' }; if (ax >= HALF && dz < 20.4) return ax < 420 && Math.hypot(Math.max(0, 25 - ax), Math.max(0, 19 - dz)) < 5.05 ? W(.15) : ax < 25 ? { k: 'road', y: 0 } : { k: 'wall' }; }
  if (ax < HALF) return Math.abs(z + 425) < 3.6 ? { k: 'cross', y: 0, n: 'M', mv: 'pedNS' } : { k: 'road', y: 0 };
  return ax < 28.4 && Math.abs(z) < 610 ? W(.15) : { k: 'wall' };
}
function walk(dt) {
  let f = (key.w ? 1 : 0) - (key.s ? 1 : 0), r = (key.d ? 1 : 0) - (key.a ? 1 : 0), m = Math.hypot(f, r); if (m > 1) { f /= m; r /= m; }
  { const q = Math.hypot(stick.x, stick.y); if (q > .14) { const g = Math.min(1, (q - .14) / .66) / q; f -= stick.y * g; r += stick.x * g; } m = Math.hypot(f, r); if (m > 1) { f /= m; r /= m; m = 1; } } // 가운데는 살짝 비워 두고, 끝까지 밀지 않아도 제 속도가 난다
  // 새 목표가 생기면 부드럽게 한 번만 그쪽으로 돌아선다. 그 뒤에는 내가 끌거나 '목표 보기'를 누를 때만 돈다
  if (me.turn && goal) {
    const q = me.turn, b = Math.atan2(me.x - goal.x, me.z - goal.z) - me.yaw, a = Math.atan2(Math.sin(b), Math.cos(b)), S = u => u * u * (3 - 2 * u);
    if (ptr.size) { if (q.t) me.turn = null; } // 돌아서는 중에 화면을 끌면 바로 멈추고, 미리 끌고 있었으면 손을 뗄 때까지 기다린다
    else if (!q.t && (Math.hypot(me.x - goal.x, me.z - goal.z) < 1.5 || Math.abs(a) < q.min)) me.turn = null;
    else { if (!q.T) q.T = calm ? .01 : clamp(Math.abs(a) * .75, .5, 1.5); const u = S(q.t); q.t = Math.min(1, q.t + dt / q.T); const k = u < 1 ? (S(q.t) - u) / (1 - u) : 1; me.yaw += a * k; me.pitch += (-.04 - me.pitch) * k; if (q.t === 1) me.turn = null; }
  }
  // 누르면 바로 걷고 떼면 바로 선다. 0.1초쯤만 이어 줘서 툭 끊기지 않는다
  const v = (key.shift ? 6.2 : 4.2) * (f < -.3 ? .8 : 1), sn = Math.sin(me.yaw), cs = Math.cos(me.yaw), k = 1 - Math.exp(-dt * (m > .05 ? 15 : 20)); me.vx += ((-sn * f + cs * r) * v - me.vx) * k; me.vz += ((-cs * f - sn * r) * v - me.vz) * k; const dx = me.vx * dt, dz = me.vz * dt, from = zone(me.x, me.z), ox = me.x, oz = me.z;
  let blocked = null;
  const go = (nx, nz) => {
    const q = zone(nx, nz); if (q.k === 'wall') return false;
    if (Bus.wait && Math.hypot(nx - Bus.wait.x, nz - Bus.wait.z) < Math.min(.95, Math.hypot(me.x - Bus.wait.x, me.z - Bus.wait.z))) return false; // 휠체어 이용 승객을 뚫고 지나가지 않는다
    if (q.k === 'road' && from.k !== 'road') { blocked = 'road'; return false; }
    if (q.k === 'cross' && from.k === 'walk') { const s = Signal.get(q.n, q.mv); if (s.c !== 'g') { blocked = 'red'; return false; } }
    me.x = nx; me.z = nz; return true;
  };
  if (Math.hypot(me.vx, me.vz) > .08) { if (!go(me.x + dx, me.z + dz)) { if (go(me.x + dx, me.z)) me.vz = 0; else if (go(me.x, me.z + dz)) me.vx = 0; else me.vx = me.vz = 0; } }
  me.push = blocked && m > .5 ? me.push + dt : 0;
  if (me.push > .8) { me.push = 0; G.bad++; blocked === 'red' ? warn('빨간불에는 건너지 않아요', '보행 신호가 초록으로 바뀔 때까지 기다려 주세요.') : warn('무단횡단 절대 금지', '다가오는 버스를 타려고 차도로 뛰어들면 큰 사고로 이어질 수 있어요. 횡단보도로 건너세요.'); }
  const now = zone(me.x, me.z); if (now.k === 'walk') me.safe = [me.x, me.z]; me.y += ((now.y || 0) - me.y) * Math.min(1, dt * 9); me.moving = m > .05;
  // 발걸음에 맞춰 눈높이가 1cm 남짓 오르내린다 (움직임을 줄이도록 설정한 기기에서는 끈다)
  const go2 = Math.hypot(me.x - ox, me.z - oz); me.foot = (me.foot + go2 / .78 * Math.PI) % TAU; me.bob += ((calm ? 0 : Math.min(1, go2 / (dt || 1) / 4.2) * .013) - me.bob) * Math.min(1, dt * 10);
}

/* ---------- 안내 ---------- */
let msgT = 0; function say(t, d, ok, sec = 3.4) { $('m-title').textContent = t; $('m-text').textContent = d; $('msg').classList.toggle('ok', !!ok); show('msg', 1); msgT = sec; }
const warn = (t, d) => { Sound.bad(); say(t, d, false, 4.2); if (Brumi.m) { Brumi.chain('Notice'); Brumi.face(6, 1.8); }; };
function task(step, title, tip) { $('top').classList.toggle('look', !(G.run && G.run.kind !== 'in')); $('t-step').textContent = step; $('t-title').textContent = title; $('t-tip').textContent = tip; }
function action(label, fn) { show('act', !!label); if (label) { if ($('act-b').textContent !== label) $('act-b').textContent = label; $('act-b').onclick = fn; } G.actFn = label ? fn : null; }
const fade = fn => { $('fade').classList.add('on'); setTimeout(() => { fn(); $('fade').classList.remove('on'); }, calm ? 0 : 290); };
let goal = null, seen = ''; function setGoal(x, z, text, y = 0) { goal = x === null ? null : { x, z, text, y }; if (!goal) { me.turn = null; seen = ''; } else if (text !== seen) { seen = text; me.turn = G.mode === 'walk' ? { t: 0, min: .2 } : null; } beacon.visible = !!goal; if (goal) beacon.position.set(x, y, z); }

/* 바닥 안내선: 내 앞에서 다음 목표까지 화살표 띠를 깐다. 신호를 기다려야 하면 멈출 자리까지만 빨갛게 깐다 */
const Trail = {
  N: 72, m: null, red: null, on: 0,
  init(scene) {
    const n = this.N + 1, g = new T.BufferGeometry(), ix = []; for (let i = 0; i < this.N; i++) { const a = i * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    for (const [k, w] of [['position', 3], ['uv', 2]]) { const a = new T.BufferAttribute(new Float32Array(n * 2 * w), w); a.setUsage(T.DynamicDrawUsage); g.setAttribute(k, a); } g.setIndex(ix);
    const c = canvas(64, 64, (x, w, h) => { x.fillStyle = 'rgba(255,255,255,.34)'; x.fillRect(4, 0, 56, 64); x.fillStyle = '#fff'; x.fillRect(4, 0, 4, 64); x.fillRect(56, 0, 4, 64); x.beginPath(); for (const p of [[32, 12], [50, 34], [50, 48], [32, 26], [14, 48], [14, 34]]) x.lineTo(...p); x.fill(); }), t = tex(c, 1);
    this.m = new T.Mesh(g, new T.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, fog: false, toneMapped: false, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -12, polygonOffsetUnits: -12 })); this.m.frustumCulled = false; this.m.renderOrder = 4; this.m.visible = false; scene.add(this.m);
    this.yellow = new T.Color('#ffd21f').convertSRGBToLinear(); this.stop = new T.Color('#ff4a3a').convertSRGBToLinear();
  },
  // 보고 있는 쪽에서 시작해 부드럽게 휘어 가는 길. 목표가 옆이나 뒤에 있어도 선이 눈앞에서 시작한다
  bend(to) {
    const p = [[me.x, me.z]]; let x = me.x, z = me.z, a = me.yaw; for (let i = 0; i < 60; i++) { const dx = to[0] - x, dz = to[1] - z; if (Math.hypot(dx, dz) < 2.6) break; const q = Math.atan2(-dx, -dz) - a, d = Math.atan2(Math.sin(q), Math.cos(q)); if (i > 3 && Math.abs(d) < .02) break; a += clamp(d, -.1, .1); x -= Math.sin(a) * .3; z -= Math.cos(a) * .3; p.push([x, z]); } p.push(to); return p;
  },
  // 갈 길: 점 목록과 폭. wait 이면 빨간색
  path() {
    const r = G.run; if (!r || G.pause) return null;
    if (G.mode === 'walk') {
      if (!goal) return null; const n = r.i === 1 ? 'N' : r.i === 5 && r.near ? 'S' : ''; if (!n || r.i !== 1 && r.i !== 5) return { p: this.bend([goal.x, goal.z]), w: .62, from: .9 };
      const here = zone(me.x, me.z).k, s = Signal.get(n, 'pedNS'), c = NODES[n] + 19 * Math.sign(NODES[n]), z = clamp(me.z, c - 2.4, c + 2.4), side = n === 'N' ? -20.6 : -7.4; if (here === 'cross') return { p: this.bend([goal.x, goal.z]), w: .62, from: .9 }; const wait = s.c !== 'g' || s.left < 4, end = [goal.x, (z + goal.z) / 2], p = Math.hypot(side - me.x, z - me.z) > 5 ? [...this.bend([side, z]), end] : this.bend(end); return { p, w: .62, from: .9, wait };
    }
    if (G.mode !== 'drive' || r.open) return null;
    if (r.kind === 'bus') { const e = r.i === 4 ? r.sN + 62 : r.path.near(goal ? goal.x : 0, goal ? goal.z : 0).s, q = r.stops.find(x => x[0] > r.s - .5), wait = q && q[0] - e < 6 && q[0] > r.s && r.i !== 1 && r.i !== 2 && Signal.get(q[1], q[2]).c !== 'g', p = []; for (let d = 0, L = Math.min(58, e - r.s); d <= L; d += 1.5) { const a = r.path.at(r.s + d); p.push([a.x, a.z]); } return p.length > 1 ? { p, w: 1.3, from: 4, wait } : null; }
    const X = [BUSX, POCKET, ...LANES], p = [[r.x, r.pz]];
    if (r.uturn || r.i === 2) { const u = r.uturn || { a: 0, z: r.pz }, wait = !r.uturn && Signal.get('N', 'nsL').c !== 'g'; p.length = 0; for (let k = 0; k <= 14; k++) { const a = u.a + (Math.PI - u.a) * k / 14; p.push([8.6 * Math.cos(a), u.z - 8.6 * Math.sin(a)]); } p.push([-8.6, u.z + 16]); return { p, w: 1.1, from: 3.2, wait }; }
    if (r.dir > 0) return { p: [...p, [r.x, Math.min(goal ? goal.z : r.pz + 40, r.pz + 50)]], w: 1.1, from: 3.2 };
    const x = X[2], L = Math.abs(x - r.x) > .4 ? 20 : 0; if (L) for (let k = 1; k <= 10; k++) { const t = k / 10; p.push([r.x + (x - r.x) * t * t * (3 - 2 * t), r.pz - 5 - L * t]); } p.push([x, Math.max(-264, r.pz - 58)]); return { p, w: 1.1, from: 3.2 };
  },
  step() {
    const q = this.path(), m = this.m; let L = 0, d = null; if (q) { d = [0]; for (let i = 1; i < q.p.length; i++) d.push(L += Math.hypot(q.p[i][0] - q.p[i - 1][0], q.p[i][1] - q.p[i - 1][1])); } m.visible = !!q && L > q.from + .5; if (!m.visible) return;
    const P = m.geometry.attributes.position, U = m.geometry.attributes.uv, N = this.N, w = q.w / 2, a = q.from, st = (L - a) / N, tile = q.w * 1.25, t = calm || q.wait ? 0 : G.t * 1.6 % tile, walk = G.mode === 'walk'; let k = 1;
    const at = s => { while (k < d.length - 1 && d[k] < s) k++; const u = clamp((s - d[k - 1]) / (d[k] - d[k - 1] || 1), 0, 1), A = q.p[k - 1], B = q.p[k]; return [A[0] + (B[0] - A[0]) * u, A[1] + (B[1] - A[1]) * u]; };
    let px = 0, pz = 0, X, Z; for (let i = 0; i <= N; i++) { const s = a + st * i, [x, z] = at(s); if (i < N) { const kk = k, e = at(Math.min(L, s + Math.max(st, .3))); k = kk; const l = Math.hypot(e[0] - x, e[1] - z); if (l > 1e-4) { px = (e[0] - x) / l; pz = (e[1] - z) / l; } } X = -pz * w; Z = px * w; const y = (walk ? zone(x, z).y || 0 : 0) + .035; P.setXYZ(i * 2, x + X, y, z + Z); P.setXYZ(i * 2 + 1, x - X, y, z - Z); const v = -(L - s) / tile - t / tile; U.setXY(i * 2, 1, v); U.setXY(i * 2 + 1, 0, v); }
    P.needsUpdate = U.needsUpdate = true; m.material.color.copy(q.wait ? this.stop : this.yellow);
  },
};

/* 신호판 */
const lensRow = (el, list) => { $(el).replaceChildren(...list.map(([k, c]) => { const e = canvas(64, 64, g => g.drawImage(lensTexture(k, c).image, 0, 0, 64, 64)); e.dataset.c = c; return e; })); };
let sigL3 = '';
function sigPanel() {
  let n, mv3 = 'pedNS', l3 = '보행자', nm;
  if (G.mode === 'drive') { const d = G.run.dir; n = d < 0 ? (G.run.pz > 274 ? 'S' : 'N') : (G.run.pz < -326 ? 'N' : 'S'); if (G.run.kind === 'bus' && n === 'N') { mv3 = 'brtR'; l3 = '버스 우회전'; } if (G.run.kind === 'car') { mv3 = 'nsL'; l3 = '좌회전'; } }
  else { const z = G.mode === 'ride' ? G.run.bus.z : G.mode === 'walk' ? me.z : orb.z; n = z < (G.mode === 'ride' ? -326 : 0) ? 'N' : 'S'; }
  nm = (n === 'N' ? '가련광장' : '운동장 네거리') + ' 신호'; write('s-name', nm);
  if (l3 !== sigL3) { sigL3 = l3; $('s-l3').textContent = l3; lensRow('s-ped', mv3 === 'brtR' ? [['bus', 'r'], ['bus', 'y'], ['right', 'g']] : mv3 === 'nsL' ? [['dot', 'r'], ['dot', 'y'], ['left', 'g']] : [['stand', 'r'], ['walk', 'g']]); }
  for (const [el, mv] of [['s-brt', 'brtT'], ['s-gen', 'nsT'], ['s-ped', mv3]]) { const s = Signal.get(n, mv); for (const c of $(el).children) c.style.opacity = c.dataset.c === s.c ? 1 : .16; write(el + 'n', Math.ceil(s.left) + '초'); }
}

/* ---------- 체험 흐름 ---------- */
function resetWorld() { Traffic.lanes.forEach(l => l.on = true); Traffic.obstacles = []; Traffic.buses.forEach(b => b.hold = false); People.back(); myBus.visible = myCar.visible = false; action(); setGoal(null); show('msg', 0); show('end', 0); show('dash', 0); show('pedals', 0); show('stick', 0); show('info', 0); show('pins', 0); show('menu', 0); show('top', 1); show('tools', 1); Bus.wait = null; Bus.list.forEach(o => o.ramp = 0); G.bad = 0; G.t0 = G.t; G.pause = false; Object.keys(key).forEach(k => key[k] = 0); pedal.go = pedal.br = 0; stick.x = stick.y = 0; look.yaw = look.pitch = 0; Brumi.hush(); Brumi.sc = 1; Brumi.g = null; Brumi.once = 0; Brumi.bus = 0; Brumi.id = ''; if (Brumi.m) Brumi.play('Idle'); }
function summon(L, s) { const v = [...L.veh].filter(q => !q.hold).sort((a, b) => Math.abs(b.s - s) - Math.abs(a.s - s))[0]; for (const o of L.veh) if (o !== v && Math.abs(o.s - s) < 13.2) return o; L.veh.splice(L.veh.indexOf(v), 1); v.s = s; v.v = 9; v.dwell = 0; v.door = 0; v.at = null; v.served = -1; L.stations.forEach((q, k) => { if (s > q.fronts[2] - 5) v.served = k; }); L.veh.push(v); L.veh.sort((a, b) => b.s - a.s); return v; }
// 정류장 앞을 비워 체험 버스가 바로 들어오게 한다
function clearBuses(L, a, b) { for (const v of L.veh.filter(q => q.s > a && q.s < b)) for (let s = 700; s < 1200; s += 16) if (L.veh.every(o => o === v || Math.abs(o.s - s) > 14)) { v.s = s; v.dwell = 0; v.door = 0; v.at = null; v.v = 6; v.served = -1; L.stations.forEach((q, k) => { if (s > q.fronts[2] - 5) v.served = k; }); break; } L.veh.sort((x, y) => y.s - x.s); }
// 신호를 오래 기다리지 않게: 곧 켜질 신호면 그대로 두고, 아니면 sec 초 뒤로 당긴다
function soon(n, mv, sec, need) { const s = Signal.get(n, mv); if (s.c === 'g' ? s.left < need : s.left > sec) Signal.align(n, mv, sec); }
function park(v, st, k, i) { Object.assign(v, { s: st.fronts[i], v: 0, dwell: 9, hold: true, door: 1, served: k, at: { st: st.st, bay: i } }); }
// 가운데 구간을 건너뛰어 운동장 네거리 앞으로. 앞 두 자리에는 다른 버스가 서 있다
function skipRide(b) { const L = Traffic.busSB, st = L.stations[1]; let n = 0; for (const v of L.veh) if (v !== b) { if (n < 2) park(v, st, 1, n); else Object.assign(v, { s: 1050 + n * 16, v: 8, dwell: 0, door: 0, at: null, served: 1, hold: false }); n++; } Object.assign(b, { s: 845, v: 12, served: 0, dwell: 0, door: 0, at: null, hold: false }); L.veh.sort((x, y) => y.s - x.s); Signal.align('S', 'brtT', 2); say('가운데 구간은 건너뛰었어요', '운동장 네거리 앞이에요. 곧 내려요.', true, 2.6); }
const local = (g, x, y, z) => new T.Vector3(x, y, z).applyAxisAngle(new T.Vector3(0, 1, 0), g.rotation.y).add(g.position);

const RIDE = [
  { t: '횡단보도 앞으로 가세요', p: '정류장이 도로 한가운데에 있어요. 횡단보도로 건너야 해요.', goal: [-23.4, -319, '횡단보도'], done: () => Math.hypot(me.x + 23.4, me.z + 319) < 4 || me.x > -19 },
  { t: '초록불에 건너세요', p: '빨간불이면 기다려요. 신호판 맨 아래에서 남은 시간을 볼 수 있어요.', goal: [-5.3, -319, '중앙 보행섬'], enter: r => { soon('N', 'pedNS', 2, 7); const L = Traffic.busSB; r.b1 = summon(L, 620 - 414); r.b2 = summon(L, 620 - 428); r.b1.hold = r.b2.hold = true; }, done: () => me.x > -8 && me.x < -3 && me.z < -310 },
  { t: '승강장으로 올라가세요', p: '계단 없이 완만한 경사로예요. 버스가 연이어 와도 뛰지 마세요. 2번, 3번 자리에서도 탈 수 있어요.', goal: [-4.6, -334, '1번 승차 위치', .3], done: () => me.z < -327 && me.x > -8 },
  { t: '버스를 기다려요', p: '버스는 파란 선 안쪽 전용차로로 들어와요. 문이 열리면 근처로 가기만 해도 타요.', goal: [-4.6, -334, '1번 승차 위치', .3], tick: (r, dt) => {
    // 가까운 열린 문을 찾는다. 승강장 어디서든 버튼으로 타고, 문 근처를 지나면 저절로 탄다
    let near = null, nd = 1e9; for (const b of [r.b1, r.b2]) if (b.dwell > 0 && b.door > .85) for (const z of b === r.b1 && Bus.wait && Bus.wait.t < 4.4 ? [-1.6] : [-1.6, -6.1]) { const p = local(b.g, -2, 0, z), d = Math.hypot(p.x - me.x, p.z - me.z); if (d < nd) { nd = d; near = b; r.gate = p; } }
    const open = near; if (open) setGoal(r.gate.x, r.gate.z, '열린 문', .3); r.at = open && nd < 3 ? (r.at || 0) + dt : 0;
    if (r.b1.dwell > 0 && r.b1.door > .85) { Bus.board(r.b1.g); People.enter('gs', r.b1.g); }
    write('t-tip', open ? '문 가까이 가면 저절로 타요. 가운데 문에서는 경사판이 나와 휠체어도 바로 타요.' : '버스는 파란 선 안쪽 전용차로로 들어와요. 문이 열리면 근처로 가기만 해도 타요.');
    const board = () => { if (r.on) return; r.on = 1; fade(() => { if (G.run !== r) return; r.bus = near; Bus.board(r.b1.g); r.wait = Bus.wait ? Math.max(0, 5.3 - Bus.wait.t) : 0; Signal.align('N', 'brtT', r.wait + 4); People.list.forEach(o => { if (o.st === 'gs' && o.bay === 0) o.gone = true; }); G.mode = 'ride'; look.yaw = -3.02; look.pitch = -.16; $('help').innerHTML = '<kbd>끌기</kbd> 360° 둘러보기 · <kbd>C</kbd> 시점 바꾸기 · <kbd>E</kbd> 내리기'; show('stick', 0); tools(); next(); }); }; action(near && '버스 타기', board); if (r.at > 1.6) board(); }, done: () => false },
  { t: '저상버스 안을 둘러보세요', p: '', goal: null, tick: (r, dt) => {
    const b = r.bus, on = Bus.wait && Bus.wait.bus && Bus.wait.t < 5.3; let tip = '화면을 끌어 버스 안팎을 360°로 둘러보세요.';
    if (!r.go) { tip = '계단이 없는 저상버스예요. 경사판이 나와 휠체어, 유모차도 그대로 올라와요.'; if (!on) { r.go = 1; [r.b1, r.b2].forEach(q => { q.hold = false; q.dwell = Math.min(q.dwell, 1.6); }); } }
    else if (!r.fwd && !r.chase) { if (ptr.size) r.fwd = 1; const d = -.22 - look.yaw; look.yaw += d * Math.min(1, dt * 1.6); look.pitch += (-.05 - look.pitch) * Math.min(1, dt * 1.6); if (Math.abs(d) < .03) r.fwd = 1; }
    if (r.go && !r.skip && b.z > -228) { r.skip = 1; fade(() => skipRide(b)); }
    const s = b.z < -326 ? 'N' : b.z < 274 ? 'S' : null;
    if (r.go && s) { const d = (NODES[s] - 25) - b.z, q = Signal.get(s, 'brtT'); if (d < 110) tip = q.c === 'g' ? '앞의 버스 모양 신호가 초록이에요. 그대로 지나가요.' : `버스 모양 신호가 ${q.c === 'y' ? '주황' : '빨강'}이라 정지선에서 기다려요. ${Math.ceil(q.left)}초 남았어요.`; else if (b.v > 8) tip = '일반차와 섞이지 않고 전용차로로 달리고 있어요. 옆 차로와 견줘 보세요.'; }
    if (b.at && b.at.st.id === 'us') { b.hold = true; tip = `운동장 네거리 정류장이에요. 앞에 버스가 있어도 ${b.at.bay + 1}번 자리에서 바로 내려요. 뛰지 마세요.`; if (b.door > .85) return write('t-tip', tip), action('버스에서 내리기', () => !r.off && (r.off = 1) && fade(() => { const z = b.at.bay === 2 ? -6.15 : -1.6, p = local(b.g, -2.7, 0, z); Object.assign(me, { x: p.x, z: p.z, y: .3, yaw: -.05, pitch: -.03 }); Traffic.busSB.veh.forEach(v => v.hold = false); Signal.align('S', 'pedNS', 3); G.mode = 'walk'; r.chase = false; show('stick', touch); $('help').innerHTML = '<kbd>W A S D</kbd> 걷기 · <kbd>끌기</kbd> 둘러보기 · <kbd>F</kbd> 목표 보기'; tools(); next(); })); }
    write('t-tip', tip); action(); }, done: () => false },
  { t: '횡단보도로 인도까지 가세요', p: '내린 뒤에도 무단횡단은 금지예요. 정류장 끝 횡단보도에서 초록불을 기다려요.', goal: [-5.2, 321, '횡단보도'], tick: r => { if (!r.near && me.z < 322) { r.near = 1; setGoal(-22.5, 319, '건너편 인도'); soon('S', 'pedNS', 2, 7); } }, done: () => me.x < -20.2 },
];
const BUS = [
  { t: '전용 신호를 보고 출발하세요', p: '버스는 버스 모양 신호만 봐요. 초록이 되면 가속을 누르고 계세요.', goal: [1.75, 325, '정지선'], tick: r => { if (!r.near && r.s > 84) { r.near = 1; soon('S', 'brtT', 2, 4); } }, done: r => r.s > 112 },
  { t: '정류장 맨 앞 1번에 세우세요', p: '가까워지면 버스가 저절로 느려져요. 1번 자리에서 가속을 놓으면 맞춰 서니, 그때 문을 여세요.', goal: [1.75, 230, '1번 정차 위치'], tick: r => {
    const g = 195 - r.s; if (r.v < .4 && Math.abs(g) < EASY && !r.open) action('문 열기', () => { r.open = 1; r.doorT = 0; r.lock = true; Bus.board(myBus); action(); $('t-tip').textContent = '계단이 없고 경사판이 나와서, 휠체어 이용 승객도 바로 타요.'; });
    else if (!r.open) { action(); if (r.v < .15 && g > EASY && g < 40 && !r.told) { r.told = 1; say('조금 더 앞으로', '1번 자리에 승객이 있어요. 맨 앞까지 가서 세워 주세요.', true); } }
    if (g < -EASY && !r.open) { G.bad++; back(r, 172); warn('정류장을 지나쳤어요', '승객이 있으면 반드시 서야 해요.'); } }, done: r => r.boarded },
  { t: '제한속도를 지키며 가련광장으로', p: '전용차로가 비어 있어도 제한은 시속 50km예요. 50km가 되면 더 빨라지지 않아요.', goal: [5.25, -250, '버스 우회전 정지선'], tick: r => { if (!r.skip && r.s > 232) { r.skip = 1; fade(() => { r.s = r.sN - 138; r.v = Math.max(r.v, 11); Signal.align('N', 'brtR', 14); say('가운데 구간은 건너뛰었어요', '가련광장 앞이에요. 버스 우회전 신호를 보세요.', true, 2.8); }); } }, done: r => r.s > r.sN - 80 },
  { t: '우회전 신호를 기다리세요', p: '버스 정지선은 일반차보다 뒤에 있어요. 빨간불이면 가속을 놓고, 오른쪽 화살표가 켜지면 출발하세요. 핸들은 저절로 돌아가요.', goal: [5.25, -250, '버스 우회전 정지선'], tick: r => { if (!r.near && r.s > r.sN - 22) { r.near = 1; soon('N', 'brtR', 3, 4); } }, done: r => r.s > r.sN + 4 },
  { t: '파란 유도선을 따라 우회전', p: '다른 차가 모두 멈춘 버스만의 신호예요.', goal: [40, -295, '도착'], done: r => r.s > r.sN + 54 },
];
const CAR = [
  { t: '왼쪽 끝 1차로로 옮기세요', p: '유턴은 1차로에서 해요. ← 를 눌러 차로를 바꾸세요. 파란 선 안쪽은 버스만 달릴 수 있어요.', goal: null, done: r => r.lane === 2 },
  { t: '유턴 구역까지 가세요', p: '일반차는 기존 신호등을 봐요. 버스 신호는 일반차 신호가 아니에요. 유턴 구역에서는 저절로 멈춰요.', goal: [8.6, -262, '유턴 구역'], tick: r => { if (!r.near && r.pz < -205) { r.near = 1; const l = Signal.get('N', 'nsL'); if (l.left > 11 || l.left < 6 || l.c === 'g') Signal.align('N', 'nsL', 10); } }, done: r => r.pz < -253 },
  { t: '좌회전 신호에 유턴하세요', p: '직진 신호에는 맞은편 버스가 직진해 와요. 절대 돌지 마세요.', goal: [-8.6, -262, '유턴'], enter: () => { const s = Signal.get('N', 'nsT'); if (s.c === 'g') summon(Traffic.busSB, 292); }, tick: r => {
    { const l = Signal.get('N', 'nsL'); if (!r.uturn && r.v < .3 && l.c === 'r' && l.left > 14 && Signal.get('N', 'nsT').c === 'r') Signal.align('N', 'nsL', 8); } // 신호를 놓쳐도 오래 기다리지 않게
    if (r.uturn) return action(); if (r.pz > -252.5 || r.pz < -273.9) return action();
    action('유턴하기', () => { const l = Signal.get('N', 'nsL'), t = Signal.get('N', 'nsT'); if (l.c === 'g') { r.uturn = { a: 0, z: r.pz }; action(); } else { G.bad++; t.c === 'g' ? warn('직진 신호에는 유턴 금지', '중앙차로로 버스가 직진해 와서 부딪힐 수 있어요.') : warn('아직 유턴할 수 없어요', '좌회전 화살표가 켜질 때까지 기다리세요.'); } }); }, done: r => r.dir > 0 },
  { t: '유턴 완료, 조금 더 달리세요', p: '돌아온 뒤에도 버스전용차로로 들어가지 마세요.', goal: [-8.6, -220, '도착'], done: r => r.pz > -226 },
];
const COURSES = {
  ride: { steps: RIDE, name: '버스 타기', next: 'bus', learn: ['횡단보도를 건너 도로 중앙 정류장에서 타요', '저상버스라 계단이 없고 경사판과 휠체어 자리가 있어요', '1번, 2번, 3번 자리 어디서든 타니 뛰지 않아도 돼요'] },
  bus: { steps: BUS, name: '버스 운전', next: 'car', learn: ['버스는 버스 모양 신호만 보고 달려요', '1번 자리에 바짝 세우고 경사판을 내려요', '우회전은 전용 화살표가 켜질 때 해요'] },
  car: { steps: CAR, name: '승용차 운전', next: 'ride', learn: ['택시와 오토바이도 버스전용차로는 못 쓰고, 어기면 과태료가 나와요', '일반차는 기존 신호등을 봐요', '직진 신호에는 버스가 오니 절대 유턴하지 않아요'] },
};
function start(kind) {
  fade(() => {
    resetWorld(); Feel.on = null; const r = G.run = { kind, i: -1, v: 0 }, c = COURSES[kind]; sigL3 = '';
    if (kind === 'ride') { Object.assign(me, { x: -24.6, z: -332, y: .15, yaw: Math.PI + .25, pitch: -.02, push: 0 }); G.mode = 'walk'; Signal.align('N', 'pedNS', 5); clearBuses(Traffic.busSB, 100, 330); Bus.await(-5.45, -338.15, Math.PI / 2); show('stick', touch); $('help').innerHTML = '<kbd>W A S D</kbd> 걷기 · <kbd>Shift</kbd> 달리기 · <kbd>끌기</kbd> 둘러보기 · <kbd>F</kbd> 목표 보기 · <kbd>E</kbd> 타기/내리기'; }
    else {
      G.mode = 'drive'; r.dir = -1; r.view = 0; r.chase = false; show('dash', 1); show('pedals', touch); $('p-l').hidden = $('p-r').hidden = kind === 'bus'; document.body.classList.toggle('car', kind === 'car');
      if (kind === 'bus') { const p = r.path = busRightPath(); r.s = 58; r.sN = p.near(5.25, -250).s - .4; r.stops = [[p.near(1.75, 325).s, 'S', 'brtT'], [r.sN, 'N', 'brtR']]; Traffic.busNB.on = false; myBus.visible = true; Signal.align('S', 'brtT', 5); Bus.await(5.15, 236.15, -Math.PI / 2); }
      else { r.lane = 3; r.x = LANES[1]; r.pz = -112; while (r.pz < -60 && Traffic.at([r.x, r.pz - 3, 0, -1, 11, 2])) r.pz += 2; /* 다른 차가 없는 자리에서 출발 */ r.sx = r.x; Traffic.lane('NB1').on = Traffic.lane('SB1').on = false; myCar.visible = true; Signal.align('N', 'nsL', 20); clearBuses(Traffic.busNB, 860, 908); /* 유턴 구역에 서 있던 버스는 치워 둔다 */ }
      $('help').innerHTML = (kind === 'car' ? '<kbd>← →</kbd> 차로 바꾸기 · ' : '') + '<kbd>W</kbd> 누르는 동안 가속 · <kbd>S</kbd> 브레이크 · <kbd>끌기</kbd> 둘러보기 · <kbd>E</kbd> 동작';
    }
    show('help', !touch); tools(); next();
  });
}
function next() { const r = G.run, c = COURSES[r.kind]; if (++r.i > 0 && r.i < c.steps.length) Sound.next(); action(); if (r.i >= c.steps.length) return finish(); const s = c.steps[r.i]; task(`${c.name} ${r.i + 1}/${c.steps.length}`, s.t, s.p); s.goal ? setGoal(...s.goal) : setGoal(null); if (s.enter) s.enter(r); }
function finish() {
  Sound.done();
  if (Brumi.m) Brumi.chain('Jump', 'Wave');
  const r = G.run, c = COURSES[r.kind], sec = Math.round(G.t - G.t0); G.pause = true; r.out = G.mode === 'drive'; action(); setGoal(null); show('top', 0); show('tools', 0); show('dash', 0); show('pedals', 0); show('stick', 0); show('help', 0); show('msg', 0);
  $('e-title').textContent = c.name + ' 완료'; $('e-time').textContent = (sec >= 60 ? Math.floor(sec / 60) + '분 ' : '') + sec % 60 + '초'; $('e-bad').textContent = G.bad + '번'; $('e-list').replaceChildren(...c.learn.map(t => Object.assign(document.createElement('li'), { textContent: t })));
  $('e-next').textContent = COURSES[c.next].name + ' 해보기'; $('e-next').onclick = () => start(c.next); $('e-again').onclick = () => start(r.kind); show('end', 1); $('e-next').focus();
}
/* ---------- 공유 ---------- */
// 홈페이지 같은 곳에 따로 올리면 그 주소를, 클로드 링크 안에서는 이 링크를 보낸다
const LINK = self === top && location.protocol === 'https:' ? location.href.split('#')[0] : 'https://claude.ai/artifact/BN2vyTmX4LjqqXuyaJf72t';
// 개통일이 정해지면 OPEN에 '2027-02-15'처럼 적는다. 그 전에는 예정된 달까지 남은 날을 알려 준다
const OPEN = '';
function dday() { const d = (OPEN || '2027-02-01').split('-').map(Number), n = new Date(), k = Math.round((Date.UTC(d[0], d[1] - 1, d[2]) - Date.UTC(n.getFullYear(), n.getMonth(), n.getDate())) / 864e5); if (OPEN) return k > 0 ? `개통까지 ${k}일` : '개통했어요'; return k > 0 ? `개통 예정인 2027년 2월까지 ${k}일` : k > -28 ? '2027년 2월 임시 개통 예정' : ''; }
const SHOT = {
  menu: { t: ['브루미랑 미리', '타 보세요!'], p: '1분이면 버스도 타고 운전도 해요', s: '전주 기린대로에 버스만 달리는 길이 생겨요. 브루미랑 미리 타 봐요!', a: 'Wave', at: .4 },
  ride: { t: ['계단 없는 버스,', '먼저 타 봤어요!'], s: '길 가운데 정류장에서 계단 없는 저상버스를 타 봤어요!', a: 'Wave', at: .3 },
  bus: { t: ['BRT 버스,', '제가 몰았어요!'], s: '버스만 보는 전용 신호를 받고 BRT 버스를 직접 몰아 봤어요!', a: 'Wave', at: .5 },
  car: { t: ['버스 길 비켜서', '유턴 성공!'], s: '버스전용차로를 피해 달리고 신호에 맞춰 유턴까지 해냈어요!', a: 'Wave', at: .3 },
};
const shotKey = () => G.run && G.mode !== 'menu' && !$('end').hidden && SHOT[G.run.kind] ? G.run.kind : 'menu';
const shareText = () => { const k = shotKey(), d = dday(); return '[기린대로 BRT 알아보기]\n' + SHOT[k].s + (k === 'menu' ? '' : ` (${$('e-time').textContent}, 위반 ${G.bad}번)`) + (d ? '\n' + d : '') + '\n1분이면 누구나 해 볼 수 있어요 👇'; };
let card = null;
// 처음 화면: 정류장 앞 / 버스 타기: 열린 문과 경사판 앞 / 버스 운전: 달리는 버스 앞 / 승용차: 유턴 구역의 차 옆
const CAMS = { menu: { c: [-5.15, 1.35, -323.3, -.2, .02, 58], b: [-5.55, -327.2, .1, 1], bus: [-2.2, -331.5, 0] }, ride: { c: [-6.3, 1.5, -331.2, -.62, -.04, 60], b: [-5.2, -333.9, -.3, .95], bus: [-2.2, -331.5, 0], open: 1 }, bus: { c: [3.9, 1.15, -100, .32, .09, 56], b: [1.5, -102.8, .45, .92], bus: [1.2, -107, 0] }, car: { c: [11.6, 1.35, -255.8, .1, .03, 58], b: [12.2, -260, -.05, 1], car: [9.1, -261.4, .3] } };
function photo(w, h, key) {
  const K = CAMS[key], A = SHOT[key], cp = myCar.position.clone(), cr = myCar.rotation.y, cc = myCar.children[1].visible;
  const p0 = cam.position.clone(), q0 = cam.quaternion.clone(), f0 = cam.fov, n0 = cam.near, vis = Bus.list.map(o => o.g.visible), bp = myBus.position.clone(), br = myBus.rotation.y, bo = { ...myBus.userData.bus }, bv = [Brumi.cur, Brumi.t, Brumi.once, Brumi.gait], skip = Bus.skip, row = K.open ? People.list.filter(o => o.st === 'gs' && !o.bay && !o.gone) : [], bc = beacon.visible, tr = Trail.m.visible, cv = myCar.visible, img = canvas(w, h, () => { });
  if (cam.view) cam.clearViewOffset(); R.setPixelRatio(1); R.setSize(w, h, false); cam.aspect = w / h; cam.near = .1; setCam(...K.c, .11); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  row.forEach(o => { o.gone = true; }); /* 줄 선 승객이 브루미에 가려 보이지 않게 사진에서는 비운다 */ Bus.list.forEach(o => { o.g.visible = false; }); beacon.visible = Trail.m.visible = false; myCar.visible = !!K.car; if (K.car) { myCar.position.set(K.car[0], 0, K.car[1]); myCar.rotation.y = K.car[2]; myCar.children[1].visible = false; } if (K.bus) { myBus.position.set(K.bus[0], 0, K.bus[1]); myBus.rotation.y = K.bus[2]; } Object.assign(myBus.userData.bus, { door: K.open ? 1 : 0, ramp: K.open ? 1 : 0, low: K.open ? 1 : 0 }); Bus.skip = null; Traffic.pack = 0; Traffic.draw(0); Bus.list.forEach(o => { o.g.visible = o.g === myBus ? !!K.bus : !K.bus; }); People.dirty = true; Bus.draw(0); People.dirty = true; People.step(0); Pose.flush();
  if (Brumi.m) { const m = Brumi.m; Brumi.cur = A.a; Brumi.t = A.at * Brumi.clips[A.a].len; Brumi.had = 0; Brumi.mix = 1; Brumi.once = 0; Brumi.gait = 0; Brumi.pose(0, 1); m.visible = true; m.position.set(K.b[0], zone(K.b[0], K.b[1]).y || 0, K.b[1]); m.rotation.set(0, K.b[2], 0, 'YXZ'); m.scale.setScalar(K.b[3]); }
  light(K.b[0], K.b[1] - 3, 46); R.shadowMap.needsUpdate = true; R.render(scene, cam); img.getContext('2d').drawImage(R.domElement, 0, 0, w, h);
  row.forEach(o => { o.gone = false; }); Bus.list.forEach((o, i) => { o.g.visible = vis[i]; }); myBus.position.copy(bp); myBus.rotation.y = br; Object.assign(myBus.userData.bus, bo); Bus.skip = skip; beacon.visible = bc; Trail.m.visible = tr; myCar.visible = cv; myCar.position.copy(cp); myCar.rotation.y = cr; myCar.children[1].visible = cc; if (Brumi.m) { [Brumi.cur, Brumi.t, Brumi.once, Brumi.gait] = bv; Brumi.m.visible = Brumi.on; } People.dirty = true; Traffic.pack = 0;
  R.setPixelRatio(ratio); R.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; cam.fov = f0; cam.near = n0; cam.position.copy(p0); cam.quaternion.copy(q0); cam.updateProjectionMatrix(); camera(0); R.shadowMap.needsUpdate = true; R.render(scene, cam); return img;
}
const qrLib = () => window.qrcode ? Promise.resolve() : new Promise(r => { const s = document.createElement('script'); s.src = 'https://cdnjs.cloudflare.com/ajax/libs/qrcode-generator/1.4.4/qrcode.min.js'; s.onload = s.onerror = () => r(); setTimeout(r, 4000); document.head.append(s); });
async function makeCard() {
  const key = shotKey(), done = key !== 'menu', A = SHOT[key], dd = dday(), W = 1080, H = 1350, P = 900, img = photo(W, P, key); await qrLib();
  const F = (w, s) => `${w} ${s}px "BRT UI","Malgun Gothic",sans-serif`; return canvas(W, H, g => {
    g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); g.drawImage(img, 0, 0); g.textBaseline = 'alphabetic'; g.fillStyle = '#0A5540'; g.fillRect(0, P, W, 12);
    let qr = 0; if (window.qrcode) { const q = qrcode(0, 'M'); q.addData(LINK); q.make(); const n = q.getModuleCount(), s = Math.floor(250 / n), x0 = W - 60 - n * s, y0 = P + 72; g.fillStyle = '#191F28'; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) g.fillRect(x0 + x * s, y0 + y * s, s, s); g.font = F(700, 27); g.fillStyle = '#0A5540'; g.textAlign = 'center'; g.fillText('찍으면 바로 체험', x0 + n * s / 2, y0 + n * s + 48); qr = 1; }
    g.textAlign = 'left'; g.fillStyle = '#0A5540'; g.font = F(700, 34); g.fillText('기린대로 BRT 알아보기', 60, P + 104); g.fillStyle = '#191F28'; g.font = F(800, 66); const T2 = A.t; g.fillText(T2[0], 58, P + 194); g.fillText(T2[1], 58, P + 276);
    g.font = F(600, 34); g.fillStyle = '#3D4651'; g.fillText(done ? `${COURSES[key].name} ${$('e-time').textContent} · 위반 ${G.bad}번` : A.p, 60, P + 344); g.font = F(500, 25); g.fillText('체험·이해용 모형이에요', 60, P + 402); if (dd) { g.font = F(700, 32); const w = g.measureText(dd).width + 48; g.fillStyle = '#0A5540'; g.beginPath(); g.arc(36 + 32, 36 + 32, 32, Math.PI / 2, Math.PI * 1.5); g.arc(36 + w - 32, 36 + 32, 32, -Math.PI / 2, Math.PI / 2); g.fill(); g.fillStyle = '#fff'; g.fillText(dd, 60, 79); }
  });
}
const tell = t => { $('sh-p').textContent = t; };
async function share() {
  show('share', 1); $('sh-img').hidden = true; tell('사진을 찍고 있어요…'); card = null; $('sh-pic').disabled = true; await new Promise(r => setTimeout(r, 60)); let c; try { c = await makeCard(); card = await new Promise(r => c.toBlob(r, 'image/png')); } catch (e) { }
  if (!card) { tell('이미지를 만들지 못했어요. 글과 링크만 보내 주세요.'); show('sh-pic', 0); return; }
  if ($('sh-img').src) URL.revokeObjectURL($('sh-img').src); $('sh-img').src = URL.createObjectURL(card); $('sh-img').hidden = false; const file = new File([card], 'brt.png', { type: 'image/png' }); $('sh-pic').disabled = false; G.canSend = self === top && navigator.canShare && navigator.canShare({ files: [file] }) ? file : null; show('sh-pic', 1); $('sh-pic').textContent = G.canSend ? '한 번에 보내기' : '한 번에 복사'; tell(G.canSend ? '이미지와 글, 링크를 같이 보내요.' : touch ? '이미지와 글, 링크를 한 번에 복사해요. 이미지를 길게 눌러 저장해도 돼요.' : '이미지와 글, 링크를 한 번에 복사해요. 대화창에 붙여 넣으세요.');
}
async function sendPic() {
  if (!card) return; if (G.canSend) try { await navigator.share({ files: [G.canSend], text: shareText() + '\n' + LINK }); return; } catch (e) { if (e.name === 'AbortError') return; }
  try { const t = shareText() + '\n' + LINK; await navigator.clipboard.write([new ClipboardItem({ 'image/png': card, 'text/plain': new Blob([t], { type: 'text/plain' }) })]); tell('이미지와 글, 링크를 같이 복사했어요! 이미지만 붙으면 아래 버튼으로 글과 링크도 보내세요.'); } catch (e) { tell(touch ? '여기서는 버튼 복사가 막혀 있어요. 이미지를 길게 눌러 저장해 주세요.' : '여기서는 버튼 복사가 막혀 있어요. 이미지를 오른쪽 클릭해 복사해 주세요.'); }
}
async function copyLink() { const t = shareText() + '\n' + LINK; try { await navigator.clipboard.writeText(t); tell('초대 글과 링크를 복사했어요! 대화창에 붙여 넣으세요.'); } catch (e) { $('sh-t').value = t; show('sh-t', 1); $('sh-t').focus(); $('sh-t').select(); tell('아래 글을 복사해서 보내 주세요.'); } }

function home() { fade(() => { resetWorld(); G.mode = 'menu'; G.run = null; show('menu', 1); show('top', 0); show('tools', 0); show('help', 0); tools(); Object.assign(want, AERIAL.n); Object.assign(orb, want); }); }
function tools() { const f = G.mode === 'fly', w = G.mode === 'walk' && !G.run; $('b-n').hidden = $('b-s').hidden = !(f || w || G.run && G.run.kind === 'in'); $('b-cam').hidden = !(G.mode === 'drive' || G.mode === 'ride' && G.run.kind !== 'in'); const b = f || w || !!G.run && G.run.kind === 'in'; show('b-back', b); document.body.classList.toggle('look360', b); }

/* ---------- 둘러보기 ---------- */
const PINS = [
  { t: '저상버스 안', v: [-3.1, -335.5, 1.8, -.17, .05, 11.5], x: -2.2, y: 3.6, z: -336, inside: 1, d: '계단 없이 타는 저상버스예요. 휠체어 자리와 경사판, 교통약자석, 낮은 하차벨을 안에서 볼 수 있어요. 국내 저상버스를 참고해 만든 모형이에요.' },
  { t: '중앙정류장', v: [-3.8, -343, 2, -.34, .2, 21], x: -5.2, y: 4, z: -350, at: [-4.8, -347, -.75], d: '도로 가장자리 정류장 48곳이 중앙정류장 23곳(한 방향씩 세면 45곳)과 가장자리 정류장 7곳으로 바뀌어요. 개방형과 폐쇄형 쉘터가 함께 있고, 턱 높이가 저상버스 출입구와 같아요.' },
  { t: 'BRT 전용 신호', v: [-2, -314.9, 4.3, 2.9, -.1, 8], x: -2, y: 6, z: -315, at: [-4.6, -326.8, -2.86], d: '버스 모양으로 불이 들어오는 버스만의 신호예요. 일반차는 기존 신호등을 봐요.' },
  { t: '횡단보도', v: [13, -277.6, .4, .75, .42, 17], x: 13, y: 1, z: -281, at: [21.6, -280.2, 1.4], d: '기린대로 횡단보도가 58개에서 77개로 늘어 중앙정류장까지 가는 거리가 짧아져요.' },
  { t: '버스 전용 우회전', v: [11, -287, 0, .12, .72, 33], x: 5.3, y: 3, z: -248, at: [21.9, -278.6, 1.3], d: '중앙차로의 버스가 전용 신호를 받고 파란 유도선을 따라 오른쪽으로 돌아요.' },
  { t: '교차로 한복판', v: [0, -300, 0, -.5, .85, 52], x: 0, y: 1, z: -300, at: [-5.2, -284.500, -.4], d: '파란 점선은 버스, 분홍 선은 일반차가 따라가는 유도선이에요. 교통섬에서 네 방향을 볼 수 있어요.' },
  { t: '운동장 정류장', v: [-3.8, 355, 2, -.34, .2, 21], x: -5.2, y: 4, z: 352, at: [-4.6, 340, .3], d: '운동장 네거리 남쪽 중앙정류장이에요. 버스 타기 체험에서 내리는 곳이에요.' },
  { t: '운동장 횡단보도', v: [13, 277.6, .4, .75, .42, 17], x: 13, y: 1, z: 281, at: [21.8, 280, .9], d: '전시컨벤션 시설과 복합쇼핑몰이 들어설 쪽을 바라보는 자리예요.' },
];
// 이름표를 누르면 그곳으로 다가가 크게 보여 준다
let near = null, stood = null;
function focus(p) {
  near = p; const [x, z, h, az, el, d] = p.v, k = cam.aspect < .8 && d > 15 ? 1.45 : 1; want.az = Math.atan2(Math.sin(want.az), Math.cos(want.az)); orb.az = want.az; const da = Math.atan2(Math.sin(az - want.az), Math.cos(az - want.az)); Object.assign(want, { x, z, h, el, d: d * k, az: want.az + da });
  if (/저상버스|정류장/.test(p.t)) { const L = Traffic.busSB, i = z < 0 ? 0 : 1, q = L.stations[i]; if (!L.veh.some(v => v.at && v.at.st === q.st && v.at.bay === 0)) { const s = q.fronts[0]; clearBuses(L, s - 14, s + 14); const b = summon(L, s); if (Math.abs(b.s - s) < 1) { park(b, q, i, 0); b.hold = false; b.dwell = 14; L.veh.sort((a, c) => c.s - a.s); } } }
  $('i-title').textContent = p.t; $('i-text').textContent = p.d; $('i-go').textContent = p.inside ? '안에 들어가기' : '여기 서 보기'; $('i-go').onclick = () => standAt(p); show('info', 1); show('pins', 0);
}
// 뒤로: 서서 보기 → 확대 → 전체 → 처음 화면 순서로 한 단계씩 돌아간다
function goBack() {
  if (G.mode === 'fly') { const s = want.z > 0 ? 's' : 'n'; return near || Math.abs(want.d - AERIAL[s].d) > 6 || Math.hypot(want.x - AERIAL[s].x, want.z - AERIAL[s].z) > 12 ? wide() : home(); }
  const p = stood; if (p) fade(() => { if (G.mode === 'fly' || G.mode === 'menu') return; fly(p.z > 0 ? 's' : 'n'); focus(p); Object.assign(orb, want); }); else fly('n');
}
function wide() { const s = want.z > 0 ? 's' : 'n'; near = null; Object.assign(want, AERIAL[s]); show('info', 0); show('pins', 1); }
function fly(k = 'n') { near = null; if (G.run && G.run.bus) G.run.bus.hold = false; G.mode = 'fly'; G.run = null; Object.assign(want, AERIAL[k]); show('top', 0); show('pins', 1); show('info', 0); show('stick', 0); $('help').innerHTML = '<kbd>끌기</kbd> 돌려 보기 · <kbd>휠</kbd> 확대 · <kbd>오른쪽 끌기</kbd> 옮기기 · 이름표를 누르면 설명'; show('help', !touch); tools(); }
COURSES.in = { steps: [] };
function insideBus(p) { fade(() => { resetWorld(); const L = Traffic.busSB; clearBuses(L, 200, 335); const b = summon(L, 288); park(b, L.stations[0], 0, 0); b.s = 288; L.veh.sort((x, y) => y.s - x.s); Bus.await(-5.45, -338.15, Math.PI / 2); Bus.board(b.g); G.run = { kind: 'in', i: 0, bus: b }; G.mode = 'ride'; sigL3 = ''; look.yaw = -3.02; look.pitch = -.14; task('360° 둘러보기', p.t, p.d); $('help').innerHTML = '<kbd>끌기</kbd> 360° 둘러보기'; show('help', !touch); tools(); }); }
function standAt(p) { stood = p; if (p.inside) return insideBus(p);  fade(() => { G.mode = 'walk'; G.run = null; sigL3 = ''; const [x, z, yaw] = p.at; Object.assign(me, { x, z, yaw, pitch: 0, y: zone(x, z).y || 0, push: 0 }); show('pins', 0); show('info', 0); show('top', 1); setGoal(null); task('360° 둘러보기', p.t, p.d); show('stick', touch); $('help').innerHTML = '<kbd>끌기</kbd> 360° 둘러보기 · <kbd>W A S D</kbd> 걷기'; tools(); }); }

/* ---------- 운전 ---------- */
const EASY = 6; // 정차 자리에서 앞뒤로 이만큼은 어긋나도 된다(m)
function back(r, s) { r.s = s; r.v = 0; }
function nextHalt(r) { // 다음에 서야 할 곳
  const l = []; if (!r.boarded && r.s < 195 + EASY) l.push({ s: 195, t: '정류장', bay: 1 });
  for (const [s, n, mv] of r.stops) { const c = Signal.get(n, mv).c; if (r.s < s + .1 && c !== 'g' && (c === 'r' || s - r.s > r.v * r.v / 7)) l.push({ s: s - 1.2, t: mv === 'brtR' ? '우회전 신호 대기' : '빨간 신호' }); }
  if (r.out) l.push({ s: r.path.len - 50 }); return l.sort((a, b) => a.s - b.s)[0] || null;
}
function assist(r, go, br, a, dt) {
  const h = r.halt = nextHalt(r); let v = r.v + a * dt; if (v > 13.6) v = Math.max(13.6, r.v - 1.5 * dt); if (!h || r.open) return v;
  const d = h.s - r.s, cap = Math.sqrt(Math.max(0, d) * 2 * 1.9); // 빨간불과 정류장 앞에서는 가속을 밟고 있어도 멈춘다
  if (v > cap) v = Math.max(cap, r.v - 5 * dt);
  if (r.held) { if (Signal.get(r.held[1], r.held[2]).c === 'r') return 0; r.held = null; }
  if (!go && Math.abs(d) < EASY + 3 && r.v < 4.2) v = d > .15 ? Math.min(Math.max(v, br ? 0 : .5), Math.sqrt(2 * 1.6 * d) + .05) : Math.max(0, r.v - 5 * dt); return v;
}
// 앞길을 건너는 사람까지의 거리. 사람이 있으면 그 앞에서 저절로 멈춘다
function pedGap(x, z, dx, dz, half) { let g = 99; for (const o of People.list) { if (o.gone || o.rider || o.sit || o.st || o.stroll || o.x === undefined) continue; const X = o.x - x, Z = o.z - z, f = X * dx + Z * dz, l = Math.abs(X * dz - Z * dx); if (f > -.2 && f < g && l < half + (o.amp > .3 ? 1.9 : .5)) g = f; } return g; }
function yieldTo(r, x, z, dx, dz, half, lim) { const g = pedGap(x, z, dx, dz, half), stop = Math.sqrt(Math.max(0, 2 * 4 * (g - 2.4))); r.ped = g < 16; return Math.min(lim, stop); }
// 네거리에서 아직 빠져나가지 못한 차가 있으면 버스가 그 앞에서 기다린다
function crossFree(r) { const c = r.path.at(r.s), by = Traffic.near(c.x, c.z, 58); if (!by.length) return 99; for (let m = 1; m <= 16; m += 1.5) { const a = r.path.at(r.s + m), b = r.path.at(r.s + m - 1), l = Math.hypot(a.x - b.x, a.z - b.z) || 1; if (Traffic.at([a.x, a.z, (a.x - b.x) / l, (a.z - b.z) / l, 1.5, 3.6], 1.2, by)) return Math.sqrt(Math.max(0, 7 * (m - 3))); } return 99; }
// 굽은 길에서는 가속을 밟고 있어도 몸이 크게 쏠리지 않을 빠르기까지만 낸다 (옆으로 2.4m/s², 시속 25km쯤)
function bendCap(r) { const p = r.path; if (!p.cap) { const n = Math.ceil(p.len), l = p.cap = new Float32Array(n + 1).fill(99); for (let i = 6; i < n - 6; i++) { const a = p.at(i - 6), b = p.at(i), c = p.at(i + 6), x = b.x - a.x, z = b.z - a.z, X = c.x - b.x, Z = c.z - b.z; l[i] = Math.sqrt(2.4 * 6 / Math.max(1e-3, Math.abs(Math.atan2(x * Z - z * X, x * X + z * Z)))); } for (let i = n - 1; i >= 0; i--) l[i] = Math.min(l[i], Math.sqrt(l[i + 1] ** 2 + 3.4)); } const i = clamp(Math.floor(r.s), 0, p.cap.length - 2), t = clamp(r.s - i, 0, 1); return Math.max(p.cap[i] * (1 - t) + p.cap[i + 1] * t, r.v - .1); }
// 유턴하는 길에 다른 차가 있으면 그 앞에서 기다린다
function arcFree(u) { for (let m = 1; m <= 6; m++) { const a = Math.min(Math.PI, u.a + m / 8.6); if (Traffic.at([8.6 * Math.cos(a), u.z - 8.6 * Math.sin(a), -Math.sin(a), -Math.cos(a), 4.6, 2.3])) return m - 1; } return 9; }
// 체험을 마친 뒤(r.out)에도 네거리 한가운데 서지 않고, 스스로 네거리를 빠져나가 옆길에 선다. 멈춘 버스를 달리는 줄 알고 뚫고 가던 차가 없어진다
function drive(dt) {
  const r = G.run, go = r.out || (key.w || pedal.go) && !r.lock, br = !r.out && (key.s || pedal.br), bus = r.kind === 'bus', v0 = r.v;
  // 밟자마자 제 힘이 다 나오지 않고 무게만큼 차오른다. 브레이크는 더 빨리 듣는다. 버스는 승용차보다 묵직하다
  const pull = br ? (bus ? -5.4 : -7) : go ? (bus ? 3 - r.v * .07 : 3.9 - r.v * .12) : -.55 - r.v * .035, jerk = (br ? 26 : pull > (r.a || 0) ? 10 : 14) * dt, a = r.a = (r.a || 0) + clamp(pull - (r.a || 0), -jerk, jerk);
  if (r.kind === 'bus') {
    const p = r.path.at(r.s), b = r.path.at(r.s - 1), dx = p.x - b.x, dz = p.z - b.z, l = Math.hypot(dx, dz), h = Traffic.ahead(p.x, p.z, dx / l, dz / l); const lim = yieldTo(r, p.x, p.z, dx / l, dz / l, 1.25, Math.sqrt(Math.max(0, 7 * (h.gap - 2.5)) + Math.max(0, h.v) ** 2));
    r.v = clamp(assist(r, go, br, a, dt), 0, Math.max(0, Math.min(lim, crossFree(r), bendCap(r)))); const s0 = r.s; r.s += r.v * dt;
    for (const q of r.stops) { const [s, n, mv] = q; if (!(s0 <= s && r.s > s && Signal.get(n, mv).c === 'r')) continue; G.bad++; back(r, s - 1.2); r.held = q; warn('전용 신호가 빨간불이에요', mv === 'brtR' ? '버스 우회전 화살표가 켜질 때까지 정지선 뒤에서 기다리세요.' : '버스 모양 신호가 초록일 때만 지나갈 수 있어요.'); }
    if (r.open) { if (r.doorT < 1.3 || !(Bus.wait && Bus.wait.t < 0)) r.doorT += dt; const t = r.doorT; r.door = t < 1.2 ? t / 1.2 : t < 6.4 ? 1 : Math.max(0, 1 - (t - 6.4) / .8); if (t > 1) People.enter('un', myBus); if (t > 7.2) { r.open = 0; r.door = 0; r.lock = false; r.boarded = true; } } else r.door = 0;
    const q = r.path.at(r.s), w = r.path.at(r.s - 9); myBus.position.set(q.x, 0, q.z); myBus.rotation.y = Math.atan2(q.x - w.x, q.z - w.z); myBus.userData.setDoor(r.door || 0); r.pz = q.z; r.x = q.x;
    // 도는 동안과 돌기 바로 앞(bend)에서는 버스 꼬리가 옆으로 들어올 자리까지 비워 둔다
    { const y = myBus.rotation.y, X = Math.sin(y), Z = Math.cos(y), bend = (X * dx + Z * dz) / l < .995 || r.path.cap[Math.min(r.path.cap.length - 1, Math.floor(r.s) + 10)] < 8; Traffic.obstacles = [{ x: q.x, z: q.z, dx: X, dz: Z, w: bend ? 4.2 : 2.2, back: 11, v: r.v }]; if (r.out) Traffic.obstacles.push({ x: -29, z: -294.95, w: 1, back: 0, v: 0 }); } // 버스가 선 차로로는 네거리 앞에서부터 들어오지 않는다. 버스 뒤로 네거리까지 줄이 이어지지 않게 한다
  } else {
    const X = [BUSX, POCKET, ...LANES];
    if (r.uturn) { const u = r.uturn, sg = -Math.sin(u.a), cg = -Math.cos(u.a); r.v = Math.min(r.v + 3 * dt, 5, yieldTo(r, r.x, r.pz, sg, cg, .9, 5), arcFree(u) * 1.4); u.a = Math.min(Math.PI, u.a + r.v * dt / 8.6); r.x = 8.6 * Math.cos(u.a); r.pz = u.z - 8.6 * Math.sin(u.a); myCar.rotation.y = Math.PI + u.a; if (u.a >= Math.PI) { r.uturn = null; r.dir = 1; r.x = r.sx = -8.6; } }
    else {
      const h = Traffic.ahead(r.x, r.pz, 0, r.dir), lim = Math.min(r.out ? Math.sqrt(3.8 * Math.max(0, -150 - r.pz)) : 99, yieldTo(r, r.x, r.pz, 0, r.dir, .9, Math.sqrt(Math.max(0, 7 * (h.gap - 2)) + Math.max(0, h.v) ** 2))); r.v = clamp(Math.min(r.v + a * dt, 13.6), 0, Math.max(0, r.i >= 1 && r.dir < 0 && r.lane === 2 ? Math.min(lim, Math.sqrt(2 * 2.2 * Math.max(0, r.pz + 264))) : lim)); r.pz += r.dir * r.v * dt;
      if (r.dir < 0) { const tx = X[r.lane], d = tx - r.x, m = r.v > .3 ? 1 + r.v * .32 : 0; r.vx = (r.vx || 0) + (clamp(d * 2.4, -m, m) - (r.vx || 0)) * Math.min(1, dt * 7); if (!m) r.vx = 0; r.x += r.vx * dt; r.yw = -r.vx / Math.max(r.v, 4) * .8; /* 핸들을 꺾은 만큼 머리가 먼저 돌고 차가 따라간다 */ myCar.rotation.y = Math.PI + r.yw; if (r.lane < 2 && r.x < 7.4) { G.bad++; r.lane = 2; r.x = X[2]; r.v *= .4; warn('버스전용차로는 이용할 수 없어요', '택시, 고속·시외버스, 통학버스, 오토바이도 마찬가지예요. 어기면 과태료가 나와요.'); }
        if (r.pz < -274) { G.bad++; r.pz = -205; r.v = 0; r.lane = 2; r.x = X[2]; warn(Signal.get('N', 'nsT').c === 'r' ? '정지선을 넘었어요' : '유턴 구역을 지나쳤어요', '1차로의 유턴 구역에서 좌회전 신호를 기다리세요.'); r.i = 0; next(); } }
      else myCar.rotation.y = 0;
    }
    myCar.position.set(r.x, 0, r.pz); { const y = myCar.rotation.y; Traffic.obstacles = [{ x: r.x, z: r.pz, dx: Math.sin(y), dz: Math.cos(y), w: 1.8, back: 4.5, v: r.v }]; } const bt = Signal.get('N', 'brtT'); if (r.dir < 0 && (r.uturn || bt.c !== 'g' || bt.left < 5)) Traffic.obstacles.push({ x: BUSX, z: -246, w: 1, back: 0, v: 0 }); // 북쪽으로 가는 버스는 유턴 구역 앞에서 기다린다
  }
  if (dt > 0 && r.a > 0) r.a = Math.max(0, Math.min(r.a, (r.v - v0) / dt + .8)); // 막혀서 못 나간 힘은 쌓아 두지 않는다
  // 가속을 밟고 있는데 네거리에서 4초 넘게 차에 막혀 있으면 길을 터 준다
  { const o = r.kind === 'bus' ? myBus : myCar, y = o.rotation.y, h = r.halt, stop = r.ped || r.open || h && h.s - r.s < 10, inX = ['N', 'S'].some(n => Math.abs(r.pz - NODES[n]) < 32); r.jam = (go || r.uturn) && r.v < .05 && !stop && inX && (r.kind === 'bus' || r.uturn) ? (r.jam || 0) + dt : 0; if (r.jam > 4) { r.jam = 0; Traffic.clear(o.position.x, o.position.z, Math.sin(y), Math.cos(y)); } }
  const k = r.v * 3.6; $('dash').classList.toggle('ped', r.ped); write('d-v', Math.round(k)); $('dash').classList.toggle('over', k > 50.5); const h = r.kind === 'bus' && r.halt, m = h ? h.s - r.s : 999; write('d-h', r.ped ? '보행자 먼저' : m < 75 && !r.open ? (r.v < .3 && Math.abs(m) < EASY ? h.bay ? '문을 여세요' : '신호 대기' : m > 9 ? `${h.t} ${Math.round(m)}m` : '가속을 놓으세요') : k > 48 ? '제한속도로 달리는 중' : '');
}
function laneMove(d) { const r = G.run; if (!r || r.kind !== 'car' || r.dir > 0 || r.uturn || G.pause) return; const X = [BUSX, POCKET, ...LANES], n = r.lane + d; if (n > 5 || n < 1) return; if (n === 1 && (r.pz > -182 || r.pz < -274)) return say('왼쪽은 중앙 녹지예요', '파란 선 안쪽은 버스전용차로예요.', true, 2.2); if (Traffic.busy(X[n], r.pz - 1, r.pz + 5)) return say('옆 차로에 차가 있어요', '지나간 뒤에 옮기세요.', true, 1.8); r.lane = n; Sound.buzz(12); }

/* ---------- 승용차 실내: 대시보드, 핸들, 창틀 ---------- */
function carCabin() {
  const b = new Batch(), D = '#23282c', K = '#14181b', up = new T.Vector3(0, 1, 0); const rod = (p, q, r, c) => { const a = new T.Vector3(...p), d = new T.Vector3(...q).sub(a), l = d.length(); b.add(new T.CylinderBufferGeometry(r, r, l, 8), c, new T.Matrix4().compose(a.addScaledVector(d, .5), new T.Quaternion().setFromUnitVectors(up, d.normalize()), new T.Vector3(1, 1, 1))); };
  b.box(-.88, .2, -1.5, .88, .9, -1.02, D); b.box(-.86, .9, -1.46, .86, .925, -1.02, '#2d3338'); b.box(-.88, .62, -1.56, .88, .72, -1.5, K); b.box(-.12, .66, -1.58, .16, .88, -1.5, K); b.box(-.1, .69, -1.585, .14, .86, -1.578, '#1f6f8c'); b.box(.16, .9, -1.44, .56, .985, -1.2, K); b.box(-.88, .1, -3, .88, .2, -1, K);
  for (const s of [-1, 1]) { rod([s * .86, .92, -1.12], [s * .66, 1.44, -2.05], .032, D); b.box(Math.min(s * .84, s * .92), .2, -3, Math.max(s * .84, s * .92), .93, -1.05, D); } rod([-.68, 1.44, -2.02], [.68, 1.44, -2.02], .035, D); b.box(-.1, 1.4, -1.8, .1, 1.45, -1.77, K);
  const h = new Batch(); h.add(new T.TorusBufferGeometry(.175, .016, 8, 28), K); h.add(new T.CylinderBufferGeometry(.05, .05, .03, 14).rotateX(Math.PI / 2), K); for (const a of [0, Math.PI, -Math.PI / 2]) h.box(.03, -.014, -.008, .17, .014, .008, K, new T.Matrix4().makeRotationZ(a)); // 핸들은 따로 돈다
  const mat = new T.MeshLambertMaterial({ vertexColors: true }), put = b => { const g = b.geometry(); g.deleteAttribute('uv'); const o = new T.Mesh(g, mat); o.receiveShadow = true; o.renderOrder = FRONT.cabin; return o; }, o = put(b), tilt = new T.Group(); tilt.position.set(.36, .93, -1.64); tilt.rotation.x = .42; tilt.add(o.userData.wheel = put(h)); o.add(tilt); o.visible = false; return o;
}

/* ---------- 카메라 ---------- */
let shadowN = 0, tier = 0; const eul = new T.Euler(0, 0, 0, 'YXZ'), camP = new T.Vector3();
function setCam(x, y, z, yaw, pitch, fov, near, roll = 0) { cam.position.set(x, y, z); cam.quaternion.setFromEuler(eul.set(pitch, yaw, roll)); if (Math.abs(cam.fov - fov) > .01 || cam.near !== near) { cam.fov = fov; cam.near = near; cam.updateProjectionMatrix(); } }
// 차를 가운데 두고 뒤나 위에서 본다. 끌면 차 둘레를 돈다
function orbit(o, bus, top, fov) { const L = bus ? 11 : 4.6, p = local(o, 0, bus ? 1.9 : 1, -L / 2), d = (bus ? 17 : 9.5) * (top ? 2.1 : 1) * (calm ? 1 : 1 + Feel.pitch * 2.2), a = o.rotation.y + Math.PI + look.yaw, el = clamp((top ? 1.12 : .27) - look.pitch, .04, 1.45), h = Math.cos(el) * d; setCam(p.x + Math.sin(a) * h, Math.max(.6, p.y + Math.sin(el) * d), p.z + Math.cos(a) * h, a, -el + (top ? 0 : .1), fov, .3); }
// 운전 중에 둘러본 뒤 손을 떼면 천천히 앞을 다시 본다
let lookT = 0; function recenter(dt) { const r = G.run; if (ptr.size || r.v < 1 || r.open) { lookT = 0; return; } if ((lookT += dt) < 2) return; look.yaw = Math.atan2(Math.sin(look.yaw), Math.cos(look.yaw)); const k = 1 - Math.exp(-dt * 2.4); look.yaw -= look.yaw * k; look.pitch -= look.pitch * k; }
function camera(dt) {
  { const k = 1 - Math.exp(-dt * 30); for (const o of [me, look]) { o.yaw += o.qy * k; o.qy -= o.qy * k; o.pitch = clamp(o.pitch + o.qp * k, -1.35, 1.35); o.qp -= o.qp * k; } } // 끌어서 둘러볼 때 툭툭 끊기지 않게
  const asp = cam.aspect; let fx, fz, span = 46;
  if (G.mode === 'menu' || G.mode === 'fly') {
    if (G.mode === 'menu' && !calm) { want.az = AERIAL.n.az + Math.sin(G.t * .06) * .22; }
    const k = 1 - Math.exp(-dt * 6); for (const q of ['x', 'z', 'az', 'el', 'd', 'h']) orb[q] += (want[q] - orb[q]) * k;
    const c = Math.cos(orb.el), fov = asp > 1.32 ? 57 : Math.min(84, 2 * Math.atan(Math.tan(.623) / asp) * 57.3); setCam(orb.x + Math.sin(orb.az) * c * orb.d, Math.max(1.6, orb.h + Math.sin(orb.el) * orb.d), orb.z + Math.cos(orb.az) * c * orb.d, orb.az, -orb.el, fov, 1); fx = orb.x; fz = orb.z; span = clamp(orb.d * .95, 60, 190);
    if (G.mode === 'menu' && !phone.matches) cam.setViewOffset(VW, VH, -215, 0, VW, VH); else if (G.mode === 'menu') cam.setViewOffset(VW, VH, 0, VH * (VW > VH ? .24 : .33), VW, VH); else if (cam.view) cam.clearViewOffset();
  } else {
    if (cam.view) cam.clearViewOffset(); const fov = asp > 1 ? 66 : 78;
    if (G.mode === 'walk') { setCam(me.x, me.y + 1.62 + me.bob * Math.sin(me.foot), me.z, me.yaw, me.pitch, fov, .1); fx = me.x; fz = me.z; }
    else if (G.mode === 'ride' && G.run.chase) { const g = G.run.bus.g; orbit(g, true, G.run.view === 2, fov); fx = g.position.x; fz = g.position.z; }
    else if (G.mode === 'ride') { const g = G.run.bus.g, p = Feel.eye(g, EYE.ride, g.rotation.y + Math.PI, 0, fov, .06); fx = p.x; fz = p.z; }
    else { recenter(dt); const r = G.run, o = r.kind === 'bus' ? myBus : myCar, bus = r.kind === 'bus'; let p, y = o.rotation.y + Math.PI;
      if (r.open) { p = local(o, ...EYE.open); setCam(p.x, p.y, p.z, o.rotation.y - (asp < 1 ? 2.84 : 2.6) + look.yaw, -.1 + look.pitch, fov, .1); }
      else if (r.chase) orbit(o, bus, r.view === 2, fov);
      else Feel.eye(o, EYE[r.kind], y, bus ? -.15 : -.05, fov, .08);
      fx = o.position.x; fz = o.position.z; }
  }
  // 버스 안에서는 유리를 숨겨 밖이 또렷하게 보이게 한다
  const inside = G.mode === 'ride' ? G.run.chase ? null : G.run.bus.g : G.mode === 'drive' && G.run.kind === 'bus' && !G.run.chase && !G.run.open ? myBus : null; Bus.skip = inside; myCar.children[1].visible = G.mode === 'drive' && G.run.kind === 'car' && !G.run.chase;
  if (goal) beacon.children[0].visible = Math.hypot(goal.x - cam.position.x, goal.z - cam.position.z) > 6;
  if ((shadowN = (shadowN + 1) % (tier > 1 ? 5 : LOW ? 3 : 2)) === 0) R.shadowMap.needsUpdate = true; light(fx, fz, span);
}
function light(fx, fz, span) {
  const s = sun.shadow.camera; if (Math.abs(s.right - span) > 6 && R.shadowMap.needsUpdate) { s.left = s.bottom = -span; s.right = s.top = span; s.updateProjectionMatrix(); } const st = span / 512; fx = Math.round(fx / st) * st; fz = Math.round(fz / st) * st;
  sun.target.position.set(fx, 0, fz); sun.position.copy(sun.userData.dir).multiplyScalar(240).add(sun.target.position); sky.position.set(cam.position.x, 0, cam.position.z); cam.updateMatrixWorld(); city.lod(cam.position, sun.target.position, span * 1.5);
}

/* ---------- 입력 ---------- */
const KEYS = { KeyW: 'w', ArrowUp: 'w', KeyS: 's', ArrowDown: 's', KeyA: 'a', ArrowLeft: 'a', KeyD: 'd', ArrowRight: 'd', ShiftLeft: 'shift', ShiftRight: 'shift' };
addEventListener('keydown', e => { if (e.target.closest && e.target.closest('#menu,#end') && e.code !== 'Escape') return; const k = KEYS[e.code]; if (k) { if (G.mode !== 'menu') e.preventDefault(); if (!e.repeat && G.mode === 'drive') { if (k === 'a') laneMove(-1); if (k === 'd') laneMove(1); } key[k] = 1; } if (e.code === 'Escape' && !e.repeat && !$('b-back').hidden && $('share').hidden) return goBack(); if (e.code === 'KeyE' && G.actFn && !e.repeat) G.actFn(); if (e.code === 'KeyF' && !e.repeat && !$('say').hidden && !$('say-b').hidden) $('say-b').click(); if (e.code === 'KeyC' && !$('b-cam').hidden) $('b-cam').click(); });
addEventListener('keyup', e => { const k = KEYS[e.code]; if (k) key[k] = 0; }); addEventListener('blur', () => { Object.keys(key).forEach(k => key[k] = 0); pedal.go = pedal.br = 0; });
const ptr = new Map(); let pinch = 0;
function bind() {
  const v = $('view'); v.addEventListener('contextmenu', e => e.preventDefault());
  v.addEventListener('pointerdown', e => { v.setPointerCapture(e.pointerId); ptr.set(e.pointerId, [e.clientX, e.clientY]); pinch = 0; if (document.activeElement) document.activeElement.blur(); });
  const pan = (dx, dy) => { const k = want.d / innerHeight * 1.1, c = Math.cos(want.az), s = Math.sin(want.az); want.x = clamp(want.x - (dx * c + dy * s) * k, -150, 150); want.z = clamp(want.z + (dx * s - dy * c) * k, -520, 520); };
  v.addEventListener('pointermove', e => {
    const o = ptr.get(e.pointerId); if (!o) return; const dx = e.clientX - o[0], dy = e.clientY - o[1]; ptr.set(e.pointerId, [e.clientX, e.clientY]);
    if (G.mode === 'fly') { if (ptr.size > 1) { const [a, b] = [...ptr.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) want.d = clamp(want.d * pinch / d, 7, 420); pinch = d; pan(dx / 2, dy / 2); } else if (e.buttons & 2 || e.shiftKey) pan(dx, dy); else { want.az -= dx * .005; want.el = clamp(want.el + dy * .004, .09, 1.5); } }
    else if (G.mode !== 'menu') { const k = .0042, o2 = G.mode === 'walk' ? me : look; o2.qy += dx * k; o2.qp += dy * k; }
  });
  // 브루미를 누르면 몸짓을 한다
  let dn = null; v.addEventListener('pointerdown', e => { dn = [e.clientX, e.clientY]; }); v.addEventListener('pointerup', e => { if (!dn || !Brumi.on || !Brumi.m || Math.hypot(e.clientX - dn[0], e.clientY - dn[1]) > 8) return; pv.set(Brumi.x, Brumi.y + .75 * Brumi.sc, Brumi.z); const d = pv.distanceTo(cam.position); pv.project(cam); const rad = Brumi.sc * .8 / d / Math.tan(cam.fov * Math.PI / 360) * innerHeight / 2; if (pv.z < 1 && Math.hypot((pv.x + 1) / 2 * innerWidth - e.clientX, (1 - pv.y) / 2 * innerHeight - e.clientY) < rad) Brumi.trick(1); });
  const up = e => { ptr.delete(e.pointerId); pinch = 0; }; v.addEventListener('pointerup', up); v.addEventListener('pointercancel', up);
  v.addEventListener('wheel', e => { e.preventDefault(); if (G.mode === 'fly') want.d = clamp(want.d * Math.exp(e.deltaY * .001), 7, 420); }, { passive: false });
  let box; const st = $('stick'), mv = e => { const b = box; let x = (e.clientX - b.left) / b.width * 2 - 1, y = (e.clientY - b.top) / b.height * 2 - 1; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } stick.x = x; stick.y = y; st.firstElementChild.style.transform = `translate(${x * 40}px,${y * 40}px)`; }, off = () => { stick.x = stick.y = 0; st.firstElementChild.style.transform = ''; };
  st.addEventListener('pointerdown', e => { st.setPointerCapture(e.pointerId); box = st.getBoundingClientRect(); mv(e); }); st.addEventListener('pointermove', e => { if (st.hasPointerCapture(e.pointerId)) mv(e); }); st.addEventListener('pointerup', off); st.addEventListener('pointercancel', off);
  for (const [id, k] of [['p-g', 'go'], ['p-b', 'br']]) { const b = $(id), s = q => { pedal[k] = q; b.classList.toggle('on', !!q); if (q) Sound.buzz(10); }; b.addEventListener('pointerdown', e => { b.setPointerCapture(e.pointerId); s(1); }); b.addEventListener('pointerup', () => s(0)); b.addEventListener('pointercancel', () => s(0)); b.addEventListener('contextmenu', e => e.preventDefault()); }
  $('say-b').onclick = $('w-fol').onclick = () => { if (G.mode === 'walk' && goal) me.turn = { t: 0, min: 0 }; }; $('e-share').onclick = share; $('sh-pic').onclick = sendPic; $('sh-copy').onclick = copyLink; $('sh-x').onclick = () => { show('share', 0); show('sh-t', 0); };
  $('p-l').onclick = () => laneMove(-1); $('p-r').onclick = () => laneMove(1);
  $('b-back').onclick = goBack; $('i-next').onclick = () => focus(PINS[(PINS.indexOf(near) + 1) % PINS.length]); $('b-home').onclick = $('e-home').onclick = home; $('b-n').onclick = () => { fly('n'); }; $('b-s').onclick = () => { fly('s'); }; $('b-cam').onclick = () => { if (G.run) { const r = G.run; r.view = ((r.view || 0) + 1) % 3; r.chase = r.view > 0; r.fwd = 1; look.yaw = look.pitch = 0; People.dirty = true; People.pack = Traffic.pack = 0; sayUp = false; } };
  Sound.init(); for (const k of ['day', 'dusk', 'night']) $('tm-' + k).onclick = () => setTime(k); $('b-time').onclick = () => setTime({ day: 'dusk', dusk: 'night', night: 'day' }[G.time]); document.body.classList.toggle('tc', touch);
  { const b = $('w-run'), s = q => { key.shift = q; b.classList.toggle('on', !!q); }; b.addEventListener('pointerdown', e => { b.setPointerCapture(e.pointerId); s(1); }); for (const k of ['pointerup', 'pointercancel']) b.addEventListener(k, () => s(0)); b.addEventListener('contextmenu', e => e.preventDefault()); }
  $('pins').replaceChildren(...PINS.map(p => { const b = p.el = Object.assign(document.createElement('button'), { className: 'pin', textContent: p.t }); b.onclick = () => focus(p); return b; }));
  $('tags').replaceChildren(...TAGS.map(t => Object.assign(document.createElement('span'), { textContent: t[0] })));
  const size = () => { VW = innerWidth; VH = innerHeight; for (const l of [PINS, TAGS]) l.w = null; R.setSize(VW, VH, false); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); }; addEventListener('resize', size); size();
}

/* ---------- 매 화면 ---------- */
let VW = innerWidth, VH = innerHeight, last = 0, slow = 0, frames = 0, ratio = 1, hudT = 0;
function lenses() { for (const k in LENS) { const m = LENS[k], s = Signal.get(m.sig.node, m.sig.mv), on = m.sig.mv === 'nsT' && m.sig.c === 'r' ? s.c === 'r' && Signal.get(m.sig.node, 'nsL').c !== 'g' : m.sig.mv === 'ewT' && m.sig.c === 'r' ? s.c === 'r' && Signal.get(m.sig.node, 'ewL').c !== 'g' : s.c === m.sig.c && !(m.sig.mv[0] === 'p' && s.c === 'g' && s.left < 5 && (G.t * 2.4) % 1 > .55); LENS_ON.value[m.i] = on ? 1.15 : .1; } for (const k in city.numTex) { const n = city.numTex[k], s = Signal.get(k[0], k.slice(1)), v = s.c === 'g' ? String(Math.ceil(s.left)) : ''; if (v !== n.last) { n.last = v; const g = n.c.getContext('2d'); g.fillStyle = '#0b0d0e'; g.fillRect(0, 0, 64, 40); g.fillStyle = '#29e06a'; g.font = '700 38px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(v, 32, 22); n.t.needsUpdate = true; } } }
function tick(dt) {
  Eye.look(); G.t += dt; Signal.t += dt; if (G.mode === 'walk') { if (!G.pause && msgT <= 0) walk(dt); Traffic.obstacles = zone(me.x, me.z).k === 'walk' ? [] : [{ x: me.x, z: me.z, w: 2, back: 0, v: 0 }]; }
  Traffic.step(dt); Traffic.draw(dt); People.step(dt); if (G.mode === 'drive' && (!G.pause || G.run.out)) drive(dt); Bus.draw(dt); if (Bus.swap) { Bus.swap = 0; People.step(0); } Pose.flush(); coach(); Brumi.step(dt);
  if (msgT > 0 && (msgT -= dt) <= 0) show('msg', 0);
  const r = G.run; if (r && !G.pause) { const s = COURSES[r.kind].steps[r.i]; if (s) { if (s.tick) s.tick(r, dt); if (G.run === r && COURSES[r.kind].steps[r.i] === s && s.done(r)) next(); } }
}
const pv = new T.Vector3();
function hud() {
  { const f = G.mode === 'walk' && !!goal; if ($('w-fol').hidden === f) $('w-fol').hidden = !f; if (f) { const a = Math.atan2(me.x - goal.x, me.z - goal.z) - me.yaw; $('w-fol').classList.toggle('on', Math.cos(a) < .7); } }
  if (!$('top').hidden) { sigPanel(); show('goal', !!goal); if (goal) { const p = G.mode === 'walk' ? me : { x: cam.position.x, z: cam.position.z }, dx = goal.x - p.x, dz = goal.z - p.z, e = eul.setFromQuaternion(cam.quaternion, 'YXZ').y; write('g-text', `${goal.text} ${Math.round(Math.hypot(dx, dz))}m`); $('g-arrow').style.transform = `rotate(${Math.atan2(dx, -dz) + e}rad)`; } }
}
// 이름표가 휠체어 이용 승객을 가리지 않게, 승객이 차지하는 자리(MAN)에 걸치는 이름표는 숨긴다. 타는 동안에는 경사판 이름표만 문 위에 띄운다
const MAN = [[.3, .35, -5.45], [1.05, .35, -4.4], [.3, 1.75, -5.2], [1.05, 1.75, -4.9]], TAGS = [['휠체어 자리', .72, 1.98, -5.05], ['경사판 나오는 문', -1.15, 2.1, -6.15], ['교통약자석', .96, 1.95, -6.9], ['낮은 하차벨', 1.1, 1.15, -5.68], ['낮은 바닥, 계단 없음', 0, .36, -5.4]];
function tags() { const r = G.run, on = G.mode === 'ride' && r && !r.skip && !r.chase && !G.pause; if ($('tags').hidden === on) show('tags', on); if (!on) return; const W = TAGS.w || (TAGS.w = [...$('tags').childNodes].map(e => e.offsetWidth || 80)); const boxes = [], m = [1e9, 1e9, -1e9, -1e9], ride = Bus.wait && Bus.wait.bus && Bus.wait.bus.g === r.bus.g, late = !ride || Bus.wait.t > 4.3; if (ride && late) for (const q of MAN) { pv.copy(local(r.bus.g, ...q)).project(cam); const X = (pv.x + 1) / 2 * VW, Y = (1 - pv.y) / 2 * VH; if (pv.z < 1) { m[0] = Math.min(m[0], X); m[1] = Math.min(m[1], Y); m[2] = Math.max(m[2], X); m[3] = Math.max(m[3], Y); } }
  $('tags').childNodes.forEach((e, i) => { const [, x, y, z] = TAGS[i]; pv.copy(local(r.bus.g, x, y, z)); const d = pv.distanceTo(cam.position); pv.project(cam); const X = (pv.x + 1) / 2 * VW, w = W[i]; let Y = (1 - pv.y) / 2 * VH; for (const b of boxes) if (Math.abs(b.x - X) < (b.w + w) / 2 + 6 && Math.abs(b.y - Y) < 34) Y = b.y + 36; const ok = pv.z < 1 && d < 7 && X > w / 2 && X < VW - w / 2 && Y > 190 && Y < VH - 90 && (late || i === 1) && !(X + w / 2 > m[0] && X - w / 2 < m[2] && Y + 14 > m[1] && Y - 14 < m[3]); e.style.visibility = ok ? '' : 'hidden'; e.style.transform = `translate(${Math.round(X - w / 2)}px,${Math.round(Y - 14)}px)`; if (ok) boxes.push({ x: X, y: Y, w }); }); }
function pins() { if ($('pins').hidden) return; if (!PINS.w) PINS.w = PINS.map(p => p.w = p.el.offsetWidth || 90); // 이름표 폭은 한 번만 잰다. 매번 재면 그때마다 화면 배치를 다시 한다
  const boxes = []; PINS.map(p => { pv.set(p.x, p.y, p.z).project(cam); return { p, z: pv.z, x: (pv.x + 1) / 2 * VW, y: (1 - pv.y) / 2 * VH }; }).sort((a, b) => a.z - b.z).forEach(q => { const e = q.p.el, w = q.p.w; let y = q.y - 60; for (const b of boxes) if (Math.abs(b.x - q.x) < (b.w + w) / 2 + 4 && Math.abs(b.y - y) < 44) y = b.y - 46; const on = q.z < 1 && q.x > 0 && q.x < VW && y > 4 && y < VH - 70; e.style.visibility = on ? '' : 'hidden'; e.style.transform = `translate(${Math.round(q.x - w / 2)}px,${Math.round(y)}px)`; if (on) boxes.push({ x: q.x, y, w }); }); }
// 브루미가 화면에 보이면 머리 위에, 안 보이면 안내판 아래에 말풍선을 띄운다
let sayUp = false, sayT = 0, markK = 0;
let boxT = 0, boxL = '', boxV = [0, 0, 0];
function bubble(dt) {
  const e = $('say'), on = !!Brumi.line && msgT <= 0 && !$('top').hidden; if (e.hidden === on) e.hidden = !on; if (!on) return;
  write('say-t', Brumi.line); const f = G.mode === 'walk' && !!goal; if ($('say-b').hidden === f) $('say-b').hidden = !f;
  const narrow = phone.matches; if ((boxT -= dt) <= 0 || boxL !== Brumi.line) { boxT = .25; boxL = Brumi.line; boxV = [$(narrow ? 'sig' : 'task').getBoundingClientRect().bottom + 10, e.offsetWidth, e.offsetHeight]; } const [top, w, h] = boxV; let x = 0, y = 0, ok = false;
  if (Brumi.on && Brumi.m) { const mk = Brumi.mark(); markK += ((mk ? 1 : 0) - markK) * Math.min(1, dt * (mk ? 14 : 4)); pv.set(Brumi.x, Brumi.y + (1.42 + .62 * markK) * Brumi.sc, Brumi.z); const d = pv.distanceTo(cam.position); pv.project(cam); x = (pv.x + 1) / 2 * VW; y = (1 - pv.y) / 2 * VH - h - 12; ok = pv.z < 1 && d > .5 && d < 9 && x > 30 && x < VW - 30 && y > top - 46 && y + h < VH - (phone.matches ? 190 : 110); }
  if (ok !== sayUp && (sayT += dt) > .3) { sayUp = ok; sayT = 0; } else if (ok === sayUp) sayT = 0; const up = sayUp && ok; e.classList.toggle('up', up);
  const X = up ? clamp(x - w / 2, 10, VW - w - 10) : narrow ? 10 : 14, Y = up ? Math.max(top, y) : top; e.style.setProperty('--tail', Math.round(clamp(x - X, 22, w - 22)) + 'px'); e.style.transform = `translate(${Math.round(X)}px,${Math.round(Y)}px)`;
}
let calmN = 0, worst = 9, base = 1, flat = 0, capped = false;
function quality(t) { if (t > tier) { worst = Math.min(worst, t + (t > 1 ? 0 : 1)); calmN = 0; } tier = t; ratio = Math.max(.6, base * [1, .85, .72, .62, .55][t]); R.setPixelRatio(ratio); R.setSize(innerWidth, innerHeight, false); sun.castShadow = t < 4; }
// 한 번에 50장씩 재서 초당 장수(f)에 맞춰 해상도를 바꾼다. 아이폰 저전력 모드처럼 기기가 초당 30장으로 묶어 둔 때는 낮춰도 그대로이니, 두 번 낮춰도 30장이면 원래 화질로 되돌린다
function pace(f) {
  const thirty = f > 28.5 && f < 31.5; if (capped && f > 35) capped = false;
  if (capped ? f < 27 : f < 38) { flat = thirty && !capped ? flat + 1 : 0; if (flat > 2) { capped = true; flat = 0; worst = 9; quality(0); } else if (tier < 4) quality(tier + 1); }
  else { flat = 0; if (f > 57 && tier > 0 && ++calmN > 7) { calmN = 0; if (tier < worst) quality(tier - 1); } }
}
function frame(now) {
  requestAnimationFrame(frame); if (G.ready && !G.shown) { last = now; return; } const raw = (now - last) / 1000; last = now; const dt = clamp(raw, 0, .05); tick(dt); Feel.step(dt); camera(dt); Sound.step(dt); lenses(); Trail.step(); if (beacon.visible) { beacon.children[0].material.opacity = .3 + .1 * Math.sin(G.t * 3); beacon.children[1].scale.setScalar(1 + (calm ? 0 : .12 * Math.sin(G.t * 3))); } if ((hudT += dt) > .1) { hudT = 0; hud(); } pins(); tags(); bubble(dt);
  // 느린 기기에서는 해상도 → 그림자 순서로 낮추고, 여유가 있으면 되돌린다. 뒷골목을 마저 짓는 동안은 재지 않는다. 크기를 바꾸면 화면이 지워지므로 그리기 전에 한다
  if (raw < .5 && G.full) { slow += raw; if (++frames === 50) { const f = 50 / slow; slow = frames = 0; pace(f); } }
  R.render(scene, cam);
}

/* ---------- 3D 화면 준비 ----------
   셰이더(색을 칠하는 작은 프로그램) 수십 개를 하나씩 기다리지 않고 한꺼번에 맡긴 뒤, 다 되면 이어 붙인다.
   거리를 짓기 전에 먼저 맡긴다(early). 그래서 거리를 짓는 동안 그래픽 카드가 셰이더를 준비한다 */
const ghosts = [], ghost = (m, o) => { ghosts.push([m, o]); }; // 이 재질을 어떤 모양에 쓸지: still 거리 덩어리, many 여러 개를 한 번에, skin 뼈대, cast 그림자, dep 그림자용 재질
const Warm = {
  pm: null, mats: new Set(), dark: {},
  // three.js 가 맡기자마자 결과를 묻는 것을 잠시 막는다
  send(f) { const gl = R.getContext(), q = gl.getProgramParameter; gl.getProgramParameter = (p, k) => k === gl.ACTIVE_UNIFORMS ? 0 : q.call(gl, p, k); try { f(); } finally { delete gl.getProgramParameter; } },
  sky() { const l = new Set(); R.debug.checkShaderErrors = false; this.send(() => { const p = this.pm = new T.PMREMGenerator(R); p.compileEquirectangularShader(); for (const k of ['_blurMaterial', '_equirectShader', '_cubemapShader']) if (p[k]) l.add(p[k]); }); return l; },
  // 그림자를 그릴 때 쓰는 재질. 앞뒷면이 달라도 셰이더는 하나면 된다
  plain(k = '') { return this.dark[k] || (this.dark[k] = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, morphTargets: k === 'skin', skinning: k === 'skin' })); },
  // 아직 없는 거리 대신, 재질마다 점 하나짜리 모양을 세워 셰이더부터 맡긴다. 빠뜨린 것이 있어도 all 에서 마저 맡긴다
  early() {
    const box = new T.Group(), env = scene.environment, [a, b] = [3, 4].map(w => { const g = new T.BufferGeometry(); for (const [k, n] of [['position', 3], ['normal', 3], ['uv', 2], ['color', w]]) g.setAttribute(k, new T.BufferAttribute(new Float32Array(n), n)); g.morphAttributes.position = [g.attributes.position]; return g; });
    for (const [m, o] of ghosts) { const g = o.still ? b : a, e = o.kind ? new T[o.kind](g, m) : o.many ? new T.InstancedMesh(g, m, 1) : o.skin ? new T.SkinnedMesh(g, m) : new T.Mesh(g, m); if (o.many) e.instanceColor = new T.InstancedBufferAttribute(new Float32Array(3), 3); if (o.skin) e.skeleton = { bones: [] }; e.castShadow = !!o.cast; if (o.dep) e.customDepthMaterial = o.dep; box.add(e); }
    if (!LOW) scene.environment = SOONE; scene.add(box); this.all(); scene.remove(box); scene.environment = env; ghosts.length = 0;
  },
  all() {
    const swap = [], fog = scene.fog, env = scene.environment, rt = new T.WebGLRenderTarget(4, 4); scene.traverse(o => { if (o.material) swap.push([o, o.material]); });
    this.send(() => {
      for (const [o, m] of swap) if (o.userData.dark) o.material = null; else this.mats.add(m); // dark: 그림자만 드리우는 모양
      R.compile(scene, cam);
      for (const [o] of swap) { if (o.castShadow && !o.customDepthMaterial) o.customDepthMaterial = this.plain(o.isSkinnedMesh ? 'skin' : o.isInstancedMesh ? 'many' : ''); if (o.material = o.castShadow ? o.customDepthMaterial : null) this.mats.add(o.material); }
      scene.fog = scene.environment = null; R.setRenderTarget(rt); R.compile(scene, cam); R.setRenderTarget(null);
    });
    for (const [o, m] of swap) o.material = m; scene.fog = fog; scene.environment = env; rt.dispose(); for (const m of this.mats) R.properties.get(m).__version = m.version; // 처음 그릴 때 다시 고르지 않는다
  },
  // some: 이 재질들만 기다린다
  async done(some, most = 20000) {
    const gl = R.getContext(), x = gl.getExtension('KHR_parallel_shader_compile'), t = performance.now(), P = () => some ? [...some].map(m => R.properties.get(m).currentProgram).filter(Boolean) : R.info.programs; if (x) while (P().some(p => p.getUniforms().seq.length === 0 && !gl.getProgramParameter(p.program, x.COMPLETION_STATUS_KHR)) && performance.now() - t < most) await new Promise(r => setTimeout(r, 12));
    for (const p of P()) { const u = p.getUniforms(); if (!u.seq.length) { const n = new u.constructor(gl, p.program); u.seq = n.seq; u.map = n.map; } }
    for (const m of some || this.mats) { const q = R.properties.get(m); if (q.currentProgram) { const u = q.currentProgram.getUniforms(); q.uniformsList = u.constructor.seqWithValue(u.seq, q.uniforms); } } if (!some) this.mats.clear();
  },
  /* 3D 화면이 처음 나오는 순간에 그림 수십 MB와 모양을 한꺼번에 보내면 휴대폰이 잠깐 멈춘다. 셰이더를 기다리는 동안 한 장씩 미리 보낸다 */
  async feed() {
    const l = new Set([noiseTex, People.bone.value]); scene.traverse(o => { for (const m of [o.material, o.customDepthMaterial]) if (m) for (const k in m) if (m[k] && m[k].isTexture && m[k].image) l.add(m[k]); });
    let t = performance.now(); for (const x of l) if (x && x.version) { R.initTexture(x); if (performance.now() - t > 6) { await breath(); t = performance.now(); } }
  },
  // 모양은 보이지 않는 점 하나 크기로 조금씩 미리 그려 둔다. 그래픽 카드가 처음 그릴 때 하는 준비도 이때 끝난다. 길에서 볼 때와 하늘에서 볼 때 쓰는 차례표를 모두 보낸다
  seen: new WeakSet(),
  async draw() {
    const leaf = o => o.isMesh || o.isLine || o.isPoints, road = [], air = []; scene.traverse(o => { if (!leaf(o) || this.seen.has(o) || o.userData.dark) return; this.seen.add(o); const u = o.geometry.userData; if (u.road) road.push([o, u.road.i]); air.push([o, u.road ? u.air.i : null]); }); const todo = [...road, ...air];
    let t = performance.now(); while (todo.length && !G.shown) {
      let n = 0; const l = []; while (todo.length && n < 1e6) { const [o, i] = todo[0]; if (l.some(q => q[0] === o)) break; const g = o.geometry; for (const k in g.attributes) { const a = g.attributes[k]; n += a.count * a.itemSize * 2; } l.push(todo.shift()); if (i || g.index) n += (i || g.index).count * 2; }
      const was = [], sh = R.shadowMap.needsUpdate; scene.traverse(o => { was.push([o, o.visible]); o.visible = !leaf(o); }); for (const q of l) { const [o, i] = q, g = o.geometry; q.push(o.frustumCulled, o.count, g.instanceCount); o.visible = true; o.frustumCulled = false; if (o.isInstancedMesh) o.count = 1; else if (g.isInstancedBufferGeometry) g.instanceCount = 1; if (i) { g.setIndex(i); g.setDrawRange(0, i.count); } }
      R.shadowMap.needsUpdate = false; R.setScissorTest(true); R.setScissor(0, 0, 1, 1); R.render(scene, cam); R.setScissorTest(false); R.shadowMap.needsUpdate = sh;
      for (const [o, , c, k, q] of l) { o.frustumCulled = c; if (o.isInstancedMesh) o.count = k; else if (o.geometry.isInstancedBufferGeometry) o.geometry.instanceCount = q; } for (const [o, v] of was) o.visible = v; if (performance.now() - t > 6) { await breath(); t = performance.now(); }
    }
  },
};

/* ---------- 시작 ---------- */
// 준비가 덜 됐을 때 누르면 기억해 두었다가, 다 되면 바로 시작한다
const ROLES = { ride: () => start('ride'), bus: () => start('bus'), car: () => start('car'), look: () => { resetWorld(); fly('n'); }, share: () => share() }; let wish = '', prog = 0;
const progress = v => { prog = Math.max(prog, v); $('load').textContent = (wish ? '준비되면 바로 시작할게요 ' : '거리를 준비하는 중 ') + Math.round(prog * 100) + '%'; $('load').style.setProperty('--p', prog * 100 + '%'); };
// 3D 화면은 거리를 다 지었거나, 그전에 체험을 시작할 때 보여 준다. 하늘에서 보는 화면과 사진은 다 지은 뒤에
const reveal = () => { if (G.shown) return; G.shown = 1; document.body.classList.add('ready'); }, can = k => k === 'look' || k === 'share' ? G.full : G.ready;
const launch = () => { if (wish && !can(wish)) return; for (const b of ['ride', 'bus', 'car', 'look']) $('r-' + b).classList.remove('wait'); show('load', 0); if (wish) { const k = wish; wish = ''; setTimeout(() => ask(k), 60); } };
const ask = k => { if (can(k)) { wish = ''; launch(); reveal(); return ROLES[k](); } show('load', 1); wish = k; for (const b of ['ride', 'bus', 'car', 'look']) $('r-' + b).classList.toggle('wait', b === k); progress(prog); };
for (const k of ['ride', 'bus', 'car', 'look']) $('r-' + k).onclick = () => ask(k); $('m-share').onclick = () => ask('share');
// 주소 뒤에 #look(360° 둘러보기), #ride, #bus, #car 를 붙이면 메뉴를 거치지 않고 바로 시작한다. 웹 안에서 열면 로고는 웹 첫 화면으로 간다
const from = location.hash.slice(1); $('roles').onclick = null; if (['ride', 'bus', 'car', 'look'].includes(from)) ask(from); if (PRE.wish) ask(PRE.wish); // 이 파일이 오기 전에 누른 것 (index.html)
if (location.pathname.includes('/web/brt-3d')) { const a = document.querySelector('#menu .logo'); a.href = '../'; a.removeAttribute('target'); }
async function boot(art) {
  try { R = new T.WebGLRenderer({ canvas: $('view'), antialias: true, powerPreference: 'high-performance' }); } catch (e) { $('load').textContent = '이 브라우저에서는 3D 화면(WebGL)을 켤 수 없어요. 다른 브라우저로 열어 주세요.'; return; }
  ratio = base = Math.min(devicePixelRatio || 1, LOW ? 1.4 : 1.6); R.setPixelRatio(ratio); R.outputEncoding = T.sRGBEncoding; R.toneMapping = T.ACESFilmicToneMapping; R.shadowMap.enabled = true; R.shadowMap.type = LOW ? T.PCFShadowMap : T.PCFSoftShadowMap; R.shadowMap.autoUpdate = false;
  const mirror = Warm.sky(); await breath(); scene = new T.Scene(); scene.fog = new T.Fog(0xffffff, 160, 1050); cam = new T.PerspectiveCamera(57, 1, 1, 2600); cam.position.set(0, 90, -200);
  sky = new T.Mesh(new T.SphereBufferGeometry(1900, 24, 24), new T.MeshBasicMaterial({ map: SOON, side: T.BackSide, fog: false, depthWrite: false, toneMapped: false })); sky.material.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\ngl_Position.z=gl_Position.w;'); }; sky.material.customProgramCacheKey = () => 'sky'; sky.renderOrder = FRONT.sky; scene.add(sky); // 하늘은 맨 뒤에 붙여 두고 마지막에, 빈 곳만 칠한다
  hemi = new T.HemisphereLight(0xffffff, 0x888888, .7); sun = new T.DirectionalLight(0xffffff, 1.3); sun.castShadow = true; sun.shadow.mapSize.setScalar(LOW ? 1024 : 2048); sun.shadow.camera.near = 20; sun.shadow.camera.far = 520; sun.shadow.bias = -.0006; sun.shadow.normalBias = .06; scene.add(hemi, sun, sun.target); Still.init(R, sun);
  $('view').addEventListener('webglcontextrestored', () => { const k = G.run ? G.run.kind : G.mode === 'menu' ? '' : 'look'; history.replaceState(null, '', location.pathname + location.search + (COURSES[k] && k !== 'in' || k === 'look' ? '#' + k : k ? '#look' : '')); location.reload(); }); // 휴대폰이 그래픽 메모리를 거둬 가면 보던 체험부터 다시 연다
  Pose.init(); citySkins(); Bus.skins(); carSkins(); People.skins(); Brumi.skins(); { const o = { side: T.DoubleSide, fog: false }; ghost(new T.MeshLambertMaterial({ vertexColors: true }), {}); ghost(new T.MeshBasicMaterial(o), {}); ghost(new T.MeshBasicMaterial({ ...o, map: SOON, toneMapped: false }), {}); } Warm.early(); await breath(); // 끝의 셋: 승용차 실내, 목표 기둥, 바닥 안내선
  progress(.12); const bus = art.then(() => Bus.init(scene)); city = await buildCity(scene, art, v => progress(.12 + v * .58)); await bus; await breath(); Traffic.init(scene); progress(.75); await crew; People.data = ART.rig && ART.people.width > 8 ? { json: ART.rig, img: ART.people } : null; People.init(scene); await breath(); Brumi.init(scene, ART.pal); progress(.8);
  myBus = makeBus(); myCar = new T.Group(); { const m = new T.InstancedMesh(carGeo(false), carMat(), 1); m.setMatrixAt(0, new T.Matrix4()); m.setColorAt(0, new T.Color('#c23a2c').convertSRGBToLinear()); m.frustumCulled = false; m.castShadow = m.receiveShadow = true; const c = carCabin(); myCar.add(m, c); myCar.userData.wheel = c.userData.wheel; myCar.rotation.order = 'YXZ'; } myBus.visible = myCar.visible = false; scene.add(myCar);
  beacon = new T.Group(); const bm = new T.MeshBasicMaterial({ color: 0xffcb2e, transparent: true, opacity: .35, side: T.DoubleSide, depthWrite: false, fog: false }), c1 = new T.Mesh(new T.CylinderBufferGeometry(.5, .5, 9, 24, 1, true), bm); c1.position.y = 4.5; const ring = new T.Mesh(new T.RingBufferGeometry(.75, 1.05, 36), new T.MeshBasicMaterial({ color: 0xffcb2e, side: T.DoubleSide, fog: false, polygonOffset: true, polygonOffsetFactor: -10, polygonOffsetUnits: -10 })); ring.rotation.x = -Math.PI / 2; ring.position.y = .06; beacon.add(c1, ring); beacon.visible = false; scene.add(beacon); Trail.init(scene);
  lensRow('s-brt', [['bus', 'r'], ['bus', 'y'], ['bus', 'g']]); lensRow('s-gen', [['dot', 'r'], ['dot', 'y'], ['dot', 'g']]);
  bind(); await Warm.done(mirror); setTime('day'); await city.near; await Traffic.going; await breath(); progress(.85); Warm.all(); const rest = city.rest(), fed = Warm.feed(); await Warm.done(); await fed; progress(.92); await Warm.draw(); Rest.hush = 1; progress(.95); await breath(); // 셰이더를 기다리는 동안 뒷골목을 마저 짓는다
  requestAnimationFrame(async t => { last = t; frame(t); G.ready = 1; Rest.hush = 0; launch(); await breath(); await rest; if (!G.shown) await Warm.draw(); G.full = 1; reveal(); launch(); });
}
if (typeof THREE === 'undefined') $('load').textContent = '3D 라이브러리를 불러오지 못했어요. 인터넷 연결을 확인하고 새로고침해 주세요.';
else {
  // 휴대폰은 글자가 든 그림을 미리 그려 두어 글꼴을 기다리지 않는다
  const art = loadArt(), wait = () => Promise.race([Promise.all([signFont(), LOW ? 0 : shopFont()]), new Promise(r => setTimeout(r, 2500))]).catch(() => { }), fonts = LOW ? art.then(() => BusArt.baked() ? 0 : wait()) : wait();
  progress(.05); boot(Promise.all([fonts, art])); // 그림을 받는 동안 거리 모양부터 만든다
}
