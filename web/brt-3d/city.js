/* 거리 세우기: plan.js 가 정한 자리를 받아 재질을 입히고 화면에 놓는다 */
'use strict';
// 그래픽 카드로 보낸 뒤에는 메모리에 남은 사본을 지운다
function spare(a) { a.onUploadCallback = function () { this.array = null; }; }
function once(t) { t.onUpdate = () => { const c = t.image; t.onUpdate = null; if (c.close) c.close(); else c.width = c.height = 0; }; return t; }

/* ---------- 내가 보는 쪽 ---------- */
// 화면 밖의 사람, 차, 나무를 빼는 데 쓴다. turn 은 고개를 크게 돌릴 때마다 바뀌어, 다음 차례를 기다리지 않고 바로 다시 고르게 한다
const Eye = {
  f: new T.Vector3(), g: new T.Vector3(0, 9, 0), x: 0, z: 1, k: 9, high: true, all: true, turn: 0,
  look() {
    const f = cam.getWorldDirection(this.f), h = Math.hypot(f.x, f.z), ty = Math.tan(cam.fov * Math.PI / 360), low = h - ty * Math.abs(f.y); this.high = cam.position.y > 20; this.all = this.high || h < .5; this.x = f.x / (h || 1); this.z = f.z / (h || 1);
    this.k = low < .2 ? 1e9 : Math.tan(Math.min(1.5, Math.atan(ty * cam.aspect / low) + .22)); if (this.g.dot(f) < .992) { this.g.copy(f); this.turn++; } // 0.22: 다음에 다시 고를 때까지 돌아갈 몫
  },
  // m: 화면 옆과 등 뒤로 더 살펴 둘 거리. 그림자가 화면 안으로 들어올 수 있다
  out(dx, dz, m) { if (this.all) return false; const a = dx * this.x + dz * this.z; return a < -m || Math.abs(dx * this.z - dz * this.x) > Math.max(0, a) * this.k + m * 1.4; },
};
/* ---------- 움직이지 않는 거리 ----------
   내 자리에서 절대 보일 수 없는 면은 그래픽 카드에 보내지 않는다. 삼각형을 어느 쪽을 보는지에 따라 차례대로 담아 두고, 앞이나 뒤를 통째로 건너뛴다.
     길에 서 있을 때(road): [북쪽 보는 면][그 밖][남쪽 보는 면]. 지붕 윗면과 건물 뒷벽처럼 큰길에서 안 보이는 면은 아예 없다
     하늘에서 볼 때(air):   [밑면][길 반대쪽을 보는 면][북쪽][그 밖][남쪽]
   그림자는 같은 점을 쓰되 남북 16m 띠 차례로 따로 담아, 그림자가 보이는 자리의 띠만 그린다 */
