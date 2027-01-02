// 지도 위의 표시: 막힘 이름표 · 버스 · 정류장.
// 어느 표시든 한 번 누르면 그곳으로 확대되고, 한 번 더 누르면 정보가 떠요
let mapSel = null, marks = new Map(), fly = 0, pickAt = 0; // marks: 지금 그려진 표시의 이름과 위치
const WIDE = .62; // 기린대로 전체가 보일 때의 이 비율보다 넓게 보고 있으면 "전체 보기"로 쳐요
const DOTS = 1.85; // 화면 1px에 몇 m까지 정류장 점을 그릴지. 이보다 넓게 보면 점이 너무 많아서 숨겨요
const CAR = (x, c) => `<g transform="translate(${x} 0)"><path d="M0 9.5V6.2L2.3 2h6.4l2.8 4.2H15v3.3z" fill="currentColor" stroke="currentColor" stroke-linejoin="round"/><circle cx="4" cy="10" r="2.1" fill="currentColor" stroke="${c}" stroke-width="1.3"/><circle cx="11.4" cy="10" r="2.1" fill="currentColor" stroke="${c}" stroke-width="1.3"/></g>`;
// 색을 못 가려도 알 수 있게 그림을 달리해요: 안 막힘 ✓, 조금 막힘 차 한 대, 많이 막힘 차 두 대
const LVG = { ok: [14, () => '<path d="M1 7l4 4 8-9" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>'], slow: [15, c => CAR(0, c)], jam: [32, c => CAR(0, c) + CAR(17, c)], none: [0, () => ''] };
const BUSG = '<path d="M1 1.5h17a2 2 0 012 2V15a1.5 1.5 0 01-1.5 1.5H1.5A1.5 1.5 0 010 15V2.500a1 1 0 011-1z" fill="#0A5540"/><path d="M2.500 4.500h15v5h-15z" fill="#D9F1E2"/><circle cx="4.300" cy="13" r="1.500" fill="#FFCF4D"/><circle cx="15.700" cy="13" r="1.500" fill="#FFCF4D"/><path d="M3 16.500h3.500v2.500H3zM13.500 16.500H17v2.500h-3.500z" fill="#0A5540"/>';
const txtW = (t, s) => [...t].reduce((a, c) => a + (/[가-힣]/.test(c) ? .92 : c === ' ' ? .3 : .62), 0) * s;

