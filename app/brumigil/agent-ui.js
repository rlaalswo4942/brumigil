// 브루미 에이전트 화면: 길 살펴보기(출발 → 도착), 출근 알림, 브루미 설정
// 판단은 ../agent.js, 말투와 기준값은 ../agent-config.js에 있어요.
const { talk, say, fmt } = AG;
const restyleHtml = h => h.replace(/>([^<]+)</g, (_, t) => `>${AG.restyle(t)}<`);
function applyCfg() { AG.configure(S.cfg); document.body.classList.toggle('tone-short', AG.tone() === 'short'); }
const LVT = { jam: ['많이 막힘', 'jam'], slow: ['조금 막힘', 'slow'], ok: ['괜찮음', 'g'], none: ['확인 안 됨', ''] };
const lvTag = k => `<span class="tag ${LVT[k][1]}">${LVT[k][0]}</span>`;
const DIRN = { down: '한옥마을 쪽', up: '호남제일문 쪽' };

// ---------- 살펴보기: 구간·방향별 버스 속도 ----------
let RD = { v: {}, t: 0 }; // v['구간|방향'] = { t, kmh, n }
const secSpeed = (i, dir) => { const k = ['down', 'up'].filter(d => !dir || d === dir).map(d => RD.v[i + '|' + d]).filter(x => x?.kmh && Date.now() - x.t < 900000).map(x => x.kmh); return k.length ? Math.min(...k) : null; };
async function roadLook(want = () => true, force = false) {
  if (!D || !DET) return;
  const jobs = DET.sections.flatMap((s, i) => AG.sectionProbes(D, s).map(p => ({ ...p, key: i + '|' + p.dir, i }))).filter(p => want(p.i, p.dir) && Date.now() - (RD.v[p.key]?.t || 0) > (force ? 60000 : 300000));
  if (!jobs.length) return;
  RD.busy = 1;
  jobs.forEach(p => { RD.v[p.key] = { ...RD.v[p.key], t: Date.now() }; }); // 같은 요청을 두 번 보내지 않게
  await Promise.all(jobs.map(async p => { const l = await lookStop(p.stop, 'road'), v = l && AG.liveSpeed(p.ways, l, 0); RD.v[p.key] = { t: Date.now(), ...(v || {}), bus: busesOf(p, l) }; }));
  RD.t = Date.now(); RD.busy = 0;
}
// 도착 정보의 '몇 정거장 전'으로 버스가 지금 어느 정류장 근처인지 짐작해요
const busesOf = (p, l) => (l || []).flatMap(x => { const w = p.ways.find(w => w.std === x.std), id = w && x.stops > 0 && w.r.stops[w.j - x.stops]?.[0], s = id && axisOf[id] != null && D.stops[id]; return s ? [{ no: x.no, id, dir: p.dir, lat: s[1], lng: s[2] }] : []; });
const roadBuses = dir => { const seen = new Set(); return Object.values(RD.v).filter(v => v.bus && Date.now() - v.t < 600000).flatMap(v => v.bus).filter(b => (!dir || b.dir === dir) && !seen.has(b.no + b.id) && seen.add(b.no + b.id)); };
const secInfo = (i, dir) => { const s = DET.sections[i]; return { i, name: s.name, m0: s.m0, m1: s.m1, kmh: secSpeed(i, dir), roads: s.roads.map(r => r.road), works: JAM.filter(j => j[1] > s.m0 && j[0] < s.m1) }; };

// ---------- 장소 이해하기 ----------
const hav = (a, b) => { const p = px(a.lat, a.lng), q = px(b.lat, b.lng); return Math.hypot(p[0] - q[0], p[1] - q[1]); };
function onAxis(p) { let best = [1e9, 0]; for (let m = 0; m <= D.axis.at(-1)[0]; m += 60) { const [lat, lng] = axisPoint(m), d = hav(p, { lat, lng }); if (d < best[0]) best = [d, m]; } return { ...p, off: best[0], m: best[1] }; }
function placeCentral(n, name) { const [lat, lng] = axisPoint(stopBy(n).axis), ids = roadside(n), names = new Set(ids.map(nameOf)); return onAxis({ name, lat, lng, ids: [...new Set([...ids, ...D.axis.filter(a => names.has(nameOf(a[4]))).map(a => a[4])])] }); }
const myPlace = () => ({ ...placeCentral(S.stop, shortNear(stopBy(S.stop).near).split(' · ')[0]), mine: true });
let stopNames = null;
function placeByStop(name) { const ids = (stopNames ??= Object.groupBy(Object.keys(D.stops).filter(id => D.stops[id][1] != null && routesAt[id]), nameOf))[name]; if (!ids) return null; const f = i => ids.reduce((a, id) => a + D.stops[id][i], 0) / ids.length; return onAxis({ name, ids, lat: f(1), lng: f(2) }); }
// 글에서 장소 하나를 찾음: 정류장 이름 그대로 → 자주 쓰는 장소 → 글 속에 든 가장 긴 정류장 이름
function placeOf(text) {
  const t = String(text || '').trim(); if (!t || !D) return null;
  if (/^(내 정류장|여기|우리 ?집|집)/.test(t)) return myPlace();
  const exact = placeByStop(t); if (exact) return exact;
  const p = findPlace(t); if (p && !p.transfer) return placeCentral(p.n, p.name);
  const name = Object.keys(stopNames).filter(n => n.length > 1 && t.includes(n)).sort((a, b) => b.length - a.length)[0];
  if (name) return placeByStop(name);
  const q = t.replace(/\s/g, ''), near = q.length > 1 && Object.keys(stopNames).filter(n => n.replace(/\s/g, '').startsWith(q)).sort((a, b) => a.length - b.length)[0];
  return near ? placeByStop(near) : null;
}

