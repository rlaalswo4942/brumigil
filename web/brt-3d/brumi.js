/* 브루미: 걸을 때는 다음 갈 곳에 먼저 가서 기다리고, 버스와 승용차에는 같이 타서 미션을 돕는 길동무.
   팀이 만든 app/character/motions 의 브루미 동작 6개(brt_*.glb)를 가볍게 줄여 담은 a/brumi.bin 을 읽는다. */
'use strict';
const Brumi = {
  m: null, x: 0, y: 0, z: 0, ry: 0, sc: 1, v: 0, on: false, line: '', cue: '', once: 0, ready: 0,
  skins() {
    if (this.s) return this.s;
    const mat = new T.MeshStandardMaterial({ vertexColors: true, roughness: .6, skinning: true, morphTargets: true, envMapIntensity: .8 });
    mat.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(.16,roughnessFactor,step(.012,vColor.g));').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n{float rim=pow(1.-abs(dot(normalize(vNormal),normalize(vViewPosition))),3.);totalEmissiveRadiance+=diffuseColor.rgb*(.05+.22*rim);}'); };
    ghost(mat, { skin: 1, cast: 1 }); return this.s = mat;
  },
  init(scene, D) {
    if (ART.solid) { let p = 0; for (const v of ART.solid.d.split(' ')) this.solid.add(p += parseInt(v, 36)); }
    if (!D) return;
    const get = k => D.s[D.dir[k]], float = (a, s) => Float32Array.from(a, v => v / 32767 * s);
    const g = new T.BufferGeometry(), p = float(get('p'), D.ps), n = p.length / 3, c = get('c'), cl = new Float32Array(n * 3); for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) cl[i * 3 + k] = Math.pow(c[i * 4 + k] / 255, 2.2);
    // 느낌표와 물음표는 거리 배경에서도 눈에 띄게 아래쪽을 붙잡고 키운다
    { const ix = get('ix'); for (const [a, b] of [[D.parts[0], D.parts[1]], [D.parts[1], D.parts[2]]]) { const V = [...new Set(ix.subarray(a, b))], lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const v of V) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], p[v * 3 + k]); hi[k] = Math.max(hi[k], p[v * 3 + k]); } const o = [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, hi[2]]; for (const v of V) for (let k = 0; k < 3; k++) p[v * 3 + k] = o[k] + (p[v * 3 + k] - o[k]) * (k || a === D.parts[0] ? 1.6 : 2.3); } }
    g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('normal', new T.BufferAttribute(get('n'), 3, true)); g.setAttribute('color', new T.BufferAttribute(cl, 3)); g.setAttribute('skinIndex', new T.BufferAttribute(get('si'), 4)); g.setAttribute('skinWeight', new T.BufferAttribute(get('sw'), 4, true)); g.setIndex(new T.BufferAttribute(get('ix'), 1));
    // 표정: 움직이는 점만 담겨 있어서 펼쳐 쓴다
    g.morphTargetsRelative = true; g.morphAttributes.position = D.morph.map((_, i) => { const a = new Float32Array(n * 3), I = get('mi' + i), d = get('m' + i); I.forEach((v, q) => { for (let k = 0; k < 3; k++) a[v * 3 + k] = d[q * 3 + k] / 32767 * D.ms; }); return new T.BufferAttribute(a, 3); });
    const mat = this.skins();
    const m = this.m = new T.SkinnedMesh(g, mat), bones = D.names.map(() => new T.Bone()); D.parent.forEach((q, i) => { (q < 0 ? m : bones[q]).add(bones[i]); });
    const ib = get('ib'), inv = bones.map((_, i) => new T.Matrix4().fromArray(ib, i * 16)); m.bind(new T.Skeleton(bones, inv), new T.Matrix4()); m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; m.visible = false; m.updateMorphTargets(); scene.add(m);
    this.bones = bones; this.rest = D.rest.map(r => new T.Quaternion(r[3], r[4], r[5], r[6])); this.gain = D.names.map(n => /thigh/.test(n) ? 2.1 : /upperarm/.test(n) ? 2.6 : /ear|foot/.test(n) ? 1.8 : 0); this.B = Object.fromEntries(D.names.map((n, i) => [n, i])); const b = this.B, R = ['upperarm.R', 'cuff.R', 'hand.R'].map(n => b[n]), L = ['upperarm.L', 'cuff.L', 'hand.L'].map(n => b[n]); this.hands = [L, R]; this.ARMS = [['Wave', R, 1.33], ['Jump', [...L, ...R], 1.1], ['Wave', R, 2.66], ['IdleThink', [...L, ...R], 2.2]]; this.up = ['BRT_Rig', 'root', 'hips', 'spine'].map(n => bones[b[n]]);
    this.parts = D.parts; this.N = bones.length * 10; this.K = D.morph.length; this.clips = {}; D.clips.forEach((c, i) => { this.clips[c.n] = { ...c, t: get('t' + i), w: get('w' + i) }; }); this.ts = D.ts / 32767;
    this.now = new Float32Array(this.N + this.K); this.from = new Float32Array(this.N + this.K); this.mix = 1; this.t = 0; this.cur = 'Idle';
  },
  mark() { return this.show[this.cur] === 2 && (this.cur !== 'IdleThink' || this.t % this.clips.IdleThink.len < 2.85); }, // 머리 위에 느낌표나 물음표가 떠 있나
  show: { IdleThink: 2, Notice: 2, MapRead: 3 }, seq: [], idle: 0, n: 0, had: 0,
  chain(...l) { this.once = 0; this.play(l[0], 1); this.seq = l.slice(1); },
  // 누르거나 심심할 때 하는 몸짓
  trick(all) { const l = [['Wave'], ['MapRead'], ['IdleThink'], ...(all ? [['Jump', 'Wave'], ['Notice', 'Jump'], ['Wave', 'Wave']] : [])]; this.face([2, 1, 4][this.n % 3], 1.6); this.chain(...l[this.n++ % l.length]); },
  play(n, once) { this.seq = []; if (this.cur === n && !once || !this.clips[n]) return; this.had = this.show[this.cur] || 0; this.from.set(this.now); this.mix = 0; this.cur = n; this.t = 0; this.once = once ? this.clips[n].len : 0; },
  // 뼈 자리를 두 장 사이에서 이어 붙이고, 동작이 바뀔 때는 부드럽게 섞는다
  pose(dt, rate) {
    const c = this.clips[this.cur], N = this.N, K = this.K, o = this.now, F = this.from; this.t += dt * rate; if (this.once && (this.once -= dt) <= 0) { const s = this.seq; if (s.length) this.chain(...s); else { this.once = 0; this.play('Idle'); } return this.pose(0, 1); }
    const f = ((this.t / c.len % 1) + 1) % 1 * (c.F - 1), a = Math.floor(f), k = f - a, A = a * N, B = Math.min(c.F - 1, a + 1) * N, s = this.ts; this.mix = Math.min(1, this.mix + dt * 5); const q = this.mix * this.mix * (3 - 2 * this.mix);
    for (let i = 0; i < N; i++) o[i] = (c.t[A + i] * (1 - k) + c.t[B + i] * k) * s; for (let i = 0; i < K; i++) o[N + i] = (c.w[a * K + i] * (1 - k) + c.w[B / N * K + i] * k) / 255;
    if (q < 1) { for (let b = 0; b < N; b += 10) { const d = o[b + 3] * F[b + 3] + o[b + 4] * F[b + 4] + o[b + 5] * F[b + 5] + o[b + 6] * F[b + 6]; if (d < 0) for (let i = 3; i < 7; i++) F[b + i] = -F[b + i]; } for (let i = 0; i < N + K; i++) o[i] = F[i] + (o[i] - F[i]) * q; }
    this.wave(dt); this.mood(dt);
    this.bones.forEach((b, i) => { i *= 10; b.position.set(o[i], o[i + 1], o[i + 2]); b.quaternion.set(o[i + 3], o[i + 4], o[i + 5], o[i + 6]).normalize(); b.scale.set(o[i + 7], o[i + 8], o[i + 9]); }); for (let i = 0; i < K; i++) this.m.morphTargetInfluences[i] = this.out[i];
    this.body(dt);
    this.m.geometry.setDrawRange(0, this.parts[Math.max(this.show[this.cur] || 0, this.mix < 1 ? this.had : 0)]);
  },
  // 걸으면서도 팔로 인사하고 만세를 한다: 다른 동작에서 팔만 빌려 온다
  arm: null, armW: 0, armT: 0, armN: 0,
  wave(dt) {
    const w = this.cur === 'Walk'; if (w && !this.arm && (this.armT += dt) > 2.6) { this.armT = 0; const [n, b, s] = this.ARMS[this.armN++ % 4]; this.arm = { c: this.clips[n], b, s, t: 0 }; this.face(n === 'IdleThink' ? 5 : n === 'Jump' ? 1 : 2, s); }
    const A = this.arm; if (!A) return; A.t += dt; const on = w && A.t < A.s; this.armW += ((on ? 1 : 0) - this.armW) * Math.min(1, dt * 9); if (!on && this.armW < .02) { this.arm = null; this.armW = 0; return; }
    const c = A.c, N = this.N, f = (A.t / c.len % 1) * (c.F - 1), a = Math.floor(f), k = f - a, P = a * N, Q = Math.min(c.F - 1, a + 1) * N, o = this.now, s = this.ts, W = this.armW;
    for (const b of A.b) { const i = b * 10; let d = 0; for (let j = 3; j < 7; j++) d += o[i + j] * c.t[P + i + j]; d = d < 0 ? -1 : 1; for (let j = 0; j < 7; j++) { const v = (c.t[P + i + j] * (1 - k) + c.t[Q + i + j] * k) * s * (j > 2 ? d : 1); o[i + j] += (v - o[i + j]) * W; } }
  },
  /* 표정: 몸짓에 표정이 없을 때 계속 바꿔 주고, 말할 때는 입을 움직이고, 가끔 눈을 깜빡인다
     0 활짝 웃는 입, 1 오, 2 일자 입, 3 웃는 눈, 4 위 보기 */
  FACES: [{ 0: 1 }, { 0: 1, 3: 1 }, { 3: 1 }, { 1: 1 }, { 0: .7, 4: 1 }, { 2: 1, 4: 1 }, { 2: 1 }], out: new Float32Array(5), fw: new Float32Array(5), fi: 0, ft: 0, fn: 0, talk: 0, tk: 0, blink: 0, bt: 0,
  face(i, s) { this.fi = i; this.ft = s; },
  mood(dt) {
    const o = this.now, N = this.N, K = this.K, F = this.fw; if ((this.ft -= dt) < 0) this.face([1, 0, 2, 3, 1, 4, 0, 5][this.fn++ % 8], [1.8, 1.4, 1.1, 1.2][this.fn % 4]);
    if ((this.bt += dt) > 2.7) this.bt = 0; const f = this.FACES[this.fi], bl = this.bt < .13 && !f[3] ? 1 : 0, sp = this.talk > 0; this.talk -= dt; this.tk += ((sp ? 1 : 0) - this.tk) * Math.min(1, dt * 14); let own = 0; for (let i = 0; i < K; i++) own = Math.max(own, o[N + i]);
    const m = .5 + .5 * Math.sin(this.talk * 17), tk = this.tk; for (let i = 0; i < K; i++) { F[i] += ((f[i] || 0) - F[i]) * Math.min(1, dt * 11); let v = o[N + i] + F[i] * (1 - own); if (i < 3) v = v * (1 - tk) + (i === 1 ? (m > .55 ? 1 : 0) : i === 0 ? .7 : 0) * tk; if (i === 3) v = Math.max(v, bl); this.out[i] = v; }
    const O = this.out; if (O[1] > .5) { O[0] = O[2] = 0; O[1] = 1; } else O[1] = 0; // '오' 입은 중간 모양이 꼬여 보여서 한 번에 바꾼다
  },
  // 고개를 돌려 나를 바라본다
  eye: new T.Vector3(), hy: 0, hp: 0, gq: new T.Quaternion(), gr: new T.Quaternion(), ge: new T.Euler(0, 0, 0, 'YXZ'),
  gaze(dt) {
    const dx = this.eye.x - this.x, dz = this.eye.z - this.z, w = { MapRead: .35, IdleThink: .6 }[this.cur], g = w === undefined ? 1 : w, a = Math.atan2(dx, dz) - this.ry, k = Math.min(1, dt * 8);
    this.hy += (clamp(Math.atan2(Math.sin(a), Math.cos(a)), -1, 1) * g - this.hy) * k; this.hp += (clamp(Math.atan2(this.eye.y - this.y - .85 * this.sc, Math.hypot(dx, dz)), -.35, .5) * g - this.hp) * k;
    const P = this.gq.identity(); for (const b of this.up) P.multiply(b.quaternion); const q = this.gr.setFromEuler(this.ge.set(-this.hp, this.hy, 0)).multiply(P), h = this.bones[this.B.head].quaternion; q.multiply(h); h.copy(P.conjugate()).multiply(q);
  },
  // 걷는 동작은 머리에 가려 잘 안 보여서 팔다리를 크게 흔들고, 몸은 통통 튀며 좌우로 기운다
  gait: 0, hop: 0, sway: 0, lean: 0, q: new T.Quaternion(), old: [],
  body(dt) {
    const on = this.cur === 'Walk' ? 1 : 0; this.gait += (on - this.gait) * (dt ? Math.min(1, dt * 8) : 1); const g = this.gait, p = this.t / this.clips.Walk.len * TAU; if (g < .01) { this.hop = this.sway = this.lean = 0; return; }
    if (on) this.gain.forEach((k, i) => { if (!k) return; const b = this.bones[i].quaternion, r = this.rest[i], q = this.q.copy(r).conjugate().multiply(b); if (q.w < 0) q.set(-q.x, -q.y, -q.z, -q.w); const m = 1 + (k - 1) * g * (this.arm && this.arm.b.includes(i) ? 1 - this.armW : 1); q.set(q.x * m, q.y * m, q.z * m, q.w).normalize(); this.old[i] = (this.old[i] || new T.Quaternion()).copy(b); b.copy(r).multiply(q); });
    // 손과 소매는 팔뼈에 붙어 있지 않아서, 팔을 더 흔든 만큼 어깨를 축으로 같이 돌린다
    if (on) for (const [a, ...l] of this.hands) { const A = this.bones[a], q = this.q.copy(A.quaternion).multiply(this.old[a].conjugate()); for (const i of l) { const h = this.bones[i]; h.position.sub(A.position).applyQuaternion(q).add(A.position); h.quaternion.premultiply(q); } }
    this.hop = calm ? 0 : g * .05 * (1 - Math.cos(p * 2)) / 2; this.sway = calm ? 0 : g * .06 * Math.cos(p); this.lean = g * .06 * this.dir;
  },
  // 말풍선. cue 가 바뀔 때만 몸짓을 한다
  say(text, cue = '', id = text) { this.line = text; if (id === this.id) return; this.id = id; this.talk = clamp(text.length * .075, 1, 2.8); if (cue) this.play(cue, cue !== 'StopSign'); else if (this.cur === 'StopSign') this.play('Idle'); },
  hush() { this.line = ''; this.id = ''; if (this.cur === 'StopSign') this.play('Idle'); },
  put(x, y, z, ry, sc) { this.x = x; this.y = y; this.z = z; this.ry = ry; this.sc = sc; },
  turn(to, dt, k = 8) { let d = to - this.ry; d = Math.atan2(Math.sin(d), Math.cos(d)); this.ry += d * Math.min(1, dt * k); },
  /* 걷는 체험: 따라다니지 않는다. 설명을 마치면 다음 자리로 물러가, 나를 보고 서서 기다린다 */
  dir: 1, hd: 0, solid: new Set(), crowd: [], run: null, leg: -1, to: null, hold: 0, ct: 0, from0: [0, 0], mx: 0, mz: 0, still: 0, look: 0,
  // 단계마다 물러가 설 곳. 여러 점이면 차례로 지난다 (횡단보도를 벗어나지 않게)
  // 내 앞을 한 걸음 옆으로 비켜 걷는 길이다. 승강장에서는 줄과 휠체어 자리를 지나, 점자블록 안쪽 빈자리에 선다
  WAY: { 0: [[-22.4, -322.9], [-20.3, -321.7]], 1: [[-20.4, -320.4], [-6.7, -320.8]], 2: [[-6.3, -322.6], [-5.6, -326], [-5.6, -328.5], [-5.7, -331.5], [-4.42, -333.4], [-4.42, -338.6], [-4.58, -339.7]], 5: [[-5.7, 331], [-5.8, 327], [-6.9, 323.5]], 6: [[-7.2, 320.4], [-20.5, 320.4], [-22.5, 321]] },
  // a/solid.json: 인도와 횡단보도에서 기둥, 볼라드, 난간이 차지하는 25cm 칸. 거리를 바꾸면 다시 만들어야 한다
  hit(x, z, r) { const n = Math.ceil(r * 4), a = x * 4 + 120, b = z * 4 + 1760, X = Math.floor(a), Z = Math.floor(b), q = (r * 4 + .5) ** 2; for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) if ((X + i + .5 - a) ** 2 + (Z + j + .5 - b) ** 2 < q && this.solid.has((Z + j) * 240 + X + i)) return true; return false; },
  busy(x, z, r) { for (const o of this.crowd) if ((o.x - x) ** 2 + (o.z - z) ** 2 < r * r) return true; return false; },
  can(x, z, r = .42, g = .85) { const q = zone(x, z); return (q.k === 'walk' || q.k === 'cross') && !this.hit(x, z, r) && !this.busy(x, z, g); },
  seen(x, z) { const dx = x - me.x, dz = z - me.z, d = Math.hypot(dx, dz) || 1, a = Math.atan(Math.tan(cam.fov * Math.PI / 360) * cam.aspect) + .12; return (-dx * Math.sin(me.yaw) - dz * Math.cos(me.yaw)) / d > Math.cos(a); },
  // 화면 가로 절반이 앞 1m 에서 몇 m 인가. 걷는 화면의 시야각은 camera() 와 같다
  half() { return Math.tan((cam.aspect > 1 ? 66 : 78) * Math.PI / 360) * cam.aspect; },
  near(R) { this.crowd = People.list.filter(o => !o.gone && !o.rider && o.x !== undefined && Math.abs(o.x - me.x) < R && Math.abs(o.z - me.z) < R); if (Bus.wait && Math.hypot(Bus.wait.x - me.x, Bus.wait.z - me.z) < R) this.crowd.push(Bus.wait); },
  // 내 앞 f, 오른쪽 r 에 서면 온몸이 화면에 들어오고 사람이나 기둥과 겹쳐 보이지 않나
  free(f, r) {
    const s = Math.sin(me.yaw), c = Math.cos(me.yaw), u = r / f, e = .6 / f; if (f < 1 || Math.abs(u) + e > this.half() * .97) return false;
    for (const o of this.crowd) { const a = o.x - me.x, b = o.z - me.z, F = -a * s - b * c; if (F > .4 && F < 8 && Math.abs((a * c - b * s) / F - u) < e + .32 / F) return false; }
    for (let t = .5; t < f - .4; t += .25) for (const w of [-.35, 0, .35]) { const q = (r + w) * t / f; if (this.hit(me.x - s * t + c * q, me.z - c * t - s * q, .1)) return false; } return true;
  },
  // 처음 만나는 자리: 화면 안에 몸이 다 들어오고 아무것도 가리지 않는 앞 옆자리
  spots() { const h = this.half(), l = []; for (const f of [3.4, 3.9, 3.2, 4.6]) for (const w of [1, .6, .25]) for (const q of [-1, 1]) l.push([f, q * clamp((h * .85 - .6 / f) * f, .2, 1.6) * w]); return l; },
  at(f, r) { const s = Math.sin(me.yaw), c = Math.cos(me.yaw); return [me.x - s * f + c * r, me.z - c * f - s * r]; },
  find() { for (const q of this.spots()) { const [x, z] = this.at(...q); if (zone(x, z).k === 'walk' && !(Math.abs(z) > 322 && Math.abs(x) < 4.6) && this.can(x, z, .42, .7) && this.free(...q)) return [x, z]; } }, // 승강장 점자블록 위에는 서지 않는다
  meet() {
    this.near(9); const p = this.find() || [[0, -1.7], [0, 1.7], [-2, 0], [-1.5, 1.5], [-1.5, -1.5]].map(q => this.at(...q)).find(q => zone(...q).k === 'walk' && this.can(...q)) || this.at(-2, 0);
    this.put(p[0], zone(...p).y || 0, p[1], Math.atan2(me.x - p[0], me.z - p[1]), .84); this.v = 0; this.to = null;
  },
  // 물러갈 곳에 사람이 서 있으면 바로 옆 빈자리로
  spot([x, z]) { for (const [a, b] of [[0, 0], [0, .7], [0, -.7], [.6, 0], [-.6, 0], [0, 1.4], [0, -1.4], [0, 2.2], [0, -2.2]]) { const q = zone(x + a, z + b); if (q.k === 'walk' && this.can(x + a, z + b)) return [x + a, z + b]; } return [x, z]; },
  leave(k) { const l = this.WAY[k]; this.leg = k; this.to = [...l.slice(0, -1), this.spot(l[l.length - 1])]; this.from0 = [this.x, this.z]; },
  walk(dt) {
    const r = G.run, i = r ? r.i : 0, far = Math.hypot(this.x - me.x, this.z - me.z), run = key.shift && me.moving;
    if ((this.ct -= dt) < 0) { this.ct = .15; this.crowd = People.list.filter(o => !o.gone && !o.rider && o.x !== undefined && Math.abs(o.x - this.x) < 6 && Math.abs(o.z - this.z) < 6); }
    if (this.run !== r) { this.run = r; this.leg = -1; this.to = null; this.hold = 6.2; this.meet(); }
    else if (i === 5 && this.leg < 5 && this.leg !== 4) { this.leg = 4; this.hold = 3; this.meet(); }
    else if (Math.hypot(me.x - this.mx, me.z - this.mz) > .9) this.meet(); // 둘러보기에서 다른 곳으로 건너뛰면 거기서 다시 만난다
    this.mx = me.x; this.mz = me.z; const sp = Math.hypot(me.vx, me.vz), goes = sp > 1; this.still = goes ? 0 : this.still + dt;
    // 정류장에서 기다릴 때 사람에 가리거나 화면 밖이면 잘 보이는 빈자리로 옮긴다
    if (r && (i === 3 || i === 4) && !this.to && this.still > .8 && (this.look -= dt) < 0) { this.look = 1.5; this.near(9); const a = this.x - me.x, b = this.z - me.z, s = Math.sin(me.yaw), c = Math.cos(me.yaw); if (!this.free(-a * s - b * c, a * c - b * s)) { const q = this.find(); if (q) { this.to = [q]; this.from0 = [this.x, this.z]; } } }
    // 다음 자리로 갈 때인가: 설명이 끝났거나 내가 먼저 지나갔을 때, 횡단보도는 초록불일 때만
    const k = this.leg + 1, next = r && this.WAY[k], cross = k === 1 ? 'N' : k === 6 ? 'S' : ''; this.hold -= dt;
    if (!this.to && next && (k <= i || k === 2 && i === 1 && goes && far < 4.4 || k === 6 && r && (r.near || me.z < 326) || k === 1 && i === 0 && me.z > -322.5)) { const e = next[next.length - 1], late = Math.hypot(me.x - e[0], me.z - e[1]) < Math.hypot(this.x - e[0], this.z - e[1]) - .5, s = cross && Signal.get(cross, 'pedNS'); if (cross ? s.c === 'g' && s.left > (k <= i || r.near ? 5 : 8) && (this.ready += dt) > .15 : this.hold < 0 || late && this.hold < 4.5 || goes && far < 4.4) { this.leave(k); this.ready = 0; this.hold = cross ? 0 : 2.4; } }
    // 한참 뒤처졌는데 화면에 안 보이면 다음 자리에서 기다린다
    const w = k <= i && next ? next : this.to, z = w && w[w.length - 1]; if (z && far > 9 && !this.seen(this.x, this.z) && (!this.seen(...z) || far > 16) && Math.hypot(z[0] - me.x, z[1] - me.z) > 2) { if (w === next) this.leg = k; const [a, b] = this.spot(z); this.put(a, zone(a, b).y || 0, b, Math.atan2(me.x - a, me.z - b), .84); this.to = null; this.v = 0; this.hold = 2.4; }
    let tx = this.x, tz = this.z, left = 0; if (this.to) { const l = this.to; [tx, tz] = l[0]; left = Math.hypot(tx - this.x, tz - this.z); if (left < (l.length > 1 ? .5 : .12)) { l.shift(); if (!l.length) this.to = null; left = 0; } else for (let q = 1; q < l.length; q++) left += Math.hypot(l[q][0] - l[q - 1][0], l[q][1] - l[q - 1][1]); }
    // 내가 바짝 다가오면 반걸음 비켜 준다
    if (!this.to && (far < .95 || this.busy(this.x, this.z, .5))) { const h = far < .95 ? Math.atan2(this.x - me.x, this.z - me.z) : this.ry + Math.PI; for (const o of [0, .7, -.7, 1.4, -1.4, 2.2, -2.2]) { const X = this.x + Math.sin(h + o) * .5, Z = this.z + Math.cos(h + o) * .5; if (zone(X, Z).k === 'walk' && this.can(X, Z, .36, .55) && Math.hypot(X - me.x, Z - me.z) > far) { tx = X; tz = Z; left = .5; break; } } }
    const dx = tx - this.x, dz = tz - this.z, d = Math.hypot(dx, dz), last = !this.to || this.to.length < 2, E = this.to && this.to[this.to.length - 1], late2 = E && Math.hypot(me.x - E[0], me.z - E[1]) < left + 1.5, h0 = Math.atan2(dx, dz), lead = E ? Math.hypot(me.x - E[0], me.z - E[1]) - left : 9, pace = left > .02 ? Math.min(Math.max(run ? 5.6 : late2 || this.leg === 1 || this.leg === 6 ? 4.9 : 3.2, goes ? Math.min(8, sp + (4.2 - lead) * 2) : 0), last ? d * 3 + .35 : 9) : 0; /* 내가 걸으면 네 걸음쯤 앞을 지킨다. 뒤처지면 화면에서 잘리거나 안 보인다 */ this.v += (pace - this.v) * Math.min(1, dt * 7);
    if (d > .01) {
      const step = Math.min(d, .5), st = Math.min(d, this.v * dt); let h = h0; for (const o of [0, .45, -.45, .9, -.9, 1.4, -1.4]) { const X = this.x + Math.sin(h0 + o) * step, Z = this.z + Math.cos(h0 + o) * step, q = zone(X, Z).k; if ((q === 'walk' || q === 'cross') && !this.hit(X, Z, .3) && !this.busy(X, Z, .6) && Math.hypot(X - me.x, Z - me.z) > Math.min(1, far)) { h = h0 + o; break; } }
      const e = Math.atan2(Math.sin(h - this.hd), Math.cos(h - this.hd)); this.hd += this.v < .4 || d < .5 ? e : e * Math.min(1, dt * 10); this.x += Math.sin(this.hd) * st; this.z += Math.cos(this.hd) * st;
    }
    // 처음 몇 걸음은 나를 보며 뒷걸음으로, 그다음엔 앞을 보고 걷는다. 도착하면 다시 나를 본다
    this.y += ((zone(this.x, this.z).y || 0) - this.y) * Math.min(1, dt * 12); const my = Math.atan2(me.x - this.x, me.z - this.z), gone = Math.hypot(this.x - this.from0[0], this.z - this.from0[1]), ahead = this.v > .5 && this.to && (gone > 1.3 || Math.cos(my - this.hd) > 0) && left > .9; this.turn(ahead ? this.hd : my, dt, ahead ? 6 : 7);
    const c2 = Math.cos(this.hd - this.ry); if (Math.abs(c2) > .3) this.dir = c2 < 0 ? -1 : 1;
  },
  DOOR: [-3.02, -3.35, -3.7], // 문을 연 장면에서 설 자리. 덜 가거나 더 가서 세우면 난간을 피해 한 걸음 옆에 선다
  // 차 안 자리: g 안의 좌표를 그대로 따라간다
  seat(g, x, y, z, e, sc, dt) { this.eye.copy(local(g, ...e)); this.dir = 1; if (this.g !== g || this.sc !== sc || Math.abs(z - this.l[2]) > 3) { this.g = g; this.l = [x, y, z, Math.atan2(e[0] - x, e[2] - z)]; } const l = this.l, dx = x - l[0], dz = z - l[2], d = Math.hypot(dx, dz), st = Math.min(d, 1.5 * dt); this.v = d > .04 ? 1.5 : 0; if (d > .001) { l[0] += dx / d * st; l[2] += dz / d * st; } let a = Math.atan2(e[0] - l[0], e[2] - l[2]) - l[3]; l[3] += Math.atan2(Math.sin(a), Math.cos(a)) * Math.min(1, dt * 6); l[1] = y; const p = local(g, l[0], l[1], l[2]); this.put(p.x, p.y, p.z, g.rotation.y + l[3], sc); },
  // 지금 할 몸짓 고르기: 걸으면 걷고, 가만히 있으면 가끔 몸짓을 한다
  act(dt) {
    const move = this.v > (this.cur === 'Walk' ? .5 : .9); if (move) { this.idle = 0; if (this.cur !== 'Walk') { this.once = 0; this.play('Walk'); } return; }
    if (this.once || this.cur === 'StopSign') { this.idle = 0; return; } this.play('Idle'); if ((this.idle += dt) > 3.6) { this.idle = 0; if (!calm) this.trick(); }
  },
  step(dt) {
    if (!this.m) return; const r = G.run, w = G.mode; const B = Bus.wait, t = B ? B.t : 9, out = x => clamp(x / .35, 0, 1);
    // 휠체어가 지나가는 동안에는 비켜난다. 밖에서는 경사판에 오른 뒤에, 안에서는 자리에 선 뒤에 나타난다
    const pop = w === 'drive' && r.open && B ? out(t - 1.7) : w === 'walk' && B && B.bus ? Math.max(out(.3 - t - B.d), out(t - 2.8)) : w === 'ride' && B && B.bus && B.bus.g === r.bus.g ? Math.max(out(.3 - t), out(t - 4.2)) : 1; this.on = w === 'walk' && pop > 0 || w === 'ride' && !r.chase && (pop > 0 || Math.cos(look.yaw) > 0) || w === 'drive' && (!r.chase || !!r.open) && pop > 0; if (w === 'walk') { this.g = null; this.eye.set(me.x, me.y + 1.62, me.z); if (!G.pause) this.walk(dt); } else if (w === 'ride') { const back = Math.cos(look.yaw) < 0; this.seat(r.bus.g, back ? .06 : -.3, back ? .345 : 1, back ? -7.02 : -.42, EYE.ride, Math.max(.01, back ? .62 * pop : .46), dt); }
    else if (w === 'drive') { const wide = Math.tan(cam.fov * Math.PI / 360) * cam.aspect, slim = wide < .7; /* 세로 화면에서는 계기판 위에 올라서야 핸들에 안 가린다 */
      if (r.kind === 'car') slim ? this.seat(myCar, .19, .987, -1.26, EYE.car, .21, dt) : this.seat(myCar, .36 - Math.min(.62, .83 * wide - .14), .925, -1.33, EYE.car, .26, dt);
      else if (r.open) this.seat(myBus, this.DOOR.find(x => { const p = local(myBus, x, 0, -7.2); return !this.hit(p.x, p.z, .3); }) || this.DOOR[0], .3, -7.2, EYE.open, Math.max(.01, .74 * pop), dt);
      else slim ? this.seat(myBus, .4, 1.14, -.58, EYE.bus, .25, dt) : this.seat(myBus, -.26, 1, -.42, EYE.bus, .34, dt); } this.m.visible = this.on; if (!this.on) return;
    this.act(dt); this.pose(dt, this.cur === 'Walk' ? clamp(this.v / 2.1, .85, 2.4) * this.dir : 1); this.gaze(dt);
    this.m.position.set(this.x, this.y + this.hop * this.sc, this.z); this.m.rotation.set(this.lean, this.ry, this.sway, 'YXZ'); this.m.scale.setScalar(this.sc * (w === 'walk' ? Math.max(.01, pop) : 1));
  },
};

