// 브루미 에이전트 화면: 길 살펴보기(출발 → 도착), 출근 알림, 브루미 설정
// 판단은 ../agent.js, 말투와 기준값은 ../agent-config.js에 있어요.
const { talk, say, fmt } = AG;
const restyleHtml = h => h.replace(/>([^<]+)</g, (_, t) => `>${AG.restyle(t)}<`);
function applyCfg() { AG.configure(S.cfg); document.body.classList.toggle('tone-short', AG.tone() === 'short'); }
const LVT = { jam: ['많이 막힘', 'jam'], slow: ['조금 막힘', 'slow'], ok: ['안 막힘', 'g'], none: ['확인 안 됨', ''] };
const DIRN = { down: '한옥마을 쪽', up: '호남제일문 쪽' };

// ---------- 살펴보기: 구간·방향별 버스 속도 ----------
let RD = { v: {}, t: 0 }; // v['구간|방향'] = { t, kmh, n }
const secSpeed = (i, dir) => { const k = ['down', 'up'].filter(d => !dir || d === dir).map(d => RD.v[i + '|' + d]).filter(x => x?.kmh && Date.now() - x.t < 900000).map(x => x.kmh); return k.length ? Math.min(...k) : null; };
// 폰 앱과 공개 사이트에는 /api가 없어서, 말로 길 찾기와 같은 통로(슈퍼베이스, web/go/live.js)로 받아요
// 하루 횟수를 말로 길 찾기와 함께 쓰니 10분에 한 번만 묻고, 버스가 없는 새벽에는 묻지 않아요
let roadFar = false;
const noBusHour = () => nowMin() < 330;
async function roadStop(id) {
  if (noBusHour()) return null;
  try { await needCity(); const i = cityOf(id); if (i < 0) return null; roadFar = true; const d = await BrumiLive.ask(i, ''); return Date.now() - d.at > 180000 ? null : Object.assign(d.list.map(([std, sec, stops]) => { const r = CITY.routes[d.route.indexOf(std)]; return { std: String(std), no: r?.[0] || '', to: r?.[1] || '', low: null, sec, stops }; }).filter(x => x.no), { at: d.at }); } catch { return null; }
}
async function roadLook(want = () => true, force = false) {
  if (!D || !DET) return;
  const jobs = DET.sections.flatMap((s, i) => AG.sectionProbes(D, s).map(p => ({ ...p, key: i + '|' + p.dir, i }))).filter(p => want(p.i, p.dir) && Date.now() - (RD.v[p.key]?.t || 0) > (force ? 60000 : roadFar ? 600000 : 300000));
  if (!jobs.length) return;
  RD.busy = 1;
  jobs.forEach(p => { RD.v[p.key] = { ...RD.v[p.key], t: Date.now() }; }); // 같은 요청을 두 번 보내지 않게
  await Promise.all(jobs.map(async p => { const l = await lookStop(p.stop, 'road') || await roadStop(p.stop), v = l && AG.liveSpeed(p.ways, l, 0); RD.v[p.key] = { t: Date.now(), ...(v || {}), bus: busesOf(p, l) }; }));
  RD.t = Date.now(); RD.busy = 0;
}
// 도착 정보의 '몇 정거장 전'으로 버스가 지금 어느 정류장 근처인지 짐작해요
const busesOf = (p, l) => (l || []).flatMap(x => { const w = p.ways.find(w => w.std === x.std), id = w && x.stops > 0 && w.r.stops[w.j - x.stops]?.[0], s = id && axisOf[id] != null && D.stops[id]; return s ? [{ no: x.no, std: x.std, id, dir: p.dir, lat: s[1], lng: s[2] }] : []; });
const roadBuses = dir => { const seen = new Set(); return Object.values(RD.v).filter(v => v.bus && Date.now() - v.t < 600000).flatMap(v => v.bus).filter(b => (!dir || b.dir === dir) && !seen.has(b.no + b.id) && seen.add(b.no + b.id)); };
const secInfo = (i, dir) => { const s = DET.sections[i]; return { i, name: s.name, m0: s.m0, m1: s.m1, kmh: secSpeed(i, dir), roads: s.roads.map(r => r.road), works: JAM.filter(j => j[1] > s.m0 && j[0] < s.m1) }; };

// ---------- 장소 이해하기 ----------
const hav = (a, b) => { const p = px(a.lat, a.lng), q = px(b.lat, b.lng); return Math.hypot(p[0] - q[0], p[1] - q[1]); };
function onAxis(p) { let best = [1e9, 0]; for (let m = 0; m <= D.axis.at(-1)[0]; m += 60) { const [lat, lng] = axisPoint(m), d = hav(p, { lat, lng }); if (d < best[0]) best = [d, m]; } return { ...p, off: best[0], m: best[1] }; }
function placeCentral(n, name) { const [lat, lng] = axisPoint(stopBy(n).axis), ids = roadside(n), names = new Set(ids.map(nameOf)); return onAxis({ name, lat, lng, ids: [...new Set([...ids, ...D.axis.filter(a => names.has(nameOf(a[4]))).map(a => a[4]), ...(name === '한옥마을' ? Object.keys(D.stops).filter(id => D.stops[id][0] === '전동성당.한옥마을') : [])])] }); } // 한옥마을은 오목대 쪽과 전동성당 쪽 두 곳에서 내려요
const myPlace = () => cityMine() ? (i => i == null ? null : { ...cityPlace(i), mine: true })(cityId(cityMine())) : ({ ...placeCentral(S.stop, shortNear(stopBy(S.stop).near).split(' · ')[0]), mine: true });
let stopNames = null;
function placeByStop(name) { const ids = (stopNames ??= Object.keys(D.stops).filter(id => D.stops[id][1] != null && routesAt[id]).reduce((o, id) => { (o[nameOf(id)] ||= []).push(id); return o; }, Object.create(null)))[name]; if (!ids) return null; const f = i => ids.reduce((a, id) => a + D.stops[id][i], 0) / ids.length; return onAxis({ name, ids, lat: f(1), lng: f(2) }); }
// 글에서 장소 하나를 찾음: 정류장 이름 그대로 → 자주 쓰는 장소 → 글 속에 든 가장 긴 정류장 이름
function placeOf(text) {
  const t = String(text || '').trim(); if (!t || !D) return null;
  if (HERE && /^여기|[\s,.!](여기|이 ?근처|현재 ?위치|내 ?위치)$/.test(t)) return herePlace();
  if (/^(내 정류장|여기|우리 ?집|집)/.test(t)) return myPlace();
  const exact = placeByStop(t); if (exact) return { ...exact, cids: cityNames(t)?.cids };
  if (cityLast[t] != null) return cityExact(t); // 지도에서 방금 고른 곳
  if (/^[가-힣]{2}대로$|^(길|도로)$/.test(t)) return null; // '기린대로'는 길 이름이지 가는 곳이 아니에요
  const p = findPlace(t), named = cityNames(t); // 이름표는 '말로 길 찾기'와 같은 것(bus.json)을 써서 두 곳의 답이 갈리지 않게 해요
  if (p && !p.transfer && !(named && p.guess)) return { ...placeCentral(p.n, p.name), cids: named?.cids };
  if (named) return named;
  const all = cityExact(t); if (all) return all;
  const name = Object.keys(stopNames).filter(n => n.length > 1 && t.includes(n)).sort((a, b) => b.length - a.length)[0];
  if (name) return placeByStop(name);
  const q = t.replace(/\s/g, ''), near = q.length > 1 && Object.keys(stopNames).filter(n => n.replace(/\s/g, '').startsWith(q)).sort((a, b) => a.length - b.length)[0];
  return near ? placeByStop(near) : cityLike(t);
}

