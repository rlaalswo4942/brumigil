// "30분 뒤에 시청 갈 거야" → 갈 수 있는 길을 보여 주고, 고른 버스를 5분 전, 2분 전, 내리기 바로 전에 알려 줘요
// 언제 알릴지는 ride.js가 정해요. 앱에서는 폰의 서비스가, 브라우저에서는 이 화면이 그 판단을 몇 초마다 불러요
const PHONE = window.BrumiNative?.rideStart ? window.BrumiNative : null;
AC.ride = ['bell-ringing', '승차 알림', 'y'];

// ---------- 말 알아듣기 ----------
const DIGIT = '일이삼사오육칠팔구', sino = s => { if (/^\d/.test(s)) return +s; const [a, b] = s.includes('십') ? s.split('십') : [null, s]; return (a == null ? 0 : a ? (DIGIT.indexOf(a) + 1) * 10 : 10) + (b ? DIGIT.indexOf(b) + 1 : 0); };
const HOUR = '(\\d{1,2}|한|두|세|네|다섯|여섯|반) ?시간 ?(반)?', MINUTE = '(\\d{1,3}|[일이삼사오육칠팔구]?십[일이삼사오육칠팔구]?|[일이삼사오육칠팔구]) ?분', LATER = new RegExp(`(?:${HOUR}(?: ?${MINUTE})?|${MINUTE}) ?(?:정도|쯤)? ?(?:뒤|후|이따|있다)(?:가|에)?`);
const GOING = /갈|가려|가야|가고|가자|가는|간다|가요|출발|나갈|나가|나서/, NOW_GO = /(^|\s)(지금|바로|이제) (.*)(갈 ?거|갈 ?게|갈 ?건데|출발할|출발해)/;
// 몇 분 뒤에 어디로: { n, rest }. 그런 말이 아니면 null
function laterAsk(q) {
  if (!GOING.test(q) || /타던|내일|모레|요금|얼마|무료|갈아타|환승|저상|휠체어|유모차|막차|첫차|배차|공사|통제|백 ?[일이삼사오육칠팔구십]* ?분/.test(q) || ROAD_Q.test(q)) return null; // 다른 것을 묻는 말은 원래 답으로
  const m = LATER.exec(q); if (m && m[4]) m[3] = m[4]; if (m) return { n: (m[1] ? m[1] === '반' ? 30 : (+m[1] || HOURS.indexOf(m[1]) + 1) * 60 : 0) + (m[2] ? 30 : 0) + (m[3] ? sino(m[3]) : 0), rest: q.replace(m[0], ' ').replace(/(^|\s)이따가?(?=\s)/, ' ').replace(/\s+/g, ' ').trim() };
  return NOW_GO.test(q) ? { n: 0, rest: q.replace(/(^|\s)(지금|바로|이제)(?=\s)/g, ' ').trim() } : null;
}
const goalOf = s => s.replace(/^(나는|내가|나|저는|제가|저)\s/, '').replace(/\s*(까지|으로|로|에)?\s*(버스|갈|가려|가야|가고|가자|가는|간다|가요|출발|나갈|나가|나서).*$/, '').trim();
const RIDE_OFF = /^(?!.*(지 ?마|말고|방법|어떻게|하면|되면|꺼[졌지진져]|됐|되었|언제|왜)).*(안내|알림|알람)(을|를|은)? ?((좀|다|모두|전부) |그만 ?)*(꺼|끄|끌|취소|그만|종료|중지|해제)/, rideNow = () => { const r = BrumiRide.get(); return r?.P ? r : null; };

