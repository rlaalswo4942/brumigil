// 실제 지도 (app/의 지도를 브루미길 색으로 옮김): 오픈스트리트맵 타일, 막히면 basemap.json으로 그림
const PROJ = { lat0: 35.84, lng0: 127.12 }, COS0 = Math.cos(PROJ.lat0 * Math.PI / 180);
const px = (lat, lng) => [(lng - PROJ.lng0) * 111320 * COS0, -(lat - PROJ.lat0) * 110540];
const unpx = (x, y) => [PROJ.lat0 - y / 110540, PROJ.lng0 + x / (111320 * COS0)];
function axisPoint(m) { const A = D.axis; for (let k = 1; k < A.length; k++) if (A[k][0] >= m) { const a = A[k - 1], b = A[k], t = (m - a[0]) / ((b[0] - a[0]) || 1); return [a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; } const z = A.at(-1); return [z[1], z[2]]; }
// 노선을 실제 도로 모양으로: 오픈스트리트맵 기린대로 점들을 거리(80m)별로 평균 내 가운데 선을 만들어요
let ROAD = null;
function roadLine80() {
  if (ROAD) return ROAD;
  const end = D.axis.at(-1)[0], step = 80, N = Math.ceil(end / step), raw = [];
  // 정류장은 길 양쪽에 번갈아 있어서, 앞뒤 240m를 평균 내 먼저 가운데로 모아요
  for (let k = 0; k <= N; k++) { const p = []; for (let d = -240; d <= 240; d += 60) p.push(px(...axisPoint(Math.min(end, Math.max(0, k * step + d))))); raw.push([p.reduce((a, q) => a + q[0], 0) / p.length, p.reduce((a, q) => a + q[1], 0) / p.length]); }
  const bin = raw.map(() => [0, 0, 0]);
  for (const f of BM?.layers.girin || []) for (let i = 0; i + 3 < f.length; i += 2) {
    const a = px(f[i], f[i + 1]), b = px(f[i + 2], f[i + 3]), n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 20));
    for (let t = 0; t <= n; t++) { const q = [a[0] + (b[0] - a[0]) * t / n, a[1] + (b[1] - a[1]) * t / n]; let g = 150 * 150, j = -1; for (let k = 0; k < raw.length; k++) { const x = raw[k][0] - q[0], y = raw[k][1] - q[1], d = x * x + y * y; if (d < g) { g = d; j = k; } } if (j >= 0) { const c = bin[j]; c[0] += q[0]; c[1] += q[1]; c[2]++; } }
  }
  const mid = bin.map((c, k) => c[2] ? [c[0] / c[2], c[1] / c[2]] : raw[k]);
  return ROAD = mid.map((p, k) => k && k < N ? [(mid[k - 1][0] + 2 * p[0] + mid[k + 1][0]) / 4, (mid[k - 1][1] + 2 * p[1] + mid[k + 1][1]) / 4] : p);
}
function roadAt(m) { const L = roadLine80(), t = Math.min(L.length - 1.001, Math.max(0, m / 80)), k = Math.floor(t), a = L[k], b = L[k + 1]; return [a[0] + (b[0] - a[0]) * (t - k), a[1] + (b[1] - a[1]) * (t - k), ...(n => [-(b[1] - a[1]) / n, (b[0] - a[0]) / n])(Math.hypot(b[0] - a[0], b[1] - a[1]) || 1)]; }
// off > 0 이면 한옥마을 쪽 차로(가는 방향 오른쪽), < 0 이면 호남제일문 쪽 차로
const lineMemo = new Map();
const axisLine = (m0, m1, off = 0) => { const key = m0 + '/' + m1 + '/' + off, had = lineMemo.get(key); if (had) return had; const o = []; const put = m => { const [x, y, nx, ny] = roadAt(m); o.push((x + nx * off).toFixed(1) + ',' + (y + ny * off).toFixed(1)); }; for (let m = m0; m < m1; m += 40) put(m); put(m1); const line = o.join(' '); if (lineMemo.size > 300) lineMemo.clear(); lineMemo.set(key, line); return line; };
const lng2t = (lng, z) => (lng + 180) / 360 * 2 ** z, t2lng = (x, z) => x / 2 ** z * 360 - 180;
const lat2t = (lat, z) => { const r = lat * Math.PI / 180; return (1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2 * 2 ** z; };
const t2lat = (y, z) => 180 / Math.PI * Math.atan(Math.sinh(Math.PI - 2 * Math.PI * y / 2 ** z));
let TILE = false;
let tileAsk = false; // 실제 지도를 받을 수 있는지 한 조각으로 확인해요. 첫 화면을 여는 데는 필요 없어서 지도를 열 때나 첫 화면이 다 뜬 뒤에 해요
function needTile() { if (tileAsk) return; tileAsk = true; const p = new Image(); p.onload = () => { TILE = true; paintMap(); }; p.src = `https://tile.openstreetmap.org/12/${Math.floor(lng2t(127.15, 12))}/${Math.floor(lat2t(35.82, 12))}.png`; }
function tiles(u, vx, vy, vw, vh) {
  let z = Math.max(11, Math.min(18, Math.round(Math.log2(156543 * COS0 / u)) + 1)), x0, x1, y0, y1;
  const [la0, ln0] = unpx(vx, vy), [la1, ln1] = unpx(vx + vw, vy + vh), o = [];
  for (; z >= 11; z--) { x0 = Math.floor(lng2t(ln0, z)); x1 = Math.floor(lng2t(ln1, z)); y0 = Math.floor(lat2t(la0, z)); y1 = Math.floor(lat2t(la1, z)); if ((x1 - x0 + 1) * (y1 - y0 + 1) <= 48) break; }
  for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) { const [ax, ay] = px(t2lat(y, z), t2lng(x, z)), [bx, by] = px(t2lat(y + 1, z), t2lng(x + 1, z)); o.push(`<image href="https://tile.openstreetmap.org/${z}/${x}/${y}.png" x="${ax}" y="${ay}" width="${bx - ax + u * .6}" height="${by - ay + u * .6}" preserveAspectRatio="none"/>`); }
  return `<g opacity="${mapMode === 'chg' ? .38 : .46}">${o.join('')}</g>`;
}
let BMP = null;
function basePaths() {
  if (BMP || !BM) return BMP;
  const d = arr => arr.map(f => { let s = ''; for (let i = 0; i < f.length; i += 2) { const [x, y] = px(f[i], f[i + 1]); s += (i ? 'L' : 'M') + x.toFixed(0) + ' ' + y.toFixed(0); } return s; }).join('');
  return BMP = Object.fromEntries(Object.entries(BM.layers).map(([k, v]) => [k, d(v)]));
}
// 저장해 둔 지도 바탕: 길 모양이 커서 한 번만 만들고, 다시 그릴 때는 굵기만 바꿔 다시 끼워요
let baseG = null;
function baseNode(u) {
  const B = basePaths(); if (!B) return null;
  if (!baseG || baseG.src !== B) {
    baseG = document.createElementNS('http://www.w3.org/2000/svg', 'g'); baseG.src = B; const l = (p, c) => `<path d="${p}" fill="none" stroke="${c}" stroke-linecap="round" stroke-linejoin="round"/>`;
    baseG.innerHTML = `<path d="${B.water}" fill="#CFE6F5"/><path d="${B.park}" fill="#D3EACB"/>` + l(B.river, '#CFE6F5') + l(B.minor, '#fff') + l(B.mid, '#fff') + l(B.major, '#DDE2DC') + l(B.major, '#fff');
  }
  [Math.max(6 * u, 25), Math.max(1.6 * u, 6), Math.max(3 * u, 10), Math.max(5.5 * u, 20), Math.max(4 * u, 15)].forEach((w, i) => baseG.children[i + 2].setAttribute('stroke-width', w));
  baseG.children[3].style.display = u < 9 ? '' : 'none'; return baseG;
}
const LVC = { jam: '#E5483D', slow: '#F6A11B', ok: '#1DB45A', none: '#8B95A1' };
const LVN = { ok: '안 막힘', slow: '조금 막힘', jam: '많이 막힘' }, LVB = { ok: '#0E7A3B', slow: '#F6A11B', jam: '#D32F24', none: '#6B7684' };
let chgTight = 0, chgKey = '', MV = null, fitV = null, firstV = null, mapMode = 'now'; // MV: 지금 보이는 범위 [x, y, w, h], fitV: 길에 저절로 맞춘 범위(손으로 움직이면 MV와 달라져요), firstV: 길을 찾기 전에 처음 보여 준 범위
// opt: { trip: [m0, m1], pins: [{ lat, lng, label, kind }], stops }
let mapOpt = {};
function mapBox(opt = {}) {
  mapOpt = opt;
  return `<div class="map real" id="rmap"><svg role="img" aria-label="${opt.pins ? `${esc(T.res.A.name)}에서 ${esc(T.res.B.name)}까지 가는 길 지도` : `기린대로 실제 지도. 중앙정류장 ${CENTRAL.length}곳과 내 정류장 ${S.stop}번`}"></svg>
    <div class="mz"><button data-act="mapzoom" data-z="1.6" aria-label="확대">+</button><button data-act="mapzoom" data-z=".625" aria-label="축소">−</button><button data-act="nearmap" aria-label="내 주변 정류장">${ico('current-location', 's')}</button></div><button class="mtip" data-act="mtip" hidden></button><a class="osm" ${linkTo('https://www.openstreetmap.org/copyright')}>© OpenStreetMap</a></div>`;
}
// 지도 위에 뜬 검색창과 아래 안내 창이 가리는 만큼은 빼고 맞춰요
const unit = () => parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--u')) || 1; // 크기의 기준 한 칸(styles.css의 --u)이 몇 px인지
const boxW = b => (b.clientWidth || 358) / unit(), boxH = b => (b.clientHeight || 420) / unit(); // 지도 안의 자리는 이 한 칸으로 세어요. 그래서 큰 화면에서는 이름표도 함께 커져요
function mapInset(box) { const p = box.closest('.mapp'); const tip = mapSel ? 50 : 0; return p ? [p.querySelector('.mtop').offsetHeight / unit() + 34, p.querySelector('.mpk').offsetHeight / unit() + 14 + tip] : [0, tip]; }
// 아래 안내 창의 높이 세 가지: 0 한 줄만(sheetLow), 1 보통, 2 펼침(sheetUp)
let sheetUp = false, sheetLow = false, sheetPx = 180; // sheetPx: 마지막 높이. 화면을 다시 그려도 창이 튀지 않게
const sheetLv = () => sheetUp ? 2 : sheetLow ? 0 : 1;
function sheetSize(p) {
  const k = p.querySelector('.mpk'), m = p.querySelector('.mmore'), t = p.querySelector('.mtop'), c = p.classList, was = c.contains('low'), room = p.clientHeight - t.offsetTop - t.offsetHeight;
  c.add('low'); const lo = k.offsetHeight; c.remove('low'); const mid = k.offsetHeight; c.toggle('low', was);
  return [lo, mid, m ? Math.max(mid, Math.min(mid + m.scrollHeight, Math.round(p.clientHeight * .72), room)) : mid];
}
function placeSheet() { const p = $('.mapp'); if (!p) return; p.classList.toggle('low', sheetLv() === 0); p.style.setProperty('--sh', (sheetPx = sheetSize(p)[sheetLv()]) + 'px'); }
const sheetSay = more => ['안내 보기', more ? '안내 더 보기' : '안내 내리기', '안내 내리기'][sheetLv()];
function setLv(n) {
  const p = $('.mapp'); if (!p) return; const m = p.querySelector('.mmore'), h = p.querySelector('.mh'), was = sheetLv(); n = Math.max(0, Math.min(m ? 2 : 1, n)); sheetUp = n === 2; sheetLow = n === 0;
  p.classList.remove('drag'); p.classList.toggle('up', sheetUp); if (m) m.inert = !sheetUp; h?.setAttribute('aria-expanded', sheetUp); h?.setAttribute('aria-label', sheetSay(!!m)); placeSheet();
  if (n !== was && n < 2 && MV && MV === fitV) { MV = null; paintMap(); } // 지도를 안 움직였으면 넓어진 자리에 길을 다시 맞춰요
}
const setSheet = up => setLv(up ? 2 : 1);
{ // 안내 창을 끌어서 올리고 내리기 (누르기로도 돼요)
  let g = null;
  document.addEventListener('pointerdown', e => { const p = $('.mapp'); if (!p) return; if (e.target.closest('#rmap svg') && !e.target.closest('.slb') && sheetUp) return setSheet(false); if (!e.target.closest('[data-grab]') || !p.querySelector('.mh')) return; const hs = sheetSize(p); g = { y: e.clientY, hs, h: hs[sheetLv()], p, on: false }; });
  const at = e => Math.max(g.hs[0], Math.min(g.hs[2], g.h + g.y - e.clientY));
  document.addEventListener('pointermove', e => { if (!g || (!g.on && Math.abs(g.y - e.clientY) < 8)) return; g.on = true; const h = at(e), c = g.p.classList; c.add('drag'); c.remove('low'); c.toggle('up', h > g.hs[1]); g.p.style.setProperty('--sh', h + 'px'); });
  const end = e => {
    if (!g) return; const { on, y, hs } = g, h = at(e), d = y - e.clientY, lv = sheetLv(); g = null; if (!on) return;
    const near = [0, 1, 2].sort((a, b) => Math.abs(hs[a] - h) - Math.abs(hs[b] - h))[0]; setLv(Math.abs(d) <= 30 ? lv : d > 0 ? Math.max(lv + 1, near) : Math.min(lv - 1, near)); // 조금만 끌어도 한 칸은 움직여요
    const stop = c => { c.stopPropagation(); c.preventDefault(); }; addEventListener('click', stop, { capture: true, once: true }); setTimeout(() => removeEventListener('click', stop, true), 60);
  };
  document.addEventListener('pointerup', end); document.addEventListener('pointercancel', () => { if (g) { const u = g.on; g = null; if (u) setLv(sheetLv()); } });
  // 마우스 휠로도: 내리면 한 칸 펼치고, 맨 위에서 올리면 한 칸 접어요
  let wl = 0;
  document.addEventListener('wheel', e => {
    if (e.ctrlKey || !e.target.closest('.msheet')) return; const m = $('.mapp .mmore'); if (Math.abs(e.deltaY) < 4 || Date.now() - wl < 400) return;
    if (!sheetUp && e.deltaY > 0) setLv(sheetLv() + 1); else if (e.deltaY < 0 && !(sheetUp && m.scrollTop > 0)) setLv(sheetLv() - 1); else return; wl = Date.now();
  }, { passive: true });
  addEventListener('resize', placeSheet);
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && sheetUp && !$('.sheet-bg')) setSheet(false); });
}
function fitMap(pts, pad) {
  const box = $('#rmap'), W = boxW(box), full = boxH(box), [it, ib] = mapInset(box), H = Math.max(mapSel || (chgTight === 2 && mapMode === 'chg') ? 76 : 140, full - it - ib), side = it ? 40 : 0, xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
  const s = Math.max((Math.max(...xs) - Math.min(...xs) + pad * 2) / (W - side), (Math.max(...ys) - Math.min(...ys) + pad * 2) / H), cx = (Math.min(...xs) + Math.max(...xs)) / 2, cy = (Math.min(...ys) + Math.max(...ys)) / 2;
  MV = [cx - (W - side) * s / 2, cy - (it + H / 2) * s, W * s, full * s];
}
// 처음 여는 자리: 내 정류장(없으면 기본 정류장) 앞뒤 1.3km. 전체를 보여 주면 정류장이 모두 숨어서 빈 지도처럼 보여요
function homePts() {
  const c = cityMine(); if (c) return [px(c.lat, c.lng)]; // 기린대로 밖의 내 정류장은 둘레 정류장 점까지 보이게 가까이
  const end = D.axis.at(-1)[0], a = Math.min(Math.max(stopBy(S.stop).axis - 1300, 0), end - 2600);
  return [0, 650, 1300, 1950, 2600].map(m => roadAt(a + m).slice(0, 2));
}
function fullU(box) { const v = MV; fitMap(D.axis.map(a => px(a[1], a[2])), 500); const u = MV[2] / boxW(box); MV = v; return u; } // 기린대로 전체가 보일 때의 축척
function clampMap() {
  const g = cityBox || BM?.bbox || [35.8, 127.06, 35.88, 127.17], [a, b] = [px(g[0], g[1]), px(g[2], g[3])], r = MV[3] / MV[2], cx = MV[0] + MV[2] / 2, cy = MV[1] + MV[3] / 2;
  const w = Math.min(Math.max(MV[2], 260), (b[0] - a[0]) * 1.15), h = w * r, X = Math.min(Math.max(cx, a[0]), b[0]), Y = Math.min(Math.max(cy, b[1]), a[1]);
  MV = [X - w / 2, Y - h / 2, w, h];
}
function zoomMap(z) { const [x, y, w, h] = MV; MV = [x + w / 2 - w / z / 2, y + h / 2 - h / z / 2, w / z, h / z]; clampMap(); paintMap(); }
function paintMap() {
  const box = $('#rmap'); placeSheet(); if (!box) return; needTile(); if (!D) return; if (!BM) needBase();
  const svg = box.firstElementChild, o = mapOpt, go = !!o.pins?.length, bus = go ? tripBus() : null; // go: 길을 찾은 지도. 가는 길, 출발지, 도착지, 지금 버스만 그려요
  if (mapMode === 'chg' && chgKey !== chgStop().n + '/' + sideAt(chgStop().n)) { chgKey = chgStop().n + '/' + sideAt(chgStop().n); MV = null; }
  if (!MV) mapSel = null;
  if (!MV && CITY && cityAt != null) { mapSel = 'city:' + cityAt; fitMap([px(CITY.stops[cityAt][1], CITY.stops[cityAt][2])], 230); clampMap(); } cityAt = null;
  if (!MV && mapMode === 'chg') { const c = chgStop(), id = sideOf(c.n), p = roadAt(c.axis), q = id ? px(D.stops[id][1], D.stops[id][2]) : p, [it, ib] = mapInset(box), z = S.big ? 1.35 : 1, room = boxH(box) - it - ib, g = z * [92, 64, 28][chgTight = room < 190 * z ? 2 : room < 260 * z ? 1 : 0]; // 이름표가 들어갈 자리만큼 비우고 두 곳이 가장 크게 보이게
    fitMap([p.slice(0, 2), q], g * Math.max(.45, Math.abs(p[0] - q[0]) / Math.max(60, boxW(box) - 40 - 2 * g), Math.abs(p[1] - q[1]) / Math.max(60, boxH(box) - it - ib - 2 * g))); fitV = MV; }
  if (!MV && o.near) fitMap([o.near, ...o.near.list].map(p => px(p.lat, p.lng)), 420);
  if (!MV) { const pts = o.trip ? [o.trip[0], (o.trip[0] + o.trip[1]) / 2, o.trip[1]].map(m => px(...axisPoint(m))).concat((o.pins || []).map(p => px(p.lat, p.lng))) : o.path ? o.path.map(p => px(...p)).concat(o.pins.map(p => px(p.lat, p.lng))) : mapMode === 'now' ? homePts() : D.axis.map(a => px(a[1], a[2])); if (bus) pts.push(px(bus.lat, bus.lng)); fitMap(pts, o.trip ? 700 : pts.length === 1 ? 300 : mapMode === 'now' && !go ? 250 : 500); fitV = go ? MV : null; firstV = go ? null : MV; }
  const [vx, vy, vw, vh] = MV, u = vw / boxW(box), k = S.big ? 1.35 : 1, out = [], lab = [];
  if (!fly) svg.setAttribute('viewBox', MV.join(' '));
  marks = new Map(); const wide = u > (o.trip ? 14 : fullU(box) * WIDE);
  const boxes = [], side = box.closest('.mapp') ? 66 * u : 0, topY = vy + (box.closest('.mapp') ? mapInset(box)[0] - 14 : 0) * u; // 이름표끼리, 검색창과 겹치지 않게
  const osm = (x, y) => x > vx + vw - 145 * u && y > vy + vh - ((box.closest('.mapp')?.querySelector('.mpk').offsetHeight || 0) / unit() + 46) * u; // 오른쪽 아래 지도 출처 글이 놓인 자리. 정류장 번호가 글 밑에 깔리지 않게
  const inV = (x, y) => x > vx - 40 * u && x < vx + vw + 40 * u && y > vy - 40 * u && y < vy + vh + 40 * u;
  const line = (p, c, w, x = '') => `<polyline points="${p}" fill="none" stroke="${c}" stroke-width="${w * u}" stroke-linecap="round" stroke-linejoin="round" ${x}/>`;
  const text = (x, y, t, s, c = '#191F28', a = 'middle') => `<text x="${x}" y="${y}" text-anchor="${a}" font-size="${s * k * u}" font-weight="800" fill="${c}" paint-order="stroke" stroke="#fff" stroke-width="${4 * u}" pointer-events="none">${esc(t)}</text>`;
  out.push(`<rect x="${vx - vw}" y="${vy - vh}" width="${vw * 3}" height="${vh * 3}" fill="#EEF1EC"/><g></g>`, TILE ? tiles(u / unit(), vx, vy, vw, vh) : ''); // 지도 조각을 받는 동안은 저장해 둔 지도가 보여요
  if (mapMode === 'plan' && PLAN) for (const p of PLAN.plans) for (const l of p.lines) { const q = []; for (let i = 0; i < l.length; i += 2) q.push(px(l[i], l[i + 1]).map(v => v.toFixed(1)).join(',')); out.push(line(q.join(' '), '#fff', 9), line(q.join(' '), p.stage === 2 ? '#3182F6' : '#7B3FB5', 5, `stroke-dasharray="${9 * u} ${7 * u}"`)); }
  const all = axisLine(0, D.axis.at(-1)[0]), knowRoad = mapMode === 'now' && !!DET?.sections.some((_, i) => secSpeed(i)); // 막힘을 하나도 모르면 회색 대신 BRT 노선 색으로 그려요
  if (!go) out.push(line(all, '#fff', 14), line(all, mapMode === 'now' && knowRoad ? '#AEB8BF' : mapMode === 'chg' ? '#BFD3C8' : '#0A5540', 8));
  if (o.trip) out.push(line(axisLine(...o.trip), '#fff', 13), line(axisLine(...o.trip), '#0A5540', 8));
  if (o.path) { const q = o.path.map(p => px(...p).map(v => v.toFixed(1)).join(',')).join(' '); out.push(line(q, '#fff', 12), line(q, '#0A5540', 7)); } // 기린대로 밖 길: 서는 정류장을 이은 선
  if (mapMode === 'now' && DET && mapSel?.startsWith('sec:')) { const s = DET.sections[+mapSel.slice(4)]; out.push(line(axisLine(Math.max(s.m0, o.trip?.[0] ?? 0), Math.min(s.m1, o.trip?.[1] ?? D.axis.at(-1)[0])), '#FFCF4D', 28, 'stroke-opacity=".75"')); } // 고른 구간
  if (segOn >= 0 && !go) out.push(line(axisLine(...SEC_RANGE[segOn]), '#0A5540', 30, 'stroke-opacity=".18"'));
  if (mapMode === 'now' && DET && (go ? T.as === 'car' && o.trip : knowRoad)) for (const [i, s] of DET.sections.entries()) for (const d of o.dir ? [o.dir] : ['down', 'up']) { if (go && !secSpeed(i, d)) continue; const a = Math.max(s.m0, o.trip ? o.trip[0] : 0), b = Math.min(s.m1, o.trip ? o.trip[1] : 1e9), f = o.dir ? 0 : (d === 'down' ? 4.8 : -4.8) * u; if (a < b) out.push(line(axisLine(a, b, f), '#fff', o.dir ? 13 : 11), line(axisLine(a, b, f), LVC[AG.level(secSpeed(i, d))], o.dir ? 9 : 7)); if (a < b && AG.level(secSpeed(i, d)) === 'jam') out.push(line(axisLine(a, b, f), '#fff', 2, `stroke-dasharray="${3 * u} ${9 * u}"`)); }
  if (mapMode === 'work') for (const [a, b, n] of JAM) {
    out.push(line(axisLine(a, b), '#F6A11B', 8)); const [x, y] = roadAt((a + b) / 2);
    lab.push(`<g transform="translate(${x + 12 * u} ${y - 24 * u}) scale(${u * k})" pointer-events="none"><rect width="22" height="22" rx="7" fill="#F6A11B" stroke="#fff" stroke-width="2"/><path d="M11 5l5 12H6zM8.5 12h5" stroke="#fff" stroke-width="1.8" fill="none" stroke-linejoin="round"/></g>${u < 6 ? text(x + 40 * u * k, y - 8 * u, n, 13, '#6B3E00', 'start') : ''}`);
  }
  if (u <= DOTS && mapMode !== 'chg' && !go) for (const a of D.axis) { const [x, y] = px(a[1], a[2]); if (inV(x, y)) out.push(`<rect x="${x - 6 * u}" y="${y - 6 * u}" width="${12 * u}" height="${12 * u}" rx="${3 * u}" fill="#fff" stroke="#6B7684" stroke-width="${2.4 * u}"/>`); }
  if (mapMode === 'chg') lab.push(changeMap(u * k, vx, vw, side, topY, chgTight, boxes));
  const mine = mapMode === 'chg' ? chgStop() : stopBy(S.stop), myC = mapMode !== 'chg' && cityMine();
  // 도착지는 연두 원 안에 초록 점, 내 정류장은 그 두 색을 바꾼 모양이에요. 담아 둔 다른 곳은 작게
  const spot = (x, y, bg, dot, z = 1) => `<circle cx="${x}" cy="${y}" r="${15 * z * u}" fill="${bg}" stroke="#fff" stroke-width="${4 * z * u}"/><circle cx="${x}" cy="${y}" r="${5 * z * u}" fill="${dot}"/>`, mySpot = (x, y, z) => spot(x, y, '#0A5540', '#8ED3AA', z);
  const pin = (x, y, t, bg, fg, dot, alt) => { let w = (txtW(t, 14) + 24) * k; if (alt && x + (w + 24) * u > vx + vw - side && x - (w + 24) * u < vx) { t = alt; w = (txtW(t, 14) + 24) * k; } /* 양쪽 다 잘리면 짧은 이름으로 */ const left = x + (w + 24) * u > vx + vw - side; boxes.push([left ? x - (w + 22) * u : x - 16 * u, y - 17 * k * u, (w + 38) * u, 34 * k * u]); return `<g pointer-events="none">${dot === 'my' ? mySpot(x, y) : spot(x, y, dot, '#0A5540')}<g transform="translate(${left ? x - (w + 20) * u : x + 20 * u} ${y - 15 * k * u}) scale(${u})"><rect width="${w}" height="${30 * k}" rx="${15 * k}" fill="${bg}"/><text x="${w / 2}" y="${20 * k}" text-anchor="middle" font-size="${14 * k}" font-weight="800" fill="${fg}">${esc(t)}</text></g></g>`; };
  const myLab = []; // 내 정류장과 이름표의 자리를 먼저 잡아요. 옆 정류장 번호가 그 밑에 깔리지 않게요. 그리는 것은 번호 다음이에요
  if (!go && !o.near && !o.pins && mapMode !== 'chg' && !myC) { const [x, y] = roadAt(mine.axis), n = stopShort(mine.n), key = 'stop:' + mine.n; myLab.push(mark(key, [x, y], `${S.own ? '내 정류장 ' : ''}${n}`, stopSub(mine.n), `<circle cx="${x}" cy="${y}" r="${26 * u}" fill="${mapSel === key ? '#FFCF4D' : 'transparent'}" opacity=".55"/>` + (mapSel === key ? (boxes.push([x - 20 * k * u, y - 20 * k * u, 40 * k * u, 40 * k * u]), S.own ? mySpot(x, y, k) : spot(x, y, '#fff', '#0A5540', k)) : pin(x, y, S.own ? (wide ? '내 정류장' : `내 정류장 ${n}`) : n, S.own ? '#0A5540' : '#191F28', '#fff', S.own ? 'my' : '#FFCF4D', S.own && '내 정류장').replace('<g pointer-events="none">', '<g>')))); }
  if (!go && !o.near && mapMode !== 'chg') for (const c of S.cities) { // 기린대로 밖에서 담은 곳
    const i = cityId(c), [x, y] = px(c.lat, c.lng), key = 'city:' + i, n = cityFavName(c); if (i == null || !inV(x, y)) continue; boxes.push([x - 17 * k * u, y - 17 * k * u, 34 * k * u, 34 * k * u]);
    myLab.push(mark(key, [x, y], `내 정류장 ${n}`, { name: `${n} 정류장`, city: i, pts: [[x, y]], pad: 0 }, `<circle cx="${x}" cy="${y}" r="${24 * u}" fill="${mapSel === key ? '#FFCF4D' : 'transparent'}"/>` + (c === myC && mapSel !== key ? pin(x, y, `내 정류장 ${n}`, '#0A5540', '#fff', 'my', '내 정류장') : mySpot(x, y, .85 * k)))); }
  for (const c of go ? [] : mapMode === 'chg' ? CENTRAL : [...CENTRAL].sort((a, b) => (mapSel === 'stop:' + b.n) - (mapSel === 'stop:' + a.n) || isFav(b.n) - isFav(a.n))) { const [x, y] = roadAt(c.axis); if ((c.n === mine.n && !myC) || !inV(x, y) || osm(x, y)) continue;
    if (mapMode !== 'chg') { // 가까이서는 번호, 전체를 볼 때는 숨겨요. 별표한 곳은 늘 내 정류장 모양
      if (wide && !isFav(c.n)) continue;
      const on = mapSel === 'stop:' + c.n, z = 13 * k;
      if (!on && !isFav(c.n) && boxes.some(([a, b, w, h]) => x - z * u < a + w && x + z * u > a && y - z * u < b + h && y + z * u > b)) { if (u <= DOTS) out.push(`<circle cx="${x}" cy="${y}" r="${4 * u}" fill="#fff" stroke="#0A5540" stroke-width="${2 * u}" pointer-events="none"/>`); continue; } // 번호가 겹치면 가까이서는 점으로, 멀리서는 숨겨요
      boxes.push([x - z * u, y - z * u, 2 * z * u, 2 * z * u]);
      lab.push(mark('stop:' + c.n, [x, y], `${c.n}번 ${stopShort(c.n)}${isFav(c.n) ? ', 내 정류장' : ''}`, stopSub(c.n), `<circle cx="${x}" cy="${y}" r="${22 * u}" fill="${on ? '#FFCF4D' : 'transparent'}"/>` + (isFav(c.n) ? mySpot(x, y, wide ? .65 : .85) : `<circle cx="${x}" cy="${y}" r="${z * u}" fill="#fff" stroke="#0A5540" stroke-width="${2.5 * u}"/><text x="${x}" y="${y + 4.8 * k * u}" text-anchor="middle" font-size="${13.5 * k * u}" font-weight="800" fill="#0A5540">${c.n}</text>`))); continue;
    }
    const r = u < 8 ? 11 : 5; if (boxes.some(([a, b, w, h]) => x - 12 * u < a + w && x + 12 * u > a && y - 12 * u < b + h && y + 12 * u > b)) continue; out.push(`<a href="#stop-${c.n}"${mapMode === 'chg' ? ` data-act="chgsel" data-n="${c.n}"` : ''} aria-label="${c.n}번 ${esc(shortNear(c.near))}${isFav(c.n) ? ', 내 정류장' : ''}">${isFav(c.n) ? mySpot(x, y, .65) + '</a>' : `<circle cx="${x}" cy="${y}" r="${r * u}" fill="#fff" stroke="#0A5540" stroke-width="${2.5 * u}"/>${r > 5 ? `<text x="${x}" y="${y + 4.2 * u}" text-anchor="middle" font-size="${12 * u}" font-weight="800" fill="#0A5540">${c.n}</text>` : ''}</a>`}`); }
  if (go) for (const p of o.pins) lab.push(pin(...px(p.lat, p.lng), p.label, p.kind === 'to' || p.mine ? '#0A5540' : '#191F28', '#fff', p.mine ? 'my' : p.kind === 'to' ? '#8ED3AA' : '#fff'));
  else if (o.near) {
    for (const p of o.near.list) { const [x, y] = px(p.lat, p.lng), z = 17 * u * k; boxes.push([x - z, y - z, 2 * z, 2 * z]); } // 이름이 번호를 피하게
    { const [x, y] = px(o.near.lat, o.near.lng); boxes.push([x - 11 * u, y - 11 * u, 22 * u, 22 * u]); }
    for (const [i, p] of [...o.near.list.entries()].reverse()) { const [x, y] = px(p.lat, p.lng); lab.push(`<g data-act="${p.i == null ? 'nearfrom' : 'cityopen'}" data-n="${esc(p.n)}" data-i="${p.i ?? ''}" class="slb" role="button" tabindex="0" aria-label="${i + 1}. ${esc(p.n)} ${mText(p.m)}, ${p.i == null ? '여기서 출발' : '오는 버스 보기'}"><circle cx="${x}" cy="${y}" r="${15 * u * k}" fill="#0A5540" stroke="#fff" stroke-width="${3 * u}"/><text x="${x}" y="${y + 5 * u * k}" text-anchor="middle" font-size="${15 * u * k}" font-weight="800" fill="#fff">${i + 1}</text></g>`); }
    const [x, y] = px(o.near.lat, o.near.lng); lab.push(`<g pointer-events="none"><circle cx="${x}" cy="${y}" r="${20 * u}" fill="#2F7DD1" opacity=".2"/><circle cx="${x}" cy="${y}" r="${8 * u}" fill="#2F7DD1" stroke="#fff" stroke-width="${3 * u}"/></g>`);
  }
  lab.push(...myLab);
  const mp = { u, k, vx, vy, vw, vh, side, topY, boxes, inV, o, wide, low: box.closest('.mapp') ? box.closest('.mapp').querySelector('.mpk').offsetHeight / unit() + 26 + (mapSel ? 52 : 0) : 26 };
  if (bus) lab.push(busHere(mp, bus));
  if (mapMode === 'now' && DET && !o.near && !go) { lab.push(...secMarks(mp)); out.push(...busMarks(mp), ...crossMarks(mp)); }
  if (u <= DOTS && mapMode !== 'chg' && !go) for (const a of D.axis) { const [x, y] = px(a[1], a[2]); if (inV(x, y)) boxes.push([x - 7 * u, y - 7 * u, 14 * u, 14 * u]); } // 네모 자리는 여기서야 넣어요. 먼저 넣으면 번호가 점으로 바뀌어요
  if (u < 1.3 && mapMode !== 'chg' && !go) for (const a of D.axis) { const [x, y] = px(a[1], a[2]); if (inV(x, y)) out.push(nameAt(mp, x, y, a[3].split('.')[0], o.near?.list.some(p => farM(p.lat, p.lng, a[1], a[2]) < 15) ? 20 * k : 11)); }
  if (mapMode !== 'chg') out.push(...cityDots(mp));
  if (u >= 2.5 && !go) for (const [m, t] of [[0, '호남제일문'], [9700, '한옥마을'], [5764, '전북대'], [3770, '추천대교'], [7245, '금암광장'], [8626, '전주시청']]) { if (Math.abs(m - mine.axis) < 350 || (u * k > 24 && m > 0 && m < 9700)) continue; const [x, y] = roadAt(m); if (inV(x, y)) lab.push(nameAt(mp, x, y, t, 21 * k)); }
  svg.innerHTML = out.join('') + lab.join('');
  const under = baseNode(u); if (under) svg.children[1].replaceWith(under);
  markTip();
  if (svg._on) return; svg._on = true;
  // 마우스 휠과 트랙패드로 커서가 있는 곳을 확대·축소
  let wt = 0;
  const inPage = !box.closest('.mapp'); // 글 사이에 낀 지도에서는 위아래로 밀면 화면이 내려가요
  svg.addEventListener('wheel', e => {
    if (inPage && !e.ctrlKey) return;
    e.preventDefault(); const r = svg.getBoundingClientRect(), fx = (e.clientX - r.left) / r.width, fy = (e.clientY - r.top) / r.height, z = Math.exp(-Math.max(-60, Math.min(60, e.deltaY * (e.deltaMode === 1 ? 20 : 1))) * (e.ctrlKey ? .012 : .005)), [x, y, w, h] = MV, X = x + fx * w, Y = y + fy * h;
    MV = [X - fx * w / z, Y - fy * h / z, w / z, h / z]; clampMap(); svg.setAttribute('viewBox', MV.join(' ')); clearTimeout(wt); wt = setTimeout(paintMap, 90);
  }, { passive: false });
  svg.addEventListener('dblclick', e => { if (!e.target.closest('.slb') && Date.now() - pickAt > 700) zoomMap(1.6); });
  const P = new Map(); let base = null, moved = false, onMark = false;
  const start = () => { const p = [...P.values()]; base = { v: [...MV], c: [p.reduce((a, q) => a + q[0], 0) / p.length, p.reduce((a, q) => a + q[1], 0) / p.length], d: p[1] ? Math.hypot(p[0][0] - p[1][0], p[0][1] - p[1][1]) : 0 }; };
  svg.addEventListener('keydown', e => { const g = e.target.closest('.slb'); if (g && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); if (g.dataset.act !== 'mpick') return g.dispatchEvent(new MouseEvent('click', { bubbles: true })); markPick(g.dataset.k); setTimeout(() => { if (!$('.sheet')) $('#rmap .slb.on')?.focus(); }, 450); } });
  svg.addEventListener('pointerdown', e => { if (e.target.closest('a')) return; if (fly) { fly = 0; svg.setAttribute('viewBox', MV.join(' ')); } if (!P.size) { moved = false; onMark = !!e.target.closest('.slb'); } P.set(e.pointerId, [e.clientX, e.clientY]); if (!onMark) svg.setPointerCapture(e.pointerId); start(); });
  svg.addEventListener('pointermove', e => {
    if (!P.has(e.pointerId)) return; P.set(e.pointerId, [e.clientX, e.clientY]);
    const p = [...P.values()], cx = p.reduce((a, q) => a + q[0], 0) / p.length, cy = p.reduce((a, q) => a + q[1], 0) / p.length, z = base.d && p[1] ? Math.hypot(p[0][0] - p[1][0], p[0][1] - p[1][1]) / base.d : 1, [x, y, w, h] = base.v, q = w / box.clientWidth;
    if (!moved) { if (p.length < 2 && Math.hypot(cx - base.c[0], cy - base.c[1]) < 7) return; moved = true; if (onMark) for (const id of P.keys()) svg.setPointerCapture(id); }
    MV = [x + (w - w / z) / 2 - (cx - base.c[0]) * q / z, y + (h - h / z) / 2 - (cy - base.c[1]) * q / z, w / z, h / z]; svg.setAttribute('viewBox', MV.join(' '));
  });
  const up = e => { if (!P.delete(e.pointerId)) return; if (P.size) return start(); if (moved) { clampMap(); paintMap(); } else if (!onMark && mapSel) { mapSel = null; paintMap(); } };
  svg.addEventListener('pointerup', up); svg.addEventListener('pointercancel', e => { if (inPage && base && P.size === 1 && P.has(e.pointerId)) { MV = base.v; svg.setAttribute('viewBox', MV.join(' ')); } up(e); });
}
document.addEventListener('click', e => {
  const t = e.target.closest('[data-act]'), a = t?.dataset.act;
  if (a === 'sheettoggle') setLv(sheetUp || (sheetLv() === 1 && !$('.mapp .mmore')) ? 0 : sheetLv() + 1); // 누르면 한 칸씩 올라가고, 끝까지 올라가면 한 줄로 내려가요
  if (a === 'mapzoom') zoomMap(+t.dataset.z);
  if (a === 'chgsel') e.preventDefault(); // 다른 화면으로 넘어가지 않고 지도에서 고르기만
  if (a === 'mapmode') { NEAR = null; if (mapMode === 'chg' || t.dataset.k === 'chg') { MV = null; chgN = null; } if (MV === firstV) MV = null; /* 지도를 안 움직였으면 고른 것에 맞는 범위로: 공사와 예정 노선은 전체 */ mapMode = t.dataset.k; sheetUp = false; render(true); if (mapMode === 'now') roadLook().then(() => { if (location.hash === '#map' && document.activeElement?.tagName !== 'INPUT') render(true); }); }
});
