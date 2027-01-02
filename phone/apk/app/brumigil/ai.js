// 브루미길 AI 물어보기 v3 — 답 카드 12종 · 상황별 추천 질문 · 생각/듣기/읽기 상태 · 이미지 공유
// 질문 낱말로 알맞은 답 카드를 골라요. 도착 시간은 live.js, 길·알림 질문은 agent-ui.js가 맡아요.

// ---------- 장소 → 가까운 중앙정류장 (기린대로 밖은 추정) ----------
const PLACES = [
  [/전북대\s?병원|전북대학교\s?병원/, 13, '전북대병원', '걸어서 약 7분', true],
  [/원대|한방병원/, 10, '원대한방병원', '정류장 바로 앞', false],
  [/청담/, 14, '청담한방병원', '정류장 바로 앞', false],
  [/시청|약국/, 19, '전주시청', '정류장 바로 앞', false],
  [/한옥마을|오목대/, 23, '한옥마을', '걸어서 약 5분', false],
  [/덕진공원/, 11, '덕진공원', '걸어서 약 3분', false],
  [/전북대|전북대학교/, 12, '전북대학교', '정문까지 걸어서 약 5분', false],
  [/금암광장/, 15, '금암광장', '정류장 바로 앞', false],
  [/모래내/, 14, '모래내시장', '걸어서 약 8분', true],
  [/고속버스|터미널/, 15, '고속버스터미널', '걸어서 약 6분', true],
  [/종합경기장/, 13, '종합경기장', '걸어서 약 9분', true],
  [/한국은행/, 17, '한국은행', '정류장 바로 앞', false],
  [/병무청/, 20, '병무청', '정류장 바로 앞', false],
  [/팔복|이팝/, 6, '팔복예술공장', '걸어서 약 4분', false],
  [/전주역/, 18, '전주역', '여기서 내려 다른 버스로 갈아타요', true, true],
  [/도청/, 19, '전북도청', '여기서 내려 다른 버스로 갈아타요', true, true]];
const findPlace = q => { const p = PLACES.find(([re]) => re.test(q)); return p && { n: p[1], name: p[2], walk: p[3], guess: p[4], transfer: !!p[5] }; };
// 그곳에서 타려는 말: 곳 이름 바로 뒤에 '앞, 쪽, 에서' 같은 말이 오고, 버스나 때를 이르는 말만 거쳐 '어디서 타'로 이어질 때만이에요.
// 사이에 다른 말이 끼거나 앞에 '객사에서', '목적지가'처럼 모르는 말이 있거나 뒤에 다른 말이 이어지면, 또 앱에서 가는 방향 이름으로 쓰는 '한옥마을 쪽'이면 어디로 가는 말일 수 있어서 가는 길로 답해요
const BOARD_HERE = /^[가-힣]*? ?(앞|옆|근처|주변|쪽|정류장|에서)(에서|인데(요)?|에 ?있는데(요)?|에 ?있어(요)?|에|은|는)?[,.]? ?((버스|정류장)(를|는|은|가|이)? ?|이제(는)? ?|지금(은)? ?|앞으로(는)? ?|개통 ?(하면|되면|후(에|에는)?|뒤(에|에는)?|한 ?(뒤|후)(에|에는)?|하고 ?나면|되고 ?나면) ?|오늘(은)? ?|(BRT|비알티)(는|를)? ?|2월(부터|에)(는)? ?|\d+(-\d+)?번 ?)*(어디(에)?서 ?(버스(를)? ?)?(타|탈|탑|승차)|(타는|탈) ?(곳|데))[가-힣]*( ?(해|하|할|합|돼|되|될|됩|수|있|좋|쓰|알|어디|줘|주|거|건|걸)[가-힣]*)*[?!.~ ]*$/;
const BOARD_HEAD = /^((그럼|그러면|그런데|근데|그리고|혹시|저기(요)?|있잖아(요)?|아|음|나(는)?|난|저(는)?|전|내가|제가|여기(는)?|이제(는)?|지금(은)?|오늘(은)?|앞으로(는)?|2월(부터|에)(는)?|개통 ?(하면|되면|후(에)?|뒤(에)?)|전주|버스)[ ,.!]*)*$/;
const isRide = q => { const p = PLACES.find(([re]) => re.test(q)); if (!p || p[5] || /가려|가면|가는|가고|가야|가서|가요|갈|까지|도착|내리|내려/.test(q)) return false; const x = q.split(p[0]); return BOARD_HEAD.test(x[0]) && !/한옥마을 ?쪽/.test(q) && BOARD_HERE.test(x.at(-1)); };
const dirTo = (from, to) => to >= from ? '한옥마을 방향' : '전북대·호남제일문 방향';

// ---------- 답 카드 조각 ----------
const AC = {
  arrive: ['clock', '도착 시간', 'g'], dest: ['map-pin', '가는 길', 'g'], change: ['bus-stop', '정류장 바뀜', 'y'],
  walk: ['walk', '타는 법', 'g'], work: ['barrier-block', '공사·통제', 'o'], open: ['calendar', '개통 일정', 'g'],
  access: ['wheelchair', '저상버스·편의', 'b'], fare: ['credit-card', '요금·갈아타기', 'g'], alert: ['bell', '알림', 'y'],
  family: ['share', '공유하기', 'y'], report: ['camera', '불편 알리기', 'o'], clarify: ['help-circle', '한 가지만 여쭤볼게요', 'gy'],
  again: ['arrow-back-up', '다시 알려 드려요', 'gy'], none: ['sparkles', '이걸 찾으셨을까요?', 'gy']};
