// 브루미 에이전트의 판단 부분 (화면 없음). 앱(brumigil/agent-ui.js)과 테스트(agent.test.mjs)가 같이 씀
//   살펴보기: 시간표 + 실시간 버스 도착(15159002) → 판단: 제시간에 닿는 가장 늦은 버스 → 말하기: 고른 말투로 한 줄
// 규칙으로 계산하므로 같은 입력이면 같은 답이 나온다. LLM이 시각을 지어낼 여지가 없다.
// 말투와 기준값은 agent-config.js에 모아 두었다. 이 파일보다 먼저 불러온다.
{
const CFG = globalThis.BRUMI_CONFIG, R = { ...CFG.rules };
let TONE = CFG.tone;
// 기기에서 고른 값으로 덮어씀: { tone, noticeMin, walkMin, sense }
function configure(o = {}) {
  Object.assign(R, CFG.rules);
  TONE = CFG.tones[o.tone] ? o.tone : CFG.tone;
  for (const k of ['noticeMin', 'walkMin']) if (CFG.choices[k].includes(o[k])) R[k] = o[k];
  const s = CFG.choices.sense.find(x => x[0] === o.sense); if (s) { R.slowRatio = s[2]; R.jamRatio = s[3]; }
}
// 말하기: 말투 표의 문장에 값을 채움
const talk = (key, v = {}, tone = TONE) => CFG.tones[tone][key].replace(/\{(\w+)\}/g, (_, k) => v[k]);
// 문장 끝만 바꿈 (AI 물어보기의 정해진 답에 씀). 표에 없는 말끝은 그대로 둠
function restyle(text, tone = TONE) {
  const e = CFG.tones[tone].endings.slice().sort((a, b) => b[0].length - a[0].length); if (!e.length) return text;
  return text.replace(/([가-힣]+요)(?=[.!,)]|\s*$)/g, w => { const m = e.find(([a]) => w.endsWith(a)); return m ? w.slice(0, -m[0].length) + m[1] : w; });
}
const toMin = t => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
const fmt = m => { m = ((Math.floor(m) % 1440) + 1440) % 1440; return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); };
const say = m => { const [h, n] = fmt(m).split(':').map(Number); return `${h < 12 ? '오전' : '오후'} ${h % 12 || 12}시${n ? ` ${n}분` : ''}`; };