const Still = {
  list: [], cast: [], mode: -1,
  // 다듬은 숫자판(mill.js)을 three.js 모양으로 옮긴다. 자리마다 어떤 면을 건너뛸지는 userData 에 둔다
  shape(d) {
    const g = new T.BufferGeometry(), at = (a, n, k) => { const b = new T.BufferAttribute(a, n, k); spare(b); return b; }; g.setAttribute('position', at(d.p, 3)); g.setAttribute('normal', at(d.no, 4, true)); g.setAttribute('color', at(d.co, 4, true)); g.setAttribute('uv', at(d.u, 2)); const [x, y, z, r] = d.ball; g.boundingSphere = new T.Sphere(new T.Vector3(x, y, z), r);
    Object.assign(g.userData, { side: d.side, ax: d.ax, nz: d.nz, sz: d.sz, far: d.far, air: { i: at(d.air.i, 1), at: d.air.at }, road: { i: at(d.road.i, 1), at: d.road.at } }); g.setIndex(g.userData.air.i); return g;
  },
  shade(g, mat, d) {
    const s = new T.BufferGeometry(), i = new T.BufferAttribute(d.i, 1); spare(i); s.setAttribute('position', g.attributes.position); s.setIndex(i); const m = new T.Mesh(s, mat); m.customDepthMaterial = Warm.plain(); m.userData.dark = m.castShadow = true; m.frustumCulled = m.matrixAutoUpdate = m.visible = false; scene.add(m); this.cast.push({ m, s, at: d.at, box: d.box });
  },
  add(d, mat, o) { const g = this.shape(d), e = new T.Mesh(g, mat); e.receiveShadow = !!o.recv; e.renderOrder = o.order || 0; e.matrixAutoUpdate = false; if (d.shade) this.shade(g, mat, d.shade); scene.add(e); this.list.push(e); if (this.mode >= 0) this.show(e, cam.position); },
  show(e, p) {
    const g = e.geometry, u = g.userData, m = this.mode, at = (m ? u.air : u.road).at; let a = 0, b = at.length - 1; if (g.index !== (m ? u.air : u.road).i) g.setIndex((m ? u.air : u.road).i);
    if (!m) { if (p.z >= u.nz) a = 1; if (p.z <= u.sz) b = 2; } else if (m > 1) { a = 1; if (p.x * u.side <= u.ax) a = p.z >= u.nz ? 3 : 2; if (p.z <= u.sz) b = 4; }
    g.setDrawRange(at[a] * 3, (at[b] - at[a]) * 3); e.visible = at[b] > at[a];
  },
  // 0 길, 1 그 사이(모두 그린다), 2 하늘
  look(p) { this.mode = p.y > 20 ? 2 : p.y < Mill.Y && (Math.abs(p.x) < Mill.X && Math.abs(p.z) < Mill.Z || p.x > -30 && p.x < 160 && p.z > -316 && p.z < -284) ? 0 : 1; for (const e of this.list) this.show(e, p); },
  // 그림자를 그리는 동안만 그림자용 모양을 켠다
  init(R, sun) {
    const M = R.shadowMap, draw = M.render, r = new T.Vector3(), u = new T.Vector3(), Y = new T.Vector3(0, 1, 0);
    M.render = (l, s, c) => {
      if (!M.needsUpdate && !M.autoUpdate) return; const d = sun.userData.dir, t = sun.target.position, w = sun.shadow.camera.right + 1; r.crossVectors(Y, d).normalize(); u.crossVectors(d, r);
      const hit = (b, a) => Math.abs((b[0] - t.x) * a.x + (b[1] - t.y) * a.y + (b[2] - t.z) * a.z) < w + b[3] * Math.abs(a.x) + b[4] * Math.abs(a.y) + b[5] * Math.abs(a.z);
      for (const q of this.cast) { let a = -1, b = 0; q.box.forEach((k, i) => { if (k[3] >= 0 && hit(k, r) && hit(k, u)) { if (a < 0) a = i; b = i + 1; } }); q.m.visible = a >= 0; if (a >= 0) q.s.setDrawRange(q.at[a] * 3, (q.at[b] - q.at[a]) * 3); }
      draw.call(M, l, s, c); for (const q of this.cast) q.m.visible = false;
    };
  },
};
// 같은 점을 두 번 계산하지 않게, 똑같은 꼭짓점을 하나로 합친다
function weld(g) {
  if (g.index) return g; const A = Object.values(g.attributes), n = A[0].count, V = A.map(a => new Uint32Array(a.array.buffer, a.array.byteOffset, a.array.byteLength / 4)), W = A.map(a => a.itemSize), size = 1 << Math.ceil(Math.log2(n * 2)), tab = new Int32Array(size).fill(-1), src = new Uint32Array(n), ix = new Uint32Array(n); let v = 0;
  for (let i = 0; i < n; i++) { let h = 7; for (let a = 0; a < V.length; a++) for (let k = 0, w = W[a]; k < w; k++) h = Math.imul(h ^ V[a][i * w + k], 0x9e3779b1), h ^= h >>> 15; h &= size - 1; for (let j; ; h = h + 1 & size - 1) { j = tab[h]; if (j < 0) { tab[h] = v; src[v] = i; ix[i] = v++; break; } const s = src[j]; let same = true; for (let a = 0; same && a < V.length; a++) for (let k = 0, w = W[a]; k < w; k++) if (V[a][i * w + k] !== V[a][s * w + k]) { same = false; break; } if (same) { ix[i] = j; break; } } }
  const o = new T.BufferGeometry(); for (const k in g.attributes) { const a = g.attributes[k], w = a.itemSize, b = new Float32Array(v * w); for (let i = 0; i < v; i++) for (let e = 0; e < w; e++) b[i * w + e] = a.array[src[i] * w + e]; o.setAttribute(k, new T.BufferAttribute(b, w)); } o.setIndex(new T.BufferAttribute(v < 65536 ? new Uint16Array(ix) : ix, 1)); return o;
}
/* 화면을 켠 뒤에 이어서 하는 일: 조금씩 나눠 하고, 그 사이에 놀이가 돌아간다. 난수는 따로 써서 언제 하든 같은 거리가 나온다 */
const Rest = {
  t: 0, out: 0, hush: 0, // hush: 첫 화면을 그리는 동안은 쉰다
  on(s) { this.out = seed; seed = s; this.t = performance.now(); },
  off() { const s = seed; seed = this.out; return s; },
  over() { return performance.now() - this.t > (G.shown ? 8 : 50); },
  async gap() { const s = this.off(); do await new Promise(r => G.shown ? requestAnimationFrame(() => setTimeout(r, 0)) : setTimeout(r, 0)); while (this.hush); this.on(s); },
};
const canvas = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); return c; };
const tex = (c, repeat) => { const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 8; if (c.close) t.flipY = false; if (repeat) t.wrapS = t.wrapT = T.RepeatWrapping; return t; };
const FONT = '"BRT Sign","Malgun Gothic","Apple SD Gothic Neo",sans-serif';
/* ---------- 신호 표시면 ---------- */
const LENS_ON = { value: new Float32Array(64) };
const lensTex = {};
const HEX = { r: '#ff3b30', y: '#ffa726', g: '#29e06a' };
function drawBus(g, c) { // 전광 도트로 그린 버스 모양
  const m = ['00111111100', '01111111110', '01000000010', '11000000011', '11000000011', '01111111110', '01111111110', '01011111010', '01111111110', '01100000110'];
  g.fillStyle = c; m.forEach((r, y) => [...r].forEach((b, x) => { if (b === '1') { g.beginPath(); g.arc(13 + x * 10.2, 18 + y * 10, 4.2, 0, 7); g.fill(); } }));
}
function lensTexture(kind, c) {
  const k = kind + c; if (lensTex[k]) return lensTex[k];
  return lensTex[k] = tex(canvas(128, 128, g => {
    g.fillStyle = '#0b0d0e'; g.fillRect(0, 0, 128, 128); const h = HEX[c];
    if (kind === 'bus') drawBus(g, h);
    else if (kind === 'dot') { g.fillStyle = h; g.beginPath(); g.arc(64, 64, 50, 0, 7); g.fill(); }
    else if (kind === 'left' || kind === 'right') {
      g.translate(64, 64); if (kind === 'right') g.scale(-1, 1); g.fillStyle = h; g.fillRect(-18, -10, 60, 20); g.beginPath(); g.moveTo(-50, 0); g.lineTo(-10, -36); g.lineTo(-10, 36); g.fill();
    } else { // 보행자
      g.fillStyle = h; g.strokeStyle = h; g.lineWidth = 13; g.lineCap = 'round'; g.beginPath(); g.arc(64, 22, 12, 0, 7); g.fill(); g.beginPath();
      if (kind === 'stand') { g.moveTo(64, 46); g.lineTo(64, 78); g.moveTo(55, 78); g.lineTo(55, 114); g.moveTo(73, 78); g.lineTo(73, 114); g.moveTo(44, 48); g.lineTo(44, 76); g.moveTo(84, 48); g.lineTo(84, 76); }
      else { g.moveTo(64, 46); g.lineTo(62, 76); g.lineTo(42, 112); g.moveTo(62, 76); g.lineTo(84, 112); g.moveTo(64, 48); g.lineTo(38, 66); g.moveTo(64, 48); g.lineTo(90, 66); }
      g.stroke();
    }
  }));
}
/* ---------- 거리 재질 ----------
   그림을 다 받기 전에 재질부터 만들어, 셰이더를 거리 짓기와 같은 때에 준비시킨다. 그림 자리에는 빈 그림(SOON)을 두었다가 다 받으면 바꾼다.
   ghost 로 어떤 모양에 쓸지 알려 준다. 만드는 차례가 곧 그리는 차례라서 함부로 바꾸지 않는다 */