const SRC_JB = `전주시 BRT 누리집 ${checked} 확인`;
// 첫 문장이 답이에요. 짧으면 제목 크기로 맨 위에 보이고, 길거나 '전주시청 기준이에요'처럼 답이 아니면 본문 크기 그대로 둬요. 카드 갈래 이름은 화면 읽어 주기에만 남겨요
const LEAD_MAX = 34; // 크게에서 두 줄까지
const withLead = body => body.replace(/^((?:<p class="cap">.*?<\/p>)?)<p>(.*?)<\/p>/, (m, cap, t) => (x => x.length > LEAD_MAX || /기준이에요\.$/.test(x))(t.replace(/<[^>]+>/g, '')) ? m : `${cap}<p class="a1">${t}</p>`);
// 물어본 것만 바로 보이고, 덧붙는 말(more)과 자료 이름(src)은 '자세히'를 눌러야 나와요. 계산한 시각인데 답에 그런 표시가 없으면 접힌 줄에 '추정'이라고 적어요
// 펼친 글은 작은 제목을 단 묶음으로 나눠요: 답에 딸린 것(grp) → 안내(기준은 here.js, 자료) → 덧붙이는 말(tips). 이름과 값은 어느 묶음에서나 같은 자리에서 시작해요
const grp = (title, v) => !v?.length ? '' : `<section class="wg"><h4>${title}</h4>${Array.isArray(v) ? kv(v) : v}</section>`;
const whyInfo = rows => rows ? `<section class="wg"><h4>안내</h4><dl class="kv end">${rows}</dl></section>` : '<!--안내-->';
const whyBox = (more, rows = '', tag = '', tips = '') => `<details class="why"><summary>${tag}자세히</summary><div class="whyb">${more}${whyInfo(rows)}${tips && `<section class="wg">${tips}</section>`}</div></details>`;
const whyRow = (k, v) => `<div><dt>${k}</dt><dd>${v}</dd></div>`;
const caps = l => l.filter(Boolean).map(t => `<p class="cap">${t}</p>`).join('');
function card(type, body, { src = '', ex = false, more = '', info = [], tips = [] } = {}) {
  const tag = ex ? EX : /추정/.test(src) && !/쯤|추정|시간표 기준/.test(body) ? '추정 · ' : '';
  return `<div class="ac" data-type="${type}"><span class="sr">${AC[type][1]}</span>${withLead(body)}${src || more || info.length || tips.length ? whyBox(more, [...info, ...(src ? [['자료', src]] : [])].map(x => whyRow(...x)).join(''), tag, caps(tips)) : tag && `<p class="src">${tag}</p>`}</div>`;
}
const A_SAY = `<button data-act="say" class="g" aria-label="다시 듣기">${ico('volume', 's')}다시 듣기</button>`;
const A_SHARE = (n, k) => `<button data-act="shareimg" data-n="${n}" data-k="${k}" class="y">${ico('share', 's')}공유하기</button>`;
const A_MAP = (href = '#map', t = '지도 열기') => `<a href="${href}">${ico('map', 's')}${t}</a>`;
// 첫 줄은 어느 정류장인지만 적고, 번호와 시각은 아래 두 줄에 한 번만 적어요
// 나설 때: 이미 늦은 버스면 적지 않아요
const goRow = (a, w) => { const left = a ? a.m - w : -1; return left < 0 ? '' : grp('나갈 때', [[`${a.r}번`, `${left <= 2 ? '지금' : farOff(left) ? busAt(left) + '에' : left + '분 뒤에'} 나서면 돼요`]]); };
const comeSrc = l => arrivalSrc(l).replace('노선정보 시간표로 계산한 추정', '시간표 (추정)'), comeLead = at => `<p><b>${at}</b>에 오는 버스예요.</p>`, comeRows = l => l.length ? `<div class="mini">${l.slice(0, 2).map(x => depRow(x, true)).join('')}</div>` : '';
const big = (n, unit) => `<span class="abig"><b>${n}</b>${unit}</span>`;
const kv = rows => `<dl class="kv">${rows.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>`;
const chipsQ = list => `<div class="qchips">${list.map(([t, q]) => `<button class="chip" data-act="askq" data-q="${esc(q || t)}">${esc(t)}</button>`).join('')}</div>`;

// ---------- 질문 → 의도 ----------
function intent(q) {
  const s = q.replace(/\s+/g, ' ').trim();
  if (/^(아까|방금).*(다시|뭐)/.test(s)) return 'again';
  if (/^(거기|그 정류장|그거|저기)/.test(s)) return 'clarify';
  if (/펜스|쓰러|부서|고장|헷갈|차도로 다녀|지나갔|시끄러워$|제보|신고|사진 찍어|내가 말한/.test(s)) return 'report';
  if (/딸|아들|손주|할머니|할아버지|엄마|아빠|가족|보내 ?드리|보내 ?줘/.test(s)) return 'family';
  if (/요금|돈|교통카드|현금|공짜|카드|충전/.test(s)) return 'fare';
  if (/분 전에|내릴 때|바뀌면 알려|소식 오면|알림/.test(s)) return 'alert';
  if (/(저상|낮은 ?)버스(는|가)? ?언제/.test(s)) return 'arrive';
  if (/휠체어|저상|유모차|엘리베이터|경사로|눈이 안|소리로|글씨|화장실|더울|지팡이/.test(s)) return 'access';
  const place = findPlace(s), ride = isRide(s); // "시청 앞 버스 어디서 타?"는 시청에서 타려는 말, "시청 가려면 어디서 타?"는 가려는 말
  if (!ride && !(place && /어디(에)?서 ?(버스(를)? ?)?(타|탈|탑|승차)|(타는|탈) ?곳/.test(s)) && /개통|완공|BRT가 뭐|좋아져|빨라져|나무|2월/.test(s)) return 'open';
  if (/공사|막힌|막혀|통제|우회|돌아가|시끄러운/.test(s)) return 'work';
  if (/^(지금(은)? ?)?(버스(는|를)? ?)?어디(에)?서 ?(타|탈|탑|승차)/.test(s) && !findPlace(s)) return 'walk';
  if (/건너|횡단|처음 타|어느 쪽|내리면 어디|계단|차도로|신호|의자 있|밝아|가운데 정류장(은|에|까지)? ?어떻게|타는 법/.test(s)) return 'walk';
  if (/환승|갈아타/.test(s) && !findPlace(s) && !/어디|언제/.test(s)) return 'fare'; // 곳을 말하면 길 안내가 먼저예요
  if (/바뀌|바뀐|없어졌|못 타|길 가운데로|새 정류장|임시 정류장|정류장 번호|반대쪽|어디로 가/.test(s)) return 'change';
  if (/언제 와|몇 분|오는 버스|금방|멀었|막차|첫차|나가면|나가야|어디쯤|몇 분마다|언제 오/.test(s)) {
    if (!place && !S.stop && /^버스 (언제 와|언제 오)/.test(s)) return 'clarify';
    return 'arrive';
  }
  if (ride) return 'ride';
  if (/가려면|내리려면|가는 버스|가는 거|어디서 타|몇 번 타|어디서 내려|근처 정류장|가까운 정류장|뭐 타|어떻게 가|알려줘|있어\?/.test(s)) {
    if (/병원/.test(s) && !place) return 'hospital';
    if (place) return 'dest';
    if (/시장|거기/.test(s)) return 'clarify';
    return /가까운|우리 집/.test(s) ? 'dest' : 'clarify';
  }
  if (place) return 'dest';
  if (/(집|정류장) ?(앞|근처)?(에|의)? ?(오는 ?)?버스[?!.\s]*$/.test(s)) return 'arrive'; // "우리 집 앞 버스"
  if (/병원|시장|가려고/.test(s)) return 'clarify';
  return 'none';
}