// ---------- 길 살펴보기 ----------
let T = { from: '', to: '', as: 'bus', busy: 0, res: null, err: '' };
// 출발·도착을 받아 살펴보고 판단까지. on(단계)로 진행을 알림
async function lookTrip(A, B, on = () => {}, when = null) {
  if (!CITY) await cityWait(4000);
  if (when) return CITY ? cityTrip(A, B, when) : null; // 앞으로의 실시간과 막힘은 몰라서 시간표로만 찾아요
  if (A.city != null || B.city != null) { on(2); return cityTrip(A, B); }
  const a = Math.min(A.m, B.m), b = Math.max(A.m, B.m), dir = B.m > A.m ? 'down' : 'up';
  const onRoad = b - a > 200 && Math.min(A.off, B.off) < 1500, idx = onRoad ? DET.sections.map((_, i) => i).filter(i => DET.sections[i].m1 > a + 100 && DET.sections[i].m0 < b - 100) : [];
  on(1); await roadLook((i, d) => d === dir && idx.includes(i));
  on(2);
  const secs = idx.map(i => secInfo(i, dir)), len = s => Math.min(b, s.m1) - Math.max(a, s.m0), known = secs.filter(s => s.kmh);
  const kmh = known.length ? known.reduce((t, s) => t + len(s), 0) / known.reduce((t, s) => t + len(s) / s.kmh, 0) : null; // 구간 길이로 가중한 속도
  const slowMin0 = kmh ? Math.max(0, Math.round((b - a) / 1000 * 60 * (1 / Math.min(kmh, AG.rules.baseKmh) - 1 / AG.rules.baseKmh))) : 0;
  // 버스는 '말로 길 찾기'와 같은 계산으로 골라요. 그 자료를 못 받았을 때만 아래의 기린대로 계산을 써요
  const all = CITY ? cityTrip(A, B) : null;
  if (all?.opts.length) {
    if (slowMin0 && !all.tomorrow) all.opts.forEach(o => { o.get += Math.round(slowMin0 * o.main); }); // 기린대로를 지나는 만큼만 막힘을 더해요
    return optPick({ A, B, dir, secs, onRoad: idx.length > 0, part: Math.max(A.off, B.off) > 1000, tomorrow: all.tomorrow, opts: all.opts, own: null, slowMin: all.tomorrow ? null : Math.round(slowMin0 * all.opts[0].main), foot: all.foot, t: Date.now(), trip: idx.length ? [a, b] : null }, 0);
  }
  const base = A.walk ?? (A.mine ? AG.rules.walkMin : 2), boards = A.ids.map(id => ({ id, walk: base }));
  if (A.off < 500) for (const x of D.axis) { const d = Math.abs(x[0] - A.m); if (d <= 600 && !A.ids.includes(x[4])) boards.push({ id: x[4], walk: Math.round(base + d / 67), near: true }); }
  const dests = [...new Set([...B.ids, ...(B.off < 400 ? D.axis.filter(x => Math.abs(x[0] - B.m) <= 300).map(x => x[4]) : [])])].filter(id => !A.ids.includes(id));
  const no = skipNo, gone = r => no && sameNo(r.no, no); // "337번 말고"
  let q = { D, boards, dests, now: nowMin(), deps: r => gone(r) ? [] : depsFor(r), kmh }, f = AG.tripOptions(q), tomorrow = false;
  if (!f.opts.length) { // 오늘 버스가 끝났으면 내일 요일의 시간표로 첫차를 찾아요. 지금 막힘은 내일과 상관없어서 빼요
    const d = new Date(); d.setDate(d.getDate() + 1); q = { ...q, now: 0, deps: r => gone(r) ? [] : depsFor(r, dayType(d)), kmh: null }; f = AG.tripOptions(q); tomorrow = f.opts.length > 0;
  }
  const own = f.bus?.near ? AG.whereToBoard({ ...q, boards: boards.filter(x => !x.near) }) : null;
  const slowMin = kmh && !tomorrow ? Math.max(0, Math.round((b - a) / 1000 * 60 * (1 / Math.min(kmh, AG.rules.baseKmh) - 1 / AG.rules.baseKmh))) : null;
  return optPick({ A, B, dir, secs, onRoad: idx.length > 0, part: Math.max(A.off, B.off) > 1000, tomorrow, opts: f.opts, own, slowMin, t: Date.now(), trip: idx.length ? [a, b] : null }, 0);
}
// 목록에서 고른 버스를 앞에 보여 줘요 (갈아타는 길은 no2가 있어요)
function optPick(r, i) { const o = r.opts[i] || null; return Object.assign(r, { sel: i, bus: o && !o.no2 && !r.city ? o : null, tr: o?.no2 ? o : null }); }
const span = (a, b) => Math.max(1, Math.floor(b) - Math.floor(a)); // 화면에 보이는 시각끼리 뺀 값
const optMin = o => span(o.at - (o.walk || 0), o.get);
const dayOf = r => r.when ? r.when.next ? '다음 날 ' : r.when.day === '오늘' ? '' : esc(r.when.day) + ' ' : r.tomorrow ? '내일 ' : '';
const optList = r => r.opts.length < 2 ? '' : `<h3 class="h3">다른 버스</h3><div class="opts">${r.opts.map((o, i) => i === r.sel ? '' : `<button type="button" class="rr" data-act="optsel" data-i="${i}">${ride(o.no, nameOf(o.id), dayOf(r) + rideLine(o), optMin(o))}</button>`).join('')}</div>`;
// 지도에서 찾은 뒤: 상자 바로 아래에서 버스·운전을 골라요
const tripModes = () => `<div class="mchips" role="group" aria-label="무엇으로 가세요?">${[['bus', '버스', 'bus'], ['car', '운전', 'road']].map(([k, l, i]) => `<button type="button" data-act="tripas" data-k="${k}" aria-pressed="${T.as === k}">${ico(i, 's')}${l}${k === 'bus' && T.res?.opts[0] ? ` ${optMin(T.res.opts[T.res.sel])}분` : ''}</button>`).join('')}</div>`;
const kakao = (A, B, by = 'car', via) => `https://map.kakao.com/link/by/${by}/${[A, via, B].filter(Boolean).map(p => `${encodeURIComponent(p.name)},${p.lat.toFixed(5)},${p.lng.toFixed(5)}`).join('/')}`;
// 막히는 구간을 돌아가는 길 위의 한 점. 카카오맵만 열면 막혀도 기린대로로 안내할 수 있어서, 경유지로 넣어 그 길을 지나게 해요
function viaOf(r) {
  const s = r.trip && !r.part && AG.roadAdvice(r.secs, true).sec, road = s && DET.sections[s.i].roads[0]; if (!road?.via) return null;
  const a = Math.max(s.m0, r.trip[0]), b = Math.min(s.m1, r.trip[1]), mid = (a + b) / 2; if (b - a < 800) return null; // 짧은 길은 돌아가면 더 멀어요
  const p = road.via[r.dir].filter(p => p[0] > a + 200 && p[0] < b - 200).sort((x, y) => Math.abs(x[0] - mid) - Math.abs(y[0] - mid))[0];
  return p ? { name: road.road, lat: p[1], lng: p[2] } : null;
}
const clockOf = ms => fmt(new Date(ms).getHours() * 60 + new Date(ms).getMinutes());
function roadLine(r) { // 막힘 한마디
  if (r.when) return '그때 길이 막힐지는 미리 알 수 없어요';
  if (!r.onRoad) return '기린대로를 지나지 않는 길이라 막히는지 확인할 수 없어요';
  return AG.roadAdvice(r.secs, false).text;
}
const trText = r => talk('change', { stop: nameOf(r.tr.id), bus: r.tr.no, via: nameOf(r.tr.via), bus2: r.tr.no2 });
const hm = m => say(m).replace(/^오[전후] /, '');
// 버스 하나를 한 줄로: 번호 · 타는 곳 · 걸리는 시간 (홈의 버스 카드와 같은 모양)
const hs = m => { const [h, n] = fmt(m).split(':'); return `<strong>${h % 12 || 12}:${n}</strong>`; };
const ride = (no, stop, line, min) => `<span class="rb">${esc(no)}</span><span class="grow"><b>${esc(stop)}</b><small>${line}</small></span>${min ? `<em>${min}<i>분</i></em>` : ''}`;
const rideLine = o => o.no2 ? `${hs(o.at)} 타기 · 1번 갈아타기` : `${hs(o.at)} 타고 ${hs(o.get)} 도착`;
// 어제는 몇 시에 닿았는지: 버스 위치 기록 → 없으면 어제 이 기기에서 찾은 도착 예정 → 둘 다 없으면 보이지 않아요
let YD = null; fetch('/api/yesterday').then(r => r.ok ? r.json() : null).then(j => { YD = j; }).catch(() => {});
const dayKey = (d = 0) => { const t = new Date(); t.setDate(t.getDate() - d); return t.toLocaleDateString('sv-SE'); };
const tripKey = r => r.A.name + '>' + r.B.name;
function keepTrip(r) { // 이틀치만 이 기기에 남겨요
  if (!r.B.mine) { S.recent = [r.B.name, ...(Array.isArray(S.recent) ? S.recent : []).filter(n => n !== r.B.name)].slice(0, 5); save(); }
  const o = r.opts[0]; if (!o || r.tomorrow) return; const l = S.trips && typeof S.trips === 'object' ? S.trips : {}, t = dayKey(), y = dayKey(1); S.trips = { ...(l[y] ? { [y]: l[y] } : {}), [t]: { ...l[t], [tripKey(r)]: Math.floor(o.get) } }; save();
}
function lastTime(o, r) {
  const run = !o.no2 && YD?.day === dayKey(1) && D.routes[o.std] && AG.lastRide(D.routes[o.std], YD.runs[o.std], o); if (run) return `어제는 ${hs(run.get)}쯤 도착했어요`;
  const g = r && !r.tomorrow && S.trips?.[dayKey(1)]?.[tripKey(r)]; return Number.isFinite(g) ? `어제 찾았을 땐 ${hs(g)} 도착 예정` : '';
}
// first: 길 찾기 화면에서는 몇 시에 나갈지를 맨 위에 보여요. 지도와 AI 답에서는 버스 줄 아래에 둬요
function rideMain(o, r, first = false) {
  const ld = lastTime(o, r), day = dayOf(r), out = `<b>${day}${hs(o.at - o.walk)}에 나가세요</b>`, walk = `걸어서 ${span(o.at - o.walk, o.at)}분`;
  const said = o.no2 ? trText({ tr: o }) : talk('board', { stop: nameOf(o.id) + (o.near ? '(옆 정류장)' : ''), bus: o.no });
  return `${r.when ? r.when.next ? `<p class="sub">${r.when.edge ? '막차는 이미 떠났어요' : '그때는 버스가 끝나요'}. <b>다음 날 첫차</b>예요.</p>` : r.when.edge ? `<p><b>${esc(r.when.day)} ${r.when.straight ? '갈아타지 않는 ' : ''}${r.when.edge}예요.</b></p>` : `<p><b>${esc(r.when.label)}에 나서면 이렇게 가요.</b></p>` : r.tomorrow ? '<p class="sub">오늘 버스는 끝났어요. <b>내일 첫차</b>예요.</p>' : ''}${first && o.walk ? `<div class="outat"><div>${out}<small>정류장까지 ${walk}</small></div>${est('time')}</div>` : ''}<div class="ride${r.when ? ' mt' : ''}"><p class="sr">${esc(said)}. ${say(o.get)}쯤 도착해요.</p><div aria-hidden="true">
    <div class="rr">${o.no2 ? ride(o.no, nameOf(o.id), `${day}${hs(o.at)} 타기`, optMin(o)) : ride(o.no, nameOf(o.id), day + rideLine(o), optMin(o))}</div>
    ${o.no2 ? `<div class="rr nx">${ride(o.no2, nameOf(o.via), `${hs(o.at2)} 갈아타고 ${hs(o.get)} 도착`)}</div>` : ''}</div>
    ${o.off && (o.off !== r.B.name || o.last) ? `<p class="sub">${esc(o.off)}에서 내려요${o.last ? ` · 걸어서 ${o.last}분` : ''}</p>` : ''}${r.foot ? `<p class="sub">처음부터 걸어가도 약 ${r.foot}분이에요</p>` : ''}
    ${!first && o.walk ? `<div class="go">${ico('walk')}${out}<small>${walk}</small>${est('time')}</div>` : ''}${ld ? `<p class="yd">${ico('clock', 's')}<span>${ld}</span></p>` : ''}</div>`;
}
// 답 카드의 길: 언제 나가서, 무엇을 타고, 언제 닿는지만 적어요. 나머지는 goMore로 접어 둬요
function goShort(o, r, off) {
  const w = r.when, day = dayOf(r), note = w ? w.next ? `${w.edge ? '막차는 이미 떠났어요' : '그때는 버스가 끝나요'}. 다음 날 첫차예요.` : w.edge ? `${esc(w.day)} ${w.straight ? '갈아타지 않는 ' : ''}${w.edge}예요.` : '' : r.tomorrow ? '오늘 버스는 끝났어요. 내일 첫차예요.' : '', head = note && `<p class="cap">${note}</p>`;
  const said = o.no2 ? trText({ tr: o }) : talk('board', { stop: nameOf(o.id) + (o.near ? '(옆 정류장)' : ''), bus: o.no });
  const getOff = o.off && (off || o.off !== r.B.name) ? `<p class="off">${esc(o.off)}에서 내려요</p>` : ''; // 버스 안에서 봐야 하는 말이라 접지 않아요. 가는 곳과 이름이 같으면 물었을 때만 적어요
  return `${head}<p class="a1">${day}${o.walk ? `${hs(o.at - o.walk)}쯤 나가세요` : `${hs(o.at)}쯤 타세요`}</p><div class="ride"><p class="sr">${esc(said)}. ${say(o.get)}쯤 도착해요.${getOff ? ` ${esc(o.off)}에서 내려요.` : ''}</p><div aria-hidden="true">${o.no2
    ? `<div class="rr">${ride(o.no, nameOf(o.id), `${hs(o.at)} 타기`, optMin(o))}</div><div class="rr nx">${ride(o.no2, nameOf(o.via), `${hs(o.at2)} 갈아타고 ${hs(o.get)}쯤 도착`)}</div>`
    : `<div class="rr">${ride(o.no, nameOf(o.id), `${hs(o.at)} 타고 ${hs(o.get)}쯤 도착`, optMin(o))}</div>`}${getOff}</div></div>`;
}
const goMore = (o, r, after = []) => grp('가는 길', [o.walk && !r.A.here && ['정류장까지', `걸어서 ${span(o.at - o.walk, o.at)}분`], o.last && ['내린 뒤', `걸어서 ${o.last}분`], r.foot && ['걸어가면', `처음부터 약 ${r.foot}분`], lastTime(o, r) && ['어제', lastTime(o, r).replace(/^어제(는| 찾았을 땐) /, '')], ...after].filter(Boolean));
// 어디서 내리는지 물으면, 가는 곳과 이름이 같아도 내릴 곳을 적어요
const OFF_Q = /내려|내리/;
function busMore(r) {
  const b = r.bus;
  return [`타는 곳은 ${esc(D.stops[b.id]?.[0] || b.id)}, ${DIRN[r.dir]} 길가예요`, `도착 시각은 ${!r.tomorrow && arrivalsLive(b) ? '실시간 정보' : '시간표로 계산한 추정'}이에요${r.slowMin ? `. 막혀서 ${r.slowMin}분 더 걸려요` : ''}`, b.near && r.own ? `${esc(nameOf(r.own.id))}에서 기다리면 ${say(r.own.get)}쯤 도착해요` : ''];
}
const arrivalsLive = b => LV[b.id]?.list?.some(x => x.std === b.std && Date.now() - LV[b.id].t < 180000);
// 구간 막힘을 색 띠 하나로: 이름은 띠 아래 끝점에 한 번씩만
const secStrip = secs => !secs.some(s => s.kmh) ? '' : `<div class="jams" role="group" aria-label="구간별 막힘. 누르면 자세히 나와요"><div class="jsg">${secs.map(s => `<button type="button" data-act="secinfo" data-i="${s.i}" class="l-${AG.level(s.kmh)}"${s.kmh ? '' : ' disabled aria-hidden="true"'} aria-label="${esc(s.name)} ${LVT[AG.level(s.kmh)][0]}, 자세히">${s.kmh ? LVT[AG.level(s.kmh)][0] : ''}</button>`).join('')}</div><div class="jsn">${[...secs.map(s => s.name.split(' ~ ')[0]), secs.at(-1).name.split(' ~ ')[1]].map(n => `<span>${esc(n)}</span>`).join('')}</div></div>`;
const ROAD_SRC = '버스 속도로 본 추정';
// [먼저 보이는 것, 더 보기]
function tripParts(r, as) {
  const via = as === 'car' ? viaOf(r) : null, link = (c, u, t) => `<a class="btn ${c}" href="${u}" target="_blank" rel="noopener">${t} ${ico('external-link', 's')}<span class="sr">(카카오맵, 새 창)</span></a>`;
  const go = via ? `<div class="via">${link('p', kakao(r.A, r.B, 'car', via), `${esc(via.name)} 지나가기`)}${link('g', kakao(r.A, r.B), '카카오맵 추천 길')}</div>` : link('p', kakao(r.A, r.B), '카카오맵으로 길 안내 받기');
  const more = l => `<details class="why"><summary>자세히</summary>${l.filter(Boolean).map(t => `<p class="cap">${t}</p>`).join('')}</details>`, seg = location.hash === '#map' ? '' : asSeg();
  const seen = r.onRoad ? `막힘은 버스 속도로 본 추정이에요 (${clockOf(r.t)})` : '', out = r.city ? '버스 시각은 전주시 시간표로 계산한 추정이에요. 길이 막히는지는 기린대로만 알 수 있어요' : r.part ? '기린대로 밖 길은 확인하지 못했어요' : '', strip = r.onRoad && secStrip(r.secs) ? `<h3 class="h3">지금 도로</h3>${secStrip(r.secs)}` : '';
  if (as === 'car') {
    const s = r.onRoad && AG.roadAdvice(r.secs, true).sec, lv = s && AG.level(s.kmh);
    return [`${seg}${s ? `<div class="cr"><p class="lead2">${esc(talk('detour', { road: s.roads[0] || '다른 길' }))}</p><p class="cl"><span class="lv l-${lv}">${LVT[lv][0]}</span>${esc(s.name)}</p></div>` : r.secs.some(x => x.kmh) ? `<p class="lead2">${esc(AG.roadAdvice(r.secs, true).text)}</p>` : ''}${go}`,
      strip + more([seen, s ? '돌아가는 길은 후보예요. ' + (via ? '카카오맵에서 두 길의 시간을 견줘 보세요' : '카카오맵은 다른 길을 알려 줄 수도 있어요') : '', out])];
  }
  const o = r.opts[r.sel], n = r.opts.length - 1;
  return [seg + (o ? rideMain(o, r, !!seg) : `<p class="lead2">${esc(talk('nobus'))}</p><p class="sub">바로 가거나 한 번 갈아타는 버스가 없어요.</p>`) + (location.hash === '#map' && n > 0 ? `<button type="button" class="omore" data-act="sheettoggle">다른 버스 ${n}개${ico('chevron-right', 's')}</button>` : ''),
    `${optList(r)}${strip}<div class="via">${link('g', kakao(r.A, r.B, 'traffic'), '카카오맵')}${r.bus ? `<button class="btn s" data-act="tripalert">${ico('bell-ringing', 's')}출근 알림</button>` : ''}</div>${more([...(r.bus ? busMore(r) : r.tr ? ['시간표로 계산한 길이에요. 갈아탈 때 5분 넘게 여유를 뒀어요'] : []), seen, out])}`];
}
// 출발 칸: 처음엔 '내 정류장'. 지우면(T.none) 빈칸으로 두고 '출발할 곳'을 물어요. 말없이 내 정류장으로 돌아가지 않아요
const fromVal = () => T.none ? '' : T.from || '내 정류장', MINE_BTN = () => `<button type="button" class="mfm" data-act="frommine" aria-label="내 정류장에서 출발">${ico('star', 's')}<span>내 정류장</span></button>`;
const tripResult = (r, as) => `<section class="card res" aria-live="polite">${T.edit ? `<p class="sub">${esc(r.A.name)} → ${esc(r.B.name)}</p>` : ''}${tripParts(r, as).join('')}</section>`;
const LOOK = [['가는 길 찾기', '출발지와 도착지에서 가까운 정류장을 찾아요'], ['막히는 곳 보기', '지금 달리는 버스가 얼마나 느린지 봐요'], ['알려 주기', '어디서 탈지, 어디로 돌아갈지 알려 줘요']];
// 길을 찾은 뒤에는 출발과 도착 칸을 한 줄로 접어요. '바꾸기'를 누르면(T.edit) 다시 펴지고, 다시 찾거나 다른 화면에 갔다 오면 접혀요
const QUICK = ['전북대학교', '한옥마을', '금암광장', '전주시청'];
pages.trip = () => {
  return `${topBar('길 찾기', '#home', `<a class="pill" href="#agent">${ico('settings', 's')}설정</a>`)}
  <div class="wrap">
    ${T.res && !T.busy && !T.edit ? `<section class="card sumr"><b>${esc(T.res.A.name)} → ${esc(T.res.B.name)}</b><button type="button" class="tag" data-act="tripedit" aria-label="출발과 도착 바꾸기">바꾸기</button></section>` : `<form class="card tripf" data-act="trip">
      <div class="ft"><label for="tf"><i class="a"></i><span class="sr">출발</span></label><input id="tf" data-act="tripin" data-k="from" value="${esc(fromVal())}" placeholder="출발할 곳" autocomplete="off" aria-label="어디서 출발하세요?">${MINE_BTN()}
      <button type="button" class="swap" data-act="tripswap" aria-label="출발과 도착 바꾸기">${ico('arrows-exchange', 's')}</button>
      <label for="tt"><i class="b"></i><span class="sr">도착</span></label><input id="tt" data-act="tripin" data-k="to" value="${esc(T.to)}" placeholder="어디까지 가세요?" autocomplete="off" aria-label="어디까지 가세요?"></div>
      ${T.to ? '' : `<div class="chips mt">${QUICK.map(q => `<button type="button" class="chip" data-act="tripto" data-q="${q}">${q}</button>`).join('')}</div>`}
      ${T.res && !T.busy ? '' : `<div class="mt">${asSeg()}</div>`}
      ${T.err ? `<p class="warn mt" role="alert">${ico('alert-triangle', 's')}${esc(T.err)}</p>` : ''}
      <button class="btn p mt"${T.busy ? ' disabled' : ''}>길 찾기</button>
    </form>`}
    ${T.busy ? `<section class="card" aria-live="polite">${thinker('브루미가 생각 중이에요')}${steps(LOOK, T.busy - 1)}</section>` : ''}
    ${T.res && !T.busy ? restyleHtml(tripResult(T.res, T.as)) + (T.res.trip ? `${mapBox(tripMap(T.res))}${T.as === 'car' ? mapLegend() : ''}` : '') : ''}
  </div>`;
};
async function runTrip() {
  if (T.none) { T.res = null; T.err = ''; if (T.to.trim()) toast('어디서 출발하는지 골라 주세요'); T.pick = 0; render(true); return $(location.hash === '#trip' ? '#tf' : '#mf')?.focus(); }
  T.err = ''; let A = placeOf(T.from || '내 정류장'), B = placeOf(T.to);
  if (D && !CITY && T.to.trim() && (!A || !B)) { toast('정류장을 찾고 있어요'); await cityWait(6000); A = placeOf(T.from || '내 정류장'); B = placeOf(T.to); }
  if (!D) T.err = '버스 정보를 불러오지 못했어요. 잠시 뒤 다시 눌러 주세요';
  else if (!T.to.trim()) T.err = '어디까지 가는지 적어 주세요';
  else if (!A || !B) T.err = `'${!A ? T.from || '내 정류장' : T.to}' 대신 가까운 정류장 이름을 적어 주세요`;
  else if (A.name === B.name) T.err = '출발과 도착이 같아요';
  else if ((A.city != null || B.city != null) && farM(A.lat, A.lng, B.lat, B.lng) < 700) T.err = `가까워서 걸어가는 편이 빨라요 (약 ${mText(farM(A.lat, A.lng, B.lat, B.lng))})`;
  if (T.err) { T.res = null; return render(true); }
  T.busy = 1; T.pick = 1; T.edit = 0; T.res = null; NEAR = null; render(true);
  T.res = await lookTrip(A, B, n => { T.busy = n + 1; render(true); });
  keepTrip(T.res); T.busy = 0; MV = null; sheetUp = false; mapMode = 'now'; render(true); if (location.hash === '#trip') $('.sumr')?.scrollIntoView({ block: 'start', behavior: 'smooth' });
}
// "효자광장에서 한옥마을 가는 버스"처럼 출발과 도착을 함께 말했는지
function fromTo(q) { const m = String(q).match(/^\s*(집|.{2,14}?)에서\s*(.{2,14}?)(?:까지|으로|로|에)?\s*(?:가는|가려|가고|갈|가$|버스|어떻게|어케|몇 ?번|$)/); if (!m || /타던|내리|타는/.test(m[2]) || noHome(m[1])) return null; const A = placeOf(m[1]), B = placeOf(m[2]); return A && B && A.name !== B.name ? [A, B] : null; }
// 지도 화면: 장소를 찾으면 고른 출발지에서 그곳까지 바로 살펴봐요
const tripMap = r => ({ ...(p => ({ trip: p ? null : r.trip, path: p }))(T.as === 'car' && !r.city ? null : busPath(r)), dir: r.trip ? r.dir : null, pins: [{ ...r.A, label: r.A.mine ? '내 정류장' : r.A.name.slice(0, 8) }, { ...r.B, label: r.B.mine ? '내 정류장' : r.B.name.slice(0, 8), kind: 'to' }] });
const mapSearch = () => `<form class="msearch" data-act="mapfind" role="search"><span class="mfr"><label for="mf" class="mfl">출발</label><input id="mf" data-act="tripin" data-k="from" value="${esc(fromVal())}" placeholder="출발할 곳" autocomplete="off" enterkeyhint="search">${MINE_BTN()}<button type="button" class="mx" data-act="tripswap" aria-label="출발과 도착 바꾸기">${ico('arrows-exchange', 's')}</button></span><label for="mq" class="mfl b">도착</label><input id="mq" data-act="tripin" data-k="to" value="${esc(T.to)}" placeholder="어디로 가세요?" autocomplete="off" enterkeyhint="search">${T.res || T.to ? `<button type="button" class="mx" data-act="tripclear" aria-label="지우기">${ico('x', 's')}</button>` : ''}<button class="mgo${T.pick || T.res ? ' sr' : ''}">찾기</button></form>${T.err ? `<p class="warn" role="alert">${ico('alert-triangle', 's')}${esc(T.err)}</p>` : ''}`;
const asSeg = () => `<div class="seg seg2" role="group" aria-label="무엇으로 가세요?">${[['bus', '버스', 'bus'], ['car', '운전', 'road']].map(([k, l, i]) => `<button type="button" data-act="tripas" data-k="${k}" aria-pressed="${T.as === k}"><span class="row" style="justify-content:center;gap:calc(6*var(--u))">${ico(i, 's')}${l}</span></button>`).join('')}</div>`;
// 버스 / 운전을 바꿀 때: 지도와 나머지 화면은 그대로 두고 안내 칸만 갈아 끼워요 (전에는 지도 그림까지 다시 만들어 버벅였어요)
function asSwap() {
  const main = $('#main'), sheet = main.querySelector('.msheet'), res = main.querySelector('.res'), was = motionBefore(main), at = document.activeElement?.dataset?.act === 'tripas';
  if (sheet) sheet.innerHTML = tie(mapSheet()); else if (res && T.res) res.outerHTML = tie(restyleHtml(tripResult(T.res, T.as))); else if (!main.querySelector('.tripf')) return render(true);
  main.querySelectorAll('[data-act=tripas]').forEach(b => b.setAttribute('aria-pressed', b.dataset.k === T.as));
  if (sheet) placeSheet(); else { main.querySelector('.legend')?.remove(); if (T.as === 'car') $('#rmap')?.insertAdjacentHTML('afterend', mapLegend()); }
  segSlide(main, was);
  if (T.res && !T.busy && (!sheet || mapMode === 'now')) requestAnimationFrame(() => { // 길을 찾은 뒤에는 버스와 운전의 지도가 달라요. 단추가 먼저 움직인 다음 지도 안의 그림만 바꿔요
    if (!T.res || !$('#rmap')) return; mapOpt = tripMap(T.res); if (MV === fitV) MV = null; paintMap();
  });
  if (at && !main.contains(document.activeElement)) main.querySelector('[data-act=tripas][aria-pressed=true]')?.focus({ preventScroll: true });
}
const mapLegend = () => `<div class="legend">${({ now: [['#1DB45A', '안 막힘'], ['#F6A11B', '조금 막힘'], ['#E5483D', '많이 막힘']], chg: [['#4E5968', '지금 길가'], ['#0A5540', '개통 뒤 가운데'], ['#2F7DD1', '지금 횡단보도']], work: [['#0A5540', 'BRT 노선'], ['#F6A11B', '공사·혼잡']], plan: [['#0A5540', '기린대로 BRT'], ['#3182F6', '2단계 계획'], ['#7B3FB5', '3단계 계획']] })[mapMode].map(([c, t]) => `<span><i style="background:${c}"></i>${t}</span>`).join('')}</div>`;