const ANYWHERE = /^(병원|시장|학교|회사|은행|마트|약속|거기|밖|밥|여행|일)(에|을|를)?$/; // 어느 곳인지 정해지지 않은 말
const ridePicks = []; // 답에 보여 준 길들. 단추를 누르면 여기서 꺼내요
async function rideAnswer(q) {
  if (RIDE_OFF.test(q)) { // "출근 알림 꺼 줘"는 출근 알림만, "알림 다 꺼 줘"는 둘 다, 그냥 "알림 꺼 줘"는 지금 울리는 승차 알림부터 꺼요
    const work = /출근|퇴근|평일|아침/.test(q), all = /(^|\s)(다|모두|전부)\s/.test(q), ride = !!rideNow() && (!work || all), ag = !!S.agent && (work || all || !rideNow());
    if (ride) rideStop(); if (ag) agStop();
    const left = ride && !ag && S.agent ? '<p class="cap">출근 알림은 켜져 있어요. 끄시려면 "출근 알림 꺼 줘"라고 말씀해 주세요.</p>' : !ride && ag && rideNow() ? '<p class="cap">지금 타실 버스의 알림은 켜져 있어요.</p>' : '';
    return bot(card(ride ? 'ride' : 'alert', `<p><b>${ride && ag ? '승차 알림과 출근 알림을 모두 껐어요' : ride ? '안내와 알림을 껐어요' : ag ? '출근 알림을 껐어요' : work ? '출근 알림은 켜져 있지 않아요' : '지금 켜 둔 알림이 없어요'}.</b></p>${left}`), ag ? `<button data-act="agset">${ico('settings', 's')}다시 정하기</button>` : A_SAY);
  }
  const t = D && !AG.parseArrive(q) && laterAsk(q); if (!t) return null;
  if (t.n > 180) return bot(card('ride', '<p><b>세 시간 안에 떠나실 때만 알려 드릴 수 있어요.</b></p><p class="cap">떠나기 전에 다시 말씀해 주세요.</p>'), A_SAY);
  if (!CITY) await cityWait(6000); if (!CITY) return bot(card('ride', '<p><b>버스 정보를 못 받았어요.</b></p><p class="cap">인터넷을 확인하고 다시 말씀해 주세요.</p>'), A_SAY);
  const p = t.rest.split('에서'), said = p.length > 1 ? p[0].trim() : '', rest = p.at(-1), home = /(^|\s)((우리|저희|내) ?)?집$/.test(goalOf(rest)) || HOME_Q.test(rest);
  if (home && !favOwn()) return homeAnswer('우리 집 가는 버스');
  const hit = home ? null : BrumiGo.placeIn(CITY, rest), B = home ? myPlace() : placeOf(goalOf(rest)) || (hit && placeOf(hit.name));
  if (!B || ANYWHERE.test(goalOf(rest))) return !/갈 ?(거|게|래|건)|가려고|출발할/.test(rest) ? null : bot(card('ride', '<p><b>어디로 가실지 못 알아들었어요.</b></p><p class="cap">"30분 뒤에 시청 갈 거야"처럼 정류장이나 동네 이름을 넣어 다시 말씀해 주세요.</p>'), A_SAY);
  const A = said && !/(여기|현재 ?위치|내 ?위치)$/.test(said) ? noHome(said) ? null : placeOf(said) : await basePlace(); if (!A) return needHere(q);
  if (A.mine && !said && (home || !favOwn())) return needHere(q); // 계신 곳을 모르는데 엉뚱한 정류장의 버스를 알려 드리면 안 돼요
  if (A.name === B.name || farM(A.lat, A.lng, B.lat, B.lng) < 300) return bot(card('ride', `<p><b>${esc(B.name)}</b>까지는 가까워서 버스를 안 타도 돼요.</p>`), A_SAY);
  const l = ridePlans(A, B, new Date(Date.now() + t.n * 60000)), when = t.n ? `${t.n >= 60 ? `${Math.floor(t.n / 60)}시간${t.n % 60 ? ` ${t.n % 60}분` : ''}` : `${t.n}분`} 뒤 ${BrumiRide.hm(Date.now() + t.n * 60000)}` : '지금';
  const near = l.filter(P => P.legs[0].ats[0] - P.from <= 120 * 60000); // 밤처럼 몇 시간 뒤에 오는 버스는 알림으로 권하지 않아요
  if (l.length && !near.length) return bot(card('ride', `<p><b>그때부터 두 시간 안에 오는 버스가 없어요.</b></p><p class="cap">가장 빠른 버스는 ${esc(l[0].legs[0].name)}에서 ${esc(BrumiRide.hm(l[0].legs[0].ats[0]))}쯤 타는 ${esc(l[0].legs[0].no)}번이에요. 떠나기 전에 다시 말씀해 주세요.</p>`), A_SAY);
  if (!l.length) return bot(card('ride', `<p><b>그때는 ${esc(B.name)}까지 가는 버스가 없어요.</b></p><p class="cap">오늘 버스가 끝났거나, 한 번 갈아타서도 갈 수 없는 곳이에요.</p>`), A_SAY);
  const k = ridePicks.push(near) - 1;
  return bot(card('ride', `<p class="cap">${esc(A.name)} → ${esc(B.name)}</p><p><b>${when}에 나서면 이렇게 가요.</b> 탈 버스를 고르면 알려 드려요.</p>
    <div class="opts">${near.map((P, i) => { const [a, b] = P.legs; return `<button type="button" class="rr" data-act="ridepick" data-k="${k}" data-i="${i}" aria-label="${esc(`${a.no}번, ${a.name}에서 ${BrumiRide.hm(a.ats[0])}에 타고 ${BrumiRide.hm(P.get)}에 도착${b ? `, ${b.name}에서 ${b.no}번으로 갈아타기` : ''}. 이 버스로 알림 받기`)}">${ride(a.no, a.name, `${hsAt(a.ats[0])} 타고 ${hsAt(P.get)} 도착${b ? `<br>${esc(b.name)}에서 ${esc(b.no)}번으로 갈아타요` : ''}${a.walk ? ` · 걸어서 ${a.walk}분` : ''}`)}${i ? '' : '<span class="tag y">추천</span>'}${ico('bell', 's')}</button>`; }).join('')}</div>`, { src: '전주시 시간표로 계산한 추정. 알림은 실시간을 보고 맞춰요' }), A_SAY);
}
const hsAt = t => { const d = new Date(t); return hs(d.getHours() * 60 + d.getMinutes()); };