// ---------- 의도 → 답 카드 ----------
let lastAnswer = '';
const noThat = (no, here, where, more) => `<p><em>${esc(no)}번</em>은 ${here ? '오늘은 더 오지 않아요' : `${where}에 서지 않아요`}.</p>${more ? '<p class="cap">여기 곧 오는 다른 버스예요.</p>' : ''}`;
function reply(q) {
  const t = intent(q), place = findPlace(q), my = stopBy(baseN());
  const myC = baseCity(), myN = myC && esc(cityFavName(myC)); // 내 정류장이 기린대로 밖이면 중앙정류장 번호를 내 것처럼 말하지 않아요
  const mine = myN || `${my.n}번 ${esc(shortNear(my.near).split(' · ')[0])}`, myTag = `내 정류장(${myC ? cityFavName(myC) : `${my.n}번`})`;
  let out = '';
  if (t === 'again') return lastAnswer || reply('내 정류장 어디로 바뀌어?');
  if (t === 'ride') { // 물어본 곳에서 타는 자리: 지금과 개통 뒤
    const n = place.n, st = stopBy(n), x = D && crossNear(st.axis);
    return lastAnswer = bot(card('change', `<p><b>${RIDE_NOW}</b></p><p>${place.guess ? '가까운 기린대로 버스는 개통하면' : '개통하면'} <em>길 가운데 ${n}번 ${esc(shortNear(st.near).split(' · ')[0])}</em>에서 타요.</p>`, { src: '정류장 번호는 실시계획 위치도로 본 추정', ex: place.guess, more: grp('개통하면', [['언제부터', '2027년 2월 임시 개통 목표'], ['정류장까지', esc(place.walk.replace('정류장 ', ''))], ...(x ? [['건너는 길', `가까운 횡단보도 ${far(x.m)}${x.signal ? ' · 신호등 있음' : ''}`]] : [])]) }), A_MAP(`#stop-${n}`, '정류장 보기') + A_SHARE(n, 'change') + A_SAY);
  }
  if (t === 'arrive' && /막차|첫차/.test(q)) out = bot(card('arrive', '<p><b>버스 시간표를 아직 못 받았어요.</b></p><p class="cap">잠시 뒤 다시 물어봐 주세요.</p>'), A_SAY); // 막차와 첫차는 시간표로 답해요 (when.js). 여기는 시간표가 아직 없을 때예요
  else if (t === 'arrive' && myC && !place) { // 내 정류장이 기린대로 밖일 때
    if (!HERE) lookMine(); const i = cityId(myC), no = i == null ? '' : busNo(q), ids = HERE ? HERE.ids : [i], arr = no => hereCan(ids.flatMap(k => cityArr(myC, no, k)).sort((x, y) => x.m - y.m)), a = arr(no), l = a.length ? a : arr(''); // 물어본 번호가 없으면 여기 오는 다른 버스를 보여 줘요
    out = bot(card('arrive', `${no && !a.length ? noThat(no, ids.some(k => cityNos(k).some(x => sameNo(x, no))), myN, l.length) : l[0] ? comeLead(myN) : `<p>${cityNone(myC)}</p>`}${comeRows(l)}${/저상|몇 분마다/.test(q) ? '<p class="cap">저상버스와 몇 분마다 오는지는 아직 기린대로 정류장만 알려 드려요.</p>' : ''}`, { src: comeSrc(l), more: HERE ? goRow(l[0], HERE.walk) : '' }), (HERE ? `<button data-act="cityopen" data-i="${i}">${ico('map', 's')}정류장 보기</button>` : A_MAP('#mystop', '정류장 보기')) + A_SAY);
  } else if (t === 'arrive') {
    const n = place ? place.n : my.n, st = stopBy(n);
    if (/몇 분마다/.test(q)) out = bot(card('arrive', (g => g ? `<p>한옥마을 쪽 버스는 약 ${big(g, '분마다')} 와요.</p>` : `<p>${noBus()}</p>`)(gapNow(n)), { src: '전주시 시간표로 계산한 추정', info: [['계산', '앞으로 1시간 동안의 평균']] }), A_SAY);
    else {
      const low = /저상|낮은 ?버스/.test(q), no = D ? busNo(q) : '', can = l => place ? l : hereCan(l), most = HERE && !place ? 12 : 3, got = can(arrivals(n, null, no ? low : low || S.low, no, most)), list = got.length || !no ? got : can(arrivals(n, null, S.low, '', most)), a = list[0];
      const lead = no && !got.length ? noThat(no, stopsHere(n, no), esc(shortNear(st.near).split(' · ')[0]), list.length) : a ? comeLead(esc(place ? place.name : shortNear(st.near).split(' · ')[0])) + (list.some(x => x.low) || !(low || S.low) ? '' : '<p class="cap">지금 오는 차가 저상버스인지는 확인되지 않았어요.</p>') : `<p>${low ? '저상버스가 다니는 노선이 지금은 없어요.' : noBus()}</p>`;
      out = bot(card('arrive', `${lead}${comeRows(list)}`, { src: comeSrc(list), more: !place || HERE?.n === n ? goRow(a, HERE ? HERE.walk : walkMin(n)) : '' }), // 다른 곳을 물었으면 여기서 걷는 시간은 적지 않아요
        A_MAP(`#stop-${n}`, '정류장 보기') + A_SHARE(n, 'arrive') + A_SAY);
    }
  }
  if (t === 'dest' && place?.transfer) out = bot(card('dest', `<p><b>${esc(place.name)}</b>은 기린대로에서 떨어져 있어요.</p><p>길 찾기에서 탈 버스를 찾아 드려요.</p>`), `<a href="#trip">${ico('route', 's')}길 찾기 열기</a>${A_SAY}`);
  else if (t === 'dest') {
    const p = place || { n: my.n, name: '가까운 곳', walk: '걸어서 약 4분', guess: true };
    const from = my.n, to = p.n, same = from === to, ro = w => `${esc(w)}${(w.charCodeAt(w.length - 1) - 0xAC00) % 28 ? '이에요' : '예요'}`;
    out = bot(card('dest', same && !p.guess ? `<p>${HERE ? '지금 가까운 정류장이' : '내 정류장이'} 바로 <b>${ro(p.name)}</b>.</p>` : `<p><b>${esc(p.name)}</b>${(p.name.charCodeAt(p.name.length - 1) - 0xAC00) % 28 ? '은' : '는'} <em>${to}번 ${esc(shortNear(stopBy(to).near).split(' · ')[0])}</em>에서 내려요.</p>${same ? `<p class="cap">${HERE ? '지금 가까운 정류장이' : '내 정류장'} 바로 그곳이에요.</p>` : ''}`, { src: p.guess ? '기린대로 밖 장소는 가까운 정류장을 추정했어요' : SRC_JB, ex: p.guess, more: same ? '' : grp('가는 길', [['거리', `${Math.abs(to - from)}정거장 · ${dirTo(from, to)}`], ['타는 곳', `${mine.replace(/^\d+번 /, '')} (지금은 길가)`], ['내린 뒤', esc(p.walk)], ['버스', (b => b.length ? esc(b.slice(0, 4).join('·')) + '번' : '한 번에 가는 버스를 못 찾았어요')(directNos(from, roadside(to)))]]) }), A_MAP(`#stop-${to}`, '내리는 곳 보기') + A_SHARE(to, 'dest') + A_SAY);
  }
  if (t === 'hospital') out = bot(card('clarify', `<p>어느 병원에 가세요?</p>${chipsQ([['전북대병원', '전북대병원 가려면 어디서 내려?'], ['원대한방병원', '원대한방병원 가려면 어디서 내려?'], ['청담한방병원', '청담한방병원 가려면 어디서 내려?']])}`), A_SAY);
  if ((t === 'change' || t === 'family') && myC && HERE?.n == null) out = bot(card('change', `<p><em>${myN}</em> 정류장은 길 가운데로 옮기지 않아요.</p>`, { src: SRC_JB, info: [['옮기는 곳', '기린대로의 정류장 23곳']] }), A_MAP('#map', '바뀌는 곳 보기') + A_SAY);
  else if (t === 'change') out = bot(card('change', `<p>${/반대쪽/.test(q) ? '지금은 길 건너편 길가에서 타요.</p><p>개통하면 반대쪽 버스도 길 가운데 같은 정류장에서 타요.' : `개통하면 <em>길 가운데 ${my.n}번</em>에서 타요.</p><p>지금은 길가 ${esc(shortNear(my.near).split(' · ')[0])} 정류장이에요.`}</p>`, { src: SRC_JB, more: grp('개통하면', [['언제부터', '2027년 2월 임시 개통 목표'], ['내리는 곳', '같은 정류장, 길 가운데']]) }), (HERE ? A_MAP(`#stop-${my.n}`, '정류장 보기') : A_MAP('#mystop', '내 정류장 보기')) + A_SHARE(my.n, 'change') + A_SAY);
  if (t === 'walk') {
    const extra = /계단|다리/.test(q) ? '<p class="ok">계단 없이 평평하게 건너요. 연석 높이도 저상버스에 맞춰요.</p>' : /차도로/.test(q) ? '<p class="warn">차도로 바로 건너면 위험해요. 꼭 횡단보도 신호를 기다려 주세요.</p>' : /신호/.test(q) ? '<p class="ok">BRT 정류장 앞 횡단보도는 걷기 편하게 신호를 넉넉히 줄 예정이에요.</p>' : /의자|밝아/.test(q) ? '<p class="ok">쉼터에 의자와 조명이 생겨요. 밤에도 밝게 비춰요.</p>' : '';
    const ste = steps(RIDE.slice(0, 3).map(([t]) => [t])), how = `<p class="cap mt">개통하면 이렇게 타요</p>${ste}`, now = /^(지금(은)? ?)?(버스(는|를)? ?)?어디(에)?서/.test(q.trim()); // "지금 어디서 타?"에는 지금 타는 곳만 답해요
    out = bot(card('walk', extra || now ? extra || `<p><b>${RIDE_NOW}</b></p>` : `<p><b>${RIDE_NOW}</b></p>${how}`, { src: SRC_JB, more: extra || now ? grp('개통하면 이렇게 타요', ste) : '', info: extra ? [['지금', '타던 길가 정류장에서 그대로 타요']] : [] }), `<a href="#first">${ico('walk', 's')}4단계 모두 보기</a>` + A_SHARE(my.n, 'walk') + A_SAY);
  }
  if (t === 'work') {
    const night = /밤|통제|언제야/.test(q);
    out = bot(card('work', `${night ? `<div class="notice-row">${ico('alert-triangle', 's')}<div><b>밤에 막는 길은 인스타그램에 올라와요</b><small>전주시 BRT 인스타그램 @jbrt_2026</small></div></div>` : ''}<p>지금 공사·혼잡 구간은 <em>${JAM.length}곳</em>이에요.</p><p class="cap">${JAM.map(j => esc(j[2])).join(', ')}</p>${/언제 끝|얼마나/.test(q) ? '<p class="mt">공사는 2027년 2월 임시 개통을 목표로 해요.</p>' : ''}`, { src: SRC_JB, more: grp('구간별 공사', `<div class="segs">${WORK_SEC.slice(0, 3).map(w => `<div><span class="grow">${esc(w.n)}</span><span class="sbar"><i style="width:${w.pct}%"></i></span><b>${Math.round(w.pct)}%</b></div>`).join('')}</div>`) }), (night ? `<a href="${SRC.insta}" target="_blank" rel="noopener">${ico('brand-instagram', 's')}인스타그램 보기</a>` : '') + A_MAP('#map', '공사 지도 보기') + A_SAY);
  }
  if (t === 'open') {
    if (/BRT가 뭐|좋아져|빨라져/.test(q)) out = bot(card('open', `<p>BRT는 <b>버스만 다니는 길 가운데 차로</b>예요.</p><p>버스가 막히지 않고 제때 와요.</p>`, { src: SRC_JB, more: grp('달라지는 점', [['정류장', '길 가운데 23곳 (한 방향씩 세면 45곳)'], ['횡단보도', '58곳 → 77곳'], ['버스 시간', '약 5분 줄어요 (전주시 예상)']]) }), `<a href="#brt">${ico('info-circle', 's')}BRT 알아보기</a>` + A_SAY);
    else if (/나무/.test(q)) out = bot(card('open', `<p>중앙분리대 나무 <em>252그루</em>는 공원과 길가로 옮겨 심어요.</p>`, { src: SRC_JB }), `<a href="#trees">${ico('tree', 's')}나무 이사 정보</a>` + A_SAY);
    else out = bot(card('open', `<p>임시 개통은 <b>2027년 2월</b>이 목표예요.</p>`, { src: '전주시 12월 8일 발표', more: grp('일정', [['정확한 날', '아직 발표 전이에요'], ['남은 공사', '5월까지 이어져요']]) }), `<a href="#notice">${ico('speakerphone', 's')}공지 보기</a>` + A_SAY);
  }
  if (t === 'access') {
    const rows = /엘리베이터|계단|경사로|지팡이/.test(q) ? [['길', '계단 없이 횡단보도로 평평하게'], ['승차', '연석이 저상버스 높이와 맞아요']] : /화장실/.test(q) ? [['화장실', '정류장에는 없어요'], ['가까운 곳', '시청·금암광장 공공화장실 (예시)']] : /더울/.test(q) ? [['쉼터', '지붕 있는 쉼터'], ['여름', '그늘막과 의자 (예시)']] : [['저상버스', (l => l.length ? esc(l.slice(0, 5).join('·')) + '번에 있어요' : '확인된 노선이 없어요')(HERE?.city ? [...new Set(HERE.ids.flatMap(cityLow))] : myC ? cityId(myC) == null ? [] : cityLow(cityId(myC)) : lowRoutes(my.n))], [HERE ? '가까운 곳' : '내 정류장', `${mine}`]], lowQ = !/엘리베이터|계단|경사로|지팡이|화장실|더울/.test(q), tool = /글씨|소리|눈이/.test(q);
    const tools = /글씨/.test(q) ? `<button data-act="setsize" data-v="1" class="y">${ico('text-size', 's')}글자 크게 켜기</button>` : /소리|눈이/.test(q) ? `<button data-act="sound" class="y">${ico('volume', 's')}답 소리로 듣기</button>` : HERE ? HERE.city ? `<button data-act="cityopen" data-i="${HERE.ids[0]}">${ico('map', 's')}정류장 보기</button>` : A_MAP(`#stop-${my.n}`, '정류장 보기') : `<a href="#mystop">${ico('wheelchair', 's')}${myC ? '정류장 보기' : '저상버스만 보기'}</a>`;
    out = bot(card('access', `<p>${/휠체어|유모차/.test(q) ? '네, 저상버스로 탈 수 있어요.' : /글씨/.test(q) ? '글자를 작게, 중간, 크게로 바꿀 수 있어요.' : /소리|눈이/.test(q) ? '답을 소리로 읽어 드릴 수 있어요.' : '이렇게 준비돼요.'}</p>${tool ? '' : kv(lowQ ? rows.slice(0, 1) : rows)}`, tool ? {} : { src: lowQ ? '전주시 저상버스 보유 현황 2026.9.30 기준' : SRC_JB, more: lowQ ? grp('저상버스', [['타기', '바닥이 낮고 경사판이 나와요'], ...rows.slice(1)]) : '' }), tools + A_SAY);
  }
  if (t === 'fare') out = bot(card('fare', `<p><b>요금은 확인한 자료가 아직 없어요.</b></p><p>전주시 대표 전화로 물어봐 주세요.</p>`, { src: '2026년 12월 30일까지 찾은 것', more: grp('다른 요금', [['환승, 현금', '확인한 자료가 없어요'], ['바뀌는 점', '요금과 갈아타기가 바뀐다는 발표는 아직 찾지 못했어요']]) }), CALL('063-222-1000', '전주시에 전화하기') + A_SAY); // 웹(web/content/faq.json의 fare)과 같은 답이에요
  if (t === 'alert') {
    // 진짜로 울리는 것은 승차 알림(ride-ui.js)과 평일 출근 알림(agent-ui.js)뿐이에요. 없는 알림은 켜진 척하지 않아요
    const no = /바뀌|공사|소식/.test(q), less = /줄여|많아/.test(q), set = `<a href="#agent">${ico('settings', 's')}출근 알림 정하기</a>`;
    out = no ? bot(card('alert', '<p><b>그 소식은 아직 알림으로 보내 드리지 못해요.</b></p><p>새 소식은 공지사항에 모아 둬요.</p>'), `<a href="#notice">${ico('speakerphone', 's')}공지사항 보기</a>` + A_SAY)
      : less ? bot(card('alert', '<p>울리는 알림은 <b>승차 알림</b>과 <b>출근 알림</b> 두 가지예요.</p>', { more: grp('끄는 법', [['승차 알림', '도착하면 저절로 꺼져요'], ['출근 알림', '아래 단추로 꺼요']]) }), set + A_SAY)
      : bot(card('alert', '<p><b>가실 곳을 말씀해 주시면 알려 드려요.</b></p><p class="cap">"30분 뒤에 시청 갈 거야"처럼 말씀해 주세요.</p>', { more: grp('알려 드리는 때', [['탈 때', '버스 오기 5분 전과 2분 전'], ['내릴 때', '내릴 정류장 바로 앞']]) }), set + A_SAY);
  }
  if (t === 'family' && (!myC || HERE?.n != null)) out = bot(card('family', `${/설정/.test(q) ? '<p>다른 사람 휴대폰의 설정을 대신 바꿔 드릴 수는 없어요.</p>' : ''}<p><b>개통 시 변경사항</b>을 카드로 보내 드려요.</p><div class="shprev" data-act="shareimg" data-n="${my.n}" data-k="family" role="button" aria-label="공유할 그림 미리 보기"><img src="brumi-front.webp" alt=""><div><b>${esc(stopWho(my.n)[0])} · 길 가운데 ${my.n}번</b><small>${esc(stopAddr(my.n))} (추정)</small></div><span>${ico('chevron-right', 's')}</span></div>`), A_SHARE(my.n, 'family'));
  if (t === 'report') {
    if (/내가 말한|어떻게 됐/.test(q)) { const r = S.reports.at(-1); out = bot(card('report', r ? `<p><b>${esc(kindOf(r.kind)[1])} · ${r.stop}번</b></p>${REPORT_OFF ? `<p>${esc(r.t)}에 적어 두셨어요. 이 휴대폰에만 있고 전주시에는 가지 않았어요.</p>` : steps([['접수', r.t], ['담당 확인', '안전 문제는 바로'], ['결과 알림', '']], 1)}` : '<p>아직 보내신 제보가 없어요.</p>', { src: '이 기기에 저장된 제보' }), `<a href="#report-mine">${ico('list-details', 's')}내 제보 보기</a>` + A_SAY); }
    else { const g = guess(q), facts = [['종류', esc(kindOf(g.kind)[1])], ['위치', `${g.stop}번 ${esc(shortNear(stopBy(g.stop).near).split(' · ')[0])}`], ['내용', esc(q)]]; out = bot(card('report', `${REPORT_OFF ? '<p><b>지금은 제보를 받지 않아요.</b> 급한 일은 전주시에 전화해 주세요.</p>' : '<p>이렇게 정리했어요. 맞으면 보내 주세요.</p>'}${REPORT_OFF ? '' : kv(facts)}`, REPORT_OFF ? { more: grp('적을 내용', facts), tips: ['적어 두시면 이 휴대폰에만 남아요.'] } : {}), `${REPORT_OFF ? CALL('063-222-1000', '전주시에 전화하기') : ''}<button data-act="repfrom" data-n="${g.here ? g.stop : ''}" data-q="${esc(q)}" class="p">${ico('send', 's')}${REPORT_OFF ? '휴대폰에 적어 두기' : '이대로 제보하기'}</button>${REPORT_OFF ? '' : `<a href="#report">${ico('camera', 's')}사진 더하기</a>`}`); }
  }
  if (t === 'clarify') {
    const opts = /시장/.test(q) ? [['모래내시장', '모래내시장 가려면 어디서 내려?'], ['남부시장', '남부시장 가려면 어떻게 가?'], ['다른 곳', '']] : /병원/.test(q) ? [['전북대병원', '전북대병원 가려면 어디서 내려?'], ['원대한방병원', '원대한방병원 가려면 어디서 내려?'], ['청담한방병원', '청담한방병원 가려면 어디서 내려?']] : /언제 와|언제 오/.test(q) ? [[myTag, '우리 정류장에 지금 오는 버스 뭐 있어?'], ['시청 가는 버스', '시청 가는 버스 언제 와?'], ['전북대 가는 버스', '전북대 쪽 가는 거 금방 와?']] : [[myTag, '내 정류장 어디로 바뀌어?'], ['시청', '시청 가려면 어디서 내려?'], ['한옥마을', '한옥마을 가려면 어떻게 가?']];
    out = bot(card('clarify', `<p>${/언제 와|언제 오/.test(q) ? '어느 쪽 버스를 기다리세요?' : '어디를 말씀하시는지 골라 주세요.'}</p>${chipsQ(opts.filter(o => o[1]))}`), A_SAY);
  }
  if (!out) out = bot(card('none', `<p>다르게 한 번 더 말씀해 주세요.</p><p class="cap">사람이 다쳤거나 위급하면 먼저 <b>119</b>에 전화해 주세요.</p>${chipsQ([['내 정류장', '내 정류장 어디로 바뀌어?'], ['공사 구간', '오늘 막힌 길 있어?'], ['타는 법', '길 가운데 정류장 어떻게 가?']])}`, { src: '전화 063-222-1000 (전주시)' }), A_SAY);
  lastAnswer = out;
  return out;
}

