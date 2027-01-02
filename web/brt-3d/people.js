/* 보행자: 공개된 3D 사람 모델(Microsoft Rocketbox, MIT)을 가볍게 줄여 쓴다.
   뼈 움직임은 그림 한 장에 담아 두고 그래픽 카드가 읽는다. 사람·차의 위치는
   Pose 표 한 장에 모아 한 번만 보내므로 사람이 많아도 느려지지 않는다. */
'use strict';
/* ---------- 움직이는 것들의 위치표 ---------- */
const Pose = {
  n: 0, d: new Float32Array(512 * 4 * 4), // 한 줄에 512자리. 지금은 480자리쯤 쓴다
  tex: null, init() { const t = this.tex = new T.DataTexture(this.d, 512, 4, T.RGBAFormat, T.FloatType); t.minFilter = t.magFilter = T.NearestFilter; t.generateMipmaps = false; t.needsUpdate = true; },
  slot() { if (this.n > 511) console.error('Pose 자리가 모자라요. 512를 늘려 주세요'); return this.n++; },
  set(i, r, a, b, c, d) { const o = (r * 512 + i) * 4, q = this.d; q[o] = a; q[o + 1] = b; q[o + 2] = c; q[o + 3] = d; },
  flush() { this.tex.needsUpdate = true; },
  glsl: `attribute float iid;uniform sampler2D tPose;vec4 pose(float r){return texture2D(tPose,vec2((iid+.5)/512.,(r+.5)/4.));}
vec3 turnY(vec3 p,float a){float c=cos(a),s=sin(a);return vec3(c*p.x+s*p.z,p.y,c*p.z-s*p.x);}
`,
};
// 같은 모양을 여러 번 그리는 묶음. 어느 것을 그릴지(iid)만 가끔 바꾼다
function swarm(geo, mat, dep, max) {
  const g = new T.InstancedBufferGeometry(); for (const k in geo.attributes) g.setAttribute(k, geo.attributes[k]); if (geo.index) g.setIndex(geo.index);
  const a = new T.InstancedBufferAttribute(new Float32Array(max), 1); a.setUsage(T.DynamicDrawUsage); g.setAttribute('iid', a); g.instanceCount = 0;
  const m = new T.Mesh(g, mat); m.customDepthMaterial = dep; m.frustumCulled = false; m.matrixAutoUpdate = false; m.castShadow = true; m.visible = false; let was = '';
  m.userData.fill = l => { const k = l.join(); if (k === was) return; was = k; a.array.set(l); a.updateRange.count = l.length; a.needsUpdate = true; g.instanceCount = l.length; m.visible = l.length > 0; }; return m;
}
const People = {
  list: [], sets: [], data: null, pack: 0, bone: { value: null }, bsz: { value: new T.Vector2() }, // 뼈 움직임 그림과 그 크기
  skins() {
    if (this.s) return this.s;
    const SK = Pose.glsl + `attribute vec4 bi;attribute vec4 bw;uniform sampler2D tBone;uniform vec2 bsz;
mat4 bone(float b,float f){float y=(f+.5)/bsz.y;vec4 r0=texture2D(tBone,vec2((b*3.+.5)/bsz.x,y)),r1=texture2D(tBone,vec2((b*3.+1.5)/bsz.x,y)),r2=texture2D(tBone,vec2((b*3.+2.5)/bsz.x,y));return mat4(r0.x,r1.x,r2.x,0.,r0.y,r1.y,r2.y,0.,r0.z,r1.z,r2.z,0.,r0.w,r1.w,r2.w,1.);}
mat4 rig(float f){mat4 m=bone(bi.x,f)*bw.x;if(bw.y>0.)m+=bone(bi.y,f)*bw.y;if(bw.z>0.)m+=bone(bi.z,f)*bw.z;return m;}
void person(inout vec3 p,inout vec3 n){vec4 a=pose(0.),b=pose(1.);mat4 m=rig(b.x);if(b.z>.01)m=m*(1.-b.z)+rig(b.y)*b.z;p=(m*vec4(p/15000.,1.)).xyz*b.w;n=mat3(m)*n;p=turnY(p,a.w)+a.xyz;n=turnY(n,a.w);}
`;
    const patch = (m, depth) => { m.onBeforeCompile = s => { s.uniforms.tPose = { value: Pose.tex }; s.uniforms.tBone = this.bone; s.uniforms.bsz = this.bsz; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + SK + (depth ? '' : 'varying vec3 vTint;')); if (depth) s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed=position.xyz,dn=vec3(0.,1.,0.);person(transformed,dn);'); else { s.vertexShader = s.vertexShader.replace('#include <beginnormal_vertex>', 'vec3 objectNormal=normal,lp=position.xyz;person(lp,objectNormal);vTint=pose(2.).xyz;').replace('#include <begin_vertex>', 'vec3 transformed=lp;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vTint;').replace('#include <map_fragment>', '#include <map_fragment>\n{vec3 q=diffuseColor.rgb;float sk=smoothstep(.05,.13,q.r-q.b)*step(q.b,q.g*1.05)*step(.12,q.r);diffuseColor.rgb*=mix(vTint,vec3(1.),sk);}'); } }; m.customProgramCacheKey = () => 'person' + (depth ? 1 : 0); return m; };
    const mat = patch(new T.MeshLambertMaterial({ map: SOON, alphaTest: .4, side: T.DoubleSide })), dep = patch(new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking }), 1);
    ghost(mat, { cast: 1, dep }); return this.s = { mat, dep };
  },
  init(scene) {
    const add = o => this.list.push(Object.assign({ t: rnd(9), sp: rnd(1.1, 1.45), ry: rnd(6.28), amp: .01, h: rnd(.94, 1.02), x: o.a ? o.a[0] : 0, z: o.a ? o.a[1] : 0, n: '', mv: '', a: null, b: null, p: .5, st: '', bay: 0, sit: 0, stroll: 0, rider: 0, seat: null, drive: 0, chair: 0, gone: false, go: null, put: 0, L: 0, dir: 0, at: 0, to: .5, wait: 0, k: 0, id: 0, base: 0, phone: 0, ph: .5 }, o)); // 사람마다 가진 칸을 똑같이 맞춰 둔다
    for (const n of ['N', 'S']) for (const q of [-1, 1]) for (const s of [-1, 1]) {
      if (!(n === 'N' && q > 0 && s > 0)) for (let i = 0; i < 4; i++) add({ n, mv: 'pedNS', a: [s * (21.4 + rnd(1.5)), NODES[n] + q * rnd(17, 21.5)], b: [s * rnd(4.4, 6.2), NODES[n] + q * rnd(17, 21.5)], p: i % 2 });
      for (let i = 0; i < 3; i++) add({ n, mv: 'pedEW', a: [s * rnd(22.5, 27.5), NODES[n] - 15 - rnd(1.5)], b: [s * rnd(22.5, 27.5), NODES[n] + 15 + rnd(1.5)], p: i % 2 });
    }
    for (const st of STATIONS) { st.fronts.forEach((f, i) => { for (let k = 0; k < (i ? 1 : 3); k++) add({ x: st.side * rnd(st.id === 'gs' && !i ? 5.05 : 4.55, 5.5), z: f - st.dir * (st.id === 'un' ? 1.9 + k * .7 : 2.7 + k * .95), ry: (st.side > 0 ? -1.57 : 1.57) + rnd(-.45, .45), st: st.id, bay: i }); }); for (const [i, z] of st.benches.entries()) for (const q of i % 2 ? [-.42] : [.42, -.45]) add({ x: st.side * 6.28, z: z + q, ry: st.side > 0 ? -1.57 : 1.57, sit: 1 }); }
    for (const s of [-1, 1]) for (const [a, b] of [[-600, -330], [-270, 270], [330, 600]]) for (let i = 0; i < (b - a) / 26; i++) { const x = s * rnd(25.2, 28.2); add({ a: [x, a], b: [x + s * rnd(-.4, .2), b], p: rnd(), stroll: 1 }); }
    // 버스에 앉아 가는 사람들, 휠체어를 탄 사람, 기사
    const seats = SEATS.filter(s => s[3] !== 'seatP'); for (const i of LOW ? [0, 3, 6, 9] : [0, 1, 3, 5, 7, 10, 13, 15, 18]) if (seats[i]) { const o = {}; add(o); const q = this.list[this.list.length - 1]; q.rider = 1; q.seat = seats[i]; q.gone = true; q.x = q.z = 0; Bus.riders.push(q); }
    for (const e of [{ drive: 1, seat: [.63, .78, -1.5] }, { chair: 1 }]) { add(e); const q = this.list[this.list.length - 1]; q.rider = 1; q.gone = true; q.x = q.z = 0; Bus.riders.push(q); }
    const D = this.data; if (!D) { this.list.length = 0; Bus.riders = []; return; }
    const S = D.json.s, C = D.json.chars, NB = D.json.bones, N0 = D.json.frames.reduce((a, b) => a + b), NF = N0 + 2, F = this.F = D.json.frames; this.SI = N0; this.DR = N0 + 1;
    const src = S[0], one = NB * 12, first = N0 * one; for (let i = first, k = 0; i < src.length; i++, k = k + 1 === first ? 0 : k + 1) src[i] += src[k]; // 둘째 사람부터는 첫 사람과의 차이만 담겨 있다
    const fl = new Float32Array(C.length * NF * one); C.forEach((c, k) => { for (let i = 0; i < N0 * one; i++) fl[k * NF * one + i] = src[k * N0 * one + i] / (i % 4 === 3 ? 12000 : 32000); this.sit(fl.subarray(k * NF * one, (k + 1) * NF * one), N0, one, S[c.lod[0][0]], S[c.lod[0][3]]); });
    const bt = new T.DataTexture(fl, NB * 3, C.length * NF, T.RGBAFormat, T.FloatType); bt.minFilter = bt.magFilter = T.NearestFilter; bt.generateMipmaps = false; bt.needsUpdate = true;
    const map = once(new T.Texture(D.img)); if (D.img.close) map.flipY = false; map.encoding = T.sRGBEncoding; map.anisotropy = 4; map.needsUpdate = true;
    const { mat, dep } = this.skins(); mat.map = map; this.bone.value = bt; this.bsz.value.set(NB * 3, C.length * NF);
    const el = C.map((_, i) => i), old = C.findIndex(c => c.id === 'm012');
    this.list.forEach((o, i) => { o.id = Pose.slot(); o.k = i % 13 === 12 ? old : pick(el.filter(k => k !== old)); o.base = o.k * NF; o.phone = !o.stroll && rnd() < .4 ? 1 : 0; const l = rnd(.62, 1.12), w = rnd(-.09, .09); Pose.set(o.id, 2, l * (1 + w), l, l * (1 - w), 1); o.ph = rnd(); });
    // 자세한 모양, 간단한 모양, 멀리서만 쓰는 모양(간단한 모양의 점에 삼각형만 줄인 것)
    C.forEach((c, k) => { const l = this.list.filter(o => o.k === k), [near, mid] = c.lod.map(q => { const g = new T.BufferGeometry(); [['position', 4, false], ['normal', 4, true], ['uv', 2, true], ['bi', 4, false], ['bw', 4, true]].forEach(([n, w, nm], i) => g.setAttribute(n, new T.BufferAttribute(S[q[i]], w, nm))); g.setIndex(new T.BufferAttribute(S[q[5]], 1)); return g; }), far = new T.BufferGeometry(); for (const n in mid.attributes) far.setAttribute(n, mid.attributes[n]); far.setIndex(new T.BufferAttribute(S[c.far], 1)); this.sets.push({ l, m: [near, mid, far].map(g => { const e = swarm(g, mat, dep, l.length); scene.add(e); return e; }) }); });
  },
  /* 앉은 자세: 걷기 자료에서 관절 자리를 풀어내 다리와 팔을 접는다 */
  sit(A, N, one, pos, bi) {
    const M = (f, b) => { const o = f * one + b * 12; return A.subarray(o, o + 12); };
    const NB = one / 12, sum = new Float64Array(NB * 4); for (let i = 0; i < bi.length; i += 4) { const b = bi[i] * 4; for (let k = 0; k < 3; k++) sum[b + k] += pos[i + k] / 15000; sum[b + 3]++; } const mid = b => [0, 1, 2].map(k => sum[b * 4 + k] / (sum[b * 4 + 3] || 1)); // 뼈마다 붙은 점들의 가운데
    const joint = (p, c) => { // 두 뼈가 늘 같은 곳으로 보내는 점
      const a = mid(p), b = mid(c), g = a.map((v, i) => (v + b[i]) / 2), H = [[0, 0, 0], [0, 0, 0], [0, 0, 0]], r = [0, 0, 0]; const [X, Y, Z] = H; for (let f = 0; f < N; f += 2) for (let i = 0, P = f * one + p * 12, Q = f * one + c * 12; i < 3; i++, P += 4, Q += 4) { const x = A[P] - A[Q], y = A[P + 1] - A[Q + 1], z = A[P + 2] - A[Q + 2], w = A[P + 3] - A[Q + 3]; r[0] -= x * w; r[1] -= y * w; r[2] -= z * w; X[0] += x * x; X[1] += x * y; X[2] += x * z; Y[0] += y * x; Y[1] += y * y; Y[2] += y * z; Z[0] += z * x; Z[1] += z * y; Z[2] += z * z; }
      const l = (H[0][0] + H[1][1] + H[2][2]) * 2e-3 + 1e-6; for (let j = 0; j < 3; j++) { H[j][j] += l; r[j] += l * g[j]; } const m = new T.Matrix3().set(...H.flat()).invert(); return new T.Vector3(...r).applyMatrix3(m); };
    const to = (m, v) => new T.Vector3(m[0] * v.x + m[1] * v.y + m[2] * v.z + m[3], m[4] * v.x + m[5] * v.y + m[6] * v.z + m[7], m[8] * v.x + m[9] * v.y + m[10] * v.z + m[11]);
    const L = { th: [20, 24], ca: [21, 25], ua: [7, 14], fa: [8, 15] }, base = 32, J = s => ({ hip: joint(0, L.th[s]), knee: joint(L.th[s], L.ca[s]), sh: joint(L.ua[s] - 1, L.ua[s]), el: joint(L.ua[s], L.fa[s]) }), JJ = [J(0), J(1)];
    [[-1.45, 1.4, -.42, -.72], [-1.3, 1.0, -.95, -.35]].forEach(([th, kn, ua, fa], w) => {
      const f = N + w; A.copyWithin(f * one, base * one, (base + 1) * one); const spin = (bones, at, a) => { const c = Math.cos(a), s = Math.sin(a); for (const b of bones) { const m = M(f, b); for (let j = 0; j < 4; j++) { const y = m[4 + j] - (j === 3 ? at.y : 0), z = m[8 + j] - (j === 3 ? at.z : 0); m[4 + j] = c * y - s * z + (j === 3 ? at.y : 0); m[8 + j] = s * y + c * z + (j === 3 ? at.z : 0); } } };
      const hy = (to(M(f, 0), JJ[0].hip).y + to(M(f, 0), JJ[1].hip).y) / 2, hz = (to(M(f, 0), JJ[0].hip).z + to(M(f, 0), JJ[1].hip).z) / 2;
      for (const s of [0, 1]) { const leg = [0, 1, 2, 3].map(i => L.th[s] + i), arm = [0, 1, 2, 3, 4, 5].map(i => L.ua[s] + i); spin(leg, to(M(f, 0), JJ[s].hip), th); spin(leg.slice(1), to(M(f, L.th[s]), JJ[s].knee), kn); spin(arm, to(M(f, L.ua[s] - 1), JJ[s].sh), ua); spin(arm.slice(1), to(M(f, L.ua[s]), JJ[s].el), fa); }
      for (let b = 0; b < one / 12; b++) { const m = M(f, b); m[7] -= hy - .1; m[11] -= hz; }
    });
  },
  turn: -1,
  // 줄 서 있던 사람들이 앞문으로 걸어 들어간다
  enter(st, g) { const q = [[-1.95, -1.55], [-.75, -1.55]].map(([x, z]) => local(g, x, 0, z)); let i = 0; for (const o of this.list) if (o.st === st && o.bay === 0 && !o.go && !o.gone) o.go = { q, i: 0, w: .1 + i++ * .3, at: [o.x, o.z, o.ry] }; },
  back() { for (const o of this.list) { o.gone = false; if (o.go) { [o.x, o.z, o.ry] = o.go.at; o.go = null; } } },
  step(dt) {
    const C = cam.position, F = this.F, mine = G.mode === 'drive' ? G.run.kind === 'bus' ? myBus : myCar : null, V = mine && { x: mine.position.x, z: mine.position.z, w: mine === myBus ? 2.5 : 1.8, L: mine === myBus ? 11 : 4.6 }, vs = mine ? Math.sin(mine.rotation.y) : 0, vc = mine ? Math.cos(mine.rotation.y) : 1, beside = o => { const X = o.x - V.x, Z = o.z - V.z, lx = X * vc - Z * vs, lz = X * vs + Z * vc; return Math.abs(lx) < V.w / 2 + 1.1 && lz < .4 && lz > -V.L - .8; };
    this.list.forEach((o, i) => {
      if (o.rider) return; if (o.sit) { if (o.put) return; o.put = 1; Pose.set(o.id, 0, o.x, .75, o.z, o.ry); Pose.set(o.id, 1, o.base + this.SI, o.base + this.SI, 0, o.h); return; } let moving = false; o.t += dt;
      if (o.a) {
        const X = o.b[0] - o.a[0], Z = o.b[1] - o.a[1], L = o.L || (o.L = Math.hypot(X, Z)); if (!o.dir) { o.dir = o.p > .5 ? -1 : 1; if (!o.stroll) o.p = o.dir > 0 ? 0 : 1; }
        const end = o.dir > 0 ? o.p >= 1 : o.p <= 0; if (end) { o.dir = -o.dir; o.wait = o.stroll ? 0 : 3 + (i % 5); }
        const start = o.dir > 0 ? o.p <= 0 : o.p >= 1; if (o.wait > 0) o.wait -= dt;
        else if (!o.stroll && V && beside(o)) ; // 내 차 옆에서는 멈춰 선다
        else if (o.stroll || !start || Signal.get(o.n, o.mv).c === 'g' && Signal.get(o.n, o.mv).left > L / o.sp) { o.p = Math.max(0, Math.min(1, o.p + o.dir * o.sp * dt / L)); moving = true; }
        o.x = o.a[0] + X * o.p; o.z = o.a[1] + Z * o.p; if (o.dir !== o.at) { o.at = o.dir; o.to = Math.atan2(X * o.dir, Z * o.dir); } let d = o.to - o.ry; if (d > Math.PI || d < -Math.PI) d = Math.atan2(Math.sin(d), Math.cos(d)); o.ry += d * Math.min(1, dt * 6);
      }
      if (o.go && !o.gone && (o.go.w -= dt) < 0) { const q = o.go, p = q.q[q.i], dx = p.x - o.x, dz = p.z - o.z, d = Math.hypot(dx, dz), v = Math.min(d, 1.25 * dt); moving = true; o.x += dx / (d || 1) * v; o.z += dz / (d || 1) * v; const a = Math.atan2(dx, dz) - o.ry; o.ry += Math.atan2(Math.sin(a), Math.cos(a)) * Math.min(1, dt * 7); if (d < .2 && ++q.i === q.q.length) { o.gone = true; this.dirty = true; } }
      o.amp += ((moving ? 1 : 0) - o.amp) * Math.min(1, dt * 7); if (o.amp > .02) o.ph = (o.ph + dt * o.sp / 1.42) % 1;
      const u = (o.t * (o.phone ? .16 : .34)) % 1, rest = o.phone ? F[0] + F[1] + Math.floor((u < .5 ? u * 2 : 2 - u * 2) * (F[2] - 1)) : F[0] + Math.floor(u * F[1]), wk = Math.floor(o.ph * F[0]) % F[0], w = o.amp > .98 ? 0 : o.amp < .02 ? 1 : 1 - o.amp;
      Pose.set(o.id, 0, o.x, Math.abs(o.x) > 19.9 ? .15 : o.st || o.stand ? .3 : .03, o.z, o.ry); Pose.set(o.id, 1, o.base + (w === 1 ? rest : wk), o.base + rest, w === 1 ? 0 : w, o.h);
    });
    if ((this.pack -= dt) > 0 && !this.dirty && this.turn === Eye.turn) return; this.pack = .2; this.dirty = false; this.turn = Eye.turn; const R0 = LOW ? 9 : 16, R1 = LOW ? 110 : 190, R2 = 72, O = sun.target.position, sr = sun.shadow.camera.right * 1.42 + 8; // R2 보다 멀고 그림자 자리도 아니면 삼각형 160개짜리로
    for (const s of this.sets) { const a = [], b = [], c = []; for (const o of s.l) { const dx = o.x - C.x, dz = o.z - C.z, y = C.y - 1, d = Math.sqrt(dx * dx + dz * dz + y * y); if (o.gone || d < .9 || d > R1 || Eye.out(dx, dz, 10)) continue; (d < R0 ? a : d < R2 || !Eye.high && Math.hypot(o.x - O.x, o.z - O.z) < sr ? b : c).push(o.id); } s.m[0].userData.fill(a); s.m[1].userData.fill(b); s.m[2].userData.fill(c); s.m[2].castShadow = Eye.high; }
  },
};