// ---------- 고른 길 → 알림 계획 (글과 숫자만 담아서 폰의 서비스에도 그대로 넘겨요) ----------
function ridePlans(A, B, date) {
  const f = BrumiGo.find(CITY, cityEnds(A, A.walk ?? (A.mine ? AG.rules.walkMin : 2)), cityEnds(B), date); if (f.tomorrow) return [];
  const day = new Date(date); day.setHours(0, 0, 0, 0); const ms = m => +day + Math.round(m * 60000);
  return [...f.list, ...f.more].map(x => ({ to: B.name, from: +date, get: ms(x.get), last: x.last || 0, until: ms(x.get) + 120 * 60000, legs: x.legs.map(g => {
    const same = BrumiGo.rides(CITY, g.on, [{ id: g.off, walk: 0 }], date).filter(o => o.r.no === g.r.no), one = same.length ? same : [g], base = g.r.s[g.i * 2 + 1]; // 번호가 같고 타는 곳과 내리는 곳을 모두 지나면 어느 차를 타도 돼요
    const ats = [...new Set(one.flatMap(o => o.r.deps.map(d => ms(d + o.r.s[o.i * 2 + 1]))))].filter(t => t >= ms(g.at) - 60000).sort((a, b) => a - b).slice(0, 12);
    const at = Array.from({ length: g.j - g.i + 1 }, (_, k) => g.i + k);
    return { no: g.r.no, name: cityShort(g.on), on: g.on, off: g.off, walk: g.walk || 0, rids: one.map(o => o.r.id), lead: Math.min(...one.map(o => o.r.s[o.i * 2 + 1])), ats, stops: at.map(k => [cityShort(g.r.s[k * 2]), ...CITY.stops[g.r.s[k * 2]].slice(1, 3)]), mins: at.map(k => +(g.r.s[k * 2 + 1] - base).toFixed(1)) };
  }) }));
}

// ---------- 켜기와 끄기 ----------
let rideTimer = 0, rideGeo = 0, rideAt = null;
function rideStart(P) {
  BrumiRide.start(P); if (PHONE) PHONE.rideStart(); else { try { if (window.Notification?.permission === 'default') Notification.requestPermission().catch(() => {}); } catch {} rideLoop(); }
}
function rideStop() { BrumiRide.stop(); if (PHONE) PHONE.rideStop(); rideRest(); ridePaint(); }
function rideRest() { clearInterval(rideTimer); rideTimer = 0; if (rideGeo) navigator.geolocation.clearWatch(rideGeo); rideGeo = 0; rideAt = null; }
// 브라우저: 이 화면이 켜져 있는 동안만 돌아요
function rideLoop() { rideRest(); rideTimer = setInterval(rideTick, 5000); rideTick(); }
function rideTick() {
  const o = BrumiRide.tick(rideAt); o.say.forEach(rideSay); if (o.end) { rideRest(); return ridePaint(); }
  if (o.gps !== 'off' && !rideGeo && navigator.geolocation) rideGeo = navigator.geolocation.watchPosition(p => { rideAt = { lat: p.coords.latitude, lng: p.coords.longitude, acc: p.coords.accuracy, v: p.coords.speed || 0, t: p.timestamp }; }, () => {}, { enableHighAccuracy: true, maximumAge: 5000 });
  ridePaint();
}
function rideSay(m) {
  toast(m.t); try { navigator.vibrate?.([300, 150, 300]); } catch {}
  if (S.sound && 'speechSynthesis' in window) { const u = new SpeechSynthesisUtterance(`${m.t}. ${m.b}`); u.lang = 'ko-KR'; setVoice(u); speechSynthesis.speak(u); }
  try { if (window.Notification?.permission === 'granted') new Notification(m.t, { body: m.b, icon: 'brumi-front.webp' }); } catch {} // 휴대폰 브라우저는 여기서 막혀요. 화면 안내와 진동만 나가요
}