/* ---------- 미션마다 브루미가 하는 말 ---------- */
const sec = s => Math.max(1, Math.ceil(s.left)) + '초';
const TALK = {
  ride: [
    r => G.t - G.t0 < 3.2 ? ['안녕하세요, 브루미예요! 버스 타는 법을 알려 드릴게요.', 'Wave'] : ['노란 빛기둥이 있는 횡단보도로 오세요. 먼저 가서 기다릴게요.', 'MapRead'],
    () => cross('N'),
    () => ['경사로로 올라가요. 계단이 없어서 휠체어도 편하게 가요.'],
    r => r.b1.dwell > 0 && r.b1.door > .85 ? ['문이 열렸어요! 문 쪽으로 가면 같이 타요.', 'Jump'] : ['버스가 곧 와요. 승강장 안쪽에서 기다려요.', 'IdleThink'],
    r => { const b = r.bus; if (!r.go) return ['휠체어 손님이 경사판으로 타고 있어요. 조금만 기다려요.']; if (b.at && b.at.st.id === 'us') return b.door > .85 ? ['다 왔어요! 버튼을 눌러 저랑 같이 내려요.', 'Jump'] : ['이제 내릴 곳이에요. 문이 열릴 때까지 기다려요.', 'Notice']; const n = b.z < -326 ? 'N' : b.z < 274 ? 'S' : null, s = n && Signal.get(n, 'brtT'); if (n && NODES[n] - 25 - b.z < 110) return s.c === 'g' ? ['버스 모양 신호가 초록불이에요. 출발!', '', 'g'] : [`버스 모양 신호가 바뀌면 가요. ${sec(s)} 남았어요.`, '', 'r']; return ['전용차로라 일반차와 섞이지 않고 달려요!', 'Wave']; },
    r => !r.near ? ['정류장 끝 횡단보도로 가요.'] : cross('S'),
  ],
  bus: [
    () => { const s = Signal.get('S', 'brtT'); return s.c === 'g' ? ['버스 초록불이에요! 가속을 누르고 계세요.', 'Jump', 'g'] : [`버스 모양 신호를 봐요. ${sec(s)} 뒤에 바뀌어요.`, 'Wave', 'r']; },
    r => { const g = 195 - r.s; return r.open ? ['경사판이 나왔어요. 휠체어 손님도 바로 타요.', 'Wave'] : r.v < .4 && Math.abs(g) < EASY ? ['딱 맞게 섰어요! 이제 문을 열어 주세요.', 'Jump'] : g < 32 ? ['가속을 놓으세요. 저절로 맞춰 서요.', 'Notice'] : ['맨 앞 1번 자리까지 가요. 가속을 누르고 계세요.', 'MapRead']; },
    () => ['전용차로가 비어 있어도 시속 50km까지만 달려요.', 'IdleThink'],
    () => { const s = Signal.get('N', 'brtR'); return s.c === 'g' ? ['우회전 화살표가 켜졌어요. 가속을 누르세요!', 'Jump', 'g'] : [`우회전 화살표를 기다려요. ${sec(s)} 남았어요.`, '', 'r']; },
    () => ['파란 유도선을 따라 저절로 돌아요. 계속 가속!', 'Jump'],
  ],
  car: [
    () => ['반가워요, 브루미예요! ← 를 눌러 왼쪽 차로로 옮겨요.', 'Wave'],
    () => ['파란 선 안쪽은 버스만 다녀요. 1차로로 쭉 가요.', 'MapRead'],
    r => { const l = Signal.get('N', 'nsL'), t = Signal.get('N', 'nsT'); if (r.uturn) return ['좋아요, 저절로 돌아요!', 'Wave', 'u']; return l.c === 'g' ? ['좌회전 신호예요! 지금 유턴하기를 누르세요.', 'Jump', 'g'] : t.c === 'g' ? ['맞은편 버스가 직진해 와요. 아직 돌면 안 돼요.', 'Notice', 't'] : [`좌회전 화살표를 기다려요. ${sec(l)} 남았어요.`, '', 'r']; },
    () => ['잘했어요! 조금만 더 달리면 도착이에요.', 'Jump'],
  ],
};
function cross(n) { const s = Signal.get(n, 'pedNS'); return zone(me.x, me.z).k === 'cross' ? ['좋아요! 그대로 끝까지 건너요.', '', 'c'] : s.c !== 'g' ? [`빨간불이에요. ${sec(s)}만 기다려요.`, 'StopSign', 'r'] : s.left < 4.5 ? ['시간이 모자라요. 다음 초록불에 건너요.', 'StopSign', 'r'] : ['초록불이에요! 좌우를 살피고 건너요.', 'Jump', 'g']; }
function coach() { const r = G.run, l = r && TALK[r.kind]; if (!l || !l[r.i] || G.pause) return Brumi.hush(); const [t, c, id] = r.ped ? ['횡단보도에 사람이 있어요. 먼저 보내 주세요.', 'StopSign', 'ped'] : l[r.i](r); Brumi.say(t, c, r.kind + r.i + (id || t)); }
