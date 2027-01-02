// 버스 노선: 번호로 찾기, 서는 정류장 모두, 첫차·막차, 지금 버스가 있는 곳. 전주에 다니는 모든 버스예요
// 자료는 city.js의 CITY(web/go/bus.json): 노선 [번호, 가는 곳, 토요일에 쉬는 시각, 휴일에 쉬는 시각, 떠나는 시각, [정류장 차례, 거리, …]]
const lineStops = r => r[5].filter((_, k) => k % 2 === 0);
const lineDeps = (r, day = dayType()) => { const cut = new Set((day === 'wd' ? '' : r[day === 'sat' ? 2 : 3]).split(/\s+/).map(t => t.padStart(5, '0'))); return r[4].split(' ').filter(t => t && !cut.has(t)); };
const lineFrom = r => cityShort(r[5][0]);
// 한 번호가 다니는 길들. 중간에서 떠날 뿐 대표와 같은 길로 끝까지 가는 차는 대표와 한 묶음이고, 다른 마을을 들르거나 건너뛰는 차는 따로예요
// 묶음의 맨 앞이 하루에 가장 많이 다니는 대표, 앞쪽 묶음일수록 자주 다녀요
function lineSets(no) {
  const R = CITY.routes, out = [];
  R.map((r, i) => i).filter(i => R[i][0] === no).sort((a, b) => R[b][4].length - R[a][4].length).forEach(i => { const g = out.find(g => R[g[0]][1] === R[i][1] && ` ${lineStops(R[g[0]]).join(' ')} `.includes(` ${lineStops(R[i]).join(' ')} `)); if (g) g.push(i); else out.push([i]); });
  return out;
}
const lineMates = r => lineSets(r[0]).find(g => g.some(i => CITY.routes[i] === r));
// 같은 쪽으로 가는 다른 길(o)과 무엇이 다른지: 더 들르는 곳, 떠나는 곳, 건너뛰는 곳 차례로 찾아요
const lineVia = (r, o) => { const a = lineStops(r).map(cityShort), b = lineStops(o).map(cityShort), more = a.slice(1).find(n => !b.includes(n)), less = b.slice(1).find(n => !a.includes(n)); return more ? more + ' 들르는 차' : a[0] !== b[0] ? a[0] + ' 출발' : less ? less + ' 안 들르는 차' : '다른 길'; };
// 기린대로 자료(data-lite.json)의 노선 → 전주 전체 자료의 차례 (없으면 -1)
const lineOf = std => { const r = D.routes[std], t = r.departures.join(' '), s = D.stops[r.stops[0][0]][0]; return CITY.routes.findIndex(x => x[0] === r.no && x[1] === r.to && x[4] === t && CITY.stops[x[5][0]][0] === s); };
// 내 정류장의 차례. 중앙정류장이면 길 양쪽 두 곳이에요
const lineMine = () => { const c = cityMine(); return (c ? [cityId(c)] : D ? roadside(S.stop).map(cityOf) : []).filter(i => i != null && i >= 0); };