// ---------- 길 살펴보기 ----------
let T = { from: '', to: '', as: 'bus', busy: 0, res: null, err: '' };
// 출발·도착을 받아 살펴보고 판단까지. on(단계)로 진행을 알림
async function lookTrip(A, B, on = () => {}) {
  const a = Math.min(A.m, B.m), b = Math.max(A.m, B.m), dir = B.m > A.m ? 'down' : 'up';
  const onRoad = b - a > 200 && Math.min(A.off, B.off) < 1500, idx = onRoad ? DET.sections.map((_, i) => i).filter(i => DET.sections[i].m1 > a + 100 && DET.sections[i].m0 < b - 100) : [];
  on(1); await roadLook((i, d) => d === dir && idx.includes(i));
  on(2);
  const secs = idx.map(i => secInfo(i, dir)), len = s => Math.min(b, s.m1) - Math.max(a, s.m0), known = secs.filter(s => s.kmh);
  const kmh = known.length ? known.reduce((t, s) => t + len(s), 0) / known.reduce((t, s) => t + len(s) / s.kmh, 0) : null; // 구간 길이로 가중한 속도
  const base = A.mine ? AG.rules.walkMin : 2, boards = A.ids.map(id => ({ id, walk: base }));
  if (A.off < 500) for (const x of D.axis) { const d = Math.abs(x[0] - A.m); if (d <= 600 && !A.ids.includes(x[4])) boards.push({ id: x[4], walk: Math.round(base + d / 67), near: true }); }
  const dests = [...new Set([...B.ids, ...(B.off < 400 ? D.axis.filter(x => Math.abs(x[0] - B.m) <= 300).map(x => x[4]) : [])])].filter(id => !A.ids.includes(id));
  const q = { D, dests, now: nowMin(), deps: depsFor, kmh }, bus = AG.whereToBoard({ ...q, boards }), own = bus?.near ? AG.whereToBoard({ ...q, boards: boards.filter(x => !x.near) }) : null;
  const slowMin = kmh ? Math.max(0, Math.round((b - a) / 1000 * 60 * (1 / Math.min(kmh, AG.rules.baseKmh) - 1 / AG.rules.baseKmh))) : null;
  return { A, B, dir, secs, onRoad: idx.length > 0, part: Math.max(A.off, B.off) > 1000, bus, own, slowMin, t: Date.now(), trip: idx.length ? [a, b] : null };
}
const kakao = (A, B, by = 'car') => `https://map.kakao.com/link/by/${by}/${encodeURIComponent(A.name)},${A.lat.toFixed(5)},${A.lng.toFixed(5)}/${encodeURIComponent(B.name)},${B.lat.toFixed(5)},${B.lng.toFixed(5)}`;
const clockOf = ms => fmt(new Date(ms).getHours() * 60 + new Date(ms).getMinutes());
function roadLine(r) { // 막힘 한마디
  if (!r.onRoad) return '기린대로를 지나지 않는 길이라 막히는지 확인할 수 없어요';
  return AG.roadAdvice(r.secs, false).text;
}
// 나가서 내릴 때까지를 시각 세 개로
function busTimes(r) {
  const b = r.bus;
  return `<ol class="bt"><li><b>${say(b.at - b.walk).replace(/^오[전후] /, '')}</b><small>나가기</small></li><li><b>${say(b.at).replace(/^오[전후] /, '')}</b><small>${esc(b.no)}번 타기</small></li><li><b>${say(b.get).replace(/^오[전후] /, '')}</b><small>도착 (추정)</small></li></ol>`;
}
function busMore(r) {
  const b = r.bus;
  return `<p class="cap">타는 곳은 ${esc(D.stops[b.id][0])}, ${DIRN[r.dir]} 길가예요. 걸어서 약 ${b.walk}분 · ${arrivalsLive(b) ? '실시간 도착' : '시간표 추정'}${r.slowMin ? ` · 막혀서 ${r.slowMin}분 더 걸려요` : ''}</p>${b.near && r.own ? `<p class="cap">${esc(nameOf(r.own.id))}에서 기다리면 ${say(r.own.get)}쯤 도착해요.</p>` : ''}`;
}
const arrivalsLive = b => LV[b.id]?.list?.some(x => x.std === b.std && Date.now() - LV[b.id].t < 300000);
// 구간 막힘을 색 띠 하나로: 이름은 띠 아래 끝점에 한 번씩만
const secStrip = secs => `<div class="jams" role="img" aria-label="${secs.map(s => `${esc(s.name)} ${LVT[AG.level(s.kmh)][0]}`).join(', ')}"><div class="jsg">${secs.map(s => `<span class="l-${AG.level(s.kmh)}">${LVT[AG.level(s.kmh)][0]}</span>`).join('')}</div><div class="jsn">${[...secs.map(s => s.name.split(' ~ ')[0]), secs.at(-1).name.split(' ~ ')[1]].map(n => `<span>${esc(n)}</span>`).join('')}</div></div>`;
const ROAD_SRC = '버스 속도로 본 추정';
// [먼저 보이는 것, 더 보기]
function tripParts(r, as) {
  const go = `<a class="btn ${as === 'car' ? 'p' : 'g'}" href="${kakao(r.A, r.B, as === 'car' ? 'car' : 'traffic')}" target="_blank" rel="noopener">${as === 'car' ? '카카오맵으로 길 안내 받기' : '카카오맵에서 길 보기'} ${ico('external-link', 's')}<span class="sr">(새 창)</span></a>`;
  const road = `${r.onRoad ? secStrip(r.secs) : ''}<p class="cap">${[r.onRoad ? `버스 속도로 본 추정 · ${clockOf(r.t)}` : '', as === 'car' && AG.roadAdvice(r.secs, true).sec ? '돌아가는 길은 후보예요. 그 길이 막히는지는 몰라요' : '', r.onRoad && r.part ? '기린대로 밖은 확인하지 못했어요' : ''].filter(Boolean).join('<br>')}</p>`;
  const head = `${asSeg()}<p class="lead2">${esc(as === 'car' ? (r.onRoad ? AG.roadAdvice(r.secs, true).text : roadLine(r)) : r.bus ? talk('board', { stop: nameOf(r.bus.id) + (r.bus.near ? '(옆 정류장)' : ''), bus: r.bus.no }) : talk('nobus'))}</p>`;
  if (as === 'car') return [head + go, road];
  return [head + (r.bus ? busTimes(r) : '<p class="sub">갈아타야 하거나 오늘 운행이 끝났을 수 있어요.</p>'), `${road}${r.bus ? busMore(r) : ''}${go}${r.bus ? `<button class="btn s" data-act="tripalert">${ico('bell-ringing', 's')}이 길로 출근 알림 켜기</button>` : ''}`];
}
const tripResult = (r, as) => `<section class="card res" aria-live="polite"><p class="sub">${esc(r.A.name)} → ${esc(r.B.name)}</p>${tripParts(r, as).join('')}</section>`;
const LOOK = [['길 이해하기', '출발과 도착을 정류장에 맞춰요'], ['지금 막히는지 재기', '달리는 버스의 실시간 속도를 봐요'], ['판단하기', '탈 곳과 돌아가는 길을 골라요']];
const QUICK = ['전북대학교', '한옥마을', '금암광장', '전주시청'];
pages.trip = () => {
  return `${topBar('길 살펴보기', '#home', `<a class="pill" href="#agent">${ico('settings', 's')}설정</a>`)}
  <div class="wrap">
    <form class="card tripf" data-act="trip">
      <div class="ft"><label for="tf"><i class="a"></i><span class="sr">출발</span></label><input id="tf" data-act="tripin" data-k="from" list="places" value="${esc(T.from || '내 정류장')}" autocomplete="off" aria-label="어디서 출발하세요?">
      <button type="button" class="swap" data-act="tripswap" aria-label="출발과 도착 바꾸기">${ico('arrows-exchange', 's')}</button>
      <label for="tt"><i class="b"></i><span class="sr">도착</span></label><input id="tt" data-act="tripin" data-k="to" list="places" value="${esc(T.to)}" placeholder="어디까지 가세요?" autocomplete="off" aria-label="어디까지 가세요?"></div>
      ${placeList()}
      ${T.to ? '' : `<div class="chips mt">${QUICK.map(q => `<button type="button" class="chip" data-act="tripto" data-q="${q}">${q}</button>`).join('')}</div>`}
      <div class="mt">${asSeg()}</div>
      ${T.err ? `<p class="warn mt" role="alert">${ico('alert-triangle', 's')}${esc(T.err)}</p>` : ''}
      <button class="btn p mt"${T.busy ? ' disabled' : ''}>${ico('sparkles', 's')}브루미가 살펴보기</button>
    </form>
    ${T.busy ? `<section class="card" aria-live="polite">${thinker('브루미가 생각 중이에요')}${steps(LOOK, T.busy - 1)}</section>` : ''}
    ${T.res && !T.busy ? restyleHtml(tripResult(T.res, T.as)) + (T.res.trip ? `${mapBox(tripMap(T.res))}${mapLegend()}` : '') : ''}
    ${!T.res && !T.busy ? `<section class="card"><h2 class="h2">이렇게 살펴봐요</h2>${steps(LOOK)}</section>` : ''}
  </div>`;
};
async function runTrip() {
  T.err = ''; const A = placeOf(T.from || '내 정류장'), B = placeOf(T.to);
  if (!D) T.err = '버스 정보를 불러오지 못했어요. 잠시 뒤 다시 눌러 주세요';
  else if (!T.to.trim()) T.err = '어디까지 가는지 적어 주세요';
  else if (!A || !B) T.err = `"${!A ? T.from : T.to}"을(를) 못 찾았어요. 가까운 정류장 이름으로 적어 주세요`;
  else if (A.name === B.name) T.err = '출발과 도착이 같아요';
  if (T.err) { T.res = null; return render(true); }
  T.busy = 1; T.res = null; render(true);
  T.res = await lookTrip(A, B, n => { T.busy = n + 1; render(true); });
  T.busy = 0; MV = null; sheetUp = false; mapMode = 'now'; render(true); if (location.hash === '#trip') $('.res')?.scrollIntoView({ block: 'start', behavior: 'smooth' });
}
// 지도 화면: 장소를 찾으면 내 정류장에서 그곳까지 바로 살펴봐요
const tripMap = r => ({ trip: r.trip, dir: r.trip ? r.dir : null, pins: [{ ...r.A, label: r.A.mine ? '내 정류장' : r.A.name.slice(0, 8) }, { ...r.B, label: r.B.name.slice(0, 8), kind: 'to' }] });
const placeList = () => D ? `<datalist id="places">${['내 정류장', '전북대병원', '덕진공원', '한옥마을', ...Object.keys((placeByStop(''), stopNames)).filter(n => n.length > 1)].map(n => `<option value="${esc(n)}">`).join('')}</datalist>` : '';
const mapSearch = () => `<form class="msearch" data-act="mapfind" role="search"><label class="sr" for="mq">어디까지 가세요?</label>${ico('map-pin', 's')}<input id="mq" data-act="tripin" data-k="to" list="places" value="${esc(T.to)}" placeholder="어디로 가세요?" autocomplete="off">${T.res || T.to ? `<button type="button" class="mx" data-act="tripclear" aria-label="지우기">${ico('x', 's')}</button>` : ''}<button class="mgo">${T.busy ? '찾는 중' : '찾기'}</button></form>${T.err ? `<p class="warn" role="alert">${ico('alert-triangle', 's')}${esc(T.err)}</p>` : ''}${placeList()}`;
const asSeg = () => `<div class="seg seg2" role="group" aria-label="무엇으로 가세요?">${[['bus', '버스 타요', 'bus'], ['car', '운전해요', 'road']].map(([k, l, i]) => `<button type="button" data-act="tripas" data-k="${k}" aria-pressed="${T.as === k}"><span class="row" style="justify-content:center;gap:6px">${ico(i, 's')}${l}</span></button>`).join('')}</div>`;
const mapLegend = () => `<div class="legend">${({ now: [['#1DB45A', '괜찮음'], ['#F6A11B', '조금 막힘'], ['#E5483D', '많이 막힘'], ['#8B95A1', '모름']], chg: [['#4E5968', '지금 길가'], ['#0A5540', '개통 뒤 가운데'], ['#2F7DD1', '지금 횡단보도']], work: [['#0A5540', 'BRT 노선'], ['#F6A11B', '공사·혼잡']], plan: [['#0A5540', '기린대로 BRT'], ['#3182F6', '2단계 계획'], ['#7B3FB5', '3단계 계획']] })[mapMode].map(([c, t]) => `<span><i style="background:${c}"></i>${t}</span>`).join('')}</div>`;

