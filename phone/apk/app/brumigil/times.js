// 버스 시간표: 버스를 누르면 그 버스의 하루 시각이 창으로 떠요 (홈과 정류장 화면의 버스 줄, '시간표 보기')
// 전주시 자료에는 첫 정류장을 떠나는 시각만 있어요. 내 정류장에 오는 시각은 오는 버스(live.js, route.js)와 같은 셈으로 낸 추정이에요
const TT = { no: '', id: '', city: '', to: '', day: '', from: false, pick: false, all: false }; // 고른 버스, 서는 쪽 정류장, 내 정류장이 아닌 정류장을 볼 때의 차례(city.js), 가는 쪽, 요일(wd 평일, holi 토·일·공휴일), 첫 정류장 시각으로 볼지, 번호를 고르는 줄이 있는지, 번호를 모두 펼칠지
const TT_FEW = 5; // 번호를 고르는 줄에는 곧 오는 번호부터 한 줄만 보여 줘요
const TT_DATE = '2027-01-01'; // 전주시에서 시간표를 받은 날 (data/processed/timetables.json의 fetched)
const TT_DAY = [['wd', '평일'], ['holi', '토·일·공휴일']]; // 전주시 자료는 토요일과 공휴일의 시각이 모든 노선에서 같아요
const ttShort = s => nameParts(s)[0];

// 이 정류장에 서는 버스 모두. next는 바로 다음 정류장, off는 첫 정류장에서 여기까지 걸리는 시간(분), cut은 토·일·공휴일에 쉬는 시각
function ttRuns() {
  const my = TT.city !== '' || cityMine(), ten = s => new Set(String(s || '').trim().split(/\s+/).map(t => t.padStart(5, '0'))), out = [];
  if (my) {
    const i = TT.city !== '' ? +TT.city : cityId(my); if (i == null) return null; BrumiGo.passes(CITY, i, new Date()); // 한 번 부르면 거리가 시간으로 바뀌어 있어요
    for (const r of CITY.routes) for (let k = 0; k < r[5].length - 2; k += 2) if (r[5][k] === i) out.push({ no: r[0], to: cityTo(i, r[0], r[1]), from: CITY.stops[r[5][0]][0], deps: r[4].split(' ').filter(Boolean), cut: ten(r[3]), next: r[5][k + 2], off: r[5][k + 1] });
  } else {
    if (!D) return null;
    for (const { r, i } of routesAt[TT.id || sideOf(S.stop)] || []) if (i < r.stops.length - 1) out.push({ no: r.no, to: r.to, from: r.from, deps: r.departures, cut: ten(r.holi), next: r.stops[i + 1][0], off: r.stops[i][2] / 1000 / AG.rules.baseKmh * 60 });
  }
  return out;
}
// 한 정류장에 같은 번호가 양쪽으로 서는 곳이 있어요(원당교차로의 10번). 가는 곳이나 다음 정류장이 같으면 같은 쪽으로 묶고, 많이 다니는 쪽부터 놓아요
function ttSides(l, no) {
  const g = []; for (const r of l.filter(r => r.no === no).sort((a, b) => b.deps.length - a.deps.length)) { const o = g.find(o => o.some(x => x.to === r.to || x.next === r.next)); if (o) o.push(r); else g.push([r]); } return g;
}
const ttNos = l => [...new Set(l.map(r => r.no))].sort((a, b) => a.localeCompare(b, 'ko', { numeric: true }));
// 한 버스의 그날 시각들: at 내 정류장에 오는 때, dep 첫 정류장을 떠나는 때 (분)
function ttTimes(l, no, day) {
  return l.filter(r => r.no === no).flatMap(r => r.deps.filter(d => !(day === 'holi' && r.cut.has(d))).map(d => ({ dep: AG.toMin(d), at: Math.floor(AG.toMin(d) + r.off), to: r.to, from: r.from, off: r.off }))).sort((a, b) => a.at - b.at);
}
const ttToday = () => dayType() === 'wd' ? 'wd' : 'holi';
const ttMost = (l, k) => { const n = {}; l.forEach(x => { n[x[k]] = (n[x[k]] || 0) + 1; }); return Object.keys(n).sort((a, b) => n[b] - n[a])[0] || ''; };
// 먼저 오는 순서로 번호를 줄 세워요. 오늘 더 안 오는 버스는 뒤로
const ttSoon = (l, nos) => { const now = nowMin(), day = ttToday(), at = Object.fromEntries(nos.map(n => [n, ttTimes(l, n, day).find(x => x.at >= now)?.at ?? 1e9])); return [...nos].sort((a, b) => at[a] - at[b]); };