// ---------- 말로 묻기 ----------
const ROAD_Q = /막혀|막히|막힐|정체|밀려|밀리|도로 상황|교통 상황|운전|자동차|승용차|자가용|차로 (가|갈)|우회(도로|로|길)/;
const CAR_Q = /운전|자동차|승용차|자가용|차로 |우회/;
const clean = s => s.replace(/(까지|가는|가야|가려|가면|갈 ?때|갈 ?건데|가고|차로|버스로|운전|지금|막혀|막히).*$/, '').trim();
// 가는 길을 묻는 말인지: "한옥마을 가려면 뭐 타?", "경기전 가는 법", "객사 가는 버스", 또는 장소 이름만
const GO_Q = /가려|가는 ?(길|법|버스|거|데)|가야|가고 ?싶|가자|어떻게 ?가|뭐 ?타|몇 ?번 ?타|타야|어디서 ?(타|내려)|내리려면|내려야/;
async function goTo(q) {
  const k = intent(q); if (ROAD_Q.test(q) || !(k === 'dest' || (['clarify', 'none'].includes(k) && (GO_Q.test(q) || q.length < 12)) || (k === 'arrive' && /가는 ?(버스|거)/.test(q)))) return null;
  if (!CITY) await cityWait(4000); if (!CITY) return null;
  const s = q.split('에서').at(-1), hit = GO_Q.test(q) || k === 'dest' ? BrumiGo.placeIn(CITY, s) : cityNames(s.replace(/[?!.~]+$/, '').trim()); return hit ? placeOf(hit.name) : null;
}
function goCard(A, B, r, q = '') {
  const link = askTrip({ from: A.mine ? '' : A.name, to: B.name, as: 'bus', busy: 0, res: r, err: '' }), o = r.opts[r.sel], n = findPlace(B.name), after = n && !n.transfer && !n.guess && !r.when ? [['개통하면', `길 가운데 ${n.n}번에서 내려요 (추정)`]] : [];
  return bot(card('dest', `<p class="cap">${esc(A.name)} → ${esc(B.name)}</p>${o ? goShort(o, r, OFF_Q.test(q)) + (r.when ? whenLow(r.when) : '') : `<p>${esc(r.when?.only ? `${r.when.only}번은 여기서 ${B.name}까지 바로 가지 않아요.` : talk('nobus'))}</p>`}`, { src: r.when ? WHEN_SRC(r.when) : `전주시 시간표 (추정) · ${clockOf(r.t)}`, more: o ? goMore(o, r, after) : '', tips: o && r.when ? whenTips(r.when) : [] }), `<a href="#trip" ${link}>${ico('map', 's')}지도로 보기</a>${A_SAY}`);
}
// "우리 집 가려면 뭐 타?": 집은 등록한 내 정류장으로 봐요. 출발은 지금 계신 곳이에요
const HOME_Q = /((^|[\s,.])(우리 ?|저희 ?)?집|(^|[\s,.])(내|우리|등록한) ?정류장)(에|으로|까지)? ?(가려|가는|가야|가고|가자|갈|돌아가)/;
const noHome = t => /(^|\s)집$/.test(t.trim()) && !favOwn(); // 등록한 곳이 없으면 집이 어디인지 몰라요
async function homeAnswer(q, when) {
  if (!favOwn()) return bot(card('dest', `<p><b>내 정류장을 아직 등록하지 않으셔서 어디로 가실지 몰라요.</b></p>`, { tips: ['한 번 등록해 두시면 어디서든 가는 버스를 찾아 드려요.', '"시청 가는 버스"처럼 물어보셔도 돼요.'] }), A_MAP('#mystop', '내 정류장 등록하기') + A_SAY);
  if (ROAD_Q.test(q)) return null;
  const p = q.split('에서'), A = p.length > 1 ? placeOf(p[0]) : await basePlace(), B = myPlace(); if (!A || !B) return null;
  if (A.mine) return needHere(q); // 위치를 못 받았는데 집 근처라고 말하지 않아요
  if (A.name === B.name) return bot(card('dest', `<p>지금 가까운 정류장이 바로 내 정류장, <b>${esc(B.name)}</b>${(B.name.charCodeAt(B.name.length - 1) - 0xAC00) % 28 ? '이에요' : '예요'}.</p>`), A_MAP('#mystop', '정류장 보기') + A_SAY);
  return goTrip(A, B, when, q);
}
async function goTrip(A, B, when, q) { // 길을 찾아 카드로
  const r = await lookTrip(A, B, undefined, when); return r ? goCard(A, B, hereTrip(A, r), q) : null;
}
// 답에 나온 길은 그 답의 '지도로 보기'를 누를 때 지도에 올려요. 답을 기다리다 다른 화면에서 적은 출발·도착은 덮지 않아요
const askTrips = [];
const askTrip = t => { if (location.hash === '#ask') { T = { ...t, res: t.res && { ...t.res } }; MV = null; mapMode = 'now'; } return `data-trip="${askTrips.push(t) - 1}"`; };
document.addEventListener('click', e => { const t = askTrips[e.target.closest('[data-trip]')?.dataset.trip]; if (t) { T = { ...t, res: t.res && { ...t.res } }; MV = null; mapMode = 'now'; } }, true); // 지도에서 다른 버스를 골라도 답에 적힌 버스는 그대로 있어요
async function askAgent(q, when = null) { // when: 때를 정한 질문 (when.js). q에는 때를 뺀 말이 와요
  if (!D) return null;
  const t = AG.parseArrive(q);
  if (t) return agAsk(t);
  const home = HOME_Q.test(q) && await homeAnswer(q, when); if (home) return home;
  const go = await goTo(q);
  if (go) { const ft = fromTo(q), A = ft ? ft[0] : await basePlace(), B = ft ? ft[1] : go; if (A && A.name !== B.name) return goTrip(A, B, when, q); }
  const ft = !ROAD_Q.test(q) && fromTo(q);
  if (intent(q) === 'dest' && !ft) await findHere();
  if (!(ROAD_Q.test(q) || ft || (baseCity() && intent(q) === 'dest')) || intent(q) === 'report') return null; // 내 정류장이 기린대로 밖이면 '어디서 내려?'도 전주 전체에서 찾아요
  const as = CAR_Q.test(q) ? 'car' : 'bus', p = q.split('에서'), hasFrom = p.length > 1;
  const B = ft ? ft[1] : placeOf(clean(hasFrom ? p.slice(1).join(' ') : q)), A = ft ? ft[0] : hasFrom ? placeOf(p[0]) : B && await basePlace();
  if (B && A && A.name !== B.name) {
    const got = await lookTrip(A, B, undefined, when); if (!got) return null; when = got.when;
    const r = hereTrip(A, got), o = r.opts[r.sel], link = askTrip({ from: A.mine ? '' : A.name, to: B.name, as, busy: 0, res: r, err: '' });
    return bot(card(when ? 'dest' : 'road', `<p class="cap">${esc(A.name)} → ${esc(B.name)}</p>${as === 'car' || ROAD_Q.test(q) ? `<p><b>${esc(roadLine(r))}.</b></p>` : ''}${as === 'car' ? (r.onRoad ? `${secStrip(r.secs)}${carShort(r)}` : '') : o ? goShort(o, r, OFF_Q.test(q)).replace('"a1"', ROAD_Q.test(q) ? '"mt"' : '"a1"') : `<p>${esc(talk('nobus'))}</p>`}${when ? whenLow(when) : ''}`, { src: when ? WHEN_SRC(when) : `${r.city ? '전주시 시간표 (추정)' : ROAD_SRC} · ${clockOf(r.t)}`, more: o && as !== 'car' ? goMore(o, r) : '', info: r.part && !r.city ? [['못 본 곳', '기린대로 밖 길']] : [], tips: when ? whenTips(when) : [] }), `<a href="#trip" ${link}>${ico('map', 's')}지도로 보기</a>${A_SAY}`);
  }
  if (when) return ROAD_Q.test(q) ? whenRoad(when) : null;
  await roadLook(); const secs = DET.sections.map((_, i) => secInfo(i));
  return bot(card('road', `<p><b>${esc(AG.roadAdvice(secs, as === 'car').text)}.</b></p>${secStrip(secs)}`, { src: ROAD_SRC }), `<a href="#trip">${ico('route', 's')}출발·도착 넣기</a>${A_SAY}`);
}
const carShort = r => { const ad = AG.roadAdvice(r.secs, true); return ad.sec ? `<p class="ok mt">${esc(talk('detour', { road: ad.sec.roads[0] }))} (후보)</p>` : ''; };
// "9시까지 전북대 가야 해" → 어떤 알림이 될지 보여 드리고, '알림 켜기'를 누르셔야 켜져요
const agOffers = [];
async function agAsk(t) {
  if (t.once) return bot(card('alert', '<p><b>하루만 울리는 알림은 아직 없어요.</b></p>', { more: grp('이렇게 말씀해 보세요', [['하루만', '"내일 아침 8시에 시청 가는 버스"'], ['평일마다', '"9시까지 전북대 가야 해"']]) }), A_SAY);
  const p = t.rest.split('에서'), A = p.length > 1 && !noHome(p[0]) ? placeOf(p[0]) : favOwn() && !HOME_Q.test(t.rest) ? myPlace() : await basePlace(), B = placeOf(clean(p.at(-1)) || p.at(-1)); // 날마다 울리는 알림이라 등록한 내 정류장에서 출발해요. 등록한 곳이 없을 때만 지금 계신 곳
  const no = m => bot(card('alert', `<p><b>${esc(m)}.</b></p>`), `<button data-act="agset">${ico('settings', 's')}직접 고르기</button>`);
  if (!B || !A) return no('어디로 가는지 다시 말해 주세요');
  if (!A.ids.length || !B.ids.length) return no('출근 알림은 아직 기린대로를 지나는 버스만 돼요');
  if (agSame(A, B)) return bot(card('alert', `<p><b>타는 곳과 가는 곳이 모두 ${esc(B.name)}예요.</b></p><p class="cap">어디서 타시는지 골라 주세요.</p>`), `<button data-act="agset" data-k="${agOffers.push({ board: null, name: B.name, arrive: t.arrive }) - 1}" class="y">${ico('settings', 's')}타는 곳 고르기</button>`);
  const plan = agPlan(A, B, t.arrive), r = plan && agDecide(plan); if (!r?.ok) return no(talk('noway'));
  const k = agOffers.push(plan) - 1;
  return bot(card('alert', `<p><b>평일마다 이렇게 알려 드릴까요?</b></p>${kv([['가는 길', `${esc(nameOf(plan.board))} → ${esc(plan.name)}`], ['도착', `${say(AG.toMin(plan.arrive))}까지`]])}<p class="cap mt">${AG_OPEN}</p>`, { src: '전주시 시간표와 실시간 버스 속도로 판단해요', more: grp('나갈 때', [['안 막히면', `${say(r.pick.leave)}쯤 나서서 ${esc(r.pick.no)}번`], ...(A.mine ? [['출발', '내 정류장']] : [])]) }), `<button data-act="agon" data-k="${k}" class="y">${ico('bell-ringing', 's')}알림 켜기</button><button data-act="agset" data-k="${k}">${ico('settings', 's')}바꾸기</button>${A_SAY}`);
}

