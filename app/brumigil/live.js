// 실제 데이터 연결: 시간표(data.json) + 전주시 실시간 운행정보(/api/arrivals)
// 중앙정류장은 아직 개통 전이라, 가장 가까운 지금의 길가 정류장(양방향)을 대신 봐요.
let D = null, BM = null, PLAN = null, DET = null;
const AG = globalThis.BrumiAgent;
const HOLIDAYS = new Set(['2026-12-25', '2027-01-01', '2027-02-06', '2027-02-07', '2027-02-08', '2027-02-09', '2027-03-01', '2027-05-05', '2027-05-13', '2027-06-06', '2027-08-15', '2027-08-16', '2027-09-14', '2027-09-15', '2027-09-16', '2027-10-03', '2027-10-04', '2027-10-09', '2027-10-11', '2027-12-25', '2027-12-27']);
const today = () => new Date().toLocaleDateString('sv-SE');
function dayType(d = new Date()) { if (HOLIDAYS.has(d.toLocaleDateString('sv-SE')) || d.getDay() === 0) return 'holi'; return d.getDay() === 6 ? 'sat' : 'wd'; }
function depsFor(r) { const cut = dayType() === 'wd' ? null : r[dayType()]; if (!cut) return r.departures; const x = new Set(cut.trim().split(/\s+/).map(v => v.padStart(5, '0'))); return r.departures.filter(d => !x.has(d)); }
const nowMin = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };
const nameOf = id => String(D.stops[id]?.[0] || id).split(/[.·(]/)[0].replace(/^기린대로\s?/, '').trim();

let axisOf = {}, dirOf = {}, routesAt = {};
function indexData() {
  for (const a of D.axis) axisOf[a[4]] = a[0];
  for (const [std, r] of Object.entries(D.routes)) {
    r.std = std; if (!r.main) continue;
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
// 한 정류장을 지나는 버스들의 오늘 시각(분)
const passes = id => (routesAt[id] || []).flatMap(({ r, i }) => i === r.stops.length - 1 ? [] : depsFor(r).map(d => ({ r, m: AG.toMin(d) + r.stops[i][2] / 1000 / AG.rules.baseKmh * 60 })));

// ---------- 실시간 도착 ----------
const LV = {}; // 정류장별 마지막 응답 { t, list }
let liveBusy = false;
async function lookStop(id, who = 'view') {
  try { const r = await fetch(`/api/arrivals?${who === 'view' ? '' : `for=${who}&`}stop=${id}`), j = r.ok ? await r.json() : null; return j?.live ? j.list : null; } catch { return null; }
}
async function lookArrivals(n, force) {
  const ids = roadside(n), old = ids.filter(id => Date.now() - (LV[id]?.t || 0) > (force ? 60000 : 300000));
  if (!old.length || liveBusy) return;
  liveBusy = true;
  await Promise.all(old.map(async id => { LV[id] = { t: Date.now(), list: await lookStop(id) }; }));
  liveBusy = false; render(true);
}
// 곧 오는 버스 3대. live면 실시간, 아니면 시간표로 계산한 추정
function arrivals(n, only) {
  if (!D) return [];
  const out = [], now = nowMin();
  for (const id of roadside(n).filter(id => !only || id === only)) {
    const l = LV[id], ago = l ? (Date.now() - l.t) / 1000 : 1e9, has = new Set();
    if (l?.list && ago < 600) for (const x of l.list) { const s = x.sec - ago; if (s < 0) continue; has.add(x.std); out.push({ r: x.no, d: (D.routes[x.std]?.to || x.to) + ' 방향', low: x.low, m: Math.round(s / 60), stops: x.stops, live: true, id }); }
    const best = {};
    for (const { r, m } of passes(id)) if (m >= now && !has.has(r.std) && !(best[r.no + r.to]?.m <= m)) best[r.no + r.to] = { r: r.no, d: r.to + ' 방향', low: null, m: Math.round(m - now), live: false, id };
    out.push(...Object.values(best));
  }
  out.sort((a, b) => a.m - b.m || b.live - a.live);
  return (S.low ? out.filter(x => x.low) : out).slice(0, 3);
}
const liveTag = a => a.some(x => x.live) ? '<span class="tag g">실시간</span>' : '<span class="tag">시간표 추정</span>';
const arrivalSrc = a => a.some(x => x.live) ? '전주시 실시간 운행정보 (공공데이터포털)' : '전주시 노선정보 시간표로 계산한 추정';
const noBus = () => !D ? '버스 정보를 불러오고 있어요.' : S.low ? '지금은 저상버스 소식이 없어요. 스위치를 끄면 다른 버스도 보여요.' : '오늘은 더 오는 버스가 없어요.';
// 첫차·막차, 배차 간격 (시간표로 계산)
function firstLast(n) { const m = roadside(n).flatMap(id => passes(id).map(x => x.m)); return m.length ? [Math.min(...m), Math.max(...m)] : null; }
function gapNow(n) { const id = roadside(n)[0], now = nowMin(), c = id ? passes(id).filter(x => x.m >= now && x.m < now + 60).length : 0; return c ? Math.max(1, Math.round(60 / c)) : null; }
function lowRoutes(n) { const has = new Set(D.lowfloor.filter(x => +x[3] > 0).map(x => x[0])); return [...new Set(roadside(n).flatMap(id => (routesAt[id] || []).map(x => x.r.no.split('-')[0])))].filter(x => has.has(x)); }
const directNos = (from, to) => [...new Set(roadside(from).flatMap(id => AG.direct(D, id, to).map(w => w.r.no)))];

const loadJson = f => fetch('../' + f).then(r => r.ok ? r.json() : null).catch(() => null);
async function boot() {
  render(); // 자료가 오기 전에도 첫 화면은 보여요
  [D, BM, PLAN, DET] = await Promise.all(['data.json', 'basemap.json', 'planned.json', 'detours.json'].map(loadJson));
  if (!D) return;
  D.axis.sort((a, b) => a[0] - b[0]); indexData(); render(); agTick();
}