// 창 안: 노선, (번호), 요일, 그리고 첫차부터 순번과 시각을 두 칸씩. 지나간 버스는 연하게, 다음 버스는 초록으로
function ttBody(l) {
  const nos = ttNos(l), soon = TT.pick ? ttSoon(l, nos) : []; TT.no ||= soon[0] || '';
  const sides = ttSides(l, TT.no), all = sides.find(g => g.some(r => r.to === TT.to)) || sides[0]; if (!all) return '<p class="sub tmo">여기서 타는 버스가 없어요.</p>';
  const key = TT.from ? 'dep' : 'at', list = ttTimes(all, TT.no, TT.day), times = [...list].sort((a, b) => a[key] - b[key]), now = nowMin(), today = TT.day === ttToday(), next = today ? times.find(x => x[key] >= now) : null;
  const big = all.reduce((a, b) => b.deps.length > a.deps.length ? b : a), to = ttMost(list, 'to') || big.to, from = ttMost(list, 'from') || big.from, here = list.every(x => x.off < .5), dep = TT.from || here;
  const few = nos.length > TT_FEW && !TT.all ? [...new Set([TT.no, ...soon])].slice(0, TT_FEW - 1).sort((a, b) => a.localeCompare(b, 'ko', { numeric: true })) : nos;
  const pick = TT.pick && nos.length > 1 ? `<div class="tmn" role="group" aria-label="버스 번호">${few.map(n => `<button data-act="ttno" data-no="${esc(n)}" aria-pressed="${n === TT.no}">${esc(n)}</button>`).join('')}${few.length < nos.length ? `<button data-act="ttall">+${nos.length - few.length}<span class="sr">개 번호 더 보기</span></button>` : ''}</div>` : '';
  const side = sides.length > 1 ? `<div class="tmd" role="group" aria-label="가는 쪽">${sides.map(g => `<button data-act="ttto" data-to="${esc(g[0].to)}" aria-pressed="${g === all}">${esc(ttShort(g[0].to))} 쪽</button>`).join('')}</div>` : '';
  const head = `<p class="tmr">${esc(ttShort(from))} → ${esc(ttShort(to))}</p>${pick}${side}`;
  // 끝까지 안 가거나 중간에서 출발하는 버스는 시각에 *를 달고 맨 아래에 적어요
  const odd = x => x.to !== to || (TT.from && x.from !== from), hm = x => AG.fmt(x[key] % 1440);
  const note = (k, base, say) => { const g = {}; times.filter(x => x[k] !== base).forEach(x => (g[x[k]] ??= []).push(hm(x))); return Object.entries(g).map(([n, t]) => `<p>* ${t.length > 4 ? `${t.length}번은` : t.join(', ')} ${esc(ttShort(n))}${say}</p>`).join(''); };
  return `${head}<div class="tmd" role="group" aria-label="요일">${TT_DAY.map(([k, t]) => `<button data-act="ttday" data-k="${k}" aria-pressed="${TT.day === k}">${t}</button>`).join('')}</div>
    ${times.length ? `<div class="tmi"><span>하루 ${times.length}번 · ${dep ? '첫 정류장 출발 시각' : '여기 오는 시각(추정)'}</span>${here ? '' : `<button data-act="ttfrom">${TT.from ? '오는 시각' : '출발 시각'}</button>`}</div>
    <div class="tml" tabindex="0"><ol>${times.map((x, i) => `<li class="${x === next ? 'on' : today && x[key] < now ? 'off' : ''}"${x === next ? ' aria-label="다음 버스 ' + hm(x) + '"' : ''}><i>${i + 1}</i><time>${hm(x)}${odd(x) ? '*' : ''}</time></li>`).join('')}</ol>
      <div class="tmf">${note('to', to, '까지만 가요')}${TT.from ? note('from', from, '에서 출발해요') : ''}<p>전주시 노선정보 · ${+TT_DATE.slice(5, 7)}월 ${+TT_DATE.slice(8)}일 자료</p></div></div>` : '<p class="sub tmo">이날은 다니지 않아요.</p>'}`;
}
// 다음 버스가 바로 보이게, 그 앞의 한 줄만 남기고 내려 둬요
function ttPaint(focus) {
  const b = document.querySelector('.sheet.tm .sbody'), l = b && ttRuns(); if (!l) return;
  b.innerHTML = ttBody(l) + '<button class="tmx" data-act="closesheet">닫기</button>'; const t = `${TT.no}번 시간표`; b.parentNode.querySelector('header b').textContent = t; b.parentNode.setAttribute('aria-label', t);
  const box = b.querySelector('.tml'), off = box?.querySelectorAll('.off'), at = box?.querySelector('.on') || off?.[off.length - 1]; if (at && off.length > 2) { const h = at.offsetHeight || 1, row = Math.round((at.offsetTop - box.querySelector('li').offsetTop) / h); box.scrollTop = Math.min(row - 1, Math.floor((box.scrollHeight - box.clientHeight) / h)) * h; } // 맨 윗줄이 반만 보이지 않게 줄 높이에 맞춰요
  b.querySelector(focus || '.tmx')?.focus({ preventScroll: true });
}
document.addEventListener('click', e => {
  const t = e.target.closest('[data-act]'), a = t?.dataset.act; if (!/^(times|ttno|ttto|ttday|ttfrom|ttall)$/.test(a || '')) return;
  if (a === 'times') { Object.assign(TT, { no: t.dataset.no || '', id: t.dataset.id || '', city: t.dataset.city || '', to: t.dataset.to || '', day: ttToday(), from: false, pick: !t.dataset.no, all: false }); sheet('버스 시간표', ''); document.querySelector('.sheet').classList.add('tm'); return ttPaint(); }
  if (a === 'ttno') { TT.no = t.dataset.no; TT.to = ''; TT.all = false; }
  if (a === 'ttto') TT.to = t.dataset.to;
  if (a === 'ttday') TT.day = t.dataset.k;
  if (a === 'ttfrom') TT.from = !TT.from;
  if (a === 'ttall') TT.all = true;
  ttPaint(a === 'ttno' || a === 'ttall' ? '.tmn [aria-pressed=true]' : a === 'ttto' ? '[data-act=ttto][aria-pressed=true]' : a === 'ttday' ? '[data-act=ttday][aria-pressed=true]' : '.tmi button');
});