const numMat = map => new T.MeshBasicMaterial({ map, toneMapped: false });
function citySkins() {
  if (citySkins.m) return citySkins.m; const M = citySkins.m = {}, off = n => ({ polygonOffset: true, polygonOffsetFactor: n, polygonOffsetUnits: n }), g = { still: 1 }, c = { ...g, cast: 1 }, add = (k, m, o) => { M[k] = m; ghost(m, o); };
  const S = o => LOW ? new T.MeshLambertMaterial({ vertexColors: true, map: o.map || null, transparent: !!o.transparent, depthWrite: o.depthWrite !== false, polygonOffset: !!o.polygonOffset, polygonOffsetFactor: o.polygonOffsetFactor || 0, polygonOffsetUnits: o.polygonOffsetUnits || 0 }) : new T.MeshStandardMaterial({ vertexColors: true, roughness: .86, metalness: 0, envMapIntensity: .55, ...o });
  add('solid', S({ roughness: .7 }), c); add('wall', facadeSkin(), c); add('roofs', weather(S({ map: SOON }), .11, .7), c);
  add('road', weather(S({ map: SOON, normalMap: SOONL, roughness: .92 }), .19, .42), g); add('pave', weather(S({ map: SOON, normalMap: SOONL }), .13, .38), g); add('lot', weather(S({ map: SOON, ...off(-2) }), .17, .7), g); add('lawn', weather(S({ map: SOON, ...off(-3) }), .16, .6), c);
  add('earth', S({ map: SOON }), g); add('bush', S({ map: SOON }), c); add('grime', new T.MeshLambertMaterial({ map: SOON, transparent: true, depthWrite: false, vertexColors: true, ...off(-4) }), g); add('marks', S({ map: SOON, transparent: true, depthWrite: false, roughness: .7, ...off(-6) }), g);
  add('paint', new T.MeshLambertMaterial({ map: SOON, transparent: true, depthWrite: false, ...off(-8) }), g); add('glow', new T.MeshBasicMaterial({ vertexColors: true }), { still: 1 });
  add('glass', LOW ? new T.MeshPhongMaterial({ vertexColors: true, transparent: true, opacity: .28, shininess: 90, specular: 0x99aabb, depthWrite: false }) : new T.MeshStandardMaterial({ vertexColors: true, transparent: true, opacity: .32, roughness: .05, metalness: .5, depthWrite: false }), { still: 1 });
  add('sign', new T.MeshLambertMaterial({ map: SOON, emissive: 0xffffff, emissiveMap: SOON, emissiveIntensity: .1, alphaTest: .4 }), g); add('signLit', new T.MeshBasicMaterial({ map: SOON }), { still: 1 }); ghost(numMat(SOON), {});
  const lens = new T.MeshBasicMaterial({ map: SOON, fog: false, toneMapped: false }); lens.onBeforeCompile = s => { s.uniforms.lon = LENS_ON; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float sid;uniform float lon[64];varying float vOn;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvOn=lon[int(sid+.5)];'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vOn;').replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb*=vOn;'); }; add('lens', lens, {});
  const barky = (m, back) => { m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', 'if(vUv.x>-.5){vec4 lf=mapTexelToLinear(texture2D(map,vUv));diffuseColor*=lf;}'); if (back) s.fragmentShader = s.fragmentShader.replace(/\( gl_FrontFacing \)/g, '( true )').replace('#include <emissivemap_fragment>', 'if(vUv.x>-.5)totalEmissiveRadiance*=diffuseColor.rgb;else totalEmissiveRadiance*=0.;'); }; m.customProgramCacheKey = () => 'bark' + (back || 0); return m; };
  M.leafDep = barky(new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, map: SOON, alphaTest: .42 })); add('leaf', barky(new T.MeshLambertMaterial({ vertexColors: true, map: SOON, alphaTest: .42, side: T.DoubleSide, emissive: 0xffffff, emissiveIntensity: .3 }), 1), { many: 1, cast: 1, dep: M.leafDep });
  ghost(carMat(), { many: 1, cast: 1 }); add('lamp', new T.PointsMaterial({ size: 5, map: SOON, transparent: true, depthWrite: false, blending: T.AdditiveBlending }), { kind: 'Points' }); add('pool', new T.MeshBasicMaterial({ map: SOON, transparent: true, depthWrite: false, blending: T.AdditiveBlending, opacity: 0, ...off(-9) }), { still: 1 });
  M.wire = new T.LineBasicMaterial({ color: 0x1b1c1e, transparent: true, opacity: .62 }); ghost(M.wire, { kind: 'LineSegments' }); return M;
}