// 번호로 찾기: 딱 맞는 번호는 방향마다 모두, 나머지는 그 숫자로 시작하는 번호
function lineHits(q, n = 8) {
  if (!CITY) { needCity(); return []; }
  const no = i => CITY.routes[i][0], l = [...new Set(CITY.routes.map(r => r[0]))].filter(x => x.startsWith(q)).flatMap(x => lineSets(x).map(g => g[0])).sort((a, b) => sameNo(no(b), q) - sameNo(no(a), q) || no(a).localeCompare(no(b), 'ko', { numeric: true }) || CITY.routes[b][4].length - CITY.routes[a][4].length);
  return l.slice(0, Math.max(n, l.filter(i => sameNo(no(i), q)).length));
}
const lineRows = l => { const mine = lineMine(); return l.map(i => { const r = CITY.routes[i], my = lineMates(r).some(k => CITY.routes[k][5].some((s, j) => j % 2 === 0 && j < CITY.routes[k][5].length - 2 && mine.includes(s))); return li2(`data-act="lineopen" data-r="${i}"`, esc(r[0]), `${esc(lineTo(r))} 방향`, `${esc(lineFrom(r))} 출발${lineNote(i)} · 평일 ${r[4].split(' ').length}번${my ? ' · 내 정류장에 서요' : ''}`, my ? '' : 'gy'); }).join(''); };
const lineNote = i => { const r = CITY.routes[i], o = lineSets(r[0]).map(g => CITY.routes[g[0]]).find(x => x[1] === r[1]), v = o === r ? '' : lineVia(r, o); return /차$/.test(v) ? ' · ' + esc(v) : ''; }; // 대표와 다른 길이면 어디를 더 들르는지
const lineTo = r => cityTo(r[5][0], r[0], r[1]).replace(/\./g, ' · ');