// p: { u, k, vx, vy, vw, vh, side, topY, boxes, inV, o, wide }
function mark(key, at, say, sub, body, p) { // 누를 수 있는 표시 하나
  marks.set(key, { ...sub, say });
  return `<g class="slb${key === mapSel ? ' on' : ''}" data-act="mpick" data-k="${esc(key)}" role="button" tabindex="0" aria-label="${esc(say)}. ${key === mapSel ? '누르면 정보가 나와요' : '누르면 확대돼요'}">${body}</g>`;
}
// 이름표 모양: 그림 + 글씨. 놓을 자리는 앞에서부터 비어 있는 곳
function tagAt(p, spots, w, h, must) {
  const { u, vx, vy, vw, vh, side, topY, boxes } = p, W = w * u, H = h * u, low = vy + vh - p.low * u;
  const fix = ([x, y]) => [Math.min(vx + vw - W / 2 - 8 * u - (y < topY + 190 * u ? side : 0), Math.max(vx + W / 2 + 8 * u, x)), Math.min(low - H / 2, Math.max(topY + H / 2, y))];
  const hit = ([x, y]) => boxes.some(([a, b, c, d]) => x - W / 2 < a + c && x + W / 2 > a && y - H / 2 < b + d && y + H / 2 > b);
  const all = spots.map(fix), at = all.find(q => !hit(q)) || (must ? all[0] : null);
  if (at) boxes.push([at[0] - W / 2 - 3 * u, at[1] - H / 2 - 3 * u, W + 6 * u, H + 6 * u]); return at;
}
// 정류장 이름: 표시와 다른 글자를 피해 오른쪽, 왼쪽, 아래, 위 가운데 빈 곳에 놓아요. 화면 끝에서 잘리거나 오른쪽 단추, 아래 창에 가리는 자리도 피해요. gap은 표시의 반지름보다 크게. 자리가 없으면 안 그려요 (must는 꼭 그려요)
function nameAt(p, x, y, name, gap, must, key) { // key를 주면 이름을 눌러도 그 표시가 골라져요
  const { u, k, boxes, vx, vw, side, topY } = p, low = p.vy + p.vh - p.low * u, w = txtW(name, 13) * k * u, h = 18 * k * u, g = gap * u, all = [[x + g, y - h / 2], [x - g - w, y - h / 2], [x - w / 2, y + g], [x - w / 2, y - g - h]];
  const at = all.find(([a, b]) => a > vx + 4 * u && a + w < vx + vw - 4 * u - (b < topY + 200 * u ? side : 0) && b > topY && b + h < low && !boxes.some(([c, d, e, f]) => a < c + e && a + w > c && b < d + f && b + h > d)) || (must ? all[0] : null); if (!at) return '';
  boxes.push([...at, w, h]);
  return `<text x="${at[0]}" y="${at[1] + h / 2 + 4.6 * k * u}" font-size="${13 * k * u}" font-weight="700" fill="#333D4B" paint-order="stroke" stroke="#fff" stroke-width="${3.5 * u}" ${key ? `class="slb" data-act="mpick" data-k="${esc(key)}" aria-hidden="true"` : 'pointer-events="none"'}>${esc(name)}</text>`;
}
const pill = (x, y, w, h, u, bg, line, on, inner) => `<g transform="translate(${x - w / 2 * u} ${y - h / 2 * u}) scale(${u})">${on ? `<rect x="-5" y="-5" width="${w + 10}" height="${h + 10}" rx="${h / 2 + 5}" fill="#FFCF4D" stroke="#fff" stroke-width="2"/>` : ''}<rect width="${w}" height="${h}" rx="${h / 2}" fill="${bg}" stroke="${line}" stroke-width="2.500"/>${inner}</g>`;
// 버스가 가는 쪽을 길 위의 화살촉으로 (미국 RTS 버스 지도처럼)
const arrow = (m, dir, u, k) => { const [x, y, nx, ny] = roadAt(m), t = Math.atan2(-nx, ny) * 180 / Math.PI + (dir === 'down' ? 0 : 180); return `<g transform="translate(${x} ${y}) rotate(${t}) scale(${u * k})"><path d="M11 0L-7-9.500L-3 0L-7 9.500Z" fill="#0A5540" stroke="#fff" stroke-width="2.500" stroke-linejoin="round"/></g>`; };
const stem = (a, b, c, u) => `<line x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}" stroke="#fff" stroke-width="${6 * u}"/><line x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}" stroke="${c}" stroke-width="${3 * u}"/><circle cx="${a[0]}" cy="${a[1]}" r="${5 * u}" fill="${c}" stroke="#fff" stroke-width="${2 * u}"/>`;