// ---------- 상황별 추천 질문 ----------
function suggest() {
  const h = new Date().getHours();
  const timeQ = h < 5 ? ['막차가 몇 시야?', '밤'] : h < 10 ? ['병원 가는 버스 지금 나가면 탈 수 있어?', '아침'] : h < 17 ? ['시청 가는 버스 언제 와?', '낮'] : ['막차가 몇 시야?', '저녁'];
  timeQ[0] = h >= 5 && h < 10 ? '9시까지 전북대 가야 해' : timeQ[0];
  return { label: `${timeQ[1]} · 지금 계신 곳 기준`, top: [[/전북대/.test(timeQ[0]) ? 'alert' : 'arrive', timeQ[0]], ['road', '시청에서 전북대 가는데 막혀?'], ['change', '내 정류장 어디로 바뀌어?'], ['walk', '길 가운데 정류장 어떻게 가?'], ['open', '언제 개통해?']] };
}
pages.ask = () => {
  const sg = suggest();
  const hello = `<div class="bot">${faceStill()}<div class="bb hi1"><p><b>안녕하세요, 브루미예요.</b></p><p>마이크를 누르고 물어보세요.</p></div></div>`;
  const start = chat.length ? '' : `<section class="askstart"><div class="row"><p class="h3 grow">이렇게 물어보세요</p><span class="cap">${esc(sg.label)}</span></div>
    ${sg.top.slice(0, 4).map(([k, q]) => `<button class="qrow" data-act="askq" data-q="${esc(q)}"><span class="aic g">${ico(QCATS.find(c => c[0] === k)[2], 's')}</span><span class="grow">${esc(q)}</span>${ico('chevron-right', 's')}</button>`).join('')}</section>`;
  return `${topBar('AI 물어보기', '', `<button class="pill" data-act="sound" aria-pressed="${!!S.sound}">${ico('volume', 's')}${S.sound ? '소리 켬' : '소리 끔'}</button>`)}
  <div class="chat" id="chat" aria-live="polite">${hello}${start}${chat.join('')}</div>
  ${GEM_ON ? '<p class="cap gemn">못 알아들은 말은 구글 제미나이에 보내 풀어요. 이름이나 전화번호는 적지 마세요.</p>' : ''}
  ${chat.length ? '' : '<p class="cap gemn">가까운 정류장을 찾을 때 위치를 물어봐요. 위치는 이 기기 안에서만 써요.</p>'}
  <div style="height:calc(200*var(--u))"></div>
  <div class="dock">
    ${chat.length ? `<div class="chips">${['아까 그거 다시', '내 정류장 어디로 바뀌어?', '오늘 막힌 길 있어?'].map(q => `<button class="chip" data-act="askq" data-q="${esc(q)}">${esc(q)}</button>`).join('')}</div>` : ''}
    <form data-act="ask"><label class="sr" for="q">질문</label><input id="q" placeholder="글로 적어도 돼요" maxlength="200" autocomplete="off" enterkeyhint="send"><button class="snd" aria-label="보내기">${ico('send')}</button><button class="mic" type="button" data-act="voice" aria-pressed="false" aria-label="말로 묻기">${ico('microphone')}<span class="micl a">눌러서 말하기</span><span class="micl b">듣고 있어요</span></button></form>
    <p role="status" id="ask-status" class="cap ask-st"></p>
  </div>`;
};

