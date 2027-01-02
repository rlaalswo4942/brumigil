// 사투리와 긴 말 알아듣기, 한 번에 여러 가지 부탁 처리하기. LLM 없이 규칙으로만 해요.
// 사투리 표는 rag/dialect_ko_jeonbuk.json에서 고른 것에 활용형을 손으로 더했어요. 틀린 말을 찾으면 여기와 그 파일에 같이 더해 주세요.
const DIALECT = [
  [/(워디|어데|어디메)/g, '어디'], [/어디서랑/g, '어디서'], [/뻐[스쓰]/g, '버스'], [/[벵뱅]원/g, '병원'], [/핵교/g, '학교'], [/할매/g, '할머니'], [/할배/g, '할아버지'],
  [/([가-힣])\s?디(요)?(?=[\s,?.!]|$)/g, (m, a, y) => /[는은던헌한인]/.test(a) ? (a === '헌' ? '하는' : a) + '데' + (y || '') : m],
  [/(근디|그런디)/g, '그런데'], [/긍게/g, '그러니까'], [/([가-힣])당게(요)?/g, '$1다니까$2'], [/([가-힣])당가(요)?/g, (m, a) => { const c = a.charCodeAt(0) - 0xAC00; return (c % 28 === 4 ? String.fromCharCode(0xAC00 + c - 4) : a) + '나요'; }], [/([가-힣])는가(잉)?(?=[\s?]|$)/g, '$1나요'],
  [/허(는|고|면|지|게|니까|려고)/g, '하$1'], [/(^|\s)혀(요|야)?(?=[\s,?.!]|$)/g, '$1해$2'], [/(타야|가야|내려야|건너야|해야)\s?쓰(까|겄어|겄는데|겄네)(잉|요)?/g, '$1 해요'],
  [/가[ㄹ]?라(믄|면)/g, '가려면'], [/갈라(믄|면)|갈려면/g, '가려면'], [/갈라(고|는데)/g, '가려고 하는데'], [/탈라(믄|면)/g, '타려면'], [/내릴라(믄|면)/g, '내리려면'],
  [/(^|\s)인자(?=\s)/g, '$1이제'], [/거시기(가|는|를|로)?\s?/g, ''], [/([가-힣])잉(?=[\s,?.!]|$)/g, '$1'], [/(^|\s)마이\s/g, '$1많이 '], [/(^|\s)질(이|을|로|은|에)?(?=\s)/g, '$1길$2'],
  [/(징허게|겁나게?|허벌나게)\s?/g, '아주 '], [/(언능|싸게싸게)/g, '빨리'], [/([오가되])는?\s?겨(?=[\s?]|$)/g, '$1는 거예요'], [/(뭐시|머시)/g, '뭐'], [/막혔?어라우?/g, '막혀요'], [/막히(남|냐)/g, '막혀'], [/([가-힣])라우(?=[\s?]|$)/g, '$1요']];
const HOURS = ['한', '두', '세', '네', '다섯', '여섯', '일곱', '여덟', '아홉', '열', '열한', '열두'];
DIALECT.push([/(열두|열한|열|한|두|세|네|다섯|여섯|일곱|여덟|아홉)\s?시(?=\s?(까지|반|에|쯤|\d))/g, (m, h) => HOURS.indexOf(h) + 1 + '시']);
DIALECT.push([/마지막 ?(버스|차(?=[\s,?.!가는를은야]|$))/g, '막차'], [/(^|\s)첫 ?버스/g, '$1첫차']);
const plain = q => DIALECT.reduce((s, [a, b]) => s.replace(a, b), q.normalize('NFC')).replace(/\s+/g, ' ').trim();