// ---------- 출근 알림 ----------
const AG_OPEN = '앱을 켜 두셨을 때만 알려 드려요.'; // 꺼진 앱에서는 울리지 않아요. 켜는 자리마다 같은 말로 적어요
let AGL = { t: 0 };
const agSame = (A, B) => A.name === B.name || A.ids.some(id => B.ids.includes(id)) || farM(A.lat, A.lng, B.lat, B.lng) < 300; // 타는 곳과 가는 곳이 같으면 알릴 버스가 없어요
const agPlan = (A, B, arrive) => { const b = A.ids.map(id => [id, AG.direct(D, id, B.ids).length]).sort((x, y) => y[1] - x[1])[0]; return b?.[1] ? { board: b[0], dests: B.ids, name: B.name, arrive, sent: null } : null; };
const agDecide = (p, kmh = null) => AG.decide({ D, board: p.board, dests: p.dests, arrive: p.arrive, deps: depsFor, kmh });
const agKey = p => p.board + '>' + p.dests.join();
const agLive = p => AGL.key === agKey(p) && AGL.kmh && Date.now() - AGL.t < 600000 ? AGL : null;
async function agLook(p) { // 내리는 곳으로 오는 버스들의 실시간 도착으로 지금 속도를 잼
  const key = agKey(p), ways = AG.direct(D, p.board, p.dests), c = {};
  ways.forEach(w => { const k = w.r.stops[w.j][0]; c[k] = (c[k] || 0) + 1; });
  const stop = Object.entries(c).sort((a, b) => b[1] - a[1])[0]?.[0]; if (!stop) return;
  AGL = { t: Date.now(), key };
  const l = await lookStop(stop, 'agent') || await roadStop(stop), v = l && AG.liveSpeed(ways, l); if (v && AGL.key === key) AGL = { ...AGL, ...v };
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
  try { if (window.Notification?.permission === 'granted') new Notification('브루미 출근 알림', { body: m, icon: 'brumi-front.webp' }); } catch {}
}
function agStart(plan) { S.agent = plan; save(); try { if (window.Notification?.permission === 'default') Notification.requestPermission().catch(() => {}); } catch {} agTick(); }
function agStop() { S.agent = null; save(); }
function agWhy(r, L, demo) {
  return steps([['살펴보기', demo ? `버스가 시속 ${L.kmh}km로 달린다고 가정 (예시)` : L ? `지금 버스 속도 시속 ${Math.round(L.kmh)}km (실시간 ${L.n}대)` : `아직 실시간 정보가 없어 평소처럼 다닌다고 봐요 (추정)`],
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
    <p class="cap">${AG_OPEN}</p>
    <details class="why"><summary>왜 이렇게 판단했나요?</summary>${agWhy(r, L)}<p class="cap">시간표와 거리로 계산한 추정이에요 · 출처 전주시 노선정보·실시간 버스 정보 (공공데이터포털)</p></details>
    <button class="btn y mt" data-act="agdemo">막히는 날 미리 보기</button></section>`;
}
function agDemo() {
  const p = S.agent; if (!p) return;
  let r, kmh = 12; for (; kmh >= 6; kmh--) { r = agDecide(p, kmh); if (!r.ok || r.early >= 5) break; }
  if (!r.ok || !r.early) return toast('이 시각에는 보여 드릴 예시가 없어요');
  const v = { alert: say(r.alertAt), kmh, ubus: r.usual?.no, utime: r.usual ? say(r.usual.at) : '', arrive: say(AG.toMin(p.arrive)), bus: r.pick.no, time: say(r.pick.at), get: say(r.pick.get) };
  sheet('막히는 날엔 이렇게 말해 줄게요', `<div class="card hot"><div class="row"><span class="aic y">${ico('bell-ringing', 's')}</span><b class="sub grow">${fmt(r.alertAt)} · 나가기 ${AG.rules.noticeMin}분 전</b>${EX}</div><p class="big mt">${esc(AG.message(r))}</p></div><div class="talkb"><img src="brumi-wave.webp" alt=""><div>${[r.usual ? 'demo1' : 'demo0', 'demo2', 'demo3'].map(k => `<p>${esc(talk(k, v))}</p>`).join('')}</div></div><button class="btn p mt" data-act="closesheet">좋아요</button>`);
}
function agSet(p = S.agent) { // p: 미리 적어 둘 내용. 여기서는 켜지 않아요
  if (!D) return toast('버스 정보를 불러오고 있어요');
  sheet('출근 알림', `<form data-act="agsave"><p class="sub">평일마다 막히는지 먼저 살펴보고 알려 드려요.</p>
    <label class="fl" for="agf">어디서 타세요?</label><input class="field" id="agf" list="agpl" value="${esc(!p ? '내 정류장' : p.board ? nameOf(p.board) : '')}" autocomplete="off">
    <label class="fl" for="agd">어디로 가세요?</label><input class="field" id="agd" list="agpl" value="${esc(p?.name || '전북대학교')}" autocomplete="off">
    <datalist id="agpl">${['내 정류장', ...new Set(D.axis.map(a => nameOf(a[4])))].map(n => `<option value="${esc(n)}">`).join('')}</datalist>
    <label class="fl" for="aga">몇 시까지 도착해야 해요?</label><input class="field" id="aga" type="time" required value="${p?.arrive || '09:00'}">
    <p role="alert" class="ferr" id="agerr"></p>
    <button class="btn p mt">알림 켜기</button>${S.agent ? '<button type="button" class="btn g mt" data-act="agoff">알림 끄기</button>' : ''}
    <p class="cap mt">${AG_OPEN}</p></form>`);
}

// ---------- 브루미 설정 ----------
const SAMPLE = { early: 10, time: '오전 8시 24분', bus: '110' };
const segs = (k, list, cur, label) => `<div class="seg mt" role="group" aria-label="${label}" style="grid-template-columns:repeat(${list.length},1fr)">${list.map(([v, l]) => `<button data-act="cfg" data-k="${k}" data-v="${v}" aria-pressed="${String(v) === String(cur)}">${l}</button>`).join('')}</div>`;
pages.agent = () => {
  const C = globalThis.BRUMI_CONFIG, t = AG.tone(), R = AG.rules, cur = C.choices.sense.find(s => s[2] === R.slowRatio)?.[0];
  return `${topBar('브루미 설정', '#menu')}
  <div class="wrap">
    <section class="card"><h2 class="h2">말투</h2>${segs('tone', Object.entries(C.tones).map(([k, v]) => [k, v.label]), t, '말투')}
      <div class="bot mt"><span class="av" style="background:var(--brand-soft)"><img src="brumi-front.webp" alt=""></span><div class="bb say"><p>${esc(talk('early', SAMPLE))}</p></div></div><p class="cap mt">${C.tones[t].hint} ${EX}</p></section>
    <section class="card"><h2 class="h2">나가기 몇 분 전에 알릴까요?</h2>${segs('noticeMin', C.choices.noticeMin.map(n => [n, n + '분 전']), R.noticeMin, '알림 시점')}
      <h2 class="h2 mt2">정류장까지 걷는 시간</h2>${segs('walkMin', C.choices.walkMin.map(n => [n, n + '분']), R.walkMin, '걷는 시간')}</section>
    <section class="card"><h2 class="h2">얼마나 막히면 알릴까요?</h2>${segs('sense', C.choices.sense.map(s => [s[0], s[1]]), cur, '막힘 기준')}<p class="cap mt">시속 ${Math.round(R.baseKmh * R.slowRatio)}km 아래 조금 막힘<br>시속 ${Math.round(R.baseKmh * R.jamRatio)}km 아래 많이 막힘${est('speed')}</p></section>
    <section class="card"><button class="toggle" role="switch" aria-checked="${!!S.sound}" data-act="sound"><span>알림과 답을 소리로 읽기</span><span class="sw"></span></button></section>
    ${voiceCard()}
    ${agentCard()}
    <button class="btn g" data-act="cfgreset">처음 설정으로</button>
  </div>`;
};

Object.assign(TABS, { trip: '#map', agent: '#menu' }); Object.assign(TITLES, { trip: '길 찾기', agent: '브루미 설정' });
AC.road = ['route', '지금 도로', 'o'];
document.addEventListener('click', e => {
  const t = e.target.closest('[data-act]'), a = t?.dataset.act; if (!a || ['INPUT', 'FORM'].includes(t.tagName)) return;
  if (a === 'optsel' && T.res) { optPick(T.res, +t.dataset.i); if (MV === fitV) MV = null; if (location.hash === '#map') sheetUp = false; render(true); }
  if (a === 'secinfo') $('.mapp') && marks.has('sec:' + t.dataset.i) ? markPick('sec:' + t.dataset.i) : secSheet(+t.dataset.i); // 지도에서는 먼저 확대
  if (a === 'secgo') { byeSheet(); T.as = 'car'; T.res = null; T.to = ''; T.pick = 0; mapMode = 'now'; MV = null; sheetUp = true; sheetLow = false; if (location.hash === '#map') render(true); else location.hash = '#map'; }
  if (a === 'tripas' && T.as !== t.dataset.k) { T.as = t.dataset.k; asSwap(); }
  if (a === 'tripswap' && !T.to.trim() && !(T.from || '').trim()) toast('도착지를 먼저 적어 주세요'); else if (a === 'tripswap') { const was = fromVal(); T.none = +!T.to.trim(); [T.from, T.to] = [T.to === '내 정류장' ? '' : T.to, was]; T.res = null; if (location.hash === '#map' && T.to.trim()) runTrip(); else render(true); }
  if (a === 'tripedit') { T.edit = 1; render(true); $('#tt')?.focus(); }
  if (a === 'tripto') { T.to = t.dataset.q; if (location.hash !== '#trip') location.hash = '#trip'; setTimeout(runTrip); }
  if (a === 'mapgo') { T = { ...T, to: t.dataset.q }; sheetUp = false; runTrip(); }
  if (a === 'tripalert') { const r = T.res, p = r && agPlan(D.stops[r.bus.id] ? { ids: [r.bus.id] } : r.A, r.B, S.agent?.arrive || '09:00'); if (p) agSet(p); else if (r) toast(talk('noway')); }
  if (a === 'agset') agSet(agOffers[t.dataset.k]);
  if (a === 'agon' && agOffers[t.dataset.k]) { agStart(agOffers[t.dataset.k]); chat.push(restyleHtml(bot(card('alert', `<p><b>${esc(talk('started'))}.</b></p><p class="cap">${AG_OPEN} "출근 알림 꺼 줘"라고 말씀하시면 꺼져요.</p>`), `<a href="#home">${ico('home', 's')}홈에서 보기</a><button data-act="agdemo">막히는 날 미리 보기</button><button data-act="agoff">${ico('x', 's')}알림 끄기</button>`))); if (location.hash === '#ask') render(true); }
  if (a === 'agdemo') agDemo();
  if (a === 'agoff') { agStop(); closeSheet(); render(true); toast('출근 알림을 껐어요'); }
  if (a === 'cfg') { const v = t.dataset.v; S.cfg = { ...S.cfg, [t.dataset.k]: /^\d+$/.test(v) ? +v : v }; save(); applyCfg(); render(true); }
  if (a === 'cfgreset') { S.cfg = {}; save(); applyCfg(); render(true); toast('처음 설정으로 돌렸어요'); }
  if (a === 'tripclear') { NEAR = null; T = { ...T, from: '', to: '', none: 0, pick: 0, res: null, err: '' }; MV = null; render(true); }
  if (a === 'frommine') { T = { ...T, from: '', none: 0, res: null, err: '' }; if (T.to.trim()) runTrip(); else render(true); }
  if (a === 'relook') { const h = location.hash; if (h === '#map') roadLook(undefined, true).then(() => render(true)); else lookMine(); toast('다시 확인하고 있어요'); }
});
document.addEventListener('input', e => { if (e.target.dataset.act === 'tripin') { if (T.res) T.pick = T.old = 1; T[e.target.dataset.k] = e.target.value; if (e.target.dataset.k === 'from') T.none = +!e.target.value.trim(); T.res = null; } });
// 지도에서 출발지나 도착지를 바꾸면 바로 다시 찾아요
document.addEventListener('focusin', e => { if (e.target.matches?.('[data-act=tripin]')) e.target.select(); });
document.addEventListener('change', e => { if (e.target.matches?.('.msearch input') && T.pick && !T.none && T.to.trim() && !T.busy) { if (T.from.trim() === '내 정류장') T.from = ''; setTimeout(() => { if (!T.busy) runTrip(); }); } });
document.addEventListener('submit', e => {
  const a = e.target.dataset.act;
  if (a === 'trip' || a === 'mapfind') { e.preventDefault(); if (a === 'mapfind') { const ft = fromTo(T.to); if (ft) [T.from, T.to] = [ft[0].name, ft[1].name]; document.activeElement?.blur(); } if (!T.busy) runTrip(); }
  if (a === 'agsave') {
    e.preventDefault(); const A = placeOf($('#agf').value), B = placeOf($('#agd').value), same = A && B && agSame(A, B), p = A && B && !same && agPlan(A, B, $('#aga').value);
    if (!p) { $('#agerr').textContent = !A || !B ? '정류장을 못 찾았어요. 목록에서 골라 주세요' : same ? '타는 곳과 가는 곳이 같아요. 하나를 바꿔 주세요' : '한 번에 가는 버스가 없어요. 다른 정류장을 골라 주세요'; return; }
    agStart(p); closeSheet(); render(true); toast('출근 알림을 켰어요. ' + AG_OPEN);
  }
});
// 지도를 켜 두면 막힘을 저절로 다시 확인해요. 같은 구간은 5분에 한 번만 물어요 (하루 호출 한도)
setInterval(async () => {
  if (document.hidden || !['#map', '#trip'].includes(location.hash) || T.busy) return;
  const t0 = RD.t;
  if (T.res) { if (!T.res.when && Date.now() - T.res.t > 300000) { const r = T.res, n = await lookTrip(r.A, r.B); if (T.res === r) T.res = n; } }
  else if (location.hash === '#map' && mapMode === 'now') await roadLook();
  if (RD.t !== t0 && document.activeElement?.tagName !== 'INPUT') render(true);
}, 20000);
addEventListener('hashchange', () => { T.edit = 0; });
applyCfg(); setInterval(agTick, 30000); boot();
// 켜 둔 화면의 버스 시각을 새 답이 나올 때마다(city.js의 askNext), 앱으로 돌아왔을 때 다시 받아요. 분 숫자는 1분마다 새로 그려요. 30분 넘게 안 만졌으면 그만 물어요 (city.js의 tripBus와 같은 기준)
let drew = 0;
function againArr(e) {
  const [, stop] = location.hash.match(/^#stops?-(\d+)$/) || [], mine = /^#?(home|mystop)?$/.test(location.hash); if (document.hidden || !D || !(stop || mine)) return;
  const now = Date.now(); if (now - touched < 1800000 && (e || now >= busNext)) { busNext = askNext(0); if (stop) lookArrivals(+stop); else lookMine(); }
  if (e || now - drew > 55000) { drew = now; render(true); }
}
setInterval(againArr, 10000); document.addEventListener('visibilitychange', againArr);

// 막힘 이름표나 색 띠를 누르면: 어느 쪽이 얼마나 막히는지, 근처 공사, 돌아가는 길
function secSheet(i) {
  const s = DET?.sections[i]; if (!s) return;
  const dirs = [['down', '한옥마을 쪽'], ['up', '호남제일문 쪽']].map(([d, n]) => { const v = secSpeed(i, d), lv = AG.level(v); return `<div class="sdr"><span>${n}</span><b class="l-${lv}">${LVT[lv][0]}</b><small>${v ? `시속 약 ${Math.round(v)}km` : '버스가 적어 못 쟀어요'}</small></div>`; }).join('');
  const jam = ['down', 'up'].some(d => { const v = secSpeed(i, d); return v && AG.level(v) !== 'ok'; }), works = JAM.filter(j => j[1] > s.m0 && j[0] < s.m1).map(j => esc(j[2]));
  sheet(esc(s.name), `${dirs}<p class="cap mt">버스 속도로 봤어요${RD.t ? ' · ' + clockOf(RD.t) : ''}${est('speed')}</p>
    ${kv([['근처 공사', works.length ? works.join('<br>') : '알려진 곳이 없어요'], ['돌아가는 길', s.roads.length ? `${esc(s.roads.slice(0, 2).map(r => r.road).join(', '))} (후보)` : '찾지 못했어요']])}
    ${works.length ? '<p class="cap">공사는 전주시 누리집 11월 24일 안내예요.</p>' : ''}
    <button class="btn ${jam ? 'p' : 'g'} mt" data-act="secgo">${jam ? '가는 곳 정하고 돌아가는 길 보기' : '가는 곳 정하기'}</button>`);
}