function secMarks(p) {
  const { u, k, o } = p, out = [];
  const speed = i => { const v = (o.dir ? [o.dir] : ['down', 'up']).map(d => secSpeed(i, d)).filter(Boolean); return v.length ? Math.min(...v) : 999; };
  for (const [i, s] of [...DET.sections.entries()].sort(([a], [b]) => (mapSel === 'sec:' + b) - (mapSel === 'sec:' + a) || speed(a) - speed(b))) { // 자리가 좁으면 더 막히는 곳부터
    const a = Math.max(s.m0, o.trip ? o.trip[0] : 0), b = Math.min(s.m1, o.trip ? o.trip[1] : D.axis.at(-1)[0]); if (b - a < 200) continue;
    const v = (o.dir ? [o.dir] : ['down', 'up']).map(d => secSpeed(i, d)).filter(Boolean), kmh = v.length ? Math.min(...v) : null; if (!kmh) continue; // 모르는 곳은 아무것도 안 적어요
    const lv = AG.level(kmh), t = LVN[lv];
    const key = 'sec:' + i, [lx, ly] = roadAt((a + b) / 2); if (!p.inV(lx, ly)) continue;
    const [gw, g] = LVG[lv], w = 26 * k + (gw ? (gw + 6) * k : 0) + txtW(t, 15 * k), h = 34 * k, fg = lv === 'slow' ? '#191F28' : '#fff';
    const at = tagAt(p, [[78, -40], [92, -12], [60, -74], [-84, 44], [110, -70], [-96, 12], [-104, 66], [64, 52], [-70, 84], [-100, -30]].map(([dx, dy]) => [lx + dx * k * u, ly + dy * k * u]), w, h, key === mapSel); if (!at) continue;
    out.push(mark(key, at, `${s.name} ${t}`, { name: s.name, pts: [a, (a + b) / 2, b].map(m => roadAt(m).slice(0, 2)), pad: 260 }, stem([lx, ly], at, LVB[lv], u) + pill(...at, w, h, u, LVB[lv], '#fff', key === mapSel, `<g color="${fg}" transform="translate(${13 * k} ${11 * k}) scale(${k})">${g(LVB[lv])}</g><text x="${w - 13 * k}" y="${22.500 * k}" text-anchor="end" font-size="${15 * k}" font-weight="800" fill="${fg}">${t}</text>`), p));
  }
  return out;
}
function busMarks(p) {
  const { u, k, o } = p, all = roadBuses(o.dir).map(b => ({ ...b, m: axisOf[b.id] })).filter(b => !o.trip || (b.m >= o.trip[0] - 300 && b.m <= o.trip[1] + 300)), out = [];
  if (mapSel?.startsWith('bus:') && !all.some(b => busKey(b) === mapSel)) { const [, std, dir, id] = mapSel.split(':'), n = all.filter(b => b.std === std && b.dir === dir).sort((a, b) => Math.abs(a.m - axisOf[id]) - Math.abs(b.m - axisOf[id]))[0]; if (n && Math.abs(n.m - axisOf[id]) < 1500) mapSel = busKey(n); } // 고른 버스가 움직였으면 따라가요
  let groups = [];
  if (p.wide) DET.sections.forEach((s, i) => { const g = all.filter(b => b.m >= s.m0 && (b.m < s.m1 || i === DET.sections.length - 1)); if (g.length) groups.push(Object.assign(g, { key: 'all:' + i })); });
  else for (const d of ['down', 'up']) for (const b of all.filter(b => b.dir === d).sort((a, c) => a.m - c.m)) {
    const q = roadAt(b.m); if (q[0] < p.vx || q[0] > p.vx + p.vw || q[1] < p.topY || q[1] > p.vy + p.vh - p.low * u) continue; // 검색창이나 안내 창에 가린 버스는 빼요
    const g = groups.at(-1), l = g && g[0].dir === d && roadAt(g[0].m); // 이름표가 겹칠 만큼 가까우면 묶어요
    if (l && Math.abs(l[0] - q[0]) < 76 * k * u && Math.abs(l[1] - q[1]) < 42 * k * u) g.push(b); else groups.push([b]);
  }
  for (const g of groups) {
    const one = g.length === 1, key = g.key || (one ? busKey(g[0]) : 'grp:' + g[0].dir + ':' + g[0].id + ':' + g.length), t = one ? g[0].no : `${g.length}대`, m = g.reduce((a, b) => a + b.m, 0) / g.length;
    const w = 50 * k + txtW(t, 17 * k), h = 38 * k, sd = g.key ? 1 : g[0].dir === 'down' ? 1 : -1, sel = key === mapSel;
    const near = f => { const [x, y, nx, ny] = roadAt(m), e = f * k * u; return [x + nx * sd * e * 1.35, y + ny * sd * e]; }, [rx, ry] = roadAt(m);
    const at = tagAt(p, [44, 58, 74, 92, 112, 134, -46, -62, -80, -104, -130].map(near), w, h, sel);
    if (!at) { out.push(`<circle cx="${rx}" cy="${ry}" r="${6 * u}" fill="#0A5540" stroke="#fff" stroke-width="${2.5 * u}" pointer-events="none"/>`); continue; } // 자리가 없으면 점으로만. 확대하면 보여요
    const say = one ? `${t}번 버스, ${DIRN[g[0].dir]}, ${nameOf(g[0].id)} 근처` : `버스 ${t}`;
    out.push(mark(key, at, say, { name: one ? `${t}번 버스` : `버스 ${t}`, bus: [...g], pts: g.map(b => roadAt(b.m).slice(0, 2)), pad: one ? 0 : 420 }, stem([rx, ry], at, '#0A5540', u) + (g.key ? '' : arrow(m, g[0].dir, u, k)) + pill(...at, w, h, u, '#fff', '#0A5540', sel, `<g transform="translate(${11 * k} ${9.500 * k}) scale(${k})">${BUSG}</g><text x="${w - 11 * k}" y="${25 * k}" text-anchor="end" font-size="${17 * k}" font-weight="800" fill="#191F28">${esc(t)}</text>`), p));
  }
  return out;
}
// 길을 찾은 지도에서 탈 버스가 지금 있는 곳 (city.js의 tripBus)
function busHere(p, b) {
  const { u, k } = p, q = px(b.lat, b.lng), w = 50 * k + txtW(b.no, 17 * k), h = 38 * k, at = tagAt(p, [[0, -46], [0, 46], [70, -30], [-70, -30], [70, 34], [-70, 34], [0, -84], [0, 84]].map(([dx, dy]) => [q[0] + dx * k * u, q[1] + dy * k * u]), w, h, true);
  return `<g pointer-events="none" data-bus="${esc(b.no)}">${stem(q, at, '#0A5540', u)}${pill(...at, w, h, u, '#fff', '#0A5540', false, `<g transform="translate(${11 * k} ${9.500 * k}) scale(${k})">${BUSG}</g><text x="${w - 11 * k}" y="${25 * k}" text-anchor="end" font-size="${17 * k}" font-weight="800" fill="#191F28">${esc(b.no)}</text>`)}</g>`;
}
// 지금 있는 횡단보도: 정류장 근처까지 확대했을 때만 작게 (전북 횡단보도 자료, 2021.9)
function crossMarks(p) {
  const { u, k, boxes } = p, out = [], z = 11 * k; if (u > 2.6) return out;
  for (const [i, c] of crossings().entries()) {
    const [x, y] = px(c.lat, c.lng), key = 'cross:' + i, on = key === mapSel; if (!p.inV(x, y)) continue;
    if (!on && boxes.some(([a, b, w, h]) => x - z * u < a + w && x + z * u > a && y - z * u < b + h && y + z * u > b)) continue;
    boxes.push([x - z * u, y - z * u, 2 * z * u, 2 * z * u]);
    out.push(mark(key, [x, y], '횡단보도', { name: '횡단보도', cross: c, pts: [[x, y]], pad: 0 }, `<circle cx="${x}" cy="${y}" r="${20 * u}" fill="${on ? '#FFCF4D' : 'transparent'}"/><g transform="translate(${x} ${y}) scale(${u * k * .8})"><rect x="-13" y="-13" width="26" height="26" rx="8" fill="#2F7DD1" stroke="#fff" stroke-width="2.5"/><path d="M-6.5-6v12M-2.2-6v12M2.2-6v12M6.5-6v12" stroke="#fff" stroke-width="2.4"/></g>`, p));
  }
  return out;
}
function crossSheet(c) {
  const near = [...CENTRAL].sort((a, b) => Math.abs(a.axis - c.axis) - Math.abs(b.axis - c.axis))[0];
  sheet('지금 있는 횡단보도', `<p class="lead1">${esc(stopShort(near.n))} 근처예요</p>${kv([['건너는 길', `${c.lanes}차로`], ['신호등', c.signal ? '있어요' : '기록 없음']])}<p class="cap mt">2021년 9월 자료라 지금과 다를 수 있어요.</p>`);
}
const busKey = b => `bus:${b.std}:${b.dir}:${b.id}`;
const stopShort = n => { const id = D && sideOf(n); return (id && stopName(id)) || shortNear(stopBy(n).near).split(' · ')[0]; };
const stopSub = n => ({ name: `${stopShort(n)} 정류장`, stop: n, pts: [roadAt(stopBy(n).axis).slice(0, 2)], pad: 0 });