// ---------- 말로 묻기 ----------
const ROAD_Q = /막혀|막히|막힐|정체|밀려|밀리|도로 상황|교통 상황|운전|자동차|승용차|자가용|차로 (가|갈)|우회(도로|로|길)/;
const CAR_Q = /운전|자동차|승용차|자가용|차로 |우회/;
const clean = s => s.replace(/(까지|가는|가야|가려|가면|갈 ?때|갈 ?건데|가고|차로|버스로|운전|지금|막혀|막히).*$/, '').trim();
async function askAgent(q) {
  if (!D) return null;
  const t = AG.parseArrive(q);
  if (t) return agAsk(t);
  if (!ROAD_Q.test(q) || intent(q) === 'report') return null;
  const as = CAR_Q.test(q) ? 'car' : 'bus', p = q.split('에서'), hasFrom = p.length > 1;
  const B = placeOf(clean(hasFrom ? p.slice(1).join(' ') : q)), A = hasFrom ? placeOf(p[0]) : myPlace();
  if (B && A && A.name !== B.name) {
    const r = await lookTrip(A, B); T = { from: A.mine ? '' : A.name, to: B.name, as, busy: 0, res: r, err: '' }; MV = null;
    return bot(card('road', `<p class="cap">${esc(A.name)} → ${esc(B.name)}</p><p><b>${esc(roadLine(r))}.</b></p>${as === 'car' ? (r.onRoad ? `${secStrip(r.secs)}${carShort(r)}` : '') : r.bus ? `<p>${esc(talk('board', { stop: nameOf(r.bus.id), bus: r.bus.no }))}</p>${kv([['오는 시각', say(r.bus.at) + '쯤'], ['도착', say(r.bus.get) + '쯤 (추정)']])}` : `<p>${esc(talk('nobus'))}</p>`}${r.part ? '<p class="cap mt">기린대로 밖 길은 확인하지 못했어요.</p>' : ''}`, { src: `${ROAD_SRC} · ${clockOf(r.t)}` }), `<a href="#trip">${ico('map', 's')}지도로 자세히</a>${A_SAY}`);
  }
  await roadLook(); const secs = DET.sections.map((_, i) => secInfo(i));
  return bot(card('road', `<p><b>${esc(AG.roadAdvice(secs, as === 'car').text)}.</b></p>${secStrip(secs)}`, { src: ROAD_SRC }), `<a href="#trip">${ico('route', 's')}출발·도착 넣기</a>${A_SAY}`);
}
const carShort = r => { const ad = AG.roadAdvice(r.secs, true); return ad.sec ? `<p class="ok mt">${esc(talk('detour', { road: ad.sec.roads[0] }))} (후보)</p>` : ''; };
// "9시까지 전북대 가야 해" 한마디로 출근 알림 켜기
function agAsk(t) {
  const p = t.rest.split('에서'), A = p.length > 1 ? placeOf(p[0]) : myPlace(), B = placeOf(clean(p.at(-1)) || p.at(-1));
  const no = m => bot(card('alert', `<p><b>${esc(m)}.</b></p>`), `<button data-act="agset">${ico('settings', 's')}직접 고르기</button>`);
  if (!B || !A) return no('어디로 가는지 다시 말해 주세요');
  const plan = agPlan(A, B, t.arrive), r = plan && agDecide(plan); if (!r?.ok) return no(talk('noway'));
  agStart(plan);
  return bot(card('alert', `<p><b>${esc(talk('started'))}.</b></p>${kv([['가는 길', `${esc(nameOf(plan.board))} → ${esc(plan.name)}`], ['도착', `${say(AG.toMin(plan.arrive))}까지`], ['막히지 않으면', `${say(r.pick.leave)}에 ${esc(r.pick.no)}번 (추정)`]])}`, { src: '전주시 시간표와 실시간 버스 속도로 판단해요' }), `<a href="#home">${ico('home', 's')}홈에서 보기</a><button data-act="agdemo" class="y">${ico('bell-ringing', 's')}막히는 날 미리 보기</button>${A_SAY}`);
}

