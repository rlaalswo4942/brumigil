// 전주시 전체 정류장: 지도의 작은 점, 내 주변, 이름 찾기, 오는 버스.
// 자료와 계산은 '말로 길 찾기'(web/go)의 것을 같이 써요. 그 폴더가 없는 곳에서는 전처럼 기린대로 버스가 서는 정류장만 보여요
const GO = '../../web/go/';
let CITY = null, cityAsk = null, cityBox = null, cityAt = null, citySkip = new Set(), cityErr = false; // cityAt: 지도를 그릴 때 가운데로 보여 줄 정류장
const goFile = f => new Promise((ok, no) => { const s = document.createElement('script'); s.src = GO + f; s.onload = ok; s.onerror = no; document.head.append(s); });
const needCity = () => cityAsk ||= Promise.all([fetch(GO + 'bus.json').then(r => r.ok ? r.json() : Promise.reject(r.status)), goFile('route.js'), goFile('live.js')]).then(([d]) => {
  const la = d.stops.map(s => s[1]), ln = d.stops.map(s => s[2]); cityBox = [Math.min(...la), Math.min(...ln), Math.max(...la), Math.max(...ln)];
  // 기린대로 정류장은 지금처럼 따로 그리니 작은 점에서 빼요
  if (D) d.stops.forEach((s, i) => { if (D.axis.some(a => farM(s[1], s[2], a[1], a[2]) < 15)) citySkip.add(i); });
  CITY = d; cityErr = false; paintMap(); if (cityMine()) { if (['', '#home', '#mystop'].includes(location.hash)) render(true); lookMine(); }
}).catch(() => { cityErr = true; setTimeout(() => { cityAsk = null; }, 60000); });
const cityWait = ms => Promise.race([needCity(), new Promise(r => setTimeout(r, ms))]);
const cityName = i => CITY.stops[i][0].split('.').map(s => s.trim()).filter(Boolean).join(' · ');
const cityShort = i => nameParts(CITY.stops[i][0])[0].split(/[·(]/)[0].trim(); // 출발·도착 칸에 넣는 짧은 이름
const cityNos = i => [...new Set(BrumiGo.board(CITY, i, new Date()).map(x => x.no))];

// 어느 쪽으로 가는 버스인지. 여기서 떠나 한 바퀴 돌아오는 버스는 끝 이름이 이 정류장이라, 가장 멀리 가는 곳을 적어요
function cityTo(i, no, to) {
  const here = CITY.stops[i]; if (here[0].split('.')[0].trim() !== to) return to;
  const r = CITY.routes.find(r => r[0] === no && r[1] === to && r[5][0] === i); if (!r) return to;
  const m = k => farM(here[1], here[2], CITY.stops[k][1], CITY.stops[k][2]);
  return cityShort(r[5].filter((_, k) => k % 2 === 0).reduce((a, b) => m(b) > m(a) ? b : a));
}
// 이 정류장에 서는 그 번호, 그 방향의 대표 노선
const lineAt = (i, no, to) => CITY.routes.reduce((a, r, x) => r[0] === no && r[1] === to && r[5].some((s, k) => k % 2 === 0 && s === i) && (a < 0 || r[4].length > CITY.routes[a][4].length) ? x : a, -1);
// 이 정류장에 서는 저상버스 노선 (번호로만 견줘요)
const cityLow = i => { const has = new Set((D?.lowfloor || []).filter(x => +x[3] > 0).map(x => x[0])); return [...new Set(cityNos(i).map(n => n.split('-')[0]))].filter(n => has.has(n)); };

// ---------- 지도: 가까이서만 눌러 볼 수 있는 점 ----------
function cityDots(p) {
  if (!CITY) { needCity(); return []; }
  const { u, k, boxes, inV, o } = p; if (o.trip || o.pins?.length) return []; // 길을 보여 줄 때는 그 길만
  const near = u <= DOTS, out = [], seen = [], nr = new Set(o.near?.list.map(x => x.i)), mine = new Set(S.cities.map(cityId)); // 별표한 곳은 realmap.js가 내 정류장 모양으로 그려요
  CITY.stops.forEach((s, i) => {
    if (citySkip.has(i) || mine.has(i)) return; const [x, y] = px(s[1], s[2]); if (!inV(x, y)) return;
    const key = 'city:' + i, on = key === mapSel; if (!near && !on) return; const n = nr.has(i), name = s[0].split('.')[0], z = 8 * k * u; seen.push([on ? 0 : n ? 1 : 2, x, y, name, Math.max(on ? 24 : 0, (n ? 20 : 10) * k), key]); boxes.push([x - z, y - z, 2 * z, 2 * z]);
    out.push(mark(key, [x, y], cityName(i) + ' 정류장', { name: `${name} 정류장`, city: i, pts: [[x, y]], pad: 0 }, `<circle cx="${x}" cy="${y}" r="${20 * u}" fill="${on ? '#FFCF4D' : 'transparent'}"/><circle cx="${x}" cy="${y}" r="${6.5 * k * u}" fill="#4E5968" stroke="#fff" stroke-width="${2.2 * u}"/>`));
  });
  // 이름은 점을 다 놓은 뒤에: 고른 곳, 번호가 붙은 가까운 곳, 나머지 차례로 자리를 잡아요
  for (const [o, x, y, name, gap, key] of seen.sort((a, b) => a[0] - b[0])) if (o < 2 || u < 2.2) out.push(nameAt(p, x, y, name, gap, !o, key));
  return out;
}
function cityShow(i) { // 찾은 정류장을 지도 가운데에 놓고 오는 버스를 보여 줘요
  NEAR = null; T = { ...T, res: null, err: '' }; mapMode = 'now'; sheetUp = false; MV = null; cityAt = i;
  if (location.hash === '#map') render(true); else location.hash = '#map'; setTimeout(() => citySheet(i), 60);
}

// ---------- 정류장 안내 창 ----------
// 버스를 누르면 그 버스의 노선 창이 열려요 (lines.js)
const cityRow = i => x => `<button class="dep" data-act="lineopen" data-r="${lineAt(i, x.no, x.to)}" data-on="${i}"><span class="rb">${esc(x.no)}</span><div class="grow"><b>${esc(cityTo(i, x.no, x.to))} 방향</b><span class="cap">${x.live ? `실시간${x.stops ? ` · 정류장 ${x.stops}개 전` : ''}` : '시간표 추정'}</span></div><div class="t"><b>${x.left < 1 ? '<span class="soon">곧 도착</span>' : inMin(x.left)}</b></div></button>`;
function citySheet(i) {
  const nos = cityNos(i), mate = BrumiGo.mates(CITY, i)[0], src = l => l.some(x => x.live);
  const buses = d => BrumiLive.mix(CITY, BrumiGo.board(CITY, i, new Date()), d, Date.now(), nowMin()).slice(0, 6), list = d => { const l = buses(d); return l.map(cityRow(i)).join('') || `<p class="sub mt">${nos.length ? '오늘은 더 오는 버스가 없어요.' : '여기는 버스가 끝나는 곳이라 내리기만 해요. 탈 때는 길 건너편으로 가세요.'}</p>`; };
  sheet(esc(cityName(i)), `<h3 class="h3">오는 버스</h3><div id="city-bus" data-i="${i}" aria-live="polite">${list(null)}</div>
    ${nos.length ? `${kv([['서는 버스', esc(nos.join(', '))]])}<button class="btn s mt" data-act="times" data-city="${i}">${ico('clock', 's')}시간표 보기</button>` : ''}
    ${mate == null ? '' : `<button class="btn s mt" data-act="cityopen" data-i="${mate}">길 건너편 정류장 보기</button>`}
    <button class="btn p mt" data-act="cityfrom" data-i="${i}">여기서 출발하기</button>
    ${cityStar(i)}
    <p class="cap mt" id="city-src">전주시 노선정보 시간표로 계산한 추정</p>`);
  // 창을 열어 둔 동안 새 답이 나올 때마다(askNext) 다시 받아요. 3분이 넘은 정보는 버리고 시간표로 보여 줘요. 30분 넘게 안 만졌으면 그만 물어요
  const b = $('#city-bus'); let got = null, next = 0, was = '';
  const paint = () => { if (!b.isConnected) return; const d = got && Date.now() - got.at < 180000 ? got : null, l = buses(d), h = list(d); if (h !== was) b.innerHTML = was = h; b.setAttribute('aria-live', 'off'); $('#city-src').textContent = d ? `${src(l) ? '전주시 실시간 운행정보' : l.length ? '아직 출발한 버스가 없어서 시간표로 계산한 추정' : '전주시 노선정보 시간표'} · ${clockOf(d.at)} 확인` : '전주시 노선정보 시간표로 계산한 추정'; };
  const look = () => BrumiLive.ask(i, '').then(d => { got = d; next = askNext(d.at); }).catch(() => { next = askNext(0); }).then(paint);
  look(); const t = setInterval(() => { if (!b.isConnected) clearInterval(t); else if (document.hidden || Date.now() - touched > 1800000 || Date.now() < next) paint(); else look(); }, 10000);
}

// ---------- 이름으로 찾기 · 내 주변 ----------
const cityHits = (q, n = 5, all) => { if (!CITY) { needCity(); return []; } placeByStop(''); return BrumiGo.seek(CITY, q, 30).filter(x => !citySkip.has(x.id) && (all || !(stopNames[cityShort(x.id)] || []).some(id => axisOf[id] != null))).slice(0, n); }; // 기린대로 정류장은 다른 목록에 나와요. all: 다른 목록이 없는 화면에서는 이름이 같은 길 밖 정류장도 보여 줘요
const cityList = l => l.map(x => li2(`data-act="cityopen" data-i="${x.id}"`, ico('bus-stop'), esc(cityName(x.id)), `${esc(cityNos(x.id).slice(0, 4).join(' · '))}번`, 'gy')).join('');
const cityNear = (lat, lng) => BrumiGo.close(CITY, lat, lng, 5).map(x => ({ n: x.name.split('.')[0], m: x.m, lat: CITY.stops[x.id][1], lng: CITY.stops[x.id][2], i: x.id }));
document.addEventListener('click', e => {
  const t = e.target.closest('[data-act=cityopen],[data-act=cityfrom]'); if (!t) return;
  if (t.dataset.act === 'cityopen') return location.hash === '#map' && t.closest('svg,.msheet') ? citySheet(+t.dataset.i) : cityShow(+t.dataset.i);
  closeSheet(); const n = cityShort(+t.dataset.i); cityLast[n] = +t.dataset.i; mapMode = 'now'; if (location.hash === '#map') return nearFrom(n);
  location.hash = '#map'; setTimeout(() => nearFrom(n), 60); // 화면이 바뀐 뒤에 넣어야 도착 칸이 골라져 있어요
});

// ---------- 내 정류장: 기린대로 밖 정류장도 별표로 담아요 ----------
// S.cities: 담은 곳 [{ n: 이름, lat, lng }]. S.cityOn: 지금 내 정류장으로 보는 곳의 열쇠. 비었으면 중앙정류장 S.stop이 내 정류장이에요
// 정류장 차례는 자료를 새로 받으면 바뀔 수 있어서, 이름과 자리로 다시 찾아요
const cityKey = c => `${c.n}@${c.lat},${c.lng}`;
const cityMine = () => S.cities.find(c => cityKey(c) === S.cityOn) || null;
const cityId = c => { if (!CITY) return null; const i = CITY.stops.findIndex(s => s[0] === c.n && farM(s[1], s[2], c.lat, c.lng) < 60); return i < 0 ? null : i; };
const favOwn = () => S.own || S.cities.length > 0; // 내 정류장을 하나라도 정했는지
const favCount = () => (S.own ? S.favs.length : 0) + S.cities.length;
const cityFavName = c => { const t = nameParts(c.n)[0], l = S.cities.filter(x => nameParts(x.n)[0] === t); return l.indexOf(c) > 0 ? `${t} ${l.indexOf(c) + 1}` : t; };
const cityFav = i => S.cities.find(c => cityId(c) === i);
const cityStar = i => { const on = !!cityFav(i); return `<button class="btn mt star ${on ? 's' : 'g'}" data-act="cityfav" data-i="${i}" aria-pressed="${on}">${ico('star')}${on ? '내 정류장이에요' : '내 정류장에 담기'}</button>`; };
function cityToggle(i) {
  const c = cityFav(i);
  if (c) { S.cities.splice(S.cities.indexOf(c), 1); if (S.cityOn === cityKey(c)) S.cityOn = !S.own && S.cities[0] ? cityKey(S.cities[0]) : ''; }
  else { if (favCount() >= FAV_MAX) return toast(`내 정류장은 ${FAV_MAX}곳까지예요. 하나를 빼고 담아 주세요`); const [n, lat, lng] = CITY.stops[i]; S.cities.push({ n, lat, lng }); S.cityOn = cityKey(S.cities.at(-1)); }
  save(); render(true); const b = $('.sheet [data-act=cityfav]'); if (b) b.outerHTML = cityStar(i);
  toast(c ? `${cityName(i)} 정류장을 내 정류장에서 뺐어요` : `${cityName(i)} 정류장을 내 정류장으로 정했어요 (${favCount()}/${FAV_MAX})`); lookMine();
}
// 언제 다시 물을지. 서버는 같은 답을 1분 동안 줘서, 그 1분이 끝난 바로 뒤에 물어요(답의 나이가 반올림돼 60초로도 와서 65초까지 봐요). 못 받았거나(0) 서버가 더 오래 아껴 둔 답이면 1분 뒤에 물어요
const askNext = at => { const now = Date.now(); return at > now - 65000 ? Math.max(now + 5000, at + 61000) : now + 60000; };
// 지금 보는 정류장: 정류장 화면이면 그 번호, 아니면 내 정류장. 떠난 정류장의 늦은 답이 다음에 물을 때를 바꾸지 않게 해요
const seeing = () => +(location.hash.match(/^#stops?-(\d+)$/)?.[1] || 0) || cityMine() || S.stop;
let busNext = 0; // 홈·내 정류장·정류장 화면이 다음에 물을 때 (agent-ui.js의 againArr)
const cityLv = {}; // 정류장별 마지막 실시간 답
function lookMine() { // 지금 내 정류장에 오는 버스를 물어요
  const c = cityMine(), i = c && cityId(c); if (!c) return lookArrivals(S.stop); if (i == null) return needCity();
  BrumiLive.ask(i, '').then(d => { if (seeing() === c) busNext = askNext(d.at); if (cityLv[i] === d) return; cityLv[i] = d; if (['', '#home', '#mystop', '#ask'].includes(location.hash)) render(true); }).catch(() => {});
}
// arrivals()와 같은 모양으로, 내 정류장에 오는 버스
function cityArr(c, no = '', i = cityId(c)) {
  if (i == null) return []; const d = cityLv[i];
  return BrumiLive.mix(CITY, BrumiGo.board(CITY, i, new Date()), d && Date.now() - d.at < 180000 ? d : null, Date.now(), nowMin()).filter(x => (!no || sameNo(x.no, no)) && !(skipNo && sameNo(x.no, skipNo))).filter((x, k) => !k || x.left < 120).slice(0, 5).map(x => ({ r: esc(x.no), d: esc(cityTo(i, x.no, x.to)) + ' 방향', low: null, m: Math.max(0, x.left), stops: x.stops, live: x.live }));
}
const cityNone = c => CITY ? (cityId(c) == null ? '이 정류장을 자료에서 못 찾았어요. 별표를 빼고 다시 담아 주세요.' : '오늘은 더 오는 버스가 없어요.') : cityErr ? '버스 정보를 못 받았어요. 인터넷을 확인하고 다시 열어 주세요.' : '버스 정보를 불러오고 있어요.';
function cityStop(c) { // 정류장 화면의 카드
  const i = cityId(c), a = cityArr(c), live = a.some(x => x.live), t = live ? '실시간' : '시간표 추정', mate = i == null ? null : BrumiGo.mates(CITY, i)[0];
  return `<section class="card" aria-label="${esc(cityFavName(c))}"><p class="big">${esc(nameParts(c.n).join(' · '))}</p><div class="mt">
      <div class="msh"><h2 class="h2">오는 버스</h2><button class="live" data-act="relook" aria-label="${t}, 다시 확인">${live ? t : ''}${ico('refresh', 's')}</button></div>
      ${a.length ? myRows(a) : `<p class="sub mt">${cityNone(c)}</p>`}
      ${rowFoot(a.length ? goBox(S.stop, a.find(x => x.m >= walkMin()) || a[0]) : '', i == null ? '' : timesBtn())}
      <p class="cap">${guessNote(a)}${arrivalSrc(a)}</p></div>
    ${i == null ? `<button class="btn s mt" data-act="citydrop">별표 빼기</button>` : `<button class="btn p mt" data-act="cityfrom" data-i="${i}">여기서 출발하기</button>${mate == null ? '' : `<button class="btn s mt" data-act="cityopen" data-i="${mate}">길 건너편 정류장 보기</button>`}${cityStar(i)}`}</section>`;
}
document.addEventListener('click', e => {
  const t = e.target.closest('[data-act=cityfav],[data-act=citypick],[data-act=citydrop]'); if (!t) return;
  if (t.dataset.act === 'cityfav') return cityToggle(+t.dataset.i);
  if (t.dataset.act === 'citydrop') { S.cities = S.cities.filter(c => cityKey(c) !== S.cityOn); S.cityOn = ''; } else S.cityOn = t.dataset.k;
  save(); render(true); lookMine();
});

// ---------- 길 찾기: 기린대로 밖에서 타거나 내릴 때는 전주 전체 노선으로 찾아요 ----------
const cityLast = {}; // 지도에서 고른 정류장: 짧은 이름 → 차례
const cityPlace = i => onAxis({ name: cityShort(i), ids: [], city: i, lat: CITY.stops[i][1], lng: CITY.stops[i][2] });
const cityExact = t => { if (!CITY) return null; const i = cityLast[t] ?? CITY.stops.findIndex((s, k) => s[0] === t || cityShort(k) === t); return i < 0 ? null : cityPlace(i); };
const cityLike = t => { const x = CITY && t.length > 1 && BrumiGo.seek(CITY, t, 1)[0]; return x ? cityPlace(x.id) : null; };
// 시민이 부르는 이름(경기전, 객사, 전주역, 전북대병원)을 '말로 길 찾기'와 같은 이름표로 찾아요
function cityNames(t) {
  if (!CITY?.names) return null; const k = String(t).normalize('NFC').toLowerCase().replace(/[^가-힣a-z0-9]/g, ''), ids = CITY.names[k]; if (!ids) return null;
  const mine = D ? Object.keys(D.stops).filter(id => ids.some(i => CITY.stops[i][0] === D.stops[id][0] && farM(CITY.stops[i][1], CITY.stops[i][2], D.stops[id][1], D.stops[id][2]) < 60)) : [], [, lat, lng] = CITY.stops[ids[0]], p = onAxis({ name: String(t).trim(), ids: mine, cids: ids, lat, lng });
  return mine.length && p.off < 500 ? p : { ...p, city: ids[0] };
}
// 장소 하나 → 전주 전체 자료의 정류장들. 길 건너편도 같이 봐요
function cityEnds(p, base = 0) {
  let l = p.cids?.length ? p.cids : p.city != null ? [p.city, ...BrumiGo.mates(CITY, p.city)] : [...new Set(p.ids.map(id => D.stops[id]).map(s => s && CITY.stops.findIndex(c => c[0] === s[0] && farM(c[1], c[2], s[1], s[2]) < 60)).filter(i => i >= 0))];
  if (!l.length) l = CITY.stops.map((s, i) => [farM(s[1], s[2], p.lat, p.lng), i]).filter(x => x[0] < 400).map(x => x[1]);
  return BrumiGo.around(CITY, l).map(x => ({ id: x.id, walk: x.walk + base }));
}
// 그날 A에서 B로 가는 첫차나 막차를 탈 수 있는 때. 막차는 늦게 나설수록 못 타니 반씩 나눠 찾고, 갈아타지 않는 막차를 먼저 봐요
function whenEdge(from, to, w, skip) {
  const at = (m, add = 0) => { const d = new Date(w.date); d.setDate(d.getDate() + add); d.setHours(0, m, 0, 0); return d; }, find = m => BrumiGo.find(CITY, from, to, at(m), skip), today = w.day === '오늘';
  if (w.edge === '첫차') { const f = find(0), all = [...f.list, ...f.more], l = all.filter(x => x.legs.length === 1), a = (l.length ? l : all).map(x => x.legs[0]).sort((x, y) => x.at - y.at)[0], straight = l.length > 0; return today && a && a.at - a.walk < nowMin() ? { ...w, date: at(0, 1), day: '내일', straight } : { ...w, date: at(0), straight }; } // 오늘 첫차가 떠났으면 내일 첫차
  for (const straight of [true, false]) {
    const ok = m => { const f = find(m); return !f.tomorrow && (!straight || [...f.list, ...f.more].some(x => x.legs.length === 1)); }; let lo = 0, hi = 1439; if (!ok(0)) continue;
    while (lo < hi) { const m = Math.ceil((lo + hi) / 2); if (ok(m)) lo = m; else hi = m - 1; }
    if (!today || lo >= nowMin()) return { ...w, date: at(lo), straight };
  }
  return { ...w, date: today ? new Date() : at(0) }; // 오늘 막차가 떠났으면 다음 날 첫차가 나와요
}
function cityTrip(A, B, when = null) { // when: 지금이 아니라 다른 때의 길 (agent.js의 parseWhen)
  const from = cityEnds(A, A.walk ?? (A.mine ? AG.rules.walkMin : 2)), to = cityEnds(B); const no = skipNo, only = when?.only, skip = (no || only) && (x => no && sameNo(x, no) || only && !sameNo(x, only)); // "337번 말고", "337번 막차"
  if (when?.edge) when = whenEdge(from, to, when, skip);
  const f = BrumiGo.find(CITY, from, to, when?.date || new Date(), skip);
  const opts = [...f.list, ...f.more].filter(x => !when?.straight || x.legs.length === 1).map(x => { const [a, b] = x.legs; return { no: a.r.no, id: cityShort(a.on), at: a.at, get: x.get, walk: a.walk, on: a.on, rid: a.r.id, near: cityShort(a.on) !== A.name && !A.cids?.includes(a.on), off: cityShort((b || a).off), last: x.last, main: (l => l.filter(i => citySkip.has(i)).length / l.length)(x.legs.flatMap(g => Array.from({ length: g.j - g.i + 1 }, (_, k) => g.r.s[(g.i + k) * 2]))), ...(b ? { no2: b.r.no, via: cityShort(b.on), at2: b.at } : {}), path: x.legs.flatMap(g => Array.from({ length: g.j - g.i + 1 }, (_, k) => CITY.stops[g.r.s[(g.i + k) * 2]].slice(1, 3))) }; });
  if (when?.edge === '첫차') opts.sort((a, b) => a.at - b.at); // 먼저 닿는 버스가 아니라 먼저 오는 버스
  const m = farM(A.lat, A.lng, B.lat, B.lng), foot = m < 1000 ? Math.ceil(m * 1.3 / 50) : null; // 가까우면 걷는 시간도 알려요 (어르신 걸음 1분 50m)
  return optPick({ A, B, foot, dir: null, secs: [], onRoad: false, part: true, city: true, tomorrow: f.tomorrow || !!when, when: when && { ...when, next: f.tomorrow }, opts, own: null, slowMin: null, t: Date.now(), trip: null }, 0);
}
// 기린대로 자료의 정류장 번호 → 전주 전체 자료의 차례 (없으면 -1)
const cityOf = id => { // 길 양쪽 정류장이 이름도 같고 가까워서, 첫 번째가 아니라 가장 가까운 곳을 골라요
  const s = D.stops[id]; let at = -1, near = 60; if (s) CITY.stops.forEach((c, i) => { if (c[0] !== s[0]) return; const m = farM(c[1], c[2], s[1], s[2]); if (m < near) { near = m; at = i; } }); return at;
};
// 기린대로 쪽 자료로 찾은 버스가 지나는 정류장들. 못 찾으면 null이라 기린대로 선으로 보여 줘요
function legPath(no, from, to) {
  if (from < 0 || !to) return null; let best = null;
  for (const r of CITY.routes) { if (r[0] !== no) continue; const s = r[5].filter((_, k) => k % 2 === 0); for (let i = 0; i < s.length; i++) if (s[i] === from) for (let j = i + 1; j < s.length; j++) { const c = CITY.stops[s[j]], m = farM(c[1], c[2], to[1], to[2]); if (m < 60 && (!best || j - i < best.length - 1)) best = s.slice(i, j + 1); } }
  return best && best.map(x => CITY.stops[x].slice(1, 3));
}
function busPath(r) {
  const o = r.opts[r.sel]; if (!o || o.path || !CITY || !D) return o?.path || null;
  if (!o.no2) return legPath(o.no, cityOf(o.id), D.stops[o.dest]);
  const a = legPath(o.no, cityOf(o.id), D.stops[o.via]), b = legPath(o.no2, cityOf(o.via), D.stops[o.dest]); return a && b && [...a, ...b];
}
// 탈 버스가 지금 어디 있는지: 타는 정류장의 실시간 답에 든 '몇 정류장 전'으로 그 버스가 있는 정류장을 찾아요. 모르면 null이라 지도에 안 그려요
let TB = {}, touched = Date.now(); // { r, sel, at, bus }
document.addEventListener('pointerdown', () => { touched = Date.now(); });
function busSpot(D, d, o, on, now, to) { // to: 내릴 곳. 번호가 같아도 그리로 안 가는 버스는 빼요
  const l = d.list.flatMap(([id, sec, n]) => {
    const x = d.route.indexOf(id), r = D.routes[x], left = sec - (now - d.at) / 1000; if (!r || r[0] !== o.no || (o.rid != null && o.rid !== x) || left < -20) return [];
    const l = r[5].filter((_, k) => k % 2 === 0), at = l.indexOf(on), s = at >= n && D.stops[l[at - n]]; if (to && !l.slice(at + 1).some(k => farM(D.stops[k][1], D.stops[k][2], to[1], to[2]) < 60)) return []; return s ? [{ no: o.no, lat: s[1], lng: s[2], left, stops: n }] : [];
  }).sort((a, b) => a.left - b.left);
  return l.find(b => b.left >= (o.walk || 0) * 60) || l[0] || null; // 걸어가서 탈 수 있는 첫 버스
}
function tripBus() {
  const r = T.res, o = r?.opts[r.sel]; if (!o || r.tomorrow || T.as === 'car' || Date.now() - touched > 1800000) return null; // 30분 넘게 안 만졌으면 그만 물어요
  if (TB.r !== r || TB.sel !== r.sel || Date.now() >= TB.next) lookBus(r, o);
  return TB.r === r && TB.sel === r.sel ? TB.bus : null;
}
async function lookBus(r, o) {
  const same = TB.r === r && TB.sel === r.sel && Date.now() - TB.at < 180000, me = TB = { r, sel: r.sel, at: Date.now(), next: askNext(0), bus: same ? TB.bus : null }; let bus = null;
  try { await needCity(); const on = o.on ?? cityOf(o.id), d = on >= 0 && await BrumiLive.ask(on, ''); if (d) me.next = askNext(d.at); if (d && Date.now() - d.at < 180000) bus = busSpot(CITY, d, o, on, Date.now(), o.rid == null ? D.stops[o.via || o.dest] : null); } catch {}
  if (TB !== me) return; const had = me.bus; me.bus = bus; if (T.res !== r || r.sel !== me.sel || !$('#rmap') || (!had && !bus)) return;
  if (!had && MV === fitV) MV = null; paintMap(); // 처음 알았을 때만, 지도를 안 움직였으면 버스까지 보이게 맞춰요
}
const againBus = e => { if (document.hidden || !T.res || !mapOpt.pins || !$('#rmap') || (!e && Date.now() < (TB.next || 0))) return; paintMap(); if (!(TB.next > Date.now())) TB.next = askNext(0); };
setInterval(againBus, 10000); document.addEventListener('visibilitychange', againBus); // 새 답이 나올 때(askNext), 앱으로 돌아왔을 때 다시 (하루 호출 한도)
document.addEventListener('focusin', e => { if (e.target.matches?.('[data-act=tripin],[data-act=find],[data-act=filter]')) needCity(); });