// ---------- 묻기: 생각 중 → 답 → (소리 켬이면) 읽어 주기 ----------
let askN = 0;
function ask(q) {
  q = q.trim(); if (!q) return;
  if ($('#q')) $('#q').value = '';
  if (location.hash !== '#ask') { pending = q; location.hash = '#ask'; return; }
  const mark = `data-k="${++askN}"`; // 답을 기다리는 동안 또 물어도 제자리에 들어가게 표시해 둬요
  chat.push(`<div class="me">${esc(q)}</div>`, `<div class="bot thinking" ${mark}>${faceStill()}<div class="bb"><p class="thk2" role="status"><b>브루미가 생각 중이에요</b><span class="dots" aria-hidden="true"><i></i><i></i><i></i></span></p></div></div>`);
  render(true);
  const st = $('#ask-status'); if (st) st.textContent = '';
  setTimeout(async () => {
    let a; try { a = await answer(q); } catch (e) { console.error(e); }
    const at = chat.findIndex(h => h.includes(mark)); if (at < 0) return; chat[at] = restyleHtml(a || reply(q)); if (at === chat.length - 1) faceSay(chat[at]);
    if (location.hash !== '#ask') return; render(true);
    const later = chat.slice(at + 1).join(''); // 방금 온 답을 읽어요. 그 뒤에 나온 119 안내를 읽는 중이면 끊지 않아요
    if (S.sound && !later.includes('tel:119')) speak([...document.querySelectorAll('#chat .bot')].at(-1 - (later.match(/class="bot[ "]/g) || []).length));
  }, matchMedia('(prefers-reduced-motion: reduce)').matches || isSos(plain(q)) ? 150 : 1500); // 생각하는 모습이 한 번은 보이게. 위급한 말에는 바로 답해요
}
function speak(el) {
  if (!el) return;
  if (!('speechSynthesis' in window)) { toast('이 기기에서는 소리로 읽을 수 없어요'); return; }
  speechSynthesis.cancel();
  document.querySelectorAll('.bot.reading').forEach(b => b.classList.remove('reading'));
  const txt = [...el.querySelectorAll('.bb p, .bb dt, .bb dd, .bb .dep b')].filter(n => !n.closest('details:not([open])')).map(n => n.innerText).join(' ');
  const u = new SpeechSynthesisUtterance(txt); u.lang = 'ko-KR'; u.rate = .92; setVoice(u);
  el.classList.add('reading'); faceSee();
  if (!el.querySelector('.rd')) el.querySelector('.bb').insertAdjacentHTML('afterbegin', `<button class="rd" data-act="stopsay">${ico('volume', 's')}읽는 중 · 멈추기</button>`);
  u.onend = u.onerror = () => { el.classList.remove('reading'); el.querySelector('.rd')?.remove(); faceSee(); };
  speechSynthesis.speak(u);
}

