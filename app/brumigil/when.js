// "내일 아침 8시에 시청 가는 버스 있어?", "토요일 막차 몇 시야?" → 지금이 아니라 그때의 시간표로 답해요
// 때는 agent.js의 parseWhen이 읽어요. 그날의 실시간과 막힘은 아무도 모르니 시간표로만 답하고, 시각을 안 말했으면 짐작하지 않고 되물어요
const eun = s => (s = s.replace(/\(.\)$/, ''), (s.charCodeAt(s.length - 1) - 0xAC00) % 28 ? '은' : '는');
const WHEN_SRC = w => `전주시 시간표로 계산한 추정 · ${w.day} 기준`;
const whenNote = w => `${w.guess ? `<p class="cap">"${w.guess}"${eun(w.guess)} ${say(w.min)}부터 찾았어요. 다른 때면 몇 시인지 말씀해 주세요.</p>` : ''}${w.low || S.low ? '<p class="cap">그날 오는 차가 저상버스인지는 미리 알 수 없어요.</p>' : ''}${w.date >= new Date(2027, 1, 1) ? '<p class="cap">2월에 개통하면 타는 곳과 시각이 바뀔 수 있어요.</p>' : ''}`;
const whenRoad = w => bot(card('dest', `<p><b>${esc(w.day)} 길이 막힐지는 미리 알 수 없어요.</b></p><p class="cap">떠나기 전에 다시 물어보시면 그때의 도로를 살펴볼게요.</p>`), `<a href="#trip">${ico('route', 's')}지금 도로 보기</a>${A_SAY}`);
const LOW_Q = /(휠체어|유모차)(로|를|에)? ?(타고|끌고)? ?|저상 ?버스(로|를)? ?(타고 ?)?(?=\S* ?(가|타|시청|병원))|저상(?= ?버스)/, WHEN_BUS = /버스 ?(가|는)? ?(있|와|오|다니|다녀|타|탈|언제|몇)|버스[?!.\s]*$/, WHEN_NO = ['work', 'open', 'fare', 'alert', 'report', 'again', 'walk', 'change', 'ride', 'hospital'];
const EDGE_GO = /(가는|까지)( ?버스| ?\d[\d-]* ?번( ?버스)?)? ?(막차|첫차)/;
async function whenAnswer(q) {
  if (!D || intent(q) === 'report') return null;
  const w = AG.parseWhen(q, undefined, d => dayType(d) !== 'wd') || (EDGE_GO.test(q) || (/막차|첫차/.test(q) && (GO_Q.test(q) || (baseCity() && !findPlace(q)))) ? { date: new Date(), day: '오늘', label: '오늘', min: nowMin(), rest: q.replace(/오늘/, ' ').trim() } : null); if (!w) return null; // "시청 가는 막차"는 오늘 이야기예요
  w.low = LOW_Q.test(w.rest); const s = w.rest.replace(LOW_Q, '').trim(), no = busNo(s), k = intent(s), road = ROAD_Q.test(s), go = GO_Q.test(s), first = /막차|첫차/.test(s);
  if (/몇 ?분마다/.test(s) || (WHEN_NO.includes(k) && !road && !(go && k === 'hospital'))) return null;
  const bus = first || k === 'arrive' || (['none', 'clarify', 'dest'].includes(k) && (no || WHEN_BUS.test(s)) && !go), trip = go || road || (k === 'dest' && !no);
  if (!bus && !trip) return null;
  if (w.bad) return bot(card('clarify', `<p><b>${esc(w.bad)}은 없는 날짜예요.</b></p><p class="cap">날짜를 다시 말씀해 주세요.</p>`), A_SAY);
  if (w.past) return bot(card('clarify', `<p><b>${esc(w.label)}${eun(w.label)} 이미 지났어요.</b></p><p class="cap">"내일 아침 8시에 시청 가는 버스"처럼 앞으로 올 때를 말씀해 주세요.</p>`), A_SAY);
  if (first && (go || EDGE_GO.test(s))) { // 시청에서 떠나는 막차가 아니라 시청까지 가는 막차
    const a = await askAgent(s.replace(/\d[\d-]* ?번 ?/, '').replace(/(버스 ?)?(막차|첫차)(를|로)?( ?타고)?/, '버스'), { ...w, only: no, edge: /막차/.test(s) ? '막차' : '첫차' }); if (a) return a;
    if (!HERE && hereWhy && findPlace(s)) return needHere(q);
  }
  if (first) return w.rest === q && !baseCity() ? null : whenEnds(s, w);
  if (!w.timed) { // 날만 말했을 때
    if (road && !go && !findPlace(s)) return whenRoad(w);
    if (trip && !findPlace(s) && !(await goTo(s)) && !HOME_Q.test(s)) return null;
    const d = w.day.replace(/\(.\)$/, ''); return bot(card('clarify', `<p><b>${esc(w.day)} 몇 시쯤인가요?</b></p>${chipsQ([['아침 8시', 8], ['낮 12시', 12], ['오후 6시', 18]].filter(x => w.day !== '오늘' || x[1] > nowMin() / 60).map(([t]) => [t, `${d} ${t}에 ${s}`]))}<p class="cap">다른 때면 "${esc(d)} 9시에 ${esc(s.replace(/[?!.\s]+$/, ''))}"처럼 말씀해 주세요.</p>`), A_SAY);
  }
  const a = (trip || /가는 ?(버스|거)/.test(s) ? await askAgent(s, w) : null) || (bus ? await whenBoard(s, w) : null); if (a) return a;
  if (CITY) return trip && !HERE && hereWhy && findPlace(s) ? needHere(q) : null; // 계신 곳을 몰라 길을 못 찾았어요
  return bot(card('clarify', '<p><b>버스 정보를 못 받았어요.</b></p><p class="cap">인터넷을 확인하고 다시 말씀해 주세요.</p>'), A_SAY); // 때를 빼고 지금 버스로 답하면 틀려요
}
// 물어본 곳(없으면 지금 계신 곳에서 가까운 정류장)에 그날 서는 버스들 { no, to, m }
async function whenStop(s, w) {
  const p = findPlace(s); if (!p) await findHere();
  const c = p ? null : baseCity(), all = (l, name) => ({ name, l: l.sort((a, b) => a.m - b.m) });
  if (p?.transfer || c) {
    if (!CITY) await cityWait(4000); if (!CITY) return null;
    const ids = p ? placeOf(p.name)?.cids : HERE ? HERE.ids : [cityId(c)].filter(i => i != null); if (!ids?.length) return null;
    return all(ids.flatMap(i => BrumiGo.passes(CITY, i, w.date).map(x => ({ no: x.no, to: cityTo(i, x.no, x.to), m: x.at }))), p ? p.name : cityFavName(c));
  }
  const n = p ? p.n : baseN(); return all(roadside(n).flatMap(id => passes(id, dayType(w.date)).map(x => ({ no: x.r.no, to: x.r.to, m: x.m }))), p ? p.name : shortNear(stopBy(n).near).split(' · ')[0]);
}
async function whenEnds(s, w) { // 그날의 첫차와 막차
  const no = busNo(s), x = await whenStop(s, w); if (!x) return null; const l = x.l.filter(b => (!no || sameNo(b.no, no)) && !(skipNo && sameNo(b.no, skipNo)));
  return bot(card('arrive', `<p>${esc(w.day)} <b>${esc(x.name)}</b>${no ? `에 서는 <em>${esc(no)}번</em>` : ''} 기준이에요.</p>${l.length ? kv([['첫차', l[0]], ['막차', l.at(-1)]].map(([k, b]) => [k, `${b.m >= 1440 ? '다음 날 ' : ''}${say(b.m)}쯤<br><small class="sub">${esc(b.no)}번 · ${esc(b.to)} 방향</small>`])) : `<p>${no ? '그 버스는 여기에 서지 않아요.' : '그날 서는 버스를 못 찾았어요.'}</p>`}<p class="cap mt">노선마다 조금씩 달라요.</p>${whenNote({ ...w, guess: '' })}`, { src: WHEN_SRC(w) }), A_SAY);
}
async function whenBoard(s, w) { // 그 시각 뒤에 오는 버스
  const no = busNo(s), x = await whenStop(s, w); if (!x) return null;
  const at = x.l.filter(b => b.m >= w.min && !(skipNo && sameNo(b.no, skipNo))), mine = at.filter(b => !no || sameNo(b.no, no)), l = onceEach((mine.length ? mine : at).map(b => ({ ...b, r: b.no, d: b.to }))).slice(0, 4);
  return bot(card('arrive', `<p><b>${esc(w.label)}부터 ${esc(x.name)}에 오는 버스예요.</b></p>${no && !mine.length ? `<p class="cap">${esc(no)}번은 그때부터 여기에 오지 않아요. 다른 버스예요.</p>` : ''}${l.length ? kv(l.map(b => [say(b.m), `<b>${esc(b.no)}번</b><br><small class="sub">${esc(b.to)} 방향</small>`])) : '<p>그날은 그 뒤로 오는 버스가 없어요.</p>'}${whenNote(w)}`, { src: WHEN_SRC(w) }), A_SAY);
}