// 지금 버스가 있는 곳: 정류장의 실시간 답에 든 '몇 정류장 전'으로 찾아요. asks는 [[물어본 정류장, 그 답], …], 돌려주는 것은 이 노선 정류장의 차례들
function lineBuses(r, asks, now) {
  const ids = lineStops(r), out = new Set(), kin = lineMates(r).map(i => CITY.routes[i]);
  for (const [stop, d] of asks) for (const [std, sec, n] of d?.list || []) {
    const x = CITY.routes[d.route.indexOf(std)]; if (!x || !kin.includes(x) || now - d.at > 180000 || sec - (now - d.at) / 1000 < -20) continue;
    const l = lineStops(x), at = l.lastIndexOf(stop), i = at >= n ? x === r ? at - n : ids.indexOf(l[at - n]) : -1; if (i >= 0 && !(stop !== asks[0][0] && (out.has(i - 1) || out.has(i + 1)))) out.add(i); // 두 정류장의 답이 몇 초 어긋나면 같은 버스가 옆 정류장에 한 번 더 나와요
  }
  return out;
}
const stdSheet = async (std, here) => { await needCity(); const x = CITY ? lineOf(std) : -1; if (x < 0) return toast('버스 정보를 못 받았어요. 잠시 뒤에 다시 눌러 주세요'); lineSheet(x, undefined, here); }; // 지도 위의 버스는 기린대로 자료의 번호를 써요
const lineAgo = {}; // 창을 닫았다 다시 열어도 이어서 보여 줄 마지막 답
// 노선 창. on: 보고 있던 정류장, here: 지도에서 누른 버스가 지금 있는 기린대로 정류장
function lineSheet(x, on, here) {
  x = lineMates(CITY.routes[x])[0]; const r = CITY.routes[x], ids = lineStops(r), mine = lineMine(), stopsAt = i => ids.indexOf(i) >= 0 && ids.indexOf(i) < ids.length - 1, my = stopsAt(on) ? on : mine.find(stopsAt), at = ids.indexOf(my), now = nowMin();
  const all = lineMates(r).flatMap(i => lineDeps(CITY.routes[i]).map(d => ({ d, m: AG.toMin(d), from: lineFrom(CITY.routes[i]) }))).sort((a, b) => a.m - b.m), end = e => `${e.d} ${esc(e.from)} 출발`;
  const next = my == null ? [] : BrumiGo.passes(CITY, my, new Date()).filter(b => b.no === r[0] && b.to === r[1] && b.at >= now).sort((a, b) => a.at - b.at).slice(0, 3), me = my == null ? '' : mine.includes(my) ? '내 정류장' : cityShort(my);
  const sets = lineSets(r[0]), back = sets.find(g => CITY.routes[g[0]][1] !== r[1])?.[0], kin = sets.map(g => g[0]).filter(i => i !== x && CITY.routes[i][1] === r[1]);
  const when = b => { const g = sets.find(g => g.includes(b.i))[0]; return say(b.at) + (g === x ? '' : ` (${esc(lineVia(CITY.routes[g], r))})`); };
  sheet(`${esc(r[0])}번 · ${esc(lineTo(r))} 방향`, `${here ? `<p class="bhere">${ico('bus', 's')}<span>지금 <b>${esc(nameOf(here.id))}</b> 근처예요 (추정)</span></p>` : ''}${my == null ? '' : next.length ? `<p class="lead1">${esc(me)}에 ${when(next[0])}쯤 와요</p><p class="sub">${next.length > 1 ? `그다음은 ${next.slice(1).map(when).join(', ')}` : '오늘 마지막 버스예요'} · 시간표 추정</p>` : `<p class="lead1">${esc(me)}에는 오늘 더 오지 않아요</p>`}
    ${kv([['다니는 곳', `${esc(lineFrom(r))} → ${esc(lineTo(r))}`], ...(all.length ? [['첫차', end(all[0])], ['막차', end(all.at(-1))]] : [['첫차 · 막차', '오늘은 쉬어요']])])}
    <button class="btn s mt" data-act="times" data-no="${esc(r[0])}" data-city="${my ?? ids[0]}" data-to="${esc(cityTo(my ?? ids[0], r[0], r[1]))}">${ico('clock', 's')}시간표 보기</button>
    ${back == null ? '' : `<button class="btn s mt" data-act="lineopen" data-r="${back}">${esc(lineTo(CITY.routes[back]))} 방향 보기</button>`}
    ${kin.map(i => `<button class="btn s mt" data-act="lineopen" data-r="${i}">${esc(lineVia(CITY.routes[i], r))} 보기 · 평일 ${CITY.routes[i][4].split(' ').length}번</button>`).join('')}
    <h3 class="h3 mt2">서는 정류장 ${ids.length}곳</h3><p class="cap" id="line-src" aria-live="polite">누르면 그 정류장에 오는 버스가 나와요</p>
    <ol class="stopl" id="line-stops">${ids.map((id, i) => `<li class="${i === at ? 'here' : ''}"><button class="lst" data-act="cityopen" data-i="${id}">${esc(cityName(id))}</button>${i === at ? `<span class="tag y">${mine.includes(my) ? '내 정류장' : '보던 정류장'}</span>` : ''}</li>`).join('')}</ol>
    <p class="cap mt">전주시 노선정보 시간표 (공공데이터포털)</p>`);
  // 마지막 정류장과 보던 정류장에 오는 버스를 물어 지금 있는 곳에 표시해요. 모르면 표시하지 않아요
  const box = $('#line-stops'), ask = [...new Set([ids.at(-1), my])].filter(i => i != null); let wait = 0;
  const paint = () => {
    const l = lineBuses(r, ask.map(i => [i, lineAgo[i]]), Date.now()); box.querySelectorAll('.bus').forEach(e => e.remove());
    l.forEach(i => box.children[i].insertAdjacentHTML('beforeend', `<span class="tag g bus">${ico('bus', 's')}버스</span>`));
    const s = $('#line-src'), t = l.size ? `지금 버스가 있는 정류장 ${l.size}곳을 표시했어요 (전주시 실시간)` : '누르면 그 정류장에 오는 버스가 나와요'; if (s.textContent !== t) s.textContent = t;
  };
  const look = () => { wait = askNext(0); Promise.all(ask.map(i => BrumiLive.ask(i, '').then(d => { lineAgo[i] = d; return d.at; }).catch(() => 0))).then(t => { wait = askNext(Math.min(...t)); if (box.isConnected) paint(); }); };
  paint(); look(); const t = setInterval(() => { if (!box.isConnected) clearInterval(t); else if (document.hidden || Date.now() - touched > 1800000 || Date.now() < wait) paint(); else look(); }, 10000);
}
// 챗봇: "165번 노선 알려줘", "165번 어디까지 가?", "165번 시간표". 첫차·막차는 내 정류장에 서는 버스면 when.js가 그 정류장의 때로 답해요
const LINE_Q = /노선|시간표|배차|어디어디|어디서 ?(타|탈)|어디(로|까지) ?(가|다녀)|어디 ?(가|다녀|지나)(?!까)/;
async function lineAnswer(q) {
  const no = busNo(q), end = /첫차|막차/.test(q); if (!no || findPlace(q) || !(LINE_Q.test(q) || end)) return null;
  if (!CITY) await cityWait(4000); if (!CITY) return null;
  const all = lineHits(no).filter(i => sameNo(CITY.routes[i][0], no)), use = all.slice(0, 6), w = AG.parseWhen(q, undefined, d => dayType(d) !== 'wd'), day = w?.date ? w.day : '오늘';
  if (end && !LINE_Q.test(q)) { await findHere(); if ((HERE?.ids.length ? HERE.ids : HERE ? roadside(HERE.n).map(cityOf) : lineMine()).some(i => cityNos(i).some(n => sameNo(n, no)))) return null; hereAsked = false; } // 가까운 정류장에 안 서는 버스라 노선 전체로 답해요. '어느 정류장 기준'이라고 적지 않아요
  if (!use.length) return bot(card('arrive', `<p><b>${esc(no)}번은 ${no === '1994' ? '축구 경기 날 버스예요' : '전주시 시간표에 없는 버스예요'}.</b></p><p class="cap">${no === '1994' ? '전북현대 홈경기가 있는 주말에만 다녀요.' : '번호를 다시 확인해 주세요.'}</p>`, { src: '전주시 노선정보 시간표' }), A_SAY);
  const row = i => { const r = CITY.routes[i], t = lineMates(r).flatMap(k => lineDeps(CITY.routes[k], dayType(w?.date || new Date())).map(d => [d, lineFrom(CITY.routes[k])])).sort(), at = e => e[0] + (e[1] === lineFrom(r) ? '' : ` (${esc(e[1])} 출발)`); return [`${esc(r[0])}번`, `<b>${esc(lineFrom(r))} → ${esc(lineTo(r))}</b>${lineNote(i)}${t.length ? '' : `<br><small class="sub">${esc(day)}${eun(day)} 쉬어요</small>`}`, t.length ? `첫차 ${at(t[0])}, 막차 ${at(t.at(-1))}<br><small class="sub">${esc(day)} ${t.length}번 다녀요</small>` : '', `${esc(lineTo(r))} 쪽`]; }, rows = use.map(row), ends = end || w?.date || /시간표|배차/.test(q); // 시각을 물었을 때만 첫차와 막차를 바로 보여 줘요
  return bot(card('arrive', `<p><b>${esc(no)}번 버스는 이렇게 다녀요.</b></p>${kv(rows.map(r => [r[0], r[1] + (ends && r[2] ? `<br>${r[2]}` : '')]))}`, { src: '전주시 노선정보 시간표', more: ends ? '' : grp('첫차와 막차', rows.filter(r => r[2]).map(r => [r[3], r[2]])), info: [['시각', '첫 정류장을 떠나는 때']], tips: [all.length > use.length && `하루 몇 번만 다니는 길이 ${all.length - use.length}가지 더 있어요. 정류장 화면에서 번호로 찾으면 모두 나와요.`].filter(Boolean) }), use.map(i => `<button data-act="lineopen" data-r="${i}">${ico('bus', 's')}${esc(CITY.routes[i][0])}번 ${esc(lineTo(CITY.routes[i]))} 쪽${lineNote(i)}</button>`).join('') + A_SAY);
}
document.addEventListener('click', e => { const t = e.target.closest('[data-act=lineopen]'); if (t) lineSheet(+t.dataset.r, t.dataset.on ? +t.dataset.on : undefined); });