// "9시까지 전북대 가야 해" → { arrive: '09:00', rest: '전북대 가야 해' }. 시각이 없으면 null
function parseArrive(text) {
  const m = String(text).match(/(오전|아침|오후|저녁|밤)?\s*(\d{1,2})\s*(?:시\s*(반|(\d{1,2})\s*분)?|:(\d{2}))\s*까지/);
  if (!m) return null;
  let h = +m[2]; const n = m[3] === '반' ? 30 : +(m[4] || m[5] || 0);
  if (h > 23 || n > 59) return null;
  if (/오후|저녁|밤/.test(m[1] || '') && h < 12) h += 12;
  else if (/오전|아침/.test(m[1] || '')) h %= 12;
  else if (!m[1] && h >= 1 && h <= 5) h += 12; // "2시까지"는 오후로 봄
  const rest = text.replace(m[0], ' ').trim(), d = DAYS.exec(' ' + rest); return { arrive: fmt(h * 60 + n), rest, once: !!d && d[1] !== '평일' }; // once: "토요일 9시까지"처럼 하루만 말한 것. 알림은 평일마다 울려요
}
// "내일 아침 8시에 시청 가는 버스" → { date, day, label, rest: '시청 가는 버스' }. 때를 정한 말이 아니면 null
//   timed: 시각을 말했는지. false면 날만 말한 것. guess: '아침'처럼 시각 없이 말해서 우리가 고른 때. past: 오늘 이미 지난 때
const HOURN = ['한', '두', '세', '네', '다섯', '여섯', '일곱', '여덟', '아홉', '열', '열한', '열두'], WEEK = '일월화수목금토';
const DAYS = /(?:^|[\s,.])(오늘|내일 ?모레|내일|낼(?=\s)|모레|평일|공휴일|휴일|(이번 ?주 ?|다음 ?주 ?|담주 ?|다음 (?=주말))?(?:([월화수목금토일])요일|주말)|(\d{1,2})월 ?(\d{1,2})일)(?:에는|에도|에|은|는|날)?(?=[\s,.?!]|새벽|아침|오전|점심|낮|오후|저녁|밤|막차|첫차|$)/;
const PART = '새벽|아침|오전|점심|낮|오후|저녁|밤', CLOCK = new RegExp(`(?:(${PART})에? ?|[\\s,.])(\\d{1,2}|열한|열두|열|한|두|세|네|다섯|여섯|일곱|여덟|아홉)(?: ?시(?![간내외장청])(?: ?(반)| ?(\\d{1,2}|[이삼사오]?십[일이삼사오육칠팔구]?|오) ?분)?|:(\\d{2}))(?: ?(?:쯤|경|정도|이후|넘어서?|지나서?))?(?:에는|에도|에|엔)?`);
const VAGUE = new RegExp(`(?:^|[\\s,.]|요일|오늘|내일)(${PART})(?:에는|에도|에|때)?(?=[\\s,.?!]|$)`), VAGUE_AT = { 새벽: 5, 아침: 8, 오전: 10, 점심: 12, 낮: 12, 오후: 14, 저녁: 18, 밤: 21 };
const sinoMin = s => { const D = ' 일이삼사오육칠팔구', [a, b] = s.includes('십') ? s.split('십') : ['', s]; return (s.includes('십') ? (a ? D.indexOf(a) : 1) * 10 : 0) + (b ? D.indexOf(b) : 0); }; // '사십오' → 45
// off(날): 평일 시간표로 다니지 않는 날인지. 앱은 공휴일도 알려 줘요
function parseWhen(text, now = new Date(), off = d => [0, 6].includes(d.getDay())) {
  let s = ' ' + String(text).replace(/\s+/g, ' ').trim(); if (/어제|그저께|아까|방금|지난 ?(주|번)|(시|분|반|\d) ?까지|[시분] ?(전에|이전|전(?=[\s?!.]|$))/.test(s)) return null;
  const d = DAYS.exec(s); if (d) s = s.replace(d[0], ' ');
  const c = CLOCK.exec(s), v = !c && VAGUE.exec(s); if (c) s = s.replace(c[0], ' '); else if (v) s = s.replace(v[0], ' ');
  if (!c && !v && (!d || d[1] === '오늘')) return null;
  const at = (n, h = 0, m = 0) => new Date(now.getFullYear(), now.getMonth(), now.getDate() + n, h, m), dow = now.getDay(); let n = 0, again = 0; // again: 오늘 지났으면 며칠 뒤로 미루는지
  if (/모레/.test(d?.[1] || '')) n = 2; else if (/^(내일|낼)$/.test(d?.[1] || '')) n = 1;
  else if (d?.[1] === '평일') { while (off(at(n))) n++; } else if (/휴일$/.test(d?.[1] || '')) { n = (7 - dow) % 7; again = 7; } // 휴일 시간표는 일요일과 같아요
  else if (d?.[4]) { const y = now.getFullYear(), x = [y, y + 1].map(y => new Date(y, d[4] - 1, +d[5])).find(x => x >= at(0)); if (!x || x.getDate() !== +d[5] || x.getMonth() !== d[4] - 1) return { bad: `${d[4]}월 ${d[5]}일`, rest: s.trim() }; n = Math.round((x - at(0)) / 864e5); }
  else if (d && d[1] !== '오늘') { const w = d[3] ? WEEK.indexOf(d[3]) : 6; if (/다음|담주/.test(d[2] || '')) n = (8 - (dow || 7)) + (w || 7) - 1; else { n = (w - dow + 7) % 7; again = 7; } }
  let h = null, m = 0, past = false;
  if (c) {
    h = /\d/.test(c[2]) ? +c[2] : HOURN.indexOf(c[2]) + 1; m = c[3] ? 30 : /^\D/.test(c[4] || '') ? sinoMin(c[4]) : +(c[4] || c[5] || 0); if (h > 24 || m > 59) return null; const p = c[1];
    if (p === '밤') h = h === 12 ? 24 : h < 5 ? h + 24 : h < 12 ? h + 12 : h; else if (/오후|저녁/.test(p || '')) h = h < 12 ? h + 12 : h; else if (/낮|점심/.test(p || '')) h = h < 6 ? h + 12 : h; else if (p) h = h === 12 ? 0 : h;
    else if (h < 13 && n === 0) h = [h % 12, h % 12 + 12].find(x => x >= 5 && at(0, x, m) >= now) ?? (d ? h < 6 ? h + 12 : h : h); // 오늘이면 앞으로 올 때
    else if (h && h < 6) h += 12; // '내일 3시'는 오후로 봐요
  } else if (v) { h = VAGUE_AT[v[1]]; if (n === 0 && at(0, h) < now && now - at(0, h) < 3 * 36e5) { h = now.getHours(); m = now.getMinutes(); } } // 지금이 그때면 지금부터
  if (h != null && n === 0 && at(0, h, m) < at(0, now.getHours(), now.getMinutes())) { if (d?.[1] === '오늘' || d?.[4]) past = true; else { n = again || 1; if (d?.[1] === '평일') while (off(at(n))) n++; if (c && !c[1] && h < 6) h += 12; } }
  const date = at(n, h ?? 0, m), gap = Math.round((new Date(date.getFullYear(), date.getMonth(), date.getDate()) - at(0)) / 864e5), w = WEEK[date.getDay()];
  const day = gap === 0 ? '오늘' : gap === 1 ? `내일(${w})` : `${date.getMonth() + 1}월 ${date.getDate()}일(${w})`;
  return { date, day, label: h == null ? day : `${day} ${say(date.getHours() * 60 + m)}`, min: date.getHours() * 60 + m, timed: h != null, guess: v ? v[1] : '', past, rest: s.replace(/\s+/g, ' ').replace(/^[\s,.]+/, '').trim() };
}
// "병무청 말고 시청 가는 버스" → 뺀다고 한 말을 지우고 나머지로 답해요. { q: 남은 말, not: 뺀 말 }, 그런 말이 아니면 null
// 웹(web/lib/ask.js)도 똑같은 글을 써요. 한쪽을 고치면 다른 쪽도 고쳐 주세요 (다르면 시험이 떨어져요)
const notThis = q => {
  const m = /^(.*\S)\s*(말고|말구|아니라|아니고|빼고|됐고)(?![도는])요?[\s,.]*(.*)$/.exec(q); if (!m || (m[2] === '됐고' && !/[은는]$/.test(m[1])) || /갈아타|환승|알림|알람|안내/.test(m[1]) || /^(반대|맞은|건너|옆)/.test(m[3])) return null; // '갈아타지 말고'는 곳이 아니라 조건이고, '시청 맞은편 말고 반대쪽'은 여전히 시청 이야기예요
  if (!/[가-힣a-z0-9]/i.test(m[3])) { // "한옥마을 가는 버스, 시청 말고"처럼 뒤에서 뺄 때
    const l = /^(.*\S)\s*[,.?!]\s*([^,.?!]+)$/.exec(m[1]) || (!/버스$|거$|것$|건$|길$|데$/.test(m[1]) && /^(.*(?:가|타|버스|와|오).*?)[\s,.?!]+(\S+)$/.exec(m[1])); return l ? { q: l[1], not: l[2] } : { q: '', not: m[1] };
  }
  const h = /^(.*\S)\s+(\d[\d-]* ?번(?: ?버스)?)$/.exec(m[1]) || /^(.*(?:에서|부터|에|쯤|[,.?!]|오늘|내일|모레|요일|주말|아침|점심|저녁|밤|오전|오후|\d:\d\d|(?:\d|[한두세네섯곱덟홉열]) ?시(?: ?반| ?\d+ ?분)?))\s+(\S.*)$/.exec(m[1]); // 버스 번호만 뺄 때와, 출발지와 때는 남겨요
  return { q: ((h ? h[1] + ' ' : '') + m[3]).trim(), not: h ? h[2] : m[1] };
};
// 버스가 오는 시각: 노선의 stops는 [정류장, '', 거리(m), 첫 정류장에서 걸리는 시간(분)]. 걸리는 시간은 말로 길 찾기(web/go/route.js)와 같은 셈이라 어느 화면에서나 같은 시각이 나와요
const lead = (r, i) => r.stops[i][3];
// i에서 j까지 타는 시간(분). 지금 버스 속도(kmh)가 평소보다 느리면 그만큼 더해요
const rideMin = (r, i, j, kmh) => lead(r, j) - lead(r, i) + (r.stops[j][2] - r.stops[i][2]) / 1000 * 60 * (1 / Math.min(R.baseKmh, kmh || R.baseKmh) - 1 / R.baseKmh);
// board에서 dests 중 한 곳까지 갈아타지 않고 가는 노선
function direct(D, board, dests) {
  const out = [];
  for (const [std, r] of Object.entries(D.routes)) {
    const i = r.stops.findIndex(s => s[0] === board); if (i < 0) continue;
    const j = r.stops.findIndex((s, k) => k > i && dests.includes(s[0])); if (j < 0) continue;
    out.push({ std, r, i, j, m: r.stops[j][2] - r.stops[i][2] });
  }
  return out;
}
// 내리는 곳으로 오고 있는 버스들의 '남은 거리 ÷ 남은 시간' = 지금 그 길의 버스 속도. 2대 이상일 때만 믿음
function liveSpeed(ways, rows, back = 5) {
  const v = [];
  for (const x of rows || []) {
    const w = ways.find(w => w.std === x.std); if (!w || !(x.stops > 0) || !(x.sec >= 120)) continue;
    const p = w.j - x.stops; if (p < Math.max(0, w.i - back)) continue; // 타는 곳보다 한참 앞에 있는 버스는 다른 길의 속도라 뺌
    const kmh = (w.r.stops[w.j][2] - w.r.stops[p][2]) / x.sec * 3.6;
    if (kmh >= 3 && kmh <= 60) v.push(kmh);
  }
  if (v.length < R.minBuses) return null;
  v.sort((a, b) => a - b);
  const h = v.length >> 1;
  return { kmh: v.length % 2 ? v[h] : (v[h - 1] + v[h]) / 2, n: v.length };
}
// 판단. kmh가 없으면 평소 속도로 봄. 평소보다 빨라도 늦게 나가라고 하지는 않음
function decide({ D, board, dests, arrive, walk = R.walkMin, deps = r => r.departures, kmh = null }) {
  const end = toMin(arrive) - R.spareMin, ways = direct(D, board, dests), BASE = R.baseKmh, v = Math.min(BASE, kmh || BASE);
  let usual = null, pick = null;
  for (const w of ways) for (const d of deps(w.r)) {
    const at = toMin(d) + lead(w.r, w.i), ride = s => rideMin(w.r, w.i, w.j, s);
    const b = { no: w.r.no, std: w.std, i: w.i, at, leave: Math.floor(at - walk - R.waitMin), dest: w.r.stops[w.j][0] };
    if (at + ride(BASE) <= end && (!usual || at > usual.at)) usual = { ...b, ride: ride(BASE), get: at + ride(BASE) };
    if (at + ride(v) <= end && (!pick || at > pick.at)) pick = { ...b, ride: ride(v), get: at + ride(v) };
  }
  if (!usual || !pick) return { ok: false, ways: ways.length };
  return { ok: true, ways: ways.length, usual, pick, early: usual.leave - pick.leave, slow: v < BASE * R.slowRatio, alertAt: pick.leave - R.noticeMin };
}
const message = (r, tone) => talk(r.early > 0 ? 'early' : r.slow ? 'slow' : 'usual', { early: r.early, time: say(r.pick.leave), bus: r.pick.no }, tone);
// 어디로 가서 탈지: 내 정류장과 옆 정류장 가운데 가장 먼저 도착하는 곳. boards: [{ id, walk, near }], now: 분
function whereToBoard({ D, boards, dests, now, deps = r => r.departures, kmh = null }) {
  const out = [];
  for (const b of boards) for (const w of direct(D, b.id, dests)) {
    const off = lead(w.r, w.i);
    const at = deps(w.r).map(d => toMin(d) + off).filter(m => m >= now + b.walk).sort((x, y) => x - y)[0];
    if (at != null) out.push({ ...b, no: w.r.no, std: w.std, at, get: at + rideMin(w.r, w.i, w.j, kmh), dest: w.r.stops[w.j][0] });
  }
  // 도착이 3분 넘게 빠르지 않으면 덜 걷는 곳을 고름
  return out.sort((x, y) => (Math.abs(x.get - y.get) <= 3 ? x.walk - y.walk : 0) || x.get - y.get)[0] || null;
}
// 갈 수 있는 버스 목록: 노선마다 가장 일찍 닿는 것 하나씩, 도착이 빠른 순서로
function choices({ D, boards, dests, now, deps = r => r.departures, kmh = null }, n = 4) {
  const by = {};
  for (const b of boards) for (const w of direct(D, b.id, dests)) { const r = whereToBoard({ D: { ...D, routes: { [w.std]: w.r } }, boards: [b], dests, now, deps, kmh }); if (r && (!by[r.no] || r.get < by[r.no].get)) by[r.no] = r; }
  const l = Object.values(by).sort((x, y) => x.get - y.get); return l.filter(x => x.get <= l[0].get + 60).slice(0, n);
}
// 바로 가는 버스가 없을 때: 같은 정류장에서 한 번 갈아타는 길 가운데 가장 일찍 닿는 것 (시간표와 거리로 추정)
function withTransfer({ D, boards, dests, now, deps = r => r.departures, kmh = null, wait = 5 }) {
  const start = {}, all = Object.values(D.routes), D1 = new Map(), times = r => D1.get(r) || (D1.set(r, deps(r).map(toMin).sort((a, b) => a - b)), D1.get(r));
  const next = (r, i, from) => { const off = lead(r, i), d = times(r).find(m => m + off >= from); return d == null ? null : d + off; };
  for (const b of boards) for (const r of all) { // 첫 버스로 갈 수 있는 곳마다 가장 이른 도착
    const i = r.stops.findIndex(s => s[0] === b.id), at = i < 0 ? null : next(r, i, now + b.walk); if (at == null) continue;
    for (let k = i + 1; k < r.stops.length; k++) { const id = r.stops[k][0], get = at + rideMin(r, i, k, kmh); if (!start[id] || get < start[id].get) start[id] = { id: b.id, walk: b.walk, r, no: r.no, at, get }; }
  }
  let best = null;
  for (const r of all) { const j = r.stops.findLastIndex(s => dests.includes(s[0])); for (let k = 0; k < j; k++) { const id = r.stops[k][0], a = start[id]; if (!a || a.r === r || a.no === r.no) continue; const at = next(r, k, a.get + wait); if (at == null) continue; const get = at + rideMin(r, k, j, kmh); if (!best || get < best.get - .5) best = { id: a.id, walk: a.walk, no: a.no, at: a.at, via: id, arr: a.get, no2: r.no, at2: at, get, dest: r.stops[j][0] }; } }
  return best;
}
// 탈 수 있는 버스를 먼저 보여 줄 순서대로. 바로 가는 버스보다 갈아타는 편이 10분 넘게 빠르면 그 길을 먼저
function tripOptions(q) {
  const bus = whereToBoard(q), tr = withTransfer(q), opts = bus ? [bus, ...choices(q).filter(x => x.no !== bus.no)].slice(0, 4) : [];
  if (tr && (!bus || tr.get + 10 < bus.get)) opts.unshift(tr); else if (tr && opts.length < 3 && tr.get < bus.get + 30) opts.push(tr);
  return { bus, opts };
}
// 어제 기록(run: [정류장ID, 분] 순서대로)에서 그 정류장을 지난 시각. 두 기록 사이면 거리로 나누고, 기록 밖이면 짐작하지 않아요
function passAt(r, run, id) {
  const pos = x => r.stops.find(s => s[0] === x)?.[2], m = pos(id); if (m == null) return null;
  for (let i = 1; i < run.length; i++) { const a = pos(run[i - 1][0]), b = pos(run[i][0]); if (a != null && b != null && a <= m && m <= b) return b === a ? run[i - 1][1] : run[i - 1][1] + (run[i][1] - run[i - 1][1]) * (m - a) / (b - a); }
  return null;
}
// 오늘 타려는 버스와 같은 노선이 어제 비슷한 때(앞뒤 near분)에 온 것
function lastRide(r, runs, o, near = 20) {
  return (runs || []).map(run => ({ at: passAt(r, run, o.id), get: passAt(r, run, o.dest) })).filter(x => x.at != null && x.get != null && x.get > x.at && Math.abs(x.at - o.at) <= near).sort((x, y) => Math.abs(x.at - o.at) - Math.abs(y.at - o.at))[0] || null;
}
// 지금 알릴 때인가: 나갈 시각 noticeMin분 전부터 나갈 시각까지, 하루 한 번
const due = (r, now, sent, today) => r.ok && sent !== today && now >= r.alertAt && now <= r.pick.leave;
// ---------- 도로 상황 ----------
// 구간(m0~m1) 안을 지나는 노선을 방향별로 묶고, 구간 끝 정류장을 하나씩 고른다. 그 정류장으로 오는 버스로 속도를 잰다
function sectionProbes(D, sec) {
  const ax = {}; for (const a of D.axis) ax[a[4]] = a[0];
  const by = { down: {}, up: {} }; // down = 호남제일문 → 한옥마을 쪽
  for (const [std, r] of Object.entries(D.routes)) {
    const on = r.stops.map((s, k) => [k, ax[s[0]]]).filter(([, m]) => m != null && m >= sec.m0 - 150 && m <= sec.m1 + 150);
    if (on.length < 3) continue;
    const [i, a] = on[0], [j, b] = on.at(-1); if (Math.abs(b - a) < 800) continue;
    ((by[b > a ? 'down' : 'up'])[r.stops[j][0]] ??= []).push({ std, r, i, j });
  }
  return Object.entries(by).map(([dir, g]) => { const e = Object.entries(g).sort((a, b) => b[1].length - a[1].length)[0]; return e && { dir, stop: e[0], ways: e[1] }; }).filter(Boolean);
}
// 평소 속도에 견줘 'jam' 많이 막힘, 'slow' 조금 막힘. 재지 못하면 모른다고 함
const level = kmh => kmh == null ? 'none' : kmh < R.baseKmh * R.jamRatio ? 'jam' : kmh < R.baseKmh * R.slowRatio ? 'slow' : 'ok';
// 도로 상황 한마디. secs: [{ name, kmh, roads }], car면 우회 후보까지
function roadAdvice(secs, car = true, tone) {
  const known = secs.filter(s => s.kmh != null).sort((a, b) => a.kmh - b.kmh), w = known[0];
  if (w && level(w.kmh) !== 'ok') return { sec: w, text: talk('road', { name: w.name, much: level(w.kmh) === 'jam' ? '많이' : '조금' }, tone) + (car && w.roads[0] ? '. ' + talk('detour', { road: w.roads[0] }, tone) : '') };
  return { sec: null, text: talk(known.length === secs.length ? 'clear' : known.length ? 'partial' : 'unknown', {}, tone) };
}
globalThis.BrumiAgent = { rules: R, configure, tone: () => TONE, talk, restyle, sectionProbes, level, roadAdvice, whereToBoard, choices, withTransfer, tripOptions, parseArrive, parseWhen, notThis, direct, liveSpeed, decide, message, due, toMin, fmt, say, passAt, lastRide };
}