// ---------- 누르기 ----------
function flyTo(set) { // 확대되는 동안은 보이는 범위만 바꾸고, 다 가면 다시 그려요
  const svg = $('#rmap svg'), a = [...MV]; set(); clampMap(); const b = [...MV], me = ++fly, t0 = performance.now(), D0 = LITE || calm.matches ? 0 : 380;
  const step = t => { if (me !== fly || !svg.isConnected) return; const f = D0 ? Math.min(1, (t - t0) / D0) : 1, e = 1 - (1 - f) ** 3; if (f < 1) { svg.setAttribute('viewBox', a.map((v, i) => v + (b[i] - v) * e).join(' ')); requestAnimationFrame(step); } else { fly = 0; paintMap(); } };
  requestAnimationFrame(step);
}
function markView(s) { // 표시 하나를 볼 때 알맞은 범위
  const keep = [...MV]; if (s.pad) fitMap(s.pts, s.pad); else fitMap(s.pts, 230); clampMap(); const v = MV; MV = keep; return v;
}
function markPick(key) {
  const s = marks.get(key); if (!s) return;
  if (key === mapSel && (fly || (MV[2] <= markView(s)[2] * 1.7 && s.pts.some(([x, y]) => x > MV[0] && x < MV[0] + MV[2] && y > MV[1] && y < MV[1] + MV[3])))) return markInfo(key);
  mapSel = key; pickAt = Date.now(); if (sheetUp) setSheet(false);
  const v = markView(s); flyTo(() => { MV = v; }); markTip();
}
function markInfo(key) {
  const s = marks.get(key); if (!s) return;
  if (key.startsWith('sec:')) return secSheet(+key.slice(4));
  if (s.stop) return centralSheet(s.stop);
  if (s.city != null) return citySheet(s.city);
  if (s.cross) return crossSheet(s.cross);
  if (s.bus.length === 1) return stdSheet(s.bus[0].std, s.bus[0]);
  sheet(`버스 ${s.bus.length}대`, `<section class="list mbl">${[...s.bus].sort((a, b) => a.m - b.m).map(b => `<button class="li" data-act="mbus" data-std="${b.std}" data-dir="${b.dir}" data-id="${b.id}"><span class="rb">${esc(b.no)}</span><span class="grow"><b>${esc(nameOf(b.id))} 근처</b><small>${DIRN[b.dir]}</small></span><span class="chev">${ico('chevron-right')}</span></button>`).join('')}</section><p class="cap mt">버스 위치는 도착 정보로 짐작한 추정이에요</p>`);
}
function centralSheet(n) {
  const c = stopBy(n), id = sideOf(n), a = arrivals(n, id).slice(0, 4);
  sheet(`${esc(stopShort(n))} 정류장`, `${id ? shotBox(id) : ''}<h3 class="h3 mt2">오는 버스</h3>${a.map(busRow).join('') || `<p class="sub mt">${noBus()}</p>`}<p class="cap">${a.length ? arrivalSrc(a) : ''}</p>
    ${kv([['개통 뒤', `길 가운데 ${c.n}번에서 타요${est('pos')}`]])}
    <button class="btn p mt" data-act="pickstop" data-n="${c.n}">${isFav(c.n) ? '내 정류장이에요 · 보기' : '내 정류장에 담기'}</button><a class="btn g mt" href="#stop-${c.n}">이 정류장 더 보기</a>`);
}
// 고른 것 이름과 "한 번 더 누르면 정보" 안내. 이 안내를 눌러도 정보가 떠요
function markTip() {
  const t = $('#rmap .mtip'), s = marks.get(mapSel); if (t) { t.hidden = !s; if (s) t.innerHTML = `<b>${esc(s.name)}</b><span>한 번 더 누르면 정보${ico('chevron-right', 's')}</span>`; }
  document.querySelectorAll('.mapp .jsg button').forEach(b => b.classList.toggle('on', mapSel === 'sec:' + b.dataset.i));
}
document.addEventListener('click', e => {
  const t = e.target.closest('[data-act]'), a = t?.dataset.act;
  if (a === 'mpick') markPick(t.dataset.k);
  if (a === 'mtip') markInfo(mapSel);
  if (a === 'mbus') stdSheet(t.dataset.std, { id: t.dataset.id, dir: t.dataset.dir });
});