/* ---------- 도시 만들기 ---------- */
async function buildCity(scene, art, step = () => { }) {
  // 설계는 일꾼이 먼저 시작해 두었다. 일꾼을 못 쓰면 여기서 직접 한다
  const far = Mill.far; let near = far && await far.near, plot = null; if (near) { Object.assign(LENS, near.LENS); seed = near.seed; } else { plot = await plotCity(LOW, async v => { await breath(); step(v); }); near = plot.near; }
  const { trees, lamps } = near; let parked = near.parked; STATIONS.forEach((s, i) => { s.benches = near.benches[i]; });
  step(.55); await art; await breath(); step(.6); // 여기까지는 그림이 없어도 된다
  /* 재질과 메시: 재질별로 묶고 구역별로 나눠, 화면 밖 구역은 그리지 않는다 */
  const tx = groundTextures(), M = citySkins(), jobs = [], put = (b, m, o = {}) => { jobs.push(Mill.send({ ...b, how: o.whole ? 'whole' : o.few ? 'few' : 'many', cast: !!o.cast }).then(l => () => l.forEach(d => Still.add(d, m, { recv: o.recv !== false && !d.far, order: o.order })))); };
  facadeArt(M.wall); M.roofs.map = M.lot.map = tx.plain; M.grime.map = tx.decal; M.road.map = tx.asphalt; M.pave.map = tx.brick; if (!LOW) { M.road.normalMap = tx.asphaltN; M.pave.normalMap = tx.brickN; } M.lawn.map = M.earth.map = tx.grass; M.bush.map = tx.leafwall; M.marks.map = tx.worn;
  // 삼각형이 많은 것만 구역으로 나누고, 적은 것은 가까운 곳과 먼 곳 둘로만 나눠 그리기 명령 수를 줄인다
  put(near.solid, M.solid, { cast: 1 }); put(near.wall, M.wall, { cast: 1 }); put(near.roofs, M.roofs, { cast: 1, few: 1 });
  put(near.road, M.road, { whole: 1, order: FRONT.ground }); put(near.pave, M.pave, { whole: 1, order: FRONT.ground });
  put(near.lot, M.lot, { few: 1, order: FRONT.ground }); put(near.lawn, M.lawn, { cast: 1, few: 1, order: FRONT.ground }); put(near.earth, M.earth, { whole: 1, order: FRONT.ground }); put(near.bush, M.bush, { cast: 1 });
  put(near.grime, M.grime, { order: 1, few: 1 });
  put(near.marks, M.marks, { order: 2, few: 1 });
  const pt = await new SignSheet(near.paint).build(LOW ? ART.paint : null, PAINTS); M.paint.map = pt.map; put(pt.a.take(), M.paint, { order: 3, whole: 1 });
  put(near.glow, M.glow, { recv: false, few: 1 }); put(near.glass, M.glass, { order: 5, recv: false, few: 1 });
  await breath(); step(.75); const sg = await new SignSheet(near.board).build(LOW ? ART.signs : null); M.sign.map = M.sign.emissiveMap = M.signLit.map = sg.map; put(sg.a.take(), M.sign, { few: 1 }); put(sg.b.take(), M.signLit, { whole: 1, recv: false });
  const numTex = {}; // 보행 신호 남은 시간
  { // 신호 불빛: 그림을 한 장에 모으고, 켜짐은 값 하나로 바꾼다
    const all = new Batch(9), id = [], kinds = [], c = canvas(512, 512, () => { }), g = c.getContext('2d');
    for (const [m, o] of near.lens) { const b = Batch.of(o); if (m.num) { const c = canvas(64, 40, () => { }), t = tex(c), e = new T.Mesh(b.geometry(), numMat(t)); numTex[m.num] = { c, t, last: null, m: e.material }; e.matrixAutoUpdate = false; scene.add(e); continue; } const k = m.kind + m.sig.c; let j = kinds.indexOf(k); if (j < 0) { j = kinds.push(k) - 1; g.drawImage(lensTexture(m.kind, m.sig.c).image, j % 4 * 128, (j >> 2) * 128); } for (let i = 0; i < b.p.length / 3; i++) { id.push(m.i); all.u.push((j % 4 + .02 + b.u.a[i * 2] * .96) / 4, 1 - ((j >> 2) + .98 - b.u.a[i * 2 + 1] * .96) / 4); } all.p.join(b.p); all.n.join(b.n); all.c.join(b.c); }
    const q = all.geometry(); M.lens.map = tex(c); q.setAttribute('sid', new T.Float32BufferAttribute(id, 1)); const e = new T.Mesh(q, M.lens); e.matrixAutoUpdate = false; scene.add(e);
  }
  const wired = wires => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(wires, 3)); const e = new T.LineSegments(g, M.wire); e.matrixAutoUpdate = false; scene.add(e); };

  await breath(); step(.95);
  /* 나무: 가까우면 잎을 촘촘히, 멀면 적은 카드로 */
  const tb = new Batch(), tf = new Batch(); tb.add(cyl(.1, .19, 3.4, 7), '#5a524b', M4(0, 1.7, 0)); for (let i = 0; i < 6; i++) { const g = new T.CylinderBufferGeometry(.025, .075, 2.1, 5); g.translate(0, 1.05, 0); g.rotateZ(.42 + (i % 3) * .14); tb.add(g, '#514a43', M4(0, 2.3 + (i % 3) * .45, 0, i * 1.05)); } tf.add(cyl(.08, .2, 3.8, 4), '#5a524b', M4(0, 1.9, 0));
  const up = new T.Vector3(), pq = new T.Quaternion(), crown = (n, s0, s1) => { const lb = new Batch(); for (let i = 0; i < n; i++) { const h = 1 - 2 * (i + .5) / n, a = i * 2.399963, k = Math.sqrt(1 - h * h), R = i % 3 ? 1.55 : .8, x = Math.cos(a) * k * R, y = 4.5 + h * 1.95, z = Math.sin(a) * k * R, sz = rnd(s0, s1) / 2; pq.setFromEuler(new T.Euler(rnd(-1.1, 1.1), rnd(6.28), rnd(6.28))); const c = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(q => { up.set(q[0] * sz, q[1] * sz, 0).applyQuaternion(pq); return [x + up.x, y + up.y, z + up.z]; }); up.set(x, (y - 2.6) * 1.1, z).normalize(); const u = i % 2 * .5; lb.quad(...c, [up.x, up.y, up.z], h > .35 ? '#ffffff' : h > -.3 ? '#dfe4d2' : '#b3baa4', [u, 0], [u + .5, 0], [u + .5, 1], [u, 1]); } return lb; };
  M.leaf.map = M.leafDep.map = tex(ART.leaf);
  const flocks = [], whole = (t, c) => { t.u.a.fill(-1); for (const k of 'pncu') t[k].join(c[k]); return t.geometry(); }, ng = weld(whole(tb, crown(LOW ? 20 : 36, 1.7, 2.4))), fg = weld(whole(tf, crown(LOW ? 8 : 12, 2.7, 3.4))), tc = new T.Color();
  /* 나무와 세워 둔 차: 카메라에서 떨어진 거리에 따라 그때그때 나눠 담는다.
     가까운 것만 자세하게, 그림자는 그림자가 보이는 거리 안의 것만, 등 뒤의 것은 아예 그리지 않는다 */
  const flock = (at, n, cap, ng, fg, mat, dep, lim, end) => { // at(i) → [행렬, 색, x, z]. 나중에 cap 까지 더 담을 수 있다
    const M = new Float32Array(cap * 16), C = new Float32Array(cap * 3), P = new Float32Array(cap * 2), fill = (a, b) => { for (let i = a; i < b; i++) { const [m, k, x, z] = at(i); M.set(m.elements, i * 16); C.set([k.r, k.g, k.b], i * 3); P[i * 2] = x; P[i * 2 + 1] = z; } }; fill(0, n);
    const set = [ng, fg, fg].map((geo, k) => { const e = new T.InstancedMesh(geo, mat, cap); e.instanceColor = new T.InstancedBufferAttribute(new Float32Array(cap * 3), 3); e.instanceMatrix.setUsage(T.DynamicDrawUsage); e.instanceColor.setUsage(T.DynamicDrawUsage); e.frustumCulled = false; e.matrixAutoUpdate = false; e.castShadow = k < 2; if (dep) e.customDepthMaterial = dep; e.count = 0; e.visible = false; scene.add(e); return e; }), was = ['', '', ''];
    flocks.push((p, S, sr) => {
      const L = [[], [], []]; for (let i = 0; i < n; i++) { const x = P[i * 2], z = P[i * 2 + 1], dx = x - p.x, dz = z - p.z; if (Eye.out(dx, dz, 34)) continue; // 해 질 녘 나무 그림자는 27m까지 뻗는다. 화면 밖 나무도 그만큼은 남긴다
        const d = Math.hypot(dx, dz, p.y - 2); if (d > end) continue; L[d < lim ? 0 : Math.hypot(x - S.x, z - S.z) < sr ? 1 : 2].push(i); }
      L.forEach((l, k) => { const s = l.join(); if (s === was[k]) return; was[k] = s; const e = set[k], A = e.instanceMatrix, B = e.instanceColor; for (let j = 0; j < l.length; j++) { const i = l[j]; A.array.set(M.subarray(i * 16, i * 16 + 16), j * 16); B.array.set(C.subarray(i * 3, i * 3 + 3), j * 3); } A.updateRange.count = l.length * 16; B.updateRange.count = l.length * 3; A.needsUpdate = B.needsUpdate = true; e.count = l.length; e.visible = l.length > 0; });
    }); return k => { k = Math.min(k, cap); fill(n, k); n = k; };
  };
  const moreTrees = flock(i => { const [x, z, s, k] = trees[i], v = rnd(.82, 1.14); return [M4(x, k ? .2 : .1, z, rnd(6), s, s * rnd(.95, 1.25), s), tc.setRGB(v * rnd(.92, 1.16), v, v * rnd(.8, .98)), x, z]; }, trees.length, trees.length + 320, ng, fg, M.leaf, M.leafDep, LOW ? 30 : 54, 1e9);
  // 골목에 세워 둔 차
  const cars = [[], []], share = () => parked.filter(() => !LOW || rnd() < .5).forEach((p, i) => cars[i % 2].push(p)); share(); let more; const moreCars = () => { share(); more.forEach((f, k) => f(cars[k].length)); };
  { const mat = carMat(), pal = ['#c9ced2', '#e6e8e8', '#e6e8e8', '#33383d', '#50575d', '#8b949c', '#26405e', '#6e2a2c']; more = cars.map((q, k) => flock(i => { const [x, z, ry] = q[i]; return [M4(x + Math.sin(ry) * 2.2, .2, z, ry), tc.set(pick(pal)).convertSRGBToLinear(), x, z]; }, q.length, q.length + 220, carGeo(!!k), carGeo(!!k, 1), mat, null, LOW ? 20 : 40, 220)); }

  /* 밤 가로등 불빛 */
  const lg = new T.BufferGeometry(); lg.setAttribute('position', new T.Float32BufferAttribute(lamps.flat(), 3));
  const halo = tex(canvas(64, 64, g => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,236,196,1)'); r.addColorStop(.25, 'rgba(255,214,150,.4)'); r.addColorStop(1, 'rgba(255,200,120,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); }));
  M.lamp.map = M.pool.map = halo; const lampPts = new T.Points(lg, M.lamp); scene.add(lampPts);
  put(near.pool, M.pool, { whole: 1, recv: false, order: 4 });
  let last = Promise.all(jobs).then(l => l.forEach(f => f())); const placed = last; // 다듬은 모양은 맡긴 차례대로 놓는다
  const lay = (k, b, { cast, far, order }) => { const job = Mill.send({ ...b, how: 'whole', cast, far }), was = last; last = job.then(async ([d]) => { await was; if (G.shown) await new Promise(requestAnimationFrame); Still.add(d, M[k], { recv: !far, order }); }); };

  const lodP = new T.Vector3(1e9, 0, 0); let lodT = 0, lodN = -1;
  const lod = (p, S, sr) => { Eye.look(); Still.look(p); if (++lodT < 20 && lodP.distanceToSquared(p) < 6 && lodN === Eye.turn) return; lodT = 0; lodP.copy(p); lodN = Eye.turn; for (const q of flocks) q(p, S, sr); };
  /* 큰길에서 잘 안 보이는 뒷골목과 먼 건물은 이어서 짓는다 */
  const rest = async () => {
    let r; if (plot) { Rest.on(515); r = await plot.rest(lay, Rest); Rest.off(); } else { far.parts.forEach(q => lay(...q)); far.out = lay; r = await far.rest; }
    Rest.on(r.seed); trees.push(...r.trees); parked = r.parked; wired(r.wires); moreTrees(trees.length); await Rest.gap(); moreCars(); lodT = 99; Rest.off(); await last; R.shadowMap.needsUpdate = true; Mill.close();
  };
  return { facades: { all: M.wall }, glowMat: M.glow, lampPts, numTex, signMat: M.sign, poolMat: M.pool, lod, near: placed, rest };
}