// ---------- 바텀시트 · 토스트 ----------
function sheet(title, html) {
  closeSheet();
  document.body.insertAdjacentHTML('beforeend', `<div class="sheet-bg" data-act="closesheet"></div><div class="sheet" role="dialog" aria-modal="true" aria-label="${esc(title)}"><i class="grab"></i><header><b>${title}</b><button data-act="closesheet" aria-label="닫기">${ico('x')}</button></header><div class="sbody">${tie(html)}</div></div>`);
  requestAnimationFrame(() => document.querySelector('.sheet')?.classList.add('on'));
  document.querySelector('.sheet [data-act=closesheet]')?.focus(); popIn();
}
// 닫을 때도 아래로 미끄러져 내려가요
function byeSheet() { if (LITE || calm.matches) return closeSheet(); const l = [...document.querySelectorAll('.sheet,.sheet-bg')]; l.forEach(e => { e.classList.remove('on'); e.classList.add('bye'); e.inert = true; }); setTimeout(() => l.forEach(e => e.remove()), 300); popOut(); }
function closeSheet() { document.querySelectorAll('.sheet,.sheet-bg').forEach(e => e.remove()); popOut(); }
let toastT = [];
let toastAt = 0;
function toast(msg) {
  toastAt = Date.now();
  document.querySelector('.toast')?.remove(); toastT.forEach(clearTimeout);
  document.body.insertAdjacentHTML('beforeend', `<div class="toast" role="status">${ico('circle-check', 's')}${esc(msg)}</div>`);
  const el = document.body.lastElementChild, ms = Math.max(S.big ? 5000 : 2200, msg.length * 90); // 긴 안내는 더 오래 보여 줘요
  toastT = [setTimeout(() => el.classList.add('out'), ms), setTimeout(() => el.remove(), ms + 400)];
}