// 부탁 하나에서 필요한 조회를 골라요
const NEED = { road: /막혀|막히|막힐|정체|밀려|밀리/, detour: /우회|돌아가|차로 가|운전/, bus: /버스|몇 번|뭐 타|어디서 타|타야|타면|언제 와/, low: /저상|휠체어|유모차|보조기|보행기|지팡이/, cross: /건너|횡단보도|신호등/ };
const hasLow = no => D.lowfloor.some(x => x[0] === String(no).split('-')[0] && +x[3] > 0);
async function tripOf(q) {
  const p = q.split('에서'), from = p.length > 1 && !noHome(p[0]) ? placeOf(p[0].split(/[,.]\s*/).at(-1)) : null, rest = from ? p.slice(1).join(' ') : q, B = findPlace(rest);
  const b = placeOf(clean(rest)) || (B && !B.transfer ? placeCentral(B.n, B.name) : null), a = from || (b && await basePlace());
  return b && a && a.name !== b.name ? [a, b] : null;
}
async function manyAnswer(q) {
  if (!D || intent(q) === 'report') return null;
  const t = AG.parseArrive(q), need = Object.keys(NEED).filter(k => NEED[k].test(q)), ab = need.length >= 2 && !AG.parseWhen(q) && (t || !askSite(q)) ? await tripOf(t ? t.rest : q) : null;
  if (ab) return (t ? await agAsk(t) : '') + await tripCard2(...ab, need, q);
  if (t) return null;
  // "공사는 얼마나 됐고 나무는 어디로 갔어?"처럼 다른 이야기 둘
  const parts = q.replace(/([됐했갔왔었았마있되하시])고(?=\s)/g, '$1,').split(/(?:\?|,|그리고)\s*/).map(x => x.trim()).filter(x => x.length > 3); if (parts.length < 2) return null;
  const seen = new Set(), out = [];
  for (const x of parts.slice(0, 3)) { const a = askSite(x) || (['none', 'clarify', 'again', 'report'].includes(intent(x)) ? null : (await whenAnswer(x)) || (await askAgent(x)) || await baseReply(x)), k = /data-type="(\w+)"/.exec(a || '')?.[1]; if (k && !['none', 'clarify'].includes(k) && !seen.has(k)) { seen.add(k); out.push(a); } }
  return out.length > 1 ? out.join('') : null;
}
AC.many = ['sparkles', '한 번에 알아봤어요', 'y'];
async function tripCard2(A, B, need, q) {
  const r = hereTrip(A, await lookTrip(A, B)), car = need.includes('detour') && !need.includes('bus') && !need.includes('low'), ad = AG.roadAdvice(r.secs, true), rows = [], used = ['시간표'];
  const nearA = (A.mine || A.here) && !r.city, atN = A.here ? baseN() : S.stop;
  if (need.includes('low') && nearA) await lookArrivals(atN);
  const link = askTrip({ from: A.mine ? '' : A.name, to: B.name, as: car ? 'car' : 'bus', busy: 0, res: r, err: '' });
  if (!car && !need.includes('low')) rows.push(['타는 버스', (b => b ? `${r.tomorrow ? '오늘은 끝나서 내일 첫차예요.<br>' : ''}<b>${esc(nameOf(b.id))}</b>에서 <em>${esc(b.no)}번</em>${b.no2 ? `, ${esc(nameOf(b.via))}에서 <em>${esc(b.no2)}번</em>으로 갈아타기` : ''}<br>${say(b.at)}쯤 오고 ${say(b.get)}쯤 도착${est('time')}` : '')(r.bus || (r.city && r.opts[r.sel])) || esc(talk('nobus'))]);
  if (need.includes('low')) {
    const nos = new Set(r.city ? r.opts.map(o => o.no) : A.ids.flatMap(id => AG.direct(D, id, B.ids).map(w => w.r.no))), live = nearA ? roadside(atN).flatMap(id => (LV[id]?.list || []).filter(x => x.low && nos.has(x.no)).map(x => [x.no, Math.round((x.sec - (Date.now() - LV[id].t) / 1000) / 60)])).filter(x => x[1] >= 0).sort((a, b) => a[1] - b[1])[0] : null, l = [...nos].filter(hasLow).slice(0, 4);
    rows.push(['저상버스', live ? `<b>${esc(A.name)}</b>에서 <em>${esc(live[0])}번</em><br>${live[1] < 1 ? '곧 도착해요' : live[1] + '분 뒤 와요'} (실시간)` : l.length ? `${esc(l.join('·'))}번에 저상버스가 있어요<br><small class="sub">지금 오는 차가 저상인지는 확인 안 됨</small>` : '이 길에는 저상버스 노선을 못 찾았어요']); used.push('저상버스 현황');
  }
  if (need.includes('road') || need.includes('detour')) { rows.push(['돌아가는 길', ad.sec ? `${esc(ad.sec.roads.slice(0, 2).join(' · ') || '')} (후보)` : '지금은 필요 없어 보여요']); if (!need.includes('detour')) rows.pop(); used.push('실시간 버스 속도'); }
  if (need.includes('cross')) { const x = A.city == null && crossNear(A.m); rows.push(['건너는 길', x ? `가까운 횡단보도 ${far(x.m)}${x.signal ? ' · 신호등 있음' : ''}` : '가까운 횡단보도 자료가 없어요']); used.push('횡단보도'); }
  const road = need.includes('road') || need.includes('detour');
  return bot(card('many', `<p class="cap">${esc(A.name)} → ${esc(B.name)}</p>${road ? `<p><b>${esc(AG.roadAdvice(r.secs, false).text)}.</b></p>${r.onRoad ? secStrip(r.secs) : ''}` : ''}${kv(rows)}`, { src: `${used.join(' · ')} 자료를 함께 봤어요` }), `<a href="#map" ${link}>${ico('map', 's')}지도로 보기</a>${/할머니|할아버지|엄마|아빠|어머니|아버지|가족|보내/.test(q) ? A_SHARE(nearN(A.m), 'family') : ''}${A_SAY}`);
}
// "시청 앞에서 타던 버스 이제 어디서 타?" → 그 정류장이 어디로 바뀌는지
function movedAnswer(q) {
  if (!/타던|탔던|원래 타|늘 타/.test(q) || !/어디|이제|어떻게|바뀌/.test(q)) return null;
  const p = findPlace(q); if ((!p || p.transfer) && baseCity()) return reply('내 정류장 어디로 바뀌어?'); // 기린대로 밖이면 바뀌는 정류장이 아니에요
  const n = p && !p.transfer ? p.n : baseN(), c = stopBy(n), x = D && crossNear(c.axis);
  return bot(card('change', `<p><b>${esc(p?.name || shortNear(c.near).split(' · ')[0])}</b>에서 타던 버스는 개통하면 <em>길 가운데 ${n}번</em>에서 타요.</p><p>지금은 타던 곳에서 그대로 타면 돼요.</p>`, { src: '정류장 번호는 실시계획 위치도로 본 추정', more: grp('개통하면', [['언제부터', '2027년 2월 임시 개통 목표'], ...(x ? [['건너는 길', `가까운 횡단보도 ${far(x.m)}${x.signal ? ' · 신호등 있음' : ''}`]] : [])]) }), A_MAP(`#stop-${n}`, '정류장 보기') + A_SHARE(n, 'family') + A_SAY);
}
const nearN = m => CENTRAL.reduce((a, c) => Math.abs(c.axis - m) < Math.abs(a.axis - m) ? c : a).n;
const byRule = async q => { if (/타던|탔던|원래 타|늘 타|횡단보도/.test(q) && !findPlace(q) && (askSite(q) || movedAnswer(q))) await findHere(); return await lineAnswer(q) || await rideAnswer(q) || await nearAnswer(q) || movedAnswer(q) || await manyAnswer(q) || await whenAnswer(q) || (AG.parseArrive(q) ? null : askSite(q)) || await askAgent(q); };
// 물어본 말 → 답. 말을 바꿔 이해했으면 어떻게 알아들었는지 보여 줘요
let GEM_ON = false; fetch('/api/understand').then(r => r.ok ? r.json() : {}).then(j => { GEM_ON = !!j.on; }).catch(() => {});
// 인사, 사과, 자기소개 같은 가벼운 말은 chitchat.js에서 답해요
let turn = Promise.resolve();
const answer = raw => { // 위급한 말과 인사는 바로, 나머지는 한 번에 하나씩 답해요 (기준 정류장이 섞이지 않게)
  if (!chatFind(raw)?.[3]?.then) { const hi = smallTalk(raw); if (hi) return Promise.resolve(lastAnswer = hi); }
  const p = turn.then(() => answerOne(raw)).finally(() => { HERE = null; hereAsked = false; skipNo = ''; }); turn = p.catch(() => {}); return p;
};
const BY_MINE = /(^|[\s,.!])((내|우리|등록한) ?정류장|(우리|저희) ?집|집 ?(앞|근처))/, FROM_HERE = /^(지금 ?)?(여기|이 ?근처|현재 ?위치|내 ?위치|지금 ?있는 ?(곳|데))(에서|서)\s*/;
async function answerOne(raw) {
  HERE = null; hereWhy = ''; hereAsked = favOwn() && BY_MINE.test(raw) && !HOME_Q.test(raw); const skip = hereAsked, done = out => skip ? out : hereNote(raw, out); // '내 정류장'을 콕 집어 물으면 등록한 곳으로 답해요
  const c = chatFind(raw); if (c) { await findHere(); await hereLive(); return lastAnswer = done(smallTalk(raw)); }
  if (/(^|[\s,.!])(여기|이 ?근처|현재 ?위치|내 ?위치)(에서|서)/.test(raw)) { await findHere(); if (!HERE && GO_Q.test(raw)) return lastAnswer = needHere(raw); } // "브루미야, 여기에서 전북대 가는 버스". 계신 곳을 모르는데 등록한 곳에서 출발하는 길을 알려 주면 틀려요
  const cut = intent(plain(raw)) === 'report' ? null : AG.notThis(plain(raw)); // "병무청 말고 시청"은 시청으로 들어요. 제보는 적은 말을 그대로 남겨요
  if (cut) skipNo = busNo(cut.not + ' ');
  if (cut && !cut.q) return lastAnswer = bot(card('clarify', '<p><b>그럼 어디로 가실까요?</b></p><p class="cap">"한옥마을 가는 버스"처럼 가실 곳을 말씀해 주세요.</p>'), A_SAY);
  let q = (cut ? cut.q : plain(raw)).replace(FROM_HERE, ''), a = await byRule(q), by = '';
  if (GEM_ON && !a && ['none', 'clarify'].includes(intent(q))) { // 규칙으로 모르겠을 때만 제미나이에게 말을 풀어 달라고 해요. 답은 여전히 우리 자료로
    const g = await fetch('/api/understand', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ q: raw }) }).then(r => r.json()).catch(() => ({}));
    if (g.q && plain(g.q) !== q) { q = plain(g.q); a = await byRule(q); by = ' (제미나이가 풀었어요)'; }
  }
  let out = done(a || await baseReply(q)); lastAnswer = out;
  const sorry = sorryLine(q, out); if (sorry) out = sayFirst(sorry, out);
  return q === raw.replace(/\s+/g, ' ').trim().replace(FROM_HERE, '') ? out : out.replace(/<div class="bb">/, m => `${m}<p class="cap heard">"${esc(q)}"라고 알아들었어요${by}</p>`);
}