// ---------- 화면 ----------
const RIDE_END = { arrive: '도착해서 안내를 껐어요', late: '시간이 많이 지나서 안내를 껐어요', nobus: '더 오는 버스가 없어 안내를 껐어요' };
function rideCard() {
  const r = BrumiRide.get(); if (!r) return '';
  if (r.done) return Date.now() - r.done > 600000 ? '' : `<section class="card ridec"><div class="row"><span class="aic g">${ico('circle-check', 's')}</span><b class="sub grow">${esc(r.to)}</b></div><p class="big mt">${RIDE_END[r.why] || RIDE_END.late}</p></section>`;
  const g = r.P.legs[r.s.leg], nx = r.P.legs[r.s.leg + 1];
  return `<section class="card ridec" aria-label="승차 알림"><div class="row"><span class="aic y">${ico('bell-ringing', 's')}</span><b class="sub grow">${esc(r.P.to)} 가는 길 안내 중</b></div>
    <p class="big mt">${esc(r.line || `${g.no}번을 기다려요`)}</p><p class="sub">${esc(g.name)}에서 ${esc(g.no)}번을 타고 ${esc(g.stops.at(-1)[0])}에서 내려요${nx ? `<br>그다음 ${esc(nx.name)}에서 ${esc(nx.no)}번` : ''}</p>
    <p class="cap mt">5분 전, 2분 전, 내리기 바로 전에 알려 드려요${PHONE ? '' : '. 브라우저에서는 이 화면을 켜 두셔야 해요'}</p>
    <button class="btn s mt" data-act="rideoff">안내 끄기</button></section>`;
}
let rideWas = '';
function ridePaint() {
  const now = rideCard(); if (now === rideWas) return; const had = document.querySelector('main .ridec'), home = ['', '#home', '#alerts'].includes(location.hash); rideWas = now;
  if (had && now) had.outerHTML = tie(now); else if (home) render(true); // 켜지거나 꺼질 때만 화면을 다시 그려요
}
document.addEventListener('click', e => {
  const t = e.target.closest('[data-act=ridepick],[data-act=rideoff]'); if (!t) return;
  if (t.dataset.act === 'rideoff') { rideStop(); return toast('안내와 알림을 껐어요'); }
  const P = ridePicks[t.dataset.k]?.[t.dataset.i]; if (!P) return; if (Date.now() > P.legs[0].ats[0]) return toast('이 버스는 지나갔어요. 다시 물어봐 주세요');
  rideStart(P); ridePaint(); const a = P.legs[0];
  chat.push(restyleHtml(bot(card('ride', `<p><b>${esc(a.no)}번 알림을 켰어요.</b></p>${kv([['타는 곳', `${esc(a.name)}<br><small class="sub">${esc(BrumiRide.hm(a.ats[0]))}쯤 (시간표 추정)</small>`], ['알림', '오기 5분 전과 2분 전, 내리기 바로 전']])}${PHONE ? '' : '<p class="cap mt">브라우저에서는 이 화면을 켜 두셔야 알려 드려요.</p>'}`, { more: grp('끄는 법', [['저절로', '도착하면 꺼져요'], ...(PHONE ? [['직접', '폰의 알림 창에서도 꺼요']] : [])]), tips: PHONE ? ['화면을 꺼도 알려 드려요.'] : [] }), `<a href="#alerts">${ico('bell', 's')}안내 보기</a><button data-act="rideoff" class="y">${ico('x', 's')}안내 끄기</button>`)));
  if (location.hash === '#ask') render(true);
});
// 폰이 알려 주는 것: 알림을 못 켰거나(mute) 위치를 못 볼 때(noplace)
addEventListener('brumiride', e => {
  if (e.detail === 'mute') { rideStop(); sheet('알림이 꺼져 있어요', '<p>폰 설정에서 전주버스ON의 <b>알림</b>을 켜 주세요. 켜신 뒤에 버스를 다시 골라 주시면 돼요.</p><button class="btn p mt" data-act="closesheet">알겠어요</button>'); }
  if (e.detail === 'noplace') toast('위치를 볼 수 없어서 내릴 때는 시간으로 셈해 알려 드려요');
});
addEventListener('storage', e => { if (e.key === BrumiRide.KEY) ridePaint(); }); setInterval(ridePaint, 5000);
if (PHONE?.rideOff?.()) rideStop(); // 알림 창에서 껐는데 계획이 미처 못 지워졌으면 지금 지워요
if (rideNow()) { if (PHONE) PHONE.rideStart(); else rideLoop(); } // 앱을 다시 열었을 때 이어서
