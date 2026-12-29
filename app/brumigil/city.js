// 전주시 전체 정류장: 지도의 작은 점, 내 주변, 이름 찾기, 오는 버스.
// 자료와 계산은 '말로 길 찾기'(web/go)의 것을 같이 써요. 그 폴더가 없는 곳에서는 전처럼 기린대로 버스가 서는 정류장만 보여요
const GO = '../../web/go/';
let CITY = null, cityAsk = null, cityBox = null, cityAt = null, citySkip = new Set(); // cityAt: 지도를 그릴 때 가운데로 보여 줄 정류장
const goFile = f => new Promise((ok, no) => { const s = document.createElement('script'); s.src = GO + f; s.onload = ok; s.onerror = no; document.head.append(s); });
const needCity = () => cityAsk ||= Promise.all([fetch(GO + 'bus.json').then(r => r.ok ? r.json() : Promise.reject(r.status)), goFile('route.js'), goFile('live.js')]).then(([d]) => {
  const la = d.stops.map(s => s[1]), ln = d.stops.map(s => s[2]); cityBox = [Math.min(...la), Math.min(...ln), Math.max(...la), Math.max(...ln)];
  // 기린대로 정류장은 지금처럼 따로 그리니 작은 점에서 빼요
  if (D) d.stops.forEach((s, i) => { if (D.axis.some(a => farM(s[1], s[2], a[1], a[2]) < 15)) citySkip.add(i); });
  CITY = d; paintMap();
}).catch(() => { setTimeout(() => { cityAsk = null; }, 60000); });
const cityWait = ms => Promise.race([needCity(), new Promise(r => setTimeout(r, ms))]);
const cityName = i => CITY.stops[i][0].split('.').map(s => s.trim()).filter(Boolean).join(' · ');
const cityNos = i => [...new Set(BrumiGo.board(CITY, i, new Date()).map(x => x.no))];

// ---------- 지도: 멀리서는 점, 가까이서는 눌러 볼 수 있는 표시 ----------
function cityDots(p) {
  if (!CITY) { needCity(); return []; }
  const { u, k, boxes, inV, o } = p; if (o.trip || o.pins?.length) return []; // 길을 보여 줄 때는 그 길만
  const near = u < 5, out = []; let d = '';
  CITY.stops.forEach((s, i) => {
    if (citySkip.has(i)) return; const [x, y] = px(s[1], s[2]); if (!inV(x, y)) return;
    if (!near) { d += `M${x.toFixed(0)} ${y.toFixed(0)}h0`; return; }
    const key = 'city:' + i, on = key === mapSel, name = s[0].split('.')[0], w = txtW(name, 13) * k * u, bx = [x + 10 * k * u, y - 9 * k * u, w, 18 * k * u];
    const say = (on || u < 2.2) && (on || !boxes.some(([a, b, c, e]) => bx[0] < a + c && bx[0] + bx[2] > a && bx[1] < b + e && bx[1] + bx[3] > b)); if (say) boxes.push(bx);
    out.push(mark(key, [x, y], cityName(i) + ' 정류장', { name: `${name} 정류장`, city: i, pts: [[x, y]], pad: 0 }, `<circle cx="${x}" cy="${y}" r="${20 * u}" fill="${on ? '#FFCF4D' : 'transparent'}"/><circle cx="${x}" cy="${y}" r="${6.5 * k * u}" fill="#4E5968" stroke="#fff" stroke-width="${2.2 * u}"/>${say ? `<text x="${bx[0]}" y="${y + 4.6 * k * u}" font-size="${13 * k * u}" font-weight="700" fill="#333D4B" paint-order="stroke" stroke="#fff" stroke-width="${3.5 * u}">${esc(name)}</text>` : ''}`));
  });
  if (d) for (const [c, w] of u < 14 ? [['#fff', 7.5], ['#6B7684', 5]] : [['#6B7684', 3.2]]) out.push(`<path d="${d}" fill="none" stroke="${c}" stroke-width="${w * u}" stroke-linecap="round" pointer-events="none"/>`);
  return out;
}
function cityShow(i) { // 찾은 정류장을 지도 가운데에 놓고 오는 버스를 보여 줘요
  NEAR = null; T = { ...T, res: null, err: '' }; mapMode = 'now'; sheetUp = false; MV = null; cityAt = i;
  if (location.hash === '#map') render(true); else location.hash = '#map'; setTimeout(() => citySheet(i), 60);
}