// ---------- 출근 알림 ----------
let AGL = { t: 0 };
const agPlan = (A, B, arrive) => { const b = A.ids.map(id => [id, AG.direct(D, id, B.ids).length]).sort((x, y) => y[1] - x[1])[0]; return b?.[1] ? { board: b[0], dests: B.ids, name: B.name, arrive, sent: null } : null; };
const agDecide = (p, kmh = null) => AG.decide({ D, board: p.board, dests: p.dests, arrive: p.arrive, deps: depsFor, kmh });
const agKey = p => p.board + '>' + p.dests.join();
const agLive = p => AGL.key === agKey(p) && AGL.kmh && Date.now() - AGL.t < 600000 ? AGL : null;
async function agLook(p) { // 내리는 곳으로 오는 버스들의 실시간 도착으로 지금 속도를 잼
  const key = agKey(p), ways = AG.direct(D, p.board, p.dests), c = {};
  ways.forEach(w => { const k = w.r.stops[w.j][0]; c[k] = (c[k] || 0) + 1; });
  const stop = Object.entries(c).sort((a, b) => b[1] - a[1])[0]?.[0]; if (!stop) return;
  AGL = { t: Date.now(), key };
  const l = await lookStop(stop, 'agent'), v = l && AG.liveSpeed(ways, l); if (v && AGL.key === key) AGL = { ...AGL, ...v };
}
async function agTick() {
  const p = S.agent; if (!D || !p || dayType() !== 'wd') return;
  const plan = agDecide(p), now = nowMin(), R = AG.rules; if (!plan.ok) return;
  if (now >= plan.usual.leave - R.lookAheadMin && now <= plan.usual.leave && (AGL.key !== agKey(p) || Date.now() - AGL.t > R.lookEveryMin * 60000 - 10000)) { await agLook(p); if (S.agent !== p) return; if ((location.hash || '#home') === '#home') render(true); }
  const r = agDecide(p, agLive(p)?.kmh);
  if (AG.due(r, nowMin(), p.sent, today())) { p.sent = today(); agNotify(AG.message(r)); }
}
function agNotify(m) {
  S.log = [{ m, t: `${today().slice(5).replace('-', '.')} ${fmt(nowMin())}` }, ...(S.log || [])].slice(0, 10); save(); render(true); toast(m);
  if (S.sound && 'speechSynthesis' in window) { const u = new SpeechSynthesisUtterance(m); u.lang = 'ko-KR'; setVoice(u); speechSynthesis.speak(u); }
  try { if (window.Notification?.permission === 'granted') new Notification('브루미 출근 알림', { body: m, icon: 'brumi-front.png' }); } catch {}
}
function agStart(plan) { S.agent = plan; save(); try { if (window.Notification?.permission === 'default') Notification.requestPermission().catch(() => {}); } catch {} agTick(); }
function agWhy(r, L, demo) {
  return steps([['살펴보기', demo ? `버스가 시속 ${L.kmh}km로 달린다고 가정 (예시)` : L ? `지금 버스 속도 시속 ${Math.round(L.kmh)}km (실시간 ${L.n}대)` : `아직 실시간 정보가 없어 평소 속도 시속 ${AG.rules.baseKmh}km로 봐요 (추정)`],
    ['판단하기', `${esc(r.pick.no)}번 ${fmt(r.pick.at)}에 타면 ${fmt(r.pick.get)} 도착${r.early > 0 ? `. 평소 타던 ${esc(r.usual.no)}번(${fmt(r.usual.at)})은 늦을 수 있어요` : ''}`],
    ['알리기', `${fmt(r.alertAt)}에 한 줄로 알려 드려요`]]);
}
function agentCard() {
  const p = S.agent, hd = (t, k, act = '') => `<div class="row"><span class="aic ${k}">${ico('bell-ringing', 's')}</span><b class="sub grow">${t}</b>${act}</div>`;
  if (!p) return `<button class="card agc" data-act="agset">${hd('출근 알림', 'y', `<span class="chev">${ico('chevron-right')}</span>`)}<p class="big mt">${esc(talk('invite'))}</p><p class="sub">"9시까지 전북대 가야 해"라고 말해도 돼요</p></button>`;
  const head = k => hd(`${esc(p.name)} ${say(AG.toMin(p.arrive))}까지`, k, `<button class="tag" data-act="agset">바꾸기</button>`);
  if (!D) return `<section class="card">${head('g')}<p class="sub mt">버스 정보를 불러오고 있어요.</p></section>`;
  if (dayType() !== 'wd') return `<section class="card">${head('g')}<p class="big mt">${esc(talk('rest'))}</p></section>`;
  const L = agLive(p), r = agDecide(p, L?.kmh);
  if (!r.ok) return `<section class="card">${head('gy')}<p class="big mt">${esc(talk('noway'))}</p></section>`;
  const gone = nowMin() > r.pick.leave, hot = !gone && r.early > 0;
  return `<section class="card${hot ? ' hot' : ''}">${head(hot ? 'y' : 'g')}<p class="big mt">${esc(gone ? talk('gone', { time: say(r.pick.leave) }) : AG.message(r))}</p>
    <details class="why"><summary>왜 이렇게 판단했나요?</summary>${agWhy(r, L)}<p class="cap">시간표와 거리로 계산한 추정이에요 · 출처 전주시 노선정보·실시간 운행정보 (공공데이터포털)</p></details>
    <button class="btn y mt" data-act="agdemo">막히는 날 미리 보기</button></section>`;
}
function agDemo() {
  const p = S.agent; if (!p) return;
  let r, kmh = 12; for (; kmh >= 6; kmh--) { r = agDecide(p, kmh); if (!r.ok || r.early >= 5) break; }
  if (!r.ok || !r.early) return toast('이 시각에는 보여 드릴 예시가 없어요');
  const v = { alert: say(r.alertAt), kmh, ubus: r.usual?.no, utime: r.usual ? say(r.usual.at) : '', arrive: say(AG.toMin(p.arrive)), bus: r.pick.no, time: say(r.pick.at), get: say(r.pick.get) };
  sheet('막히는 날엔 이렇게 말해 줄게요', `<div class="card hot"><div class="row"><span class="aic y">${ico('bell-ringing', 's')}</span><b class="sub grow">${fmt(r.alertAt)} · 나가기 ${AG.rules.noticeMin}분 전</b>${EX}</div><p class="big mt">${esc(AG.message(r))}</p></div><div class="talkb"><img src="brumi-wave.png" alt=""><div>${[r.usual ? 'demo1' : 'demo0', 'demo2', 'demo3'].map(k => `<p>${esc(talk(k, v))}</p>`).join('')}</div></div><button class="btn p mt" data-act="closesheet">좋아요</button>`);
}
function agSet() {
  if (!D) return toast('버스 정보를 불러오고 있어요');
  const p = S.agent;
  sheet('출근 알림', `<form data-act="agsave"><p class="sub">평일마다 막히는지 먼저 살펴보고 알려 드려요.</p>
    <label class="fl" for="agf">어디서 타세요?</label><input class="field" id="agf" list="agpl" value="${esc(p ? nameOf(p.board) : '내 정류장')}" autocomplete="off">
    <label class="fl" for="agd">어디로 가세요?</label><input class="field" id="agd" list="agpl" value="${esc(p?.name || '전북대학교')}" autocomplete="off">
    <datalist id="agpl">${['내 정류장', ...new Set(D.axis.map(a => nameOf(a[4])))].map(n => `<option value="${esc(n)}">`).join('')}</datalist>
    <label class="fl" for="aga">몇 시까지 도착해야 해요?</label><input class="field" id="aga" type="time" required value="${p?.arrive || '09:00'}">
    <p role="alert" class="ferr" id="agerr"></p>
    <button class="btn p mt">알림 켜기</button>${p ? '<button type="button" class="btn g mt" data-act="agoff">알림 끄기</button>' : ''}
    <p class="cap mt">지금은 앱이 켜져 있을 때만 알려 드려요.</p></form>`);
}