// ---------- 공유하기: 개통 시 변경사항 카드 한 장 (지금 → 개통 뒤, 가는 법·거리·위치) ----------
const loadImg = u => new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = u; });
// 새 정류장은 아직 정식 주소가 없어서, 위치도로 추정한 자리의 동네와 길 이름만 적어요
const stopAddr = n => { const c = stopBy(n); return `전주시 ${c.gu} ${c.dong} 기린대로 근처`; };
const stopWho = n => { const c = stopBy(n), h = sideHint(c); return [nameParts(c.near)[0], h ? h.replace(/ 쪽$/, '') + (h === '가운데' ? ' 정류장' : ' 쪽') : nameParts(c.near)[1] || '']; };
// 지금 타는 길가 정류장에서 새 정류장까지 옮겨지는 거리 (고른 방향 기준, 추정)
const stopMove = n => { const id = sideOf(n); return id ? Math.round(Math.abs(axisOf[id] - stopBy(n).axis) / 10) * 10 : 0; };
const shareTitle = () => Date.now() < OPEN ? '개통 시 변경사항' : '개통으로 바뀐 점';
// 한 장짜리 카드뉴스(1080×1350). 정부 '이렇게 달라집니다' 카드뉴스의 짜임을 따라요: 색 테두리 안 흰 판 → 가운데 큰 제목 두 줄 → 시기 → 지금·개통 뒤 두 칸 → 브루미가 말하는 알아 둘 점
// 흰 판은 x 40~1040, 그 안의 칸은 x 76~1004. 글씨는 네 크기만 써요: 제목 70, 답 42, 설명 32, 맨 아래 안내 26. 모두 칸 가운데에 맞춰요
async function makeShareImage(n) {
  const W = 1080, H = 1350, C = W / 2, L = 76, R = W - 76, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const g = cv.getContext('2d'), F = (w, s) => `${w} ${s}px "Pretendard Variable", Pretendard, "Apple SD Gothic Neo", "Noto Sans KR", sans-serif`, GREEN = '#0A5540', INK = '#1D2522', SUB = '#414B57', YEL = '#FFCF4D', SOFT = '#E6F1EB';
  try { await Promise.all([800, 700, 600].map(w => document.fonts.load(`${w} 40px "Pretendard Variable"`, '가'))); } catch {}
  const [brumi, now, after] = await Promise.all(['brumi-wave.webp', 'ride-now.webp', 'ride-after-card.webp'].map(loadImg)), [name, sub] = stopWho(n), m = stopMove(n), way = roadside(n).length > 1 ? (+sideAt(n) ? '호남제일문 쪽' : '한옥마을 쪽') + ' 버스' : '', soon = Date.now() < OPEN;
  const wide = (t, w, s) => { g.font = F(w, s); return g.measureText(t).width; };
  const fit = (t, w, size, max) => { while (wide(t, w, size) > max && size > 24) size--; return size; }; // 칸에 들어가는 가장 큰 크기
  const text = (t, x, y, w, size, color, max = R - L, al = 'center') => { g.font = F(w, fit(t, w, size, max)); g.textAlign = al; g.fillStyle = color; g.fillText(t, x, y); };
  const path = (x, y, w, h, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }; // roundRect는 오래된 폰에 없어요
  const box = (x, y, w, h, r, c) => { path(x, y, w, h, r); g.fillStyle = c; g.fill(); };
  const line = (pts, w, c, dash = []) => { g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.setLineDash(dash); g.lineWidth = w; g.lineCap = g.lineJoin = 'round'; g.strokeStyle = c; g.stroke(); g.setLineDash([]); };
  const pill = (t, cx, y, h, bg, c, size) => { const w = wide(t, 800, size) + h * .9; box(cx - w / 2, y, w, h, h / 2, bg); text(t, cx, y + h / 2 + size * .36, 800, size, c); };
  // 테두리와 흰 판
  box(0, 0, W, H, 0, GREEN); text(shareTitle(), 56, 74, 800, 32, '#fff', 600, 'left'); text('전주버스ON', W - 56, 74, 800, 32, '#D3EFDD', 300, 'right'); box(40, 112, W - 80, H - 178, 48, '#fff');
  // 제목: 핵심 말에만 색과 밑줄을 줘요
  text([way.startsWith(sub) ? '' : sub, way].filter(Boolean).join(' · '), C, 190, 600, 32, SUB);
  text(`${name} 정류장이`, C, 274, 800, 70, INK, 880);
  const a = '길 가운데', b = soon ? '로 바뀌어요' : '로 바뀌었어요', wa = wide(a, 800, 70), wb = wide(b, 800, 70), x0 = C - (wa + wb) / 2; box(x0 - 6, 342, wa + 12, 24, 8, YEL); text(a, x0, 360, 800, 70, GREEN, 900, 'left'); text(b, x0 + wa, 360, 800, 70, INK, 900, 'left');
  pill(soon ? '2027년 2월 임시 개통 목표' : '전주 기린대로 BRT', C, 398, 56, SOFT, GREEN, 32);
  // 지금 → 개통 뒤: 같은 크기의 두 칸, 이름표는 칸 위 가운데에 걸쳐요
  const cw = 446, ct = 530, ch = 530, iw = cw - 32, ih = 344, col = (x, im, sx, sy, sw, head, hb, hc, bg, big, small, c) => {
    box(x, ct, cw, ch, 36, bg); const k = iw / sw, ix = x + 16, iy = ct + 46; g.save(); path(ix, iy, iw, ih, 24); g.clip(); g.fillStyle = '#DCE7E1'; g.fillRect(ix, iy, iw, ih); if (im) g.drawImage(im, ix - sx * k, iy - sy * k, 1200 * k, 675 * k); const at = (px, py) => [ix + (px - sx) * k, iy + (py - sy) * k];
    if (c === GREEN) { const road = [at(600, 606), at(238, 606), at(284, 384), at(430, 384)], [ex, ey] = road[3]; line(road, 17, '#fff'); line(road, 8, GREEN, [1, 15]); g.beginPath(); g.moveTo(ex - 2, ey - 18); g.lineTo(ex + 27, ey); g.lineTo(ex - 2, ey + 18); g.closePath(); g.lineWidth = 6; g.strokeStyle = '#fff'; g.stroke(); g.fillStyle = GREEN; g.fill(); }
    g.restore(); path(ix, iy, iw, ih, 24); g.lineWidth = 3; g.strokeStyle = 'rgba(10,85,64,.18)'; g.stroke(); pill(head, x + cw / 2, ct - 28, 56, hb, hc, 32); text(big, x + cw / 2, ct + 450, 800, 42, c, iw); text(small, x + cw / 2, ct + 498, 600, 32, SUB, iw); };
  col(L, now, 388, 125, 662, soon ? '지금' : '전에는', '#5B6660', '#fff', '#F0F3F2', '길가', soon ? '인도에서 타요' : '인도에서 탔어요', INK); col(R - cw, after, 212, 44, 760, soon ? '개통 뒤' : '이제', GREEN, '#fff', SOFT, `길 가운데 ${n}번`, '횡단보도로 건너가요', GREEN);
  const ay = ct + 46 + ih / 2; g.beginPath(); g.arc(C, ay, 40, 0, 7); g.fillStyle = YEL; g.fill(); g.lineWidth = 8; g.strokeStyle = '#fff'; g.stroke(); line([[C - 16, ay], [C + 16, ay]], 8, '#3A2600'); line([[C + 3, ay - 14], [C + 17, ay], [C + 3, ay + 14]], 8, '#3A2600');
  // 브루미가 말하는 알아 둘 점
  if (brumi) { const h = 186; g.drawImage(brumi, L + 6, 1262 - h, h * brumi.width / brumi.height, h); }
  const bx = 308, bw = R - bx; g.beginPath(); g.moveTo(bx - 22, 1168); g.lineTo(bx + 14, 1146); g.lineTo(bx + 14, 1190); g.closePath(); g.fillStyle = '#FBF3DC'; g.fill(); box(bx, 1090, bw, 156, 32, '#FBF3DC');
  const facts = [['옮기는 거리 (추정)', m ? `약 ${m}m` : '거의 같은 자리'], ['새 위치 (추정)', `${stopBy(n).dong} 기린대로`]], fw = bw / 2, vs = Math.min(...facts.map(x => fit(x[1], 800, 42, fw - 64))); // 두 답은 같은 크기로
  facts.forEach(([k, v], i) => { const x = bx + fw * (i + .5); text(k, x, 1152, 600, 32, '#6B3E00', fw - 32); text(v, x, 1210, 800, vs, INK, fw - 32); }); g.fillStyle = '#E7D6A8'; g.fillRect(bx + fw - 1, 1122, 2, 96);
  text('그림은 이해를 돕는 예시예요', C, 1326, 600, 26, '#D3EFDD');
  return new Promise(r => cv.toBlob(b => r(b), 'image/png'));
}
let shareBlob = null, shareName = '', shareUrl = '';
const shareWait = '<div class="shimg"><span class="dots"><i></i><i></i><i></i></span><small>그림을 만들고 있어요</small></div>';
// 그림과 단추를 el 안에 채워요 (공유하기 화면과 아래에서 올라오는 창이 같이 써요)
async function fillShare(el, n) {
  const b = await makeShareImage(n).catch(() => null); if (!el?.isConnected) return;
  if (!b) { el.innerHTML = '<p class="warn">그림을 만들지 못했어요. 글로 복사해 보내 주세요.</p>'; return; }
  if (shareUrl) URL.revokeObjectURL(shareUrl);
  shareBlob = b; shareName = `전주버스ON-${n}번-정류장.png`; shareUrl = URL.createObjectURL(b);
  const can = !!navigator.canShare?.({ files: [new File([b], shareName, { type: 'image/png' })] }), save = c => `<a class="btn ${c}" href="${shareUrl}" download="${shareName}">${ico('download', 's')}${can ? '저장' : '그림 저장하기'}</a>`;
  el.innerHTML = `<img class="shimg-out" src="${shareUrl}" alt="${esc(famMsg(n))}"><div class="shb">${can ? `<button class="btn p" data-act="sharego">${ico('share', 's')}공유하기</button>${save('g')}` : save('p')}<button class="btn g" data-act="famcopy" data-n="${n}">${ico('copy', 's')}글 복사</button></div>`;
}
function openShare(n) { sheet('공유하기', `<div id="shin">${shareWait}</div>`); fillShare($('#shin'), n); }