// ---------- 정류장 안내 창 ----------
const cityRow = x => `<div class="dep"><span class="rb">${esc(x.no)}</span><div class="grow"><b>${esc(x.to)} 방향</b><span class="cap">${x.live ? `실시간${x.stops ? ` · 정류장 ${x.stops}개 전` : ''}` : '시간표 추정'}</span></div><div class="t"><b>${x.left < 1 ? '<span class="soon">곧 도착</span>' : x.left < 60 ? `${x.left}<small>분 뒤</small>` : clock(x.left)}</b></div></div>`;
function citySheet(i) {
  const at = Date.now(), nos = cityNos(i), mate = BrumiGo.mates(CITY, i)[0], own = nameParts(CITY.stops[i][0])[0].split(/[·(]/)[0].trim(); placeByStop('');
  const list = d => { const l = BrumiLive.mix(CITY, BrumiGo.board(CITY, i, new Date()), d, Date.now(), nowMin()).slice(0, 6); return l.map(cityRow).join('') || `<p class="sub mt">${nos.length ? '오늘은 더 오는 버스가 없어요.' : '여기는 버스가 끝나는 곳이라 내리기만 해요. 탈 때는 길 건너편으로 가세요.'}</p>`; };
  sheet(esc(cityName(i)), `<h3 class="h3">오는 버스</h3><div id="city-bus" data-i="${i}" aria-live="polite">${list(null)}</div>
    ${nos.length ? kv([['서는 버스', esc(nos.join(', '))]]) : ''}
    ${mate == null ? '' : `<button class="btn s mt" data-act="cityopen" data-i="${mate}">길 건너편 정류장 보기</button>`}
    ${stopNames[own] ? `<button class="btn p mt" data-act="cityfrom" data-n="${esc(own)}">여기서 출발하기</button>` : `<a class="btn p mt" href="${GO}">말로 길 찾기</a>`}
    <p class="cap mt" id="city-src">전주시 노선정보 시간표로 계산한 추정</p>`);
  BrumiLive.ask(i, '').then(d => { const b = $('#city-bus'); if (!b || +b.dataset.i !== i) return; b.innerHTML = list(d); $('#city-src').textContent = `전주시 실시간 운행정보 · ${clockOf(d.at || at)} 확인`; }).catch(() => {}); // 못 받으면 시간표 그대로
}

// ---------- 이름으로 찾기 · 내 주변 ----------
const cityHits = (q, n = 5, all) => { if (!CITY) { needCity(); return []; } placeByStop(''); return BrumiGo.seek(CITY, q, 30).filter(x => !citySkip.has(x.id) && (all || !stopNames[nameParts(x.name)[0].split(/[·(]/)[0].trim()])).slice(0, n); }; // all: 다른 목록이 없는 화면에서는 기린대로 버스가 서는 정류장도 보여 줘요
const cityList = l => l.map(x => li2(`data-act="cityopen" data-i="${x.id}"`, ico('bus-stop'), esc(cityName(x.id)), `${esc(cityNos(x.id).slice(0, 4).join(' · '))}번`, 'gy')).join('');
const cityNear = (lat, lng) => BrumiGo.close(CITY, lat, lng, 5).map(x => ({ n: x.name.split('.')[0], m: x.m, lat: CITY.stops[x.id][1], lng: CITY.stops[x.id][2], i: x.id }));
document.addEventListener('click', e => {
  const t = e.target.closest('[data-act=cityopen],[data-act=cityfrom]'); if (!t) return;
  if (t.dataset.act === 'cityopen') return location.hash === '#map' && t.closest('svg,.msheet') ? citySheet(+t.dataset.i) : cityShow(+t.dataset.i);
  closeSheet(); if (location.hash !== '#map') location.hash = '#map'; nearFrom(t.dataset.n);
});
document.addEventListener('focusin', e => { if (e.target.matches?.('[data-act=tripin],[data-act=find],[data-act=filter]')) needCity(); });