// ---------- 브루미 설정 ----------
const SAMPLE = { early: 10, time: '오전 8시 24분', bus: '110' };
const segs = (k, list, cur, label) => `<div class="seg mt" role="group" aria-label="${label}" style="grid-template-columns:repeat(${list.length},1fr)">${list.map(([v, l]) => `<button data-act="cfg" data-k="${k}" data-v="${v}" aria-pressed="${String(v) === String(cur)}">${l}</button>`).join('')}</div>`;
pages.agent = () => {
  const C = globalThis.BRUMI_CONFIG, t = AG.tone(), R = AG.rules, cur = C.choices.sense.find(s => s[2] === R.slowRatio)?.[0];
  return `${topBar('브루미 설정', '#menu')}
  <div class="wrap">
    <section class="card"><h2 class="h2">말투</h2>${segs('tone', Object.entries(C.tones).map(([k, v]) => [k, v.label]), t, '말투')}
      <div class="bot mt"><span class="av" style="background:var(--brand-soft)"><img src="brumi-front.png" alt=""></span><div class="bb say"><p>${esc(talk('early', SAMPLE))}</p></div></div><p class="cap mt">${C.tones[t].hint}. 시각과 숫자는 말투가 바뀌어도 같아요. ${EX}</p></section>
    <section class="card"><h2 class="h2">언제 알려 드릴까요?</h2><p class="sub">나가기 몇 분 전에 알릴지 골라요.</p>${segs('noticeMin', C.choices.noticeMin.map(n => [n, n + '분 전']), R.noticeMin, '알림 시점')}
      <h2 class="h2 mt2">정류장까지 걷는 시간</h2>${segs('walkMin', C.choices.walkMin.map(n => [n, n + '분']), R.walkMin, '걷는 시간')}</section>
    <section class="card"><h2 class="h2">얼마나 막히면 알릴까요?</h2>${segs('sense', C.choices.sense.map(s => [s[0], s[1]]), cur, '막힘 기준')}<p class="cap mt">버스가 시속 ${Math.round(R.baseKmh * R.slowRatio)}km보다 느리면 조금 막힘, ${Math.round(R.baseKmh * R.jamRatio)}km보다 느리면 많이 막힘으로 봐요. 평소는 시속 ${R.baseKmh}km예요 (추정).</p></section>
    <section class="card"><button class="toggle" role="switch" aria-checked="${!!S.sound}" data-act="sound"><span>알림과 답을 소리로 읽기</span><span class="sw"></span></button></section>
    ${voiceCard()}
    ${agentCard()}
    <button class="btn g" data-act="cfgreset">처음 설정으로</button>
  </div>`;
};
function tripCard() {
  return `<section class="card tripc"><div class="row"><span class="aic g">${ico('route', 's')}</span><b class="sub grow">길 살펴보기</b></div><p class="big mt">어디까지 가세요?</p><p class="sub">막히는지 보고 탈 곳과 돌아가는 길을 알려 드려요</p>
    <a class="fakein mt" href="#trip">${ico('map-pin', 's')}<span class="grow">도착할 곳 적기</span>${ico('chevron-right', 's')}</a><div class="chips mt">${QUICK.map(q => `<button class="chip" data-act="tripto" data-q="${q}">${q}</button>`).join('')}</div></section>`;
}

