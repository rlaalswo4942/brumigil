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
    for (let t = 0; t <= n; t++) { const q = [a[0] + (b[0] - a[0]) * t / n, a[1] + (b[1] - a[1]) * t / n]; let g = [150, -1]; raw.forEach((p, k) => { const d = Math.hypot(p[0] - q[0], p[1] - q[1]); if (d < g[0]) g = [d, k]; }); if (g[1] >= 0) { const c = bin[g[1]]; c[0] += q[0]; c[1] += q[1]; c[2]++; } }
  }
  const mid = bin.map((c, k) => c[2] ? [c[0] / c[2], c[1] / c[2]] : raw[k]);
  return ROAD = mid.map((p, k) => k && k < N ? [(mid[k - 1][0] + 2 * p[0] + mid[k + 1][0]) / 4, (mid[k - 1][1] + 2 * p[1] + mid[k + 1][1]) / 4] : p);
}
function roadAt(m) { const L = roadLine80(), t = Math.min(L.length - 1.001, Math.max(0, m / 80)), k = Math.floor(t), a = L[k], b = L[k + 1]; return [a[0] + (b[0] - a[0]) * (t - k), a[1] + (b[1] - a[1]) * (t - k), ...(n => [-(b[1] - a[1]) / n, (b[0] - a[0]) / n])(Math.hypot(b[0] - a[0], b[1] - a[1]) || 1)]; }
// off > 0 이면 한옥마을 쪽 차로(가는 방향 오른쪽), < 0 이면 호남제일문 쪽 차로
const axisLine = (m0, m1, off = 0) => { const o = []; const put = m => { const [x, y, nx, ny] = roadAt(m); o.push((x + nx * off).toFixed(1) + ',' + (y + ny * off).toFixed(1)); }; for (let m = m0; m < m1; m += 40) put(m); put(m1); return o.join(' '); };
const lng2t = (lng, z) => (lng + 180) / 360 * 2 ** z, t2lng = (x, z) => x / 2 ** z * 360 - 180;
const lat2t = (lat, z) => { const r = lat * Math.PI / 180; return (1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2 * 2 ** z; };
const t2lat = (y, z) => 180 / Math.PI * Math.atan(Math.sinh(Math.PI - 2 * Math.PI * y / 2 ** z));
let TILE = false;
const BUS = '<rect x="-11" y="-11" width="22" height="22" rx="7" fill="#fff" stroke="#0A5540" stroke-width="2"/><path d="M-5.5-5h11v8h-11zM-5.5-.5h11M-3 3v2M3 3v2" fill="none" stroke="#0A5540" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>';
{ const p = new Image(); p.onload = () => { TILE = true; paintMap(); }; p.src = `https://tile.openstreetmap.org/12/${Math.floor(lng2t(127.15, 12))}/${Math.floor(lat2t(35.82, 12))}.png`; }
function tiles(u, vx, vy, vw, vh) {
  let z = Math.max(11, Math.min(18, Math.round(Math.log2(156543 * COS0 / u)) + 1)), x0, x1, y0, y1;
  const [la0, ln0] = unpx(vx, vy), [la1, ln1] = unpx(vx + vw, vy + vh), o = [];
  for (; z >= 11; z--) { x0 = Math.floor(lng2t(ln0, z)); x1 = Math.floor(lng2t(ln1, z)); y0 = Math.floor(lat2t(la0, z)); y1 = Math.floor(lat2t(la1, z)); if ((x1 - x0 + 1) * (y1 - y0 + 1) <= 48) break; }
  for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) { const [ax, ay] = px(t2lat(y, z), t2lng(x, z)), [bx, by] = px(t2lat(y + 1, z), t2lng(x + 1, z)); o.push(`<image href="https://tile.openstreetmap.org/${z}/${x}/${y}.png" x="${ax}" y="${ay}" width="${bx - ax + u * .6}" height="${by - ay + u * .6}" preserveAspectRatio="none"/>`); }
  return `<g opacity="${mapMode === 'chg' ? .38 : .6}">${o.join('')}</g>`;
}
let BMP = null;
function basePaths() {
  if (BMP || !BM) return BMP;
  const d = arr => arr.map(f => { let s = ''; for (let i = 0; i < f.length; i += 2) { const [x, y] = px(f[i], f[i + 1]); s += (i ? 'L' : 'M') + x.toFixed(0) + ' ' + y.toFixed(0); } return s; }).join('');
  return BMP = Object.fromEntries(Object.entries(BM.layers).map(([k, v]) => [k, d(v)]));
}
function drawnBase(u) {
  const B = basePaths(); if (!B) return '';
  const l = (p, c, w) => `<path d="${p}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
  return `<path d="${B.water}" fill="#CFE6F5"/><path d="${B.park}" fill="#D3EACB"/>${l(B.river, '#CFE6F5', Math.max(6 * u, 25))}${u < 9 ? l(B.minor, '#fff', Math.max(1.6 * u, 6)) : ''}${l(B.mid, '#fff', Math.max(3 * u, 10))}${l(B.major, '#DDE2DC', Math.max(5.5 * u, 20))}${l(B.major, '#fff', Math.max(4 * u, 15))}`;
}
const LVC = { jam: '#E5483D', slow: '#F6A11B', ok: '#1DB45A', none: '#8B95A1' };
const LVN = { ok: '괜찮음', slow: '조금 막힘', jam: '많이 막힘' }, LVB = { ok: '#0E7A3B', slow: '#F6A11B', jam: '#D32F24', none: '#6B7684' };
let chgTight = false, chgKey = '', MV = null, mapMode = 'now'; // MV: 지금 보이는 범위 [x, y, w, h]
// opt: { trip: [m0, m1], pins: [{ lat, lng, label, kind }], stops }
let mapOpt = {};
function mapBox(opt = {}) {
  mapOpt = opt;
  return `<div class="map real" id="rmap"><svg role="img" aria-label="기린대로 실제 지도. 중앙정류장 ${CENTRAL.length}곳과 내 정류장 ${S.stop}번"></svg>
    <div class="mz"><button data-act="mapzoom" data-z="1.6" aria-label="확대">+</button><button data-act="mapzoom" data-z=".625" aria-label="축소">−</button><button data-act="mapmine" aria-label="내 정류장으로">${ico('map-pin', 's')}</button></div><span class="osm">© OpenStreetMap</span></div>`;
}
// 지도 위에 뜬 검색창과 아래 안내 창이 가리는 만큼은 빼고 맞춰요
function mapInset(box) { const p = box.closest('.mapp'); return p ? [p.querySelector('.mtop').offsetHeight + 34, p.querySelector('.mpk').offsetHeight + 14] : [0, 0]; }
let sheetUp = false;
function sheetSize(p) { const s = p.querySelector('.msheet'), k = p.querySelector('.mpk').offsetHeight, m = p.querySelector('.mmore'); return [k, m ? Math.min(k + m.scrollHeight, Math.round(p.clientHeight * .72)) : k, s]; }
function placeSheet() { const p = $('.mapp'); if (!p) return; const [lo, hi] = sheetSize(p); p.style.setProperty('--sh', (sheetUp ? hi : lo) + 'px'); }
function setSheet(up) { const p = $('.mapp'); if (!p) return; const m = p.querySelector('.mmore'), h = p.querySelector('.mh'); sheetUp = !!(up && m); p.classList.remove('drag'); p.classList.toggle('up', sheetUp); if (m) m.inert = !sheetUp; h?.setAttribute('aria-expanded', sheetUp); h?.setAttribute('aria-label', sheetUp ? '안내 접기' : '안내 더 보기'); placeSheet(); }
{ // 안내 창을 끌어서 올리고 내리기 (누르기로도 돼요)
  let g = null;
  document.addEventListener('pointerdown', e => { const p = $('.mapp'); if (!p) return; if (e.target.closest('#rmap svg') && sheetUp) return setSheet(false); if (!e.target.closest('[data-grab]') || !p.querySelector('.mmore')) return; const [lo, hi] = sheetSize(p); g = { y: e.clientY, h: sheetUp ? hi : lo, lo, hi, p, on: false }; });
  document.addEventListener('pointermove', e => { if (!g) return; const d = g.y - e.clientY; if (!g.on && Math.abs(d) < 8) return; g.on = true; g.p.classList.add('drag', 'up'); g.p.style.setProperty('--sh', Math.max(g.lo, Math.min(g.hi, g.h + d)) + 'px'); });
  const end = e => { if (!g) return; const { on, y } = g; g = null; if (!on) return; const d = y - e.clientY; setSheet(Math.abs(d) > 30 ? d > 0 : sheetUp); const stop = c => { c.stopPropagation(); c.preventDefault(); }; addEventListener('click', stop, { capture: true, once: true }); setTimeout(() => removeEventListener('click', stop, true), 60); };
  document.addEventListener('pointerup', end); document.addEventListener('pointercancel', () => { if (g) { const u = g.on; g = null; if (u) setSheet(sheetUp); } });
  addEventListener('resize', placeSheet);
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && sheetUp && !$('.sheet-bg')) setSheet(false); });
}
function fitMap(pts, pad) {
  const box = $('#rmap'), W = box.clientWidth || 358, full = box.clientHeight || 420, [it, ib] = mapInset(box), H = Math.max(140, full - it - ib), side = it ? 40 : 0, xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
  const s = Math.max((Math.max(...xs) - Math.min(...xs) + pad * 2) / (W - side), (Math.max(...ys) - Math.min(...ys) + pad * 2) / H), cx = (Math.min(...xs) + Math.max(...xs)) / 2, cy = (Math.min(...ys) + Math.max(...ys)) / 2;
  MV = [cx - (W - side) * s / 2, cy - (it + H / 2) * s, W * s, full * s];
}
function clampMap() {
  const [a, b] = [px(BM?.bbox[0] ?? 35.8, BM?.bbox[1] ?? 127.06), px(BM?.bbox[2] ?? 35.88, BM?.bbox[3] ?? 127.17)], r = MV[3] / MV[2], cx = MV[0] + MV[2] / 2, cy = MV[1] + MV[3] / 2;
  const w = Math.min(Math.max(MV[2], 260), (b[0] - a[0]) * 1.15), h = w * r, X = Math.min(Math.max(cx, a[0]), b[0]), Y = Math.min(Math.max(cy, b[1]), a[1]);
  MV = [X - w / 2, Y - h / 2, w, h];
}
function zoomMap(z) { const [x, y, w, h] = MV; MV = [x + w / 2 - w / z / 2, y + h / 2 - h / z / 2, w / z, h / z]; clampMap(); paintMap(); }
function paintMap() {
  const box = $('#rmap'); placeSheet(); if (!box || !D) return;
  const svg = box.firstElementChild, o = mapOpt;
  if (mapMode === 'chg' && chgKey !== chgStop().n + '/' + sideAt(chgStop().n)) { chgKey = chgStop().n + '/' + sideAt(chgStop().n); MV = null; }
  if (!MV && mapMode === 'chg') { const c = chgStop(), id = sideOf(c.n), p = roadAt(c.axis), q = id ? px(D.stops[id][1], D.stops[id][2]) : p, [it, ib] = mapInset(box), z = S.big ? 1.35 : 1, room = box.clientHeight - it - ib, g = z * ((chgTight = room < 260 * z) ? 64 : 92); // 이름표가 들어갈 자리만큼 비우고 두 곳이 가장 크게 보이게
    fitMap([p.slice(0, 2), q], g * Math.max(.45, Math.abs(p[0] - q[0]) / Math.max(60, box.clientWidth - 40 - 2 * g), Math.abs(p[1] - q[1]) / Math.max(60, box.clientHeight - it - ib - 2 * g))); }
  if (!MV) { const pts = o.trip ? [o.trip[0], (o.trip[0] + o.trip[1]) / 2, o.trip[1]].map(m => px(...axisPoint(m))).concat((o.pins || []).map(p => px(p.lat, p.lng))) : D.axis.map(a => px(a[1], a[2])); fitMap(pts, o.trip ? 700 : 500); }
  const [vx, vy, vw, vh] = MV, u = vw / (box.clientWidth || 358), k = S.big ? 1.35 : 1, out = [], lab = [];
  svg.setAttribute('viewBox', MV.join(' '));
  const boxes = [], side = box.closest('.mapp') ? 66 * u : 0, topY = vy + (box.closest('.mapp') ? mapInset(box)[0] - 14 : 0) * u; // 이름표끼리, 검색창과 겹치지 않게
  const inV = (x, y) => x > vx - 40 * u && x < vx + vw + 40 * u && y > vy - 40 * u && y < vy + vh + 40 * u;
  const line = (p, c, w, x = '') => `<polyline points="${p}" fill="none" stroke="${c}" stroke-width="${w * u}" stroke-linecap="round" stroke-linejoin="round" ${x}/>`;
  const text = (x, y, t, s, c = '#191F28', a = 'middle') => `<text x="${x}" y="${y}" text-anchor="${a}" font-size="${s * k * u}" font-weight="800" fill="${c}" paint-order="stroke" stroke="#fff" stroke-width="${4 * u}" pointer-events="none">${esc(t)}</text>`;
  out.push(`<rect x="${vx - vw}" y="${vy - vh}" width="${vw * 3}" height="${vh * 3}" fill="#EEF1EC"/>`, drawnBase(u), TILE ? tiles(u, vx, vy, vw, vh) : ''); // 지도 조각을 받는 동안은 저장해 둔 지도가 보여요
  if (mapMode === 'plan' && PLAN) for (const p of PLAN.plans) for (const l of p.lines) { const q = []; for (let i = 0; i < l.length; i += 2) q.push(px(l[i], l[i + 1]).map(v => v.toFixed(1)).join(',')); out.push(line(q.join(' '), '#fff', 9), line(q.join(' '), p.stage === 2 ? '#3182F6' : '#7B3FB5', 5, `stroke-dasharray="${9 * u} ${7 * u}"`)); }
  const all = axisLine(0, D.axis.at(-1)[0]);
  out.push(line(all, '#fff', 14), line(all, o.trip || mapMode === 'now' ? '#AEB8BF' : mapMode === 'chg' ? '#BFD3C8' : '#0A5540', 8));
  if (o.trip) out.push(line(axisLine(...o.trip), '#0A5540', 8));
  if (segOn >= 0 && !o.trip) out.push(line(axisLine(...SEC_RANGE[segOn]), '#0A5540', 30, 'stroke-opacity=".18"'));
  if (mapMode === 'now' && DET) for (const [i, s] of DET.sections.entries()) for (const d of o.dir ? [o.dir] : ['down', 'up']) { const a = Math.max(s.m0, o.trip ? o.trip[0] : 0), b = Math.min(s.m1, o.trip ? o.trip[1] : 1e9), f = o.dir ? 0 : (d === 'down' ? 4.8 : -4.8) * u; if (a < b) out.push(line(axisLine(a, b, f), '#fff', o.dir ? 13 : 11), line(axisLine(a, b, f), LVC[AG.level(secSpeed(i, d))], o.dir ? 9 : 7)); }
  if (mapMode === 'work') for (const [a, b, n] of JAM) {
    out.push(line(axisLine(a, b), '#F6A11B', 8)); const [x, y] = roadAt((a + b) / 2);
    lab.push(`<g transform="translate(${x + 12 * u} ${y - 24 * u}) scale(${u * k})" pointer-events="none"><rect width="22" height="22" rx="7" fill="#F6A11B" stroke="#fff" stroke-width="2"/><path d="M11 5l5 12H6zM8.5 12h5" stroke="#fff" stroke-width="1.8" fill="none" stroke-linejoin="round"/></g>${u < 6 ? text(x + 40 * u * k, y - 8 * u, n, 13, '#6B3E00', 'start') : ''}`);
  }
  if (u < 2.5 && mapMode !== 'chg') for (const a of D.axis) { const [x, y] = px(a[1], a[2]); if (inV(x, y)) out.push(`<rect x="${x - 6 * u}" y="${y - 6 * u}" width="${12 * u}" height="${12 * u}" rx="${3 * u}" fill="#fff" stroke="#6B7684" stroke-width="${2.4 * u}"/>${u < 1.3 ? text(x + 11 * u, y + 4 * u, a[3].split('.')[0], 12, '#4E5968', 'start') : ''}`); }
  if (mapMode === 'chg') lab.push(changeMap(u * k, vx, vw, side, topY, chgTight));
  const mine = mapMode === 'chg' ? chgStop() : stopBy(S.stop);
  for (const c of CENTRAL) { const [x, y] = roadAt(c.axis); if (c.n === mine.n || !inV(x, y)) continue; const r = u < 8 ? 11 : 5; out.push(`<a href="#stop-${c.n}"${mapMode === 'chg' ? ` data-act="chgsel" data-n="${c.n}" onclick="event.preventDefault()"` : ''} aria-label="${c.n}번 ${esc(shortNear(c.near))}"><circle cx="${x}" cy="${y}" r="${r * u}" fill="#fff" stroke="#0A5540" stroke-width="${2.5 * u}"/>${r > 5 ? `<text x="${x}" y="${y + 4.2 * u}" text-anchor="middle" font-size="${12 * u}" font-weight="800" fill="#0A5540">${c.n}</text>` : ''}</a>`); }
  if (u >= 2.5) for (const [m, t, a, dx] of [[0, '호남제일문', 'start', 14], [3770, '추천대교', 'start', 14], [5764, '전북대', 'end', -14], [7245, '금암광장', 'end', -14], [8626, '전주시청', 'end', -14], [9700, '한옥마을', 'end', -14]]) { if (o.pins?.length || Math.abs(m - mine.axis) < 350 || (u * k > 24 && m > 0 && m < 9700)) continue; const [x, y] = roadAt(m), tw = t.length * 14 * k * u; boxes.push([a === 'start' ? x + dx * u : x + dx * u - tw, y - 12 * k * u, tw, 20 * k * u]); lab.push(text(x + dx * u, y + 4 * u, t, 14, '#191F28', a)); }
  if (mapMode === 'now') for (const b of roadBuses(o.dir)) { const [x, y] = px(b.lat, b.lng); if (inV(x, y)) out.push(`<g transform="translate(${x} ${y}) scale(${u * k * (u > 9 ? .5 : 1)})" pointer-events="none">${BUS}${u < 5 ? `<text y="26" text-anchor="middle" font-size="12" font-weight="800" fill="#0A5540" paint-order="stroke" stroke="#fff" stroke-width="4">${esc(b.no)}</text>` : ''}</g>`); }
  const pin = (x, y, t, bg, fg, dot) => { const w = (t.length * 13 + 22) * k, left = x + (w + 24) * u > vx + vw - side; boxes.push([left ? x - (w + 22) * u : x - 16 * u, y - 17 * k * u, (w + 38) * u, 34 * k * u]); return `<g pointer-events="none"><circle cx="${x}" cy="${y}" r="${15 * u}" fill="${dot}" stroke="#fff" stroke-width="${4 * u}"/><circle cx="${x}" cy="${y}" r="${5 * u}" fill="#0A5540"/><g transform="translate(${left ? x - (w + 20) * u : x + 20 * u} ${y - 15 * k * u}) scale(${u})"><rect width="${w}" height="${30 * k}" rx="${15 * k}" fill="${bg}"/><text x="${w / 2}" y="${20 * k}" text-anchor="middle" font-size="${13 * k}" font-weight="800" fill="${fg}">${esc(t)}</text></g></g>`; };
  if (o.pins?.length) for (const p of o.pins) lab.push(pin(...px(p.lat, p.lng), p.label, p.kind === 'to' ? '#0A5540' : '#191F28', '#fff', p.kind === 'to' ? '#8ED3AA' : '#FFCF4D'));
  else if (!o.pins && mapMode !== 'chg') lab.push(pin(...roadAt(mine.axis).slice(0, 2), `${mine.n}번 내 정류장`, '#191F28', '#fff', '#FFCF4D'));
  // 구간마다 막힘을 글로도: 두 방향 가운데 더 느린 쪽
  if (mapMode === 'now' && DET) for (const [i, s] of DET.sections.entries()) {
    const a = Math.max(s.m0, o.trip ? o.trip[0] : 0), b = Math.min(s.m1, o.trip ? o.trip[1] : 1e9); if (b - a < 200) continue;
    const v = (o.dir ? [o.dir] : ['down', 'up']).map(d => secSpeed(i, d)).filter(Boolean), kmh = v.length ? Math.min(...v) : null, lv = AG.level(kmh), t = kmh ? LVN[lv] : RD.busy ? '재는 중' : '확인 안 됨';
    const [lx, ly] = roadAt(o.trip ? (a + b) / 2 : [2100, 5650, 7650][i]), w = (t.length * 11.5 + 24) * k * u, h = 28 * k * u;
    if (!inV(lx, ly)) continue;
    const at = [[58, -36], [-62, 38], [64, -76]].map(([dx, dy]) => [Math.min(vx + vw - w / 2 - 8 * u - side, Math.max(vx + w / 2 + 8 * u, lx + dx * u)), Math.max(topY + h / 2, ly + dy * u)]).find(([x, y]) => !boxes.some(([bx, by, bw, bh]) => x - w / 2 < bx + bw && x + w / 2 > bx && y - h / 2 < by + bh && y + h / 2 > by));
    if (!at) continue; const [x, y] = at; boxes.push([x - w / 2, y - h / 2, w, h]);
    lab.push(`<g pointer-events="none"><line x1="${lx}" y1="${ly}" x2="${x}" y2="${y}" stroke="${LVC[lv]}" stroke-width="${2.5 * u}"/><rect x="${x - w / 2}" y="${y - h / 2}" width="${w}" height="${h}" rx="${h / 2}" fill="${LVB[lv]}" stroke="#fff" stroke-width="${2.5 * u}"/><text x="${x}" y="${y + 5 * k * u}" text-anchor="middle" font-size="${14 * k * u}" font-weight="800" fill="${lv === 'slow' ? '#191F28' : '#fff'}">${t}</text></g>`);
  }
  svg.innerHTML = out.join('') + lab.join('');
  if (svg._on) return; svg._on = true;
  // 마우스 휠과 트랙패드로 커서가 있는 곳을 확대·축소
  let wt = 0;
  svg.addEventListener('wheel', e => {
    e.preventDefault(); const r = svg.getBoundingClientRect(), fx = (e.clientX - r.left) / r.width, fy = (e.clientY - r.top) / r.height, z = Math.exp(-Math.max(-60, Math.min(60, e.deltaY * (e.deltaMode === 1 ? 20 : 1))) * (e.ctrlKey ? .012 : .005)), [x, y, w, h] = MV, X = x + fx * w, Y = y + fy * h;
    MV = [X - fx * w / z, Y - fy * h / z, w / z, h / z]; clampMap(); svg.setAttribute('viewBox', MV.join(' ')); clearTimeout(wt); wt = setTimeout(paintMap, 90);
  }, { passive: false });
  svg.addEventListener('dblclick', () => zoomMap(1.6));
  const P = new Map(); let base = null;
  const start = () => { const p = [...P.values()]; base = { v: [...MV], c: [p.reduce((a, q) => a + q[0], 0) / p.length, p.reduce((a, q) => a + q[1], 0) / p.length], d: p[1] ? Math.hypot(p[0][0] - p[1][0], p[0][1] - p[1][1]) : 0 }; };
  svg.addEventListener('pointerdown', e => { if (e.target.closest('a')) return; P.set(e.pointerId, [e.clientX, e.clientY]); svg.setPointerCapture(e.pointerId); start(); });
  svg.addEventListener('pointermove', e => {
    if (!P.has(e.pointerId)) return; P.set(e.pointerId, [e.clientX, e.clientY]);
    const p = [...P.values()], cx = p.reduce((a, q) => a + q[0], 0) / p.length, cy = p.reduce((a, q) => a + q[1], 0) / p.length, z = base.d && p[1] ? Math.hypot(p[0][0] - p[1][0], p[0][1] - p[1][1]) / base.d : 1, [x, y, w, h] = base.v, q = w / box.clientWidth;
    MV = [x + (w - w / z) / 2 - (cx - base.c[0]) * q / z, y + (h - h / z) / 2 - (cy - base.c[1]) * q / z, w / z, h / z]; svg.setAttribute('viewBox', MV.join(' '));
  });
  const up = e => { if (!P.delete(e.pointerId)) return; if (P.size) start(); else { clampMap(); paintMap(); } };
  svg.addEventListener('pointerup', up); svg.addEventListener('pointercancel', up);
}
document.addEventListener('click', e => {
  const t = e.target.closest('[data-act]'), a = t?.dataset.act;
  if (a === 'sheettoggle') setSheet(!sheetUp);
  if (a === 'mapzoom') zoomMap(+t.dataset.z);
  if (a === 'mapmine') { const [x, y] = px(...axisPoint(stopBy(S.stop).axis)); fitMap([[x, y]], 700); paintMap(); }
  if (a === 'mapmode') { if (mapMode === 'chg' || t.dataset.k === 'chg') { MV = null; chgN = null; } mapMode = t.dataset.k; sheetUp = false; render(true); if (mapMode === 'now') roadLook().then(() => { if (location.hash === '#map' && document.activeElement?.tagName !== 'INPUT') render(true); }); }
});