// ---------- 새 버튼 ----------
document.addEventListener('click', e => {
  const t = e.target.closest('[data-act]'); if (!t) return;
  const a = t.dataset.act;
  if (a === 'closesheet') byeSheet();
  if (a === 'askq' && t.closest('.sheet')) closeSheet();
  if (a === 'shareimg') openShare(+t.dataset.n || S.stop);
  if (a === 'sharego' && shareBlob) navigator.share({ files: [new File([shareBlob], shareName, { type: 'image/png' })], title: '전주버스ON' }).then(() => { closeSheet(); toast('보냈어요'); }).catch(() => {});
  if (a === 'stopsay') { speechSynthesis?.cancel(); t.closest('.bot')?.classList.remove('reading'); t.remove(); faceSee(); }
  if (a === 'repfrom') { const q = t.dataset.q; draft = Object.assign({ text: q, photo: '' }, guess(q), t.dataset.n ? { stop: +t.dataset.n, here: true } : {}); location.hash = '#report-confirm'; }
});
addEventListener('keydown', e => { if (e.key === 'Escape') closeSheet(); });
addEventListener('hashchange', closeSheet);
addEventListener('hashchange', () => { if (Date.now() - toastAt > 400) document.querySelectorAll('.toast').forEach(t => t.remove()); }); // 앞 화면의 알림이 다음 화면 제목을 가리지 않게


