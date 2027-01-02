// 챗봇의 기준 정류장: 등록한 내 정류장이 아니라, 지금 계신 곳에서 가장 가까운 정류장이에요
// 정류장이 필요한 질문에서만 위치를 물어요. 위치는 이 기기에서 계산에만 쓰고, 저장하거나 보내지 않아요 (실시간 버스를 받을 때 정류장 번호만 보내요)
// 위치를 못 받으면 그렇다고 말하고 내 정류장으로 답해요. "내 정류장"이라고 콕 집어 물으면 등록한 곳으로 답해요
let HERE = null, hereWhy = '', hereAsked = false, hereLate = 0; // 답 하나를 만드는 동안만 써요. 홈과 지도 화면은 이 값을 보지 않아요
const HERE_ROUGH = 500; // 위치 오차가 이보다 크면 가장 가까운 곳을 믿을 수 없어요 (m)
const hereWalk = m => Math.max(1, Math.ceil(m * 1.3 / 50)); // 어르신 걸음 1분 50m
const spotNow = () => new Promise(ok => {
  if (!navigator.geolocation) return ok({ why: 'off' });
  setTimeout(() => ok({ why: 'late' }), 25000); // 허락 창을 그냥 두어도 답은 나와야 해요
  const get = (fine, no) => navigator.geolocation.getCurrentPosition(p => ok(p.coords), e => e.code === 1 ? ok({ why: 'off' }) : no(), { enableHighAccuracy: fine, timeout: fine ? 5000 : 4000, maximumAge: 60000 });
  get(true, () => get(false, () => ok({ why: 'late' }))); // 건물 안이라 정확한 위치를 못 받으면 대략의 위치로 한 번 더
});
// 좌표 → 기준 정류장. n은 중앙정류장 번호(기린대로), city는 기린대로 밖 정류장. 2km 안에 없으면 null
function hereFrom({ latitude: lat, longitude: lng, accuracy = 0 }) {
  const b = nearestStop(lat, lng), c = CITY && BrumiGo.close(CITY, lat, lng, 1)[0]; if (!b && !c) return null;
  const s = c && CITY.stops[c.id], on = !c || (b && b.m <= c.m + 60 && (b.m <= c.m + 5 || D.stops[b.id][0] === s[0])), m = on ? b.m : c.m; if (m > NEAR_MAX) return null;
  const mate = on ? null : BrumiGo.mates(CITY, c.id).sort((x, y) => farM(s[1], s[2], CITY.stops[x][1], CITY.stops[x][2]) - farM(s[1], s[2], CITY.stops[y][1], CITY.stops[y][2]))[0];
  return { lat, lng, m, walk: hereWalk(m), off: accuracy, name: on ? nameOf(b.id) : cityShort(c.id), n: on || (b && b.m <= NEAR_MAX && citySkip.has(c.id)) ? b.n : null, city: on ? null : { n: s[0], lat: s[1], lng: s[2] }, ids: on ? [] : [c.id, mate].filter(i => i != null) }; // ids: 길 건너편까지. 위치로는 길 어느 쪽인지 모르니 둘 다 봐요
}
async function findHere() {
  if (hereAsked || !D) return; hereAsked = true;
  if (Date.now() - hereLate < 60000) { hereWhy = 'late'; return; } // 방금 못 찾았으면 질문마다 또 기다리지 않아요
  const st = $('#ask-status'); if (st) st.textContent = '지금 계신 곳을 확인하고 있어요';
  const [p] = await Promise.all([spotNow(), cityWait(6000)]); if (st) st.textContent = '';
  if (p.why) { hereWhy = p.why; if (p.why === 'late') hereLate = Date.now(); return; }
  if (p.accuracy > HERE_ROUGH) { hereWhy = 'rough'; return; }
  HERE = hereFrom(p); if (!HERE) hereWhy = 'far';
}
const baseN = () => HERE?.n ?? S.stop, baseCity = () => HERE ? HERE.city : cityMine();
const herePlace = () => ({ ...(HERE.city ? cityPlace(HERE.ids[0]) : placeCentral(HERE.n, HERE.name)), here: true, walk: HERE.walk });
const basePlace = async () => { await findHere(); return HERE ? herePlace() : myPlace(); };
// 걸어가는 동안 지나갈 버스는 빼요. 정류장에 거의 다 왔으면 그대로, 탈 수 있는 버스가 없으면 전부 보여 줘요
const hereCan = l => { if (!HERE) return l; const c = l.filter(x => x.m >= (HERE.m < 40 ? 0 : HERE.walk)); return c.length ? c : l; };
// 가는 길: 가장 가까운 정류장에서 타는 버스를 먼저 골라요. 15분 넘게 늦어지면 옆 정류장이 나아요
const hereTrip = (A, r) => { const i = A.here && !r.when?.edge ? r.opts.findIndex(o => !o.near && o.get <= r.opts[0].get + 15) : 0; return i > 0 ? optPick(r, i) : r; };
// 버스 시각을 묻는 말이면 그 정류장의 실시간도 먼저 받아요. 5초 안에 못 받으면 시간표로 답해요
async function hereLive() {
  if (!HERE) return;
  const get = HERE.city ? Promise.all(HERE.ids.map(i => BrumiLive.ask(i, '').then(d => { cityLv[i] = d; }).catch(() => {}))) : lookArrivals(HERE.n);
  await Promise.race([get, new Promise(r => setTimeout(r, 5000))]);
}
// 카드로 답하기 전에: 이 답이 기준 정류장을 쓰는지
function usesBase(q) {
  const t = intent(q), p = findPlace(q);
  return t === 'arrive' || t === 'dest' ? !p || (t === 'dest' && !p.transfer) : t === 'report' ? !/내가 말한|어떻게 됐/.test(q) && !guess(q).found : t === 'access' ? !/엘리베이터|계단|경사로|지팡이|화장실|더울/.test(q) : t === 'change' || t === 'family';
}
async function baseReply(q) { if (usesBase(q)) { await findHere(); if (intent(q) === 'arrive') await hereLive(); } return reply(q); }
const NEAR_FILL = /에서|어디(에|서|로|야|예요|에요|죠|지|인지|인가요?|일까요?|냐)?|(알려|찾아|가르쳐|보여|말해) ?(줘요?|주세요|줄래요?|봐요?)?|있(는|어요?|나요?|니|을까요?|지)|뭐(야|예요|가)?|몇 ?(군데|개)|타(요|야|면|지|나요|는)?( ?(해요?|돼요?|되나요?|되죠|하나요?|하죠|하지))?|탈까요?|탈 ?수|가야|가면|지금|현재|여기|이곳|위치|계신|제일|가장|(내|제|나|우리)(?! ?(정류장|집))|가까운|가까이|근처|주변|버스|정류장|정거장/g;
const nearLeft = s => s.replace(NEAR_FILL, '').replace(/^[이가은는을를의좀데곳요야지에도로해줘\s?!.,~]*$/, '');
// 가까운 정류장을 묻는 말인지: null이면 아니에요, ''이면 지금 계신 곳, 글이면 그 장소에서 가까운 정류장. 공사나 횡단보도처럼 다른 이야기가 섞이면 아니에요. 웹(web/lib/chat.js)도 같은 말을 써요
function nearAsk(q) {
  const m = /^(.*?)(에서|의|에)? ?(제일 ?|가장 ?)?(가까운|가까이|근처|주변)/.exec(q);
  if (!m) return /어디/.test(q) && /타|탈/.test(q) && !nearLeft(q) ? '' : null;
  return !/정류장|정거장/.test(q) || nearLeft(q.slice(m[1].length)) ? null : nearLeft(m[1]) ? m[1].trim() : '';
}
// "가까운 정류장 어디야?", "지금 어디서 타요?" → 가까운 순서로 세 곳
AC.near = ['current-location', '가까운 정류장', 'g'];
const hereAgain = q => hereWhy === 'far' ? '' : ` <button type="button" class="chip" data-act="hereagain" data-q="${esc(q)}">${hereWhy === 'off' ? '위치 켜고 다시 묻기' : '위치 다시 찾기'}</button>`;
// 지금 계신 곳을 모르면 답할 수 없는 말: 까닭과 다시 찾는 단추를 보여 줘요
const needHere = q => bot(card('near', `<p><b>지금 계신 곳을 알아야 찾을 수 있어요.</b></p><p class="cap">${HERE_NO[hereWhy] || HERE_NO.late} 못 찾았어요.${hereAgain(q)}</p>`, { tips: ['"시청에서 전북대 가는 버스"처럼 출발할 곳을 말씀하셔도 돼요.'] }), A_MAP('#map', '지도에서 찾기') + A_SAY);
async function nearAnswer(q) {
  let at = D && !findPlace(q) ? nearAsk(q) : null, P = null; if (at == null) return null;
  if (/^(내|우리) ?(정류장|집)$/.test(at) && !favOwn()) at = '';
  if (at) { if (!CITY) await cityWait(4000); P = placeOf(at); if (!P) return null; } else { await findHere(); P = HERE; }
  if (!P) return needHere(q);
  const l = nearStops(P.lat, P.lng).filter(x => x.m <= NEAR_MAX).slice(0, 3); if (!l.length) return null;
  return bot(card('near', `<p>${at ? `${esc(P.mine ? '내 정류장' : P.name)}에서 ` : ''}가장 가까운 정류장은 <em>${esc(l[0].n)}</em>${(l[0].n.charCodeAt(l[0].n.length - 1) - 0xAC00) % 28 ? '이에요' : '예요'}.</p><p>걸어서 약 ${hereWalk(l[0].m)}분 (${mText(l[0].m)})</p>`, { src: '정류장 자리: 전주시 노선정보', more: grp('다음으로 가까운 곳', l.slice(1).map(x => [mText(x.m), `${esc(x.n)} · 걸어서 약 ${hereWalk(x.m)}분`])), info: [['타는 곳', '지금은 타던 길가 정류장 그대로']] }), (at ? A_MAP('#map', '지도에서 찾기') : `<button data-act="nearme2" class="y">${ico('map', 's')}지도에서 보기</button>`) + A_SAY);
}
document.addEventListener('click', e => { const t = e.target.closest('[data-act=nearme2],[data-act=hereagain]'); if (!t) return; if (t.dataset.act === 'nearme2') return goNear(); hereLate = 0; ask(t.dataset.q); });
// 어디 기준인지 적어요. 위치로 찾았으면 '자세히' 안에, 위치를 못 찾아 다른 곳 기준이면 답보다 먼저
const HERE_NO = { off: '위치를 볼 수 없어서', late: '위치를 찾지 못해서', rough: '위치가 정확하지 않아서', far: '가까이에 정류장이 없어서' };
function hereNote(q, out) {
  if (!hereAsked || /이 정류장|data-act="nearme2"|지금 계신 곳을 알아야/.test(out)) return out;
  if (HERE && HERE.n == null && /data-type="report"/.test(out)) return out.replace('<div class="bb">', m => `${m}<p class="cap heard">기린대로 밖에 계신 것 같아요. 위치는 내 정류장으로 넣어 두었으니 맞는 곳으로 바꿔 주세요.</p>`);
  const mine = esc(cityMine() ? cityFavName(cityMine()) : shortNear(stopBy(S.stop).near).split(' · ')[0]);
  const t = HERE ? whyRow('기준', `${esc(HERE.name)}, 걸어서 약 ${HERE.walk}분${HERE.off > 100 ? ` (위치 오차 약 ${mText(HERE.off)})` : ''}`)
    : `${HERE_NO[hereWhy] || HERE_NO.late} ${favOwn() ? `내 정류장(<b>${mine}</b>) 기준으로` : `<b>${mine}</b> 정류장을 예로`} 알려 드려요.${hereAgain(q)}`;
  if (HERE && (/data-type="(clarify|family)"/.test(out) || (/data-type="access"/.test(out) && !/<details/.test(out)))) return out; // 되묻는 말과 글자 크기 답에는 기준이 없고, 공유 카드에는 정류장이 이미 적혀 있어요
  return HERE ? /<details class="why">/.test(out) ? out.replace(/<dl class="kv end">|<!--안내-->/, m => m[1] === 'd' ? m + t : whyInfo(t)) : out.replace(/<\/div>(<div class="acts">|<\/div><\/div>$)/, m => whyBox('', t) + m) : out.replace('<div class="bb">', m => `${m}<p class="cap heard">${t}</p>`);
}
