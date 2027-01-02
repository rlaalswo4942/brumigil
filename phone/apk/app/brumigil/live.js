// 실제 데이터 연결: 시간표(data-lite.json) + 전주시 실시간 운행정보(/api/arrivals)
// 중앙정류장은 아직 개통 전이라, 가장 가까운 지금의 길가 정류장(양방향)을 대신 봐요.
let D = null, BM = null, PLAN = null, DET = null;
const AG = globalThis.BrumiAgent;
const HOLIDAYS = new Set(['2026-12-25', '2027-01-01', '2027-02-06', '2027-02-07', '2027-02-08', '2027-02-09', '2027-03-01', '2027-05-01', '2027-05-03', '2027-05-05', '2027-05-13', '2027-06-06', '2027-07-17', '2027-07-19', '2027-08-15', '2027-08-16', '2027-09-14', '2027-09-15', '2027-09-16', '2027-10-03', '2027-10-04', '2027-10-09', '2027-10-11', '2027-12-25', '2027-12-27']);
const ymd = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`, today = () => ymd(new Date());
function dayType(d = new Date()) { if (HOLIDAYS.has(ymd(d)) || d.getDay() === 0) return 'holi'; return d.getDay() === 6 ? 'sat' : 'wd'; }
function depsFor(r, day = dayType()) { const cut = day === 'wd' ? null : r[day]; if (!cut) return r.departures; const x = new Set(cut.trim().split(/\s+/).map(v => v.padStart(5, '0'))); return r.departures.filter(d => !x.has(d)); }
const nowMin = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };
// 한 시간 넘게 남은 버스는 '347분 뒤' 대신 오는 시각으로 적어요. 전주 버스는 모두 5시 뒤에 나서니 그 전이면 첫차예요
const farOff = m => m >= 60, firstBus = m => farOff(m) && nowMin() < 300, busAt = m => AG.say(nowMin() + m).replace(/^오[전후] /, '');
const inMin = (m, unit = '분 뒤') => { if (!farOff(m)) return `${m}<small>${unit}</small>`; const [h, n] = AG.fmt(nowMin() + m).split(':'); return `${firstBus(m) ? '<small>첫차</small> ' : ''}${h % 12 || 12}:${n}`; };
const nameOf = id => nameParts(D.stops[id]?.[0] || id)[0].split(/[·(]/)[0].trim();

let axisOf = {}, dirOf = {}, routesAt = {};
function indexData() {
  for (const a of D.axis) axisOf[a[4]] = a[0];
  for (const [std, r] of Object.entries(D.routes)) {
    r.std = std; // 중간에서 출발하거나 길이 조금 다른 버스도 모두 넣어요 (막차가 여기에 많아요)
    r.stops.forEach(([id], i) => (routesAt[id] ??= []).push({ r, i }));
    const on = r.stops.filter(s => axisOf[s[0]] != null);
    on.forEach((s, i) => { const d = axisOf[(on[i + 1] || s)[0]] - axisOf[(on[i - 1] || s)[0]]; if (Math.abs(d) > 30) dirOf[s[0]] = (dirOf[s[0]] || 0) + Math.sign(d); });
  }
}
// 중앙정류장 번호 → 지금 길가 정류장 [한옥마을 쪽, 호남제일문 쪽]
function roadside(n) {
  const c = CENTRAL.find(c => c.n === +n); if (!D || !c) return [];
  return [1, -1].map(s => D.axis.filter(a => (dirOf[a[4]] || 0) * s > 0 && Math.abs(a[0] - c.axis) <= 400)
    .sort((a, b) => Math.abs(a[0] - c.axis) - Math.abs(b[0] - c.axis))[0]?.[4]).filter(Boolean);
}
// 한 정류장을 지나는 버스들의 시각(분). out은 첫 정류장을 떠나는 시각. day를 안 주면 오늘
const passes = (id, day) => (routesAt[id] || []).flatMap(({ r, i }) => i === r.stops.length - 1 ? [] : depsFor(r, day).map(d => ({ r, out: AG.toMin(d), m: AG.toMin(d) + r.stops[i][2] / 1000 / AG.rules.baseKmh * 60 })));

// ---------- 실시간 도착 ----------
const LV = {}; // 정류장별 마지막 응답 { t, list }
const liveAsk = {}; // 지금 묻고 있는 정류장. 같은 곳을 겹쳐 묻지 않고, 다른 곳은 기다리지 않고 바로 물어요
let noApi = false; // 폰 앱과 공개 사이트에는 이 통로가 없어요. 없다는 답(404)을 한 번 받으면 이번에는 더 묻지 않아요
async function lookStop(id, who = 'view') {
  if (noApi) return null;
  try { const r = await fetch(`/api/arrivals?${who === 'view' ? '' : `for=${who}&`}stop=${id}`), j = r.ok ? await r.json() : null; if (r.status === 404) noApi = true; return j?.live ? j.list : null; } catch { return null; }
}
async function lookArrivals(n) { // 받은 지 50초가 지났으면 다시 물어요
  const ids = roadside(n), old = ids.filter(id => Date.now() - (LV[id]?.t || 0) > 50000);
  const plan = () => { if (ids.length && seeing() === n) busNext = Math.min(...ids.map(id => askNext(LV[id]?.t || 0))); };
  if (!old.length) return plan();
  await Promise.all(old.map(id => liveAsk[id] ??= (async () => { const list = await lookStop(id) || await roadStop(id); if (list || !LV[id]?.list) LV[id] = { t: +list?.at || Date.now(), list }; /* 보통 배열의 at은 함수라 숫자일 때만 써요 */ })().finally(() => { delete liveAsk[id]; }))); // 폰 앱과 공개 사이트는 /api가 없어서 슈퍼베이스로 받아요
  plan();
  while (Date.now() - favMove < 250) await new Promise(r => setTimeout(r, 120)); // 정류장을 미는 중이면 끝난 뒤에 그려요
  if (!/^#(report|bug)$/.test(location.hash)) render(true); // 제보나 오류를 쓰는 중에 다시 그리면 쓰던 글이 지워져요
}
// 저상버스만 볼 때: 저상인 차와, 저상인지 아직 모르지만 저상버스가 다니는 노선을 남겨요. 모르는 차는 화면에 '저상 확인 안 됨'으로 적어요
const lowOk = x => x.low || (x.low == null && hasLow(x.r));
// 물어본 버스 번호: '970번 아직 멀었어?' → '970'. '12번 정류장'은 버스가 아니에요. '5번'은 5-1 같은 갈래도 함께 봐요
const busNo = q => (q.match(/(?:^|[^\d-])(\d{1,4}(?:-\d{1,2})?) ?번(?! ?(?:중앙)?정류장|째)/) || [])[1] || '';
const sameNo = (r, no) => r === no || r.split('-')[0] === no;
let skipNo = ''; // "337번 말고 다른 버스"의 337. 챗봇이 답 하나를 만드는 동안만 써요
// 곧 오는 버스 3대. no를 주면 그 번호만. live면 실시간, 아니면 시간표로 계산한 추정
function arrivals(n, only, low = S.low, no = '', most = 3) {
  if (!D) return [];
  const out = [], now = nowMin();
  for (const id of roadside(n).filter(id => !only || id === only)) {
    const l = LV[id], ago = l ? (Date.now() - l.t) / 1000 : 1e9, has = new Set();
    const real = l?.list && ago < 180; if (real) for (const x of l.list) { const s = x.sec - ago; if (s < 0) continue; has.add(x.std); out.push({ r: x.no, d: (D.routes[x.std]?.to || x.to) + ' 방향', low: x.low, m: Math.floor(s / 60), stops: x.stops, live: true, by: x.by, id }); }
    const best = {}; // 실시간을 받았는데 거기 없는 버스: 이미 떠났어야 하면 오지 않는 버스일 수 있어 빼고, 아직 첫 정류장을 떠나기 전인 것만 시간표로 채워요 (웹의 mix와 같은 규칙)
    for (const { r, m, out: go } of passes(id)) if (m >= now && !(real && go < now) && !has.has(r.std) && !(best[r.no + r.to]?.m <= m)) best[r.no + r.to] = { r: r.no, d: r.to + ' 방향', low: null, m: Math.floor(m - now), live: false, id };
    out.push(...Object.values(best));
  }
  out.sort((a, b) => a.m - b.m || b.live - a.live);
  return out.filter(x => (!low || lowOk(x)) && (!no || sameNo(x.r, no)) && !(skipNo && sameNo(x.r, skipNo))).slice(0, most);
}
// 번호와 방향이 같은 버스는 먼저 오는 한 대만. 두 대만 보여 주는 첫 화면에서 써요
const onceEach = a => a.filter((x, i) => a.findIndex(y => y.r === x.r && y.d === x.d) === i);
const liveTag = a => a.some(x => x.live) ? '<span class="tag g">실시간</span>' : '<span class="tag">시간표 추정</span>';
const arrivalSrc = a => a.some(x => x.live) ? (a.some(x => x.by === 'tago') ? '국토교통부 버스도착정보 (공공데이터포털)' : '전주시 실시간 운행정보 (공공데이터포털)') : '전주시 노선정보 시간표로 계산한 추정';
const noBus = () => !D ? '버스 정보를 불러오고 있어요.' : S.low ? '저상버스가 다니는 노선이 지금은 없어요. 저상버스만 보기를 끄면 다른 버스도 보여요.' : '오늘은 더 오는 버스가 없어요.';
// 첫차·막차, 배차 간격 (시간표로 계산)
function firstLast(n) { const m = roadside(n).flatMap(id => passes(id).map(x => x.m)); return m.length ? [Math.min(...m), Math.max(...m)] : null; }
function gapNow(n) { const id = roadside(n)[0], now = nowMin(), c = id ? passes(id).filter(x => x.m >= now && x.m < now + 60).length : 0; return c ? Math.max(1, Math.round(60 / c)) : null; }
function lowRoutes(n) { const has = new Set(D.lowfloor.filter(x => +x[3] > 0).map(x => x[0])); return [...new Set(roadside(n).flatMap(id => (routesAt[id] || []).map(x => x.r.no.split('-')[0])))].filter(x => has.has(x)); }
const stopsHere = (n, no) => roadside(n).some(id => (routesAt[id] || []).some(x => sameNo(x.r.no, no)));
const directNos = (from, to) => [...new Set(roadside(from).flatMap(id => AG.direct(D, id, to).map(w => w.r.no)))];

const loadJson = f => fetch('../' + f).then(r => r.ok ? r.json() : null).catch(() => null);
let baseAsk = null;
const needBase = () => baseAsk ||= loadJson('basemap.json').then(b => { if (!b) { setTimeout(() => { baseAsk = null; }, 15000); return; } BM = b; ROAD = null; lineMemo.clear(); paintMap(); setTimeout(() => { if (D) roadLine80(); }, 200); }); // 길 모양은 미리 계산해 둬서 지도가 바로 열려요
async function boot() {
  render(); // 자료가 오기 전에도 첫 화면은 보여요
  const got = ['data-lite.json', 'planned.json', 'detours.json'].map(loadJson);
  // 자료가 먼저 와도 첫 화면부터 보여 주고 계산해요 (가려진 탭은 그림을 안 그리니 기다리지 않아요)
  if (!document.hidden) await new Promise(ok => { requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(ok))); setTimeout(ok, 1500); });
  [D, PLAN, DET] = await Promise.all(got);
  requestAnimationFrame(() => setTimeout(needFont)); if (!D) return;
  D.axis.sort((a, b) => a[0] - b[0]); indexData(); render(0); agTick(); // 0: 새로 그리되 걷는 장면은 이어 써요
  if (!LITE) setTimeout(() => { needBase(); needCity(); needTile(); }, 4000); // 지도 바탕은 첫 화면이 다 뜬 뒤에 미리 받아 둬요 (느린 기기는 지도를 열 때)
}
