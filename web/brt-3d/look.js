/* 겉모습: 사진으로 만든 외벽·바닥·하늘 그림판, 간판과 표지판, 반사.
   외벽은 창 한 칸(약 3.4m)을 한 장에 모아 건물 전체를 재질 하나로 그린다.
   사진 출처와 이용 조건은 첫 화면 아래 '사진·모델 출처'에 있다. */
'use strict';
// 터치만 되는 기기(휴대폰·태블릿)는 가벼운 그림으로. 주소 뒤에 ?q=low, ?q=high 를 붙이면 고를 수 있다
const LOW = PRE.low; // 판단은 index.html 맨 위에서 한다. 자료도 거기서 미리 받기 시작한다

/* ---------- 사진 불러오기 ---------- */
const ART = {};
// 재질로만 쓰는 그림은 뒤에서 미리 풀어 둔다. 그래야 그래픽 카드로 보낼 때 멈칫하지 않는다. 위아래를 뒤집어 푸는 기능이 없는 브라우저는 예전 방식으로 연다
const flips = (async () => { try { const c = canvas(1, 2, g => { g.fillStyle = '#f00'; g.fillRect(0, 0, 1, 1); }), b = await createImageBitmap(c, { imageOrientation: 'flipY' }), d = canvas(1, 2, g => g.drawImage(b, 0, 0)).getContext('2d').getImageData(0, 0, 1, 2).data; return d[0] < 9 && d[4] > 240; } catch (e) { return false; } })();
// 거리에 필요한 사진부터 기다린다. 사람과 브루미(crew)는 거리를 짓는 동안 마저 받는다
const json = (k, n) => PRE[k].then(r => /bin$/.test(k) ? Unpack.load(r) : r.json()).then(j => { ART[n] = j; }).catch(() => { });
const loadArt = () => Promise.all(PRE.pics.filter(k => k !== 'people').map(loadPic)), crew = Promise.all([loadPic('people'), json('people.bin', 'rig'), json('solid.json', 'solid'), json('brumi.bin', 'pal')]);
async function loadPic(k) {
  if (PRE.raw[k]) { try { if (await flips) { ART[k] = await createImageBitmap(await PRE.raw[k], { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); return; } } catch (e) { } }
  return new Promise(r => { const i = PRE.pic(k), ok = () => { const done = () => { ART[k] = i; r(); }; i.decode ? i.decode().then(done, done) : done(); }; if (i.complete && i.naturalWidth) return ok(); i.onload = ok; i.onerror = () => { if (/avif$/.test(i.src)) { i.src = i.src.replace(/avif$/, 'webp'); return; } /* avif 를 모르는 옛 브라우저에는 webp 를 준다 */ ART[k] = canvas(8, 8, g => { g.fillStyle = /_n$/.test(k) ? '#8080ff' : /_r$/.test(k) ? '#00dd00' : /_e$/.test(k) ? '#000' : '#a8a59c'; g.fillRect(0, 0, 8, 8); }); r(); }; if (i.complete) i.onerror(); }); }
// 아스팔트 사진의 얼룩이 갈라진 자국처럼 보이지 않게, 자리를 옮긴 사진 석 장을 고르게 섞는다
const clean = im => canvas(im.width, im.height, (g, w, h) => { [[0, 0], [.37, .43], [.71, .19]].forEach(([u, v], i) => { g.globalAlpha = 1 / (i + 1); const x = Math.round(u * w), y = Math.round(v * h); for (const a of i ? [0, w] : [0]) for (const b of i ? [0, h] : [0]) g.drawImage(im, a - x, b - y); }); g.globalAlpha = 1; });
const keep = im => canvas(im.width, im.height, g => g.drawImage(im, 0, 0)); // 그림을 파일로 저장할 때 쓴다. 원래 그림은 그래픽 카드로 보낸 뒤 비워진다
const half = (im, k) => k === 1 ? im : canvas(im.width * k, im.height * k, (g, w, h) => g.drawImage(im, 0, 0, w, h));

// 아직 안 받은 그림 자리에 잠깐 두는 빈 그림: 색 그림(SOON), 숫자 그림(SOONL), 하늘 반사(SOONE). 셰이더는 그림이 있는지만 보고 만들어진다
const SOON = new T.Texture(), SOONL = new T.Texture(), SOONE = new T.Texture(); SOON.encoding = SOONE.encoding = T.sRGBEncoding; SOONE.mapping = T.CubeUVReflectionMapping;
const linTex = (c, repeat) => { const t = new T.CanvasTexture(c); if (c.close) t.flipY = false; t.anisotropy = LOW ? 4 : 8; if (repeat) t.wrapS = t.wrapT = T.RepeatWrapping; return t; };
const noiseTex = linTex(canvas(256, 256, g => { const im = g.createImageData(256, 256); for (let i = 0; i < 65536; i++) { const v = clamp01((Noise.d[(i >> 8) * 2 * 512 + (i & 255) * 2] - .5) * 1.9 + .5) * 255; im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = v; im.data[i * 4 + 3] = 255; } g.putImageData(im, 0, 0); }), 1);
function clamp01(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
// 넓은 면에 얼룩을 섞어 반복 무늬가 보이지 않게 한다
function weather(m, scale, amt) { // 크기와 세기는 값으로 넘겨서, 바닥 다섯 가지가 셰이더 하나를 같이 쓴다
  const k = new T.Vector3(+scale.toFixed(4), +(scale * 6.1).toFixed(4), amt);
  m.onBeforeCompile = s => {
    s.uniforms.nz = { value: noiseTex }; s.uniforms.wk = { value: k };
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D nz;uniform vec3 wk;')
      .replace('#include <map_fragment>', `#include <map_fragment>\nfloat wz=texture2D(nz,vUv*wk.x).g*.62+texture2D(nz,vUv*wk.y).g*.38;diffuseColor.rgb*=mix(1.,wz*2.,wk.z);`);
  };
  m.customProgramCacheKey = () => 'worn'; return m;
}
/* ---------- 외벽 무늬판: 8칸 × 16줄 ---------- */
function facadeSkin() {
  const m = new T.MeshStandardMaterial({ map: SOON, emissiveMap: SOON, emissive: 0xffffff, emissiveIntensity: 0, vertexColors: true, side: T.DoubleSide, roughnessMap: SOONL, metalnessMap: SOONL, roughness: 1, metalness: 1, envMapIntensity: 1, ...(LOW ? { envMap: SOONE } : { normalMap: SOONL }) }); // 밤 불빛에도 창 안 사진이 비친다
  m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance*=.12+2.1*diffuseColor.rgb;'); }; return m;
}
function facadeArt(m) { m.map = once(tex(ART.facade)); m.emissiveMap = once(tex(ART.facade_e)); m.roughnessMap = m.metalnessMap = once(linTex(ART.facade_r)); if (!LOW) m.normalMap = once(linTex(ART.facade_n)); }

/* ---------- 간판: 크기별로 한 장에 모은다 ---------- */
const signFont = () => document.fonts && document.fonts.load ? Promise.all([700, 500].map(w => document.fonts.load(`${w} 40px "BRT Sign"`, '버스'))) : 0; // 휴대폰은 글자가 든 그림을 모두 미리 그려 두어서, 그림이 맞지 않을 때만 글꼴을 받는다
const SIGNS = 'd8lpmh', PAINTS = '1hu5tnt', shopFont = () => document.fonts && document.fonts.load ? document.fonts.load('40px "BRT Shop"', '버스').catch(() => { }) : 0;
class SignSheet extends SignList {
  constructor(l) { super(l.W, l.H); this.items = l.items; this.kinds = l.kinds; }
  // 간판 자리 정하기. key 는 간판 목록과 자리를 줄인 값이라, 거리를 바꾸면 달라진다
  plan() {
    const L = this.L = [...this.kinds.values()]; let sc = 1, fit = false;
    const px = q => { const p = (STOPART[q.d.k] ? q.d.k === 'pylon' ? 1.3 : 2.4 : Math.min(1, 560 / (Math.max(q.w, q.h) * 100))) * 100 * sc; return [Math.max(24, Math.ceil(q.w * p)), Math.max(20, Math.ceil(q.h * p))]; };
    while (!fit) { L.sort((a, b) => px(b)[1] - px(a)[1]); let x = 2, y = 2, rowH = 0; fit = true; for (const q of L) { const [w, h] = px(q); if (x + w + 4 > this.W) { x = 2; y += rowH + 4; rowH = 0; } q.r = [x, y, w, h]; x += w + 4; rowH = Math.max(rowH, h); if (y + h + 2 > this.H) { fit = false; sc *= .93; break; } } }
    let k = 7; for (const x of JSON.stringify(L.map(q => [q.d, q.r]))) k = (k * 31 + x.charCodeAt(0)) | 0; return (k >>> 0).toString(36);
  }
  /* 휴대폰에서는 미리 그려 둔 그림(간판 a/lo/signs.avif, 노면 글씨 a/lo/paint.webp)을 쓴다. 거리를 바꿔 key 가 SIGNS, PAINTS 와 달라지면 저절로 새로 그린다.
     그림을 다시 만들려면 간판을 새로 그린 화면에서 signSheet.toBlob 으로 저장해 avif 로 바꾸고, 콘솔에 나온 key 를 SIGNS 에 적는다 */
  async build(pic, was = SIGNS) {
    const key = this.plan(); if (pic && pic.width === this.W && key === was) return this.fill(pic); if (pic) { console.info('간판 그림을 새로 그려요. key', key); await Promise.all([shopFont(), signFont()]).catch(() => { }); }
    const c = canvas(this.W, this.H, () => { }), g = c.getContext('2d'); for (const q of this.L) { g.save(); g.translate(q.r[0], q.r[1]); g.beginPath(); g.rect(-1, -1, q.r[2] + 2, q.r[3] + 2); g.clip(); drawSign(g, q.d, q.r[2], q.r[3]); g.restore(); }
    if (pic) window.signSheet = keep(c); return this.fill(c);
  }
  fill(c) {
    const a = new Batch(), b = new Batch(), v = new T.Vector3();
    for (const it of this.items) { const [x, y, w, h] = this.kinds.get(it.k).r, u0 = (x + .5) / this.W, u1 = (x + w - .5) / this.W, v1 = 1 - (y + .5) / this.H, v0 = 1 - (y + h - .5) / this.H, P = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(p => { v.set(p[0] * it.w / 2, p[1] * it.h / 2, 0).applyMatrix4(it.m); return [v.x, v.y, v.z]; }); v.set(0, 0, 1).transformDirection(it.m); (it.glow ? b : a).quad(...P, [v.x, v.y, v.z], '#ffffff', [u0, v0], [u1, v0], [u1, v1], [u0, v1]); }
    return { map: once(tex(c)), a, b };
  }
}
// 승강장 안내물
const STOPART = {
  bit(g, d, w, h, tx) { g.fillStyle = '#081019'; g.fillRect(-1, -1, w + 2, h + 2); g.fillStyle = '#0a5540'; g.fillRect(0, 0, w, h * .24); tx('버스 도착 안내', w * .04, h * .13, h * .15, '#fff', 'left'); tx('기린대로 BRT', w * .96, h * .13, h * .13, '#bfe6d3', 'right'); [['B1', '저상', '곧 도착', '#ff6b57'], ['B2', '저상', '3분', '#ffcf4d'], ['B3', '저상', '7분', '#ffcf4d']].forEach(([a, b, c, k], i) => { const y = h * (.38 + i * .24); tx(a, w * .05, y, h * .19, '#fff', 'left'); g.fillStyle = '#1d5fb4'; g.fillRect(w * .25, y - h * .085, w * .16, h * .17); tx(b, w * .33, y, h * .12, '#fff'); tx(c, w * .95, y, h * .18, k, 'right'); }); },
  route(g, d, w, h, tx) { g.fillStyle = '#fbfcfa'; g.fillRect(-1, -1, w + 2, h + 2); g.fillStyle = '#0a5540'; g.fillRect(0, 0, w, h * .16); tx('기린대로 BRT 노선', w / 2, h * .085, h * .07, '#fff'); g.strokeStyle = '#0a5540'; g.lineWidth = w * .03; g.beginPath(); g.moveTo(w * .2, h * .24); g.lineTo(w * .2, h * .86); g.stroke(); ['호남제일문', '가련광장', '운동장 네거리', '금암광장', '시청', '한옥마을'].forEach((t, i) => { const y = h * (.25 + i * .12); g.fillStyle = '#fff'; g.beginPath(); g.arc(w * .2, y, w * .035, 0, 7); g.fill(); g.lineWidth = w * .016; g.stroke(); tx(t, w * .32, y, h * .05, '#191f28', 'left'); }); tx('노선은 이해를 돕는 예시예요', w / 2, h * .95, h * .034, '#6b7680', 'center', '500'); },
  poster(g, d, w, h, tx) { g.fillStyle = '#0a5540'; g.fillRect(-1, -1, w + 2, h + 2); tx('뛰지 마세요', w / 2, h * .13, h * .1, '#ffcf4d'); tx('2번, 3번 자리에서도', w / 2, h * .25, h * .055, '#fff'); tx('탈 수 있어요', w / 2, h * .32, h * .055, '#fff'); g.fillStyle = '#e6f4ec'; g.fillRect(0, h * .42, w, h * .6); if (ART.brumi && ART.brumi.width > 8) { const q = h * .42; g.drawImage(ART.brumi, w / 2 - q / 2, h * .45, q, q); } tx('전주버스ON', w / 2, h * .94, h * .055, '#0a5540'); },
  poster2(g, d, w, h, tx) { g.fillStyle = '#1d5fb4'; g.fillRect(-1, -1, w + 2, h + 2); BusArt.chair(g, w / 2, h * .36, h * .42, '#fff'); tx('계단 없는 저상버스', w / 2, h * .7, h * .068, '#fff'); tx('경사판으로 휠체어와', w / 2, h * .81, h * .05, '#dbe9fb', 'center', '500'); tx('유모차도 바로 타요', w / 2, h * .88, h * .05, '#dbe9fb', 'center', '500'); },
  bay(g, d, w, h, tx) { g.fillStyle = '#1c2226'; g.fillRect(-1, -1, w + 2, h + 2); tx(d.t, w / 2, h * .16, w * .95, '#8ff0cd', 'center', '800'); [...'승차위치'].forEach((c, i) => tx(c, w / 2, h * (.44 + i * .14), w * .42, '#fff')); },
  pylon(g, d, w, h, tx) { g.fillStyle = '#1c2226'; g.fillRect(-1, -1, w + 2, h + 2); g.fillStyle = '#0a5540'; g.fillRect(-1, -1, w + 2, h * .17); tx('BRT', w / 2, h * .09, w * .42, '#fff', 'center', '800'); const n = d.t.replace(/ /g, ''), k = Math.min(w * .62, h * .6 / n.length); [...n].forEach((c, i) => tx(c, w / 2, h * .25 + k * 1.08 * i, k, '#fff')); tx('기린대로', w / 2, h * .95, w * .2, '#8ff0cd'); },
  here(g, d, w, h, tx) { g.fillStyle = '#0a5540'; g.fillRect(-1, -1, w + 2, h + 2); g.strokeStyle = '#fff'; g.lineWidth = h * .05; g.strokeRect(h * .07, h * .07, w - h * .14, h * .86); tx(d.t, w / 2, h * .53, h * .44, '#fff'); },
  wc(g, d, w, h) { g.fillStyle = '#1d5fb4'; g.fillRect(-1, -1, w + 2, h + 2); g.strokeStyle = '#fff'; g.lineWidth = w * .035; g.strokeRect(w * .05, h * .05, w * .9, h * .9); BusArt.chair(g, w / 2, h / 2, h * .7, '#fff'); },
};
const fitW = new Map(); // 글자 폭은 한 번만 잰다
function drawSign(g, d, w, h) {
  if (STOPART[d.k]) return STOPART[d.k](g, d, w, h, (t, x, y, s, c, a = 'center', f = '700', m) => { g.font = `${f} ${s}px ${FONT}`; g.textAlign = a; g.textBaseline = 'middle'; g.fillStyle = c; g.fillText(t, x, y, m); });
  if (d.k) return drawRoadSign(g, d, w, h);
  const F = d.plain ? FONT : `"BRT Shop",${FONT}`, fit = (t, W, H, wt = '') => { let s = H; const k = wt + d.plain + t; let u = fitW.get(k); if (u === undefined) { g.font = `${wt} 100px ${F}`; fitW.set(k, u = g.measureText(t).width / 100); } const m = u * H; if (m > W) s *= W / m; g.font = `${wt} ${s = Math.max(4, Math.round(s))}px ${F}`; return s; };
  if (d.bg) { g.fillStyle = d.bg; g.fillRect(-1, -1, w + 2, h + 2); if (!d.plain) { const s = g.createLinearGradient(0, 0, 0, h); s.addColorStop(0, 'rgba(255,255,255,.14)'); s.addColorStop(.5, 'rgba(0,0,0,0)'); s.addColorStop(1, 'rgba(0,0,0,.18)'); g.fillStyle = s; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 2; g.strokeRect(1, 1, w - 2, h - 2); } }
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = d.fg;
  if (d.lines) { const k = h / d.lines.length; d.lines.forEach((t, i) => { g.save(); g.translate(w / 2, k * (i + .5)); const s = Math.min(k * .86, 400), m = (g.font = `700 100px ${FONT}`, g.measureText(t).width); g.scale(Math.min(1.1, w * .94 / m), s / 78); g.fillText(t, 0, 4); g.restore(); }); return; }
  if (d.v) { const n = d.t.length, k = h / (n + .3), s = Math.min(k * .95, w * .8); g.font = `${s}px ${F}`;[...d.t].forEach((t, i) => g.fillText(t, w / 2, k * (i + .65))); return; }
  if (d.bill) { const l = g.createLinearGradient(0, 0, w, h); l.addColorStop(0, d.bg); l.addColorStop(1, d.c2); g.fillStyle = l; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(255,255,255,.16)'; g.beginPath(); g.arc(w * .82, h * .4, h * .55, 0, 7); g.fill(); g.fillStyle = d.fg; g.textAlign = 'left'; fit(d.t, w * .82, h * .4); g.fillText(d.t, w * .07, h * .4); fit(d.sub, w * .7, h * .17); g.fillText(d.sub, w * .07, h * .75); return; }
  
  if (d.sub) { fit(d.t, w * .62, h * .74); g.fillText(d.t, w * .36, h * .54); g.fillStyle = d.sc || d.fg; const s = fit(d.sub, w * .24, h * .34); g.fillText(d.sub, w * .84, h * .54); return s; }
  fit(d.t, w * (d.plain ? .9 : .88), h * (d.plain ? .72 : .8), d.plain ? '700' : ''); g.fillText(d.t, w / 2, h * .54);
}
/* 도로 표지판: 색·모양·글씨 배치를 우리나라 표지판 형식에 맞춰 그린다 */
function drawRoadSign(g, d, w, h) {
  const r = Math.min(w, h) / 2, X = w / 2, Y = h / 2, disc = (R, c) => { g.fillStyle = c; g.beginPath(); g.arc(X, Y, R, 0, 7); g.fill(); }, txt = (t, x, y, s, c = '#fff', wt = 700, al = 'center', mw) => { g.fillStyle = c; g.textAlign = al; g.textBaseline = 'middle'; g.font = `${wt} ${s}px ${FONT}`; if (mw) { const m = g.measureText(t).width; if (m > mw) g.font = `${wt} ${s * mw / m}px ${FONT}`; } g.fillText(t, x, y); };
  const card = (c, e = '#fff', q = .06) => { const b = Math.min(w, h) * q; g.fillStyle = e; g.fillRect(0, 0, w, h); g.fillStyle = c; g.fillRect(b, b, w - b * 2, h - b * 2); g.strokeStyle = e; g.lineWidth = b * .6; g.strokeRect(b * 1.9, b * 1.9, w - b * 3.8, h - b * 3.8); };
  const bus = (x, y, s, c) => { g.save(); g.translate(x - s / 2, y - s / 2); g.scale(s / 24, s / 24); g.fillStyle = c; g.fill(new Path2D('M6 2h12a3 3 0 0 1 3 3v12a2 2 0 0 1-2 2v2h-3v-2H8v2H5v-2a2 2 0 0 1-2-2V5a3 3 0 0 1 3-3Zm-1 4v6h14V6H5Zm2.500 8.500a1.300 1.300 0 1 0 0 2.600 1.300 1.300 0 0 0 0-2.600Zm9 0a1.300 1.300 0 1 0 0 2.600 1.300 1.300 0 0 0 0-2.600Z'), 'evenodd'); g.restore(); };
  const walker = (x, y, s, c) => { g.save(); g.translate(x, y); g.scale(s / 100, s / 100); g.strokeStyle = g.fillStyle = c; g.lineWidth = 11; g.lineCap = g.lineJoin = 'round'; g.beginPath(); g.arc(4, -40, 9, 0, 7); g.fill(); g.beginPath(); for (const l of [[[2, -24], [0, 6], [-18, 40]], [[0, 6], [16, 22], [22, 42]], [[2, -20], [-18, -4]], [[2, -20], [22, 0]]]) { g.moveTo(...l[0]); l.slice(1).forEach(p => g.lineTo(...p)); } g.stroke(); g.restore(); };
  const uturn = (x, y, s, c) => { g.save(); g.translate(x, y); g.scale(s / 100, s / 100); g.strokeStyle = g.fillStyle = c; g.lineWidth = 15; g.beginPath(); g.moveTo(24, 40); g.lineTo(24, -10); g.arc(0, -10, 24, 0, Math.PI, true); g.lineTo(-24, 12); g.stroke(); g.beginPath(); g.moveTo(-48, 8); g.lineTo(0, 8); g.lineTo(-24, 42); g.fill(); g.restore(); };
  const K = d.k;
  if (K === 'limit') { disc(r, '#d8232a'); disc(r * .78, '#fff'); txt(d.t, X, Y + r * .06, r * 1.02, '#111', 700); }
  else if (K === 'jay') { disc(r, '#d8232a'); disc(r * .8, '#fff'); walker(X, Y, r * 1.25, '#1a1a1a'); g.strokeStyle = '#d8232a'; g.lineWidth = r * .19; g.beginPath(); g.moveTo(X - r * .62, Y - r * .62); g.lineTo(X + r * .62, Y + r * .62); g.stroke(); }
  else if (K === 'nocar') { disc(r, '#d8232a'); disc(r * .8, '#fff'); g.save(); g.translate(X, Y); g.scale(r / 60, r / 60); g.fillStyle = '#1a1a1a'; g.fill(new Path2D('M-34 8 L-27 -4 L-20 -18 Q-18 -21 -14 -21 L14 -21 Q18 -21 20 -18 L27 -4 L34 8 L34 24 L-34 24 Z M-17 -14 L-22 -3 L22 -3 L17 -14 Z'), 'evenodd'); g.restore(); g.strokeStyle = '#d8232a'; g.lineWidth = r * .19; g.beginPath(); g.moveTo(X - r * .62, Y - r * .62); g.lineTo(X + r * .62, Y + r * .62); g.stroke(); }
  else if (K === 'bus') { disc(r, '#fff'); disc(r * .94, '#0b57a5'); bus(X, Y - r * .2, r * .92, '#fff'); txt('전용', X, Y + r * .52, r * .42); }
  else if (K === 'uturn') { disc(r, '#fff'); disc(r * .94, '#0b57a5'); uturn(X, Y, r * 1.25, '#fff'); }
  else if (K === 'cross') { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.fillStyle = '#0b57a5'; g.fillRect(w * .04, h * .04, w * .92, h * .92); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(X, h * .1); g.lineTo(w * .9, h * .86); g.lineTo(w * .1, h * .86); g.fill(); walker(X, h * .56, h * .46, '#111'); g.fillStyle = '#111'; for (let i = 0; i < 4; i++) g.fillRect(w * (.27 + i * .125), h * .8, w * .07, h * .035); }
  else if (K === 'plate') { card(d.bg || '#fff', d.bg ? '#fff' : '#222', .05); d.t.forEach((t, i) => txt(t, X, h * (i + .5) / d.t.length * .9 + h * .05, h / d.t.length * .62, d.fg || '#111', 700, 'center', w * .86)); }
  else if (K === 'street') { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.fillStyle = '#17479e'; g.fillRect(h * .05, h * .05, w - h * .1, h * .9); txt(d.t, X, h * .38, h * .46, '#fff', 700, 'center', w * .84); txt(d.en, X, h * .76, h * .21, '#fff', 500, 'center', w * .84); }
  else if (K === 'guide') { // 방향 안내: 위 직진, 왼쪽·오른쪽
    card('#0b57a5', '#fff', .035); const [up, lf, rt] = d.t, u = h / 100, ar = (x, y, a, L) => { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = '#fff'; g.fillRect(-3.4 * u, 0, 6.8 * u, L); g.beginPath(); g.moveTo(-9.500 * u, 1 * u); g.lineTo(0, -13 * u); g.lineTo(9.500 * u, 1 * u); g.fill(); g.restore(); };
    ar(X, 53 * u, 0, 37 * u); if (lf) { g.fillStyle = '#fff'; g.fillRect(X - w * .13, 65 * u, w * .26, 6 * u); ar(X - w * .13, 68 * u, -Math.PI / 2, 1); ar(X + w * .13, 68 * u, Math.PI / 2, 1); }
    txt(up[0], X, 17 * u, 15 * u, '#fff', 700, 'center', w * .6); txt(up[1], X, 30 * u, 7.500 * u, '#fff', 500, 'center', w * .6); for (const [q, x] of [[lf, w * .165], [rt, w * .835]]) if (q) { txt(q[0], x, 62 * u, 14 * u, '#fff', 700, 'center', w * .27); txt(q[1], x, 75 * u, 7 * u, '#fff', 500, 'center', w * .27); } if (d.sub) txt(d.sub, lf ? w * .165 : w * .2, 88 * u, lf ? 6.500 * u : 9 * u, '#fff', 500, 'center', w * .3);
  }
}
/* ---------- 하늘과 반사 ---------- */
const skyCache = {}, SUNX = { day: .6037, dusk: .5945, night: .599 }; // 사진 속 해의 가로 자리
function makeSky(key, p, renderer) {
  if (skyCache[key]) return skyCache[key];
  const im = ART['sky_' + key], W = LOW ? 1024 : 2048, H = W / 2, roll = ((Math.atan2(p.dir[2], p.dir[0]) / TAU + .5 - SUNX[key]) % 1 + 1) % 1 * W;
  const c = canvas(W, H, g => { for (const x of [roll - W, roll]) g.drawImage(im, x, 0, W + 1, H / 2); const n = parseInt(p.fog.slice(1), 16), f = `${n >> 16},${n >> 8 & 255},${n & 255}`, l = g.createLinearGradient(0, H * .36, 0, H * .497); l.addColorStop(0, `rgba(${f},0)`); l.addColorStop(1, `rgba(${f},1)`); g.fillStyle = l; g.fillRect(0, H * .36, W, H * .14); g.fillStyle = p.fog; g.fillRect(0, H * .497, W, H); });
  // 유리에 비칠 그림: 하늘 + 길 건너 건물 윤곽 + 땅
  const env = canvas(1024, 512, g => { g.drawImage(c, 0, 0, 1024, 512); g.fillStyle = p.env; g.fillRect(0, 256, 1024, 256); for (let x = 0; x < 1024;) { const w = 8 + Noise.at(x * .013, .2) * 50, q = 6 + Math.pow(Noise.at(x * .037, .7), 2) * 95; g.fillStyle = p.sil; g.globalAlpha = .55 + Noise.at(x * .05, .4) * .45; g.fillRect(x, 256 - q, w, q + 2); x += w + 2; } g.globalAlpha = 1; });
  const map = once(new T.CanvasTexture(c)); map.encoding = T.sRGBEncoding; map.wrapS = T.RepeatWrapping; map.repeat.x = -1; map.offset.x = 1;
  const et = new T.CanvasTexture(env); et.encoding = T.sRGBEncoding; et.mapping = T.EquirectangularReflectionMapping; const rt = Warm.pm.fromEquirectangular(et).texture; et.dispose();
  return skyCache[key] = { map, env: rt };
}

/* ---------- 노면·바닥 질감 ---------- */
function groundTextures() {
  const lf = ART.leaf.width / 1024, pic = (n, u, v) => { const t = once(tex(ART[n], 1)); if (u) t.repeat.set(u, v); return t; };
  const worn = canvas(256, 256, g => { const im = g.createImageData(256, 256), d = im.data; for (let i = 0; i < 65536; i++) { const n = Noise.d[(i >> 8) * 2 * 512 + (i & 255) * 2], v = 232 + rnd(-14, 14); d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = v; d[i * 4 + 3] = 255 * clamp01(1.02 - clamp01((n - .53) * 5) * .55 - (rnd() < .1 ? .4 : 0)); } g.putImageData(im, 0, 0); });
  // 얼룩판: 4×4 (0 바퀴자국 1 그늘띠 3 맨홀 4 빗물받이 5 덧씌운 포장 6 기름)
  const dec = canvas(512, 512, g => {
    const cell = (i, f) => { g.save(); g.translate(i % 4 * 128, (i >> 2) * 128); g.beginPath(); g.rect(1, 1, 126, 126); g.clip(); f(); g.restore(); };
    cell(0, () => { const l = g.createLinearGradient(0, 0, 128, 0); l.addColorStop(.06, 'rgba(18,18,18,0)'); l.addColorStop(.5, 'rgba(18,18,18,.3)'); l.addColorStop(.94, 'rgba(18,18,18,0)'); g.fillStyle = l; g.fillRect(0, 0, 128, 128); });
    cell(1, () => { const l = g.createLinearGradient(0, 2, 0, 124); l.addColorStop(0, 'rgba(12,10,8,.62)'); l.addColorStop(.35, 'rgba(12,10,8,.26)'); l.addColorStop(1, 'rgba(12,10,8,0)'); g.fillStyle = l; g.fillRect(0, 0, 128, 128); });
    cell(3, () => { g.fillStyle = 'rgba(30,30,30,.7)'; g.beginPath(); g.arc(64, 64, 60, 0, 7); g.fill(); g.fillStyle = '#5d5850'; g.beginPath(); g.arc(64, 64, 53, 0, 7); g.fill(); g.strokeStyle = '#34312c'; g.lineWidth = 3; for (let r = 12; r < 52; r += 9) { g.beginPath(); g.arc(64, 64, r, 0, 7); g.stroke(); } for (let i = 0; i < 12; i++) { g.beginPath(); g.moveTo(64, 64); g.lineTo(64 + Math.cos(i * .5236) * 52, 64 + Math.sin(i * .5236) * 52); g.stroke(); } });
    cell(4, () => { g.fillStyle = '#6a6761'; g.fillRect(4, 24, 120, 80); g.fillStyle = '#141414'; for (let x = 14; x < 116; x += 11) g.fillRect(x, 32, 6, 64); });
    cell(5, () => { g.fillStyle = 'rgba(30,31,33,.62)'; g.fillRect(6, 6, 116, 116); g.strokeStyle = 'rgba(10,10,10,.75)'; g.lineWidth = 3; g.strokeRect(6, 6, 116, 116); });
    cell(6, () => { for (let i = 0; i < 9; i++) { const x = rnd(34, 94), y = rnd(34, 94), r = rnd(10, 30), l = g.createRadialGradient(x, y, 0, x, y, r); l.addColorStop(0, 'rgba(10,10,10,.42)'); l.addColorStop(1, 'rgba(10,10,10,0)'); g.fillStyle = l; g.fillRect(0, 0, 128, 128); } });
  });
  const leafwall = canvas(256, 256, g => { g.fillStyle = '#26351a'; g.fillRect(0, 0, 256, 256); for (let i = 0; i < 26; i++) { const x = rnd(256), y = rnd(256), s = rnd(120, 170); for (const a of [-256, 0, 256]) for (const b of [-256, 0, 256]) g.drawImage(ART.leaf, (110 + (i % 2) * 512) * lf, 110 * lf, 292 * lf, 292 * lf, x + a - s / 2, y + b - s / 2, s, s); } });
  return { leafwall: tex(leafwall, 1), asphalt: (ART.asphalt = clean(ART.asphalt), pic('asphalt')), asphaltN: LOW ? null : once(linTex(ART.asphalt_n, 1)), brick: pic('paver', 1.25, .68), brickN: LOW ? null : (t => { t.repeat.set(1.25, .68); return t; })(once(linTex(ART.paver_n, 1))), plain: pic('plain'), grass: pic('grass'), worn: tex(worn, 1), decal: tex(dec) };
}