Object.assign(TABS, { trip: '#map', agent: '#menu' }); Object.assign(TITLES, { trip: '길 살펴보기', agent: '브루미 설정' });
AC.road = ['route', '지금 도로', 'o'];
document.addEventListener('click', e => {
  const t = e.target.closest('[data-act]'), a = t?.dataset.act; if (!a || ['INPUT', 'FORM'].includes(t.tagName)) return;
  if (a === 'tripas') { T.as = t.dataset.k; render(true); }
  if (a === 'tripswap') { [T.from, T.to] = [T.to || '내 정류장', T.from || '내 정류장']; T.res = null; render(true); }
  if (a === 'tripto') { T.to = t.dataset.q; if (location.hash !== '#trip') location.hash = '#trip'; setTimeout(runTrip); }
  if (a === 'mapgo') { T = { ...T, from: '', to: t.dataset.q, as: 'car' }; sheetUp = false; runTrip(); }
  if (a === 'tripalert') { const r = T.res, p = r && agPlan({ ids: [r.bus.id] }, r.B, S.agent?.arrive || '09:00'); if (p) { agStart(p); agSet(); } }
  if (a === 'agset') agSet();
  if (a === 'agdemo') agDemo();
  if (a === 'agoff') { S.agent = null; save(); closeSheet(); render(true); toast('출근 알림을 껐어요'); }
  if (a === 'cfg') { const v = t.dataset.v; S.cfg = { ...S.cfg, [t.dataset.k]: /^\d+$/.test(v) ? +v : v }; save(); applyCfg(); render(true); }
  if (a === 'cfgreset') { S.cfg = {}; save(); applyCfg(); render(true); toast('처음 설정으로 돌렸어요'); }
  if (a === 'tripclear') { T = { ...T, to: '', res: null, err: '' }; MV = null; render(true); }
  if (a === 'relook') { const h = location.hash; if (h === '#map') roadLook(undefined, true).then(() => render(true)); else lookArrivals(S.stop, true); toast('다시 확인하고 있어요'); }
});
document.addEventListener('input', e => { if (e.target.dataset.act === 'tripin') { T[e.target.dataset.k] = e.target.value; T.res = null; } });
document.addEventListener('submit', e => {
  const a = e.target.dataset.act;
  if (a === 'trip' || a === 'mapfind') { e.preventDefault(); if (a === 'mapfind') { T.from = ''; document.activeElement?.blur(); } if (!T.busy) runTrip(); }
  if (a === 'agsave') {
    e.preventDefault(); const A = placeOf($('#agf').value), B = placeOf($('#agd').value), p = A && B && agPlan(A, B, $('#aga').value);
    if (!p) { $('#agerr').textContent = !A || !B ? '정류장을 못 찾았어요. 목록에서 골라 주세요' : '한 번에 가는 버스가 없어요. 다른 정류장을 골라 주세요'; return; }
    agStart(p); closeSheet(); render(true); toast('출근 알림을 켰어요');
  }
});
// 지도를 켜 두면 막힘을 저절로 다시 확인해요. 같은 구간은 5분에 한 번만 물어요 (하루 호출 한도)
setInterval(async () => {
  if (document.hidden || !['#map', '#trip'].includes(location.hash) || T.busy) return;
  const t0 = RD.t;
  if (T.res) { if (Date.now() - T.res.t > 300000) { const r = T.res, n = await lookTrip(r.A, r.B); if (T.res === r) T.res = n; } }
  else if (location.hash === '#map' && mapMode === 'now') await roadLook();
  if (RD.t !== t0 && document.activeElement?.tagName !== 'INPUT') render(true);
}, 20000);
applyCfg(); setInterval(agTick, 30000); setInterval(() => { if (!document.hidden && /^#?(home|mystop)?$/.test(location.hash)) render(true); }, 60000); boot();
