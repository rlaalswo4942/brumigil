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
const dirTo = (from, to) => to >= from ? '한옥마을 방향' : '전북대·호남제일문 방향';

// ---------- 답 카드 조각 ----------
const AC = {
  arrive: ['clock', '도착 시간', 'g'], dest: ['map-pin', '가는 정류장', 'g'], change: ['bus-stop', '정류장 바뀜', 'y'],
  walk: ['walk', '타는 법', 'g'], work: ['barrier-block', '공사·통제', 'o'], open: ['calendar', '개통 일정', 'g'],
  access: ['wheelchair', '저상버스·편의', 'b'], fare: ['credit-card', '요금·갈아타기', 'g'], alert: ['bell', '알림', 'y'],
  family: ['users', '가족에게', 'y'], report: ['camera', '불편 알리기', 'o'], clarify: ['help-circle', '한 가지만 여쭤볼게요', 'gy'],
  again: ['arrow-back-up', '다시 알려 드려요', 'gy'], none: ['sparkles', '이걸 찾으셨을까요?', 'gy']};
const SRC_JB = `전주시 BRT 누리집 ${checked} 확인`;
function card(type, body, { src = '', ex = false } = {}) {
  const [i, label, tone] = AC[type];
  return `<div class="ac" data-type="${type}"><div class="ah"><span class="aic ${tone}">${ico(i, 's')}</span><b>${label}</b>${ex ? EX : ''}</div>${body}${src ? `<p class="src">${ico('info-circle', 's')}${src}</p>` : ''}</div>`;
}
const A_SAY = `<button data-act="say" class="g" aria-label="다시 듣기">${ico('volume', 's')}다시 듣기</button>`;
const A_SHARE = (n, k) => `<button data-act="shareimg" data-n="${n}" data-k="${k}" class="y">${ico('share', 's')}가족에게 보내기</button>`;
const A_MAP = (href = '#map', t = '지도 열기') => `<a href="${href}">${ico('map', 's')}${t}</a>`;
const big = (n, unit) => `<div class="abig"><b>${n}</b><small>${unit}</small></div>`;
const kv = rows => `<dl class="kv">${rows.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>`;
const strip = (from, to) => {
  const lo = Math.min(from, to), hi = Math.max(from, to), cnt = hi - lo;
  const pts = cnt <= 4 ? Array.from({ length: cnt + 1 }, (_, i) => lo + i) : [lo, lo + 1, '…', hi - 1, hi];
  const ord = to >= from ? pts : pts.slice().reverse();
  return `<div class="strip" aria-label="${from}번에서 ${to}번까지 ${cnt}정거장">${ord.map(p => p === '…' ? '<i class="gap">…</i>' : `<span class="${p === from ? 's-from' : p === to ? 's-to' : ''}"><i></i><small>${p === from ? '타는 곳' : p === to ? '내리는 곳' : p + '번'}</small></span>`).join('')}</div><p class="cap">${cnt}정거장 · ${dirTo(from, to)}</p>`;
};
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
  if (/저상버스는 언제|저상버스 언제/.test(s)) return 'arrive';
  if (/휠체어|저상|유모차|엘리베이터|경사로|눈이 안|소리로|글씨|화장실|더울|지팡이/.test(s)) return 'access';
  if (/개통|BRT가 뭐|좋아져|빨라져|나무|2월/.test(s)) return 'open';
  if (/공사|막힌|막혀|통제|우회|돌아가|시끄러운/.test(s)) return 'work';
  if (/건너|횡단|처음 타|어느 쪽|내리면 어디|계단|차도로|신호|의자 있|밝아|가운데 정류장(은|에|까지)? ?어떻게|타는 법/.test(s)) return 'walk';
  if (/바뀌|바뀐|없어졌|못 타|길 가운데로|새 정류장|임시 정류장|정류장 번호|반대쪽|어디로 가/.test(s)) return 'change';
  const place = findPlace(s);
  if (/언제 와|몇 분|오는 버스|금방|멀었|막차|첫차|나가면|나가야|어디쯤|몇 분마다|언제 오/.test(s)) {
    if (!place && !S.stop && /^버스 (언제 와|언제 오)/.test(s)) return 'clarify';
    return 'arrive';
  }
  if (/가려면|내리려면|가는 버스|가는 거|어디서 타|몇 번 타|어디서 내려|근처 정류장|가까운 정류장|뭐 타|어떻게 가|알려줘|있어\?/.test(s)) {
    if (/병원/.test(s) && !place) return 'hospital';
    if (place) return 'dest';
    if (/시장|거기/.test(s)) return 'clarify';
    return /가까운|우리 집/.test(s) ? 'dest' : 'clarify';
  }
  if (place) return 'dest';
  if (/병원|시장|가려고/.test(s)) return 'clarify';
  return 'none';
}

// ---------- 의도 → 답 카드 ----------
let lastAnswer = '';
function reply(q) {
  const t = intent(q), place = findPlace(q), my = stopBy(S.stop);
  const mine = `${my.n}번 ${esc(shortNear(my.near).split(' · ')[0])}`;
  let out = '';
  if (t === 'again') return lastAnswer || reply('내 정류장 어디로 바뀌어?');
  if (t === 'arrive') {
    const n = place ? place.n : my.n, st = stopBy(n);
    if (/막차|첫차/.test(q)) out = bot(card('arrive', `<p>${esc(shortNear(st.near).split(' · ')[0])} 기준이에요.</p>${(f => f ? kv([['첫차', AG.say(f[0]) + '쯤'], ['막차', AG.say(f[1]) + '쯤']]) : `<p>${noBus()}</p>`)(firstLast(n))}<p class="cap mt">노선마다 조금씩 달라요.</p>`, { src: '전주시 시간표로 계산한 추정' }), A_MAP(`#stop-${n}`, '정류장 보기') + A_SAY);
    else if (/몇 분마다/.test(q)) out = bot(card('arrive', (g => g ? `<p>한옥마을 쪽 버스는 ${big(g, '분마다')} 와요.</p><p class="cap">앞으로 1시간 동안의 평균이에요.</p>` : `<p>${noBus()}</p>`)(gapNow(n)), { src: '전주시 시간표로 계산한 추정' }), A_SAY);
    else {
      const list = /저상/.test(q) ? arrivals(n).filter(x => x.low) : arrivals(n), a = list[0];
      const lead = a ? `<p><em>${a.r}번</em>이 ${big(a.m, '분 뒤')} 와요.</p>` : `<p>${/저상/.test(q) ? '지금 오는 저상버스 소식이 없어요.' : noBus()}</p>`;
      const gen = !place && /^버스 (언제 와|언제 오)/.test(q.trim());
      out = bot(card('arrive', `${gen ? `<p class="cap">내 정류장(${n}번) 기준이에요. 다른 곳이면 "시청 가는 버스"처럼 말씀해 주세요.</p>` : ''}${lead}<div class="mini">${list.slice(0, 2).map(x => depRow(x, true)).join('')}</div>${a ? goBox(n, a) : ''}`, { src: `${n}번 ${esc(shortNear(st.near).split(' · ')[0])} · ${arrivalSrc(list)}` }), A_MAP(`#stop-${n}`, '정류장 보기') + A_SHARE(n, 'arrive') + A_SAY);
    }
  }
  if (t === 'dest') {
    const p = place || { n: my.n, name: '가까운 곳', walk: '걸어서 약 4분', guess: true };
    const from = my.n, to = p.n, same = from === to;
    out = bot(card('dest', `<p><b>${esc(p.name)}</b>${(p.name.charCodeAt(p.name.length - 1) - 0xAC00) % 28 ? '은' : '는'} <em>${to}번 ${esc(shortNear(stopBy(to).near).split(' · ')[0])}</em>에서 내려요.</p>${same ? '<p class="cap">내 정류장 바로 그곳이에요.</p>' : strip(from, to)}${same ? '' : kv([['타는 곳', `${mine} (길 가운데)`], ['내린 뒤', esc(p.walk)], ['버스', (b => b.length ? esc(b.slice(0, 4).join('·')) + '번' : '한 번에 가는 버스를 못 찾았어요')(directNos(from, roadside(to)))]])}`, { src: p.guess ? '기린대로 밖 장소는 가까운 정류장을 추정했어요' : SRC_JB, ex: p.guess }), A_MAP(`#stop-${to}`, '내리는 곳 보기') + A_SHARE(to, 'dest') + A_SAY);
  }
  if (t === 'hospital') out = bot(card('clarify', `<p>어느 병원에 가세요? 가까운 정류장이 달라요.</p>${chipsQ([['전북대병원', '전북대병원 가려면 어디서 내려?'], ['원대한방병원', '원대한방병원 가려면 어디서 내려?'], ['청담한방병원', '청담한방병원 가려면 어디서 내려?']])}<p class="cap">다른 병원이면 이름을 말씀해 주세요.</p>`), A_SAY);
  if (t === 'change') out = bot(card('change', `<p>${/반대쪽/.test(q) ? '반대쪽 가는 버스도 같은 정류장, 길 가운데에서 타요. 방향 안내판만 확인하세요.' : `내 정류장은 <em>${my.n}번</em>이에요.`}</p><div class="bfaf"><div><small>지금</small><b>길가 정류장</b></div><span>${ico('arrow-right')}</span><div class="on"><small>바뀌면</small><b>길 가운데 ${my.n}번</b></div></div>${kv([['언제부터', '2027년 2월 임시 개통 목표'], ['내리는 곳', '같은 정류장, 길 가운데']])}`, { src: SRC_JB }), A_MAP('#mystop', '내 정류장 보기') + A_SHARE(my.n, 'change') + A_SAY);
  if (t === 'walk') {
    const extra = /계단|다리/.test(q) ? '<p class="ok">계단 없이 평평하게 건너요. 연석 높이도 저상버스에 맞춰요.</p>' : /차도로/.test(q) ? '<p class="warn">차도로 바로 건너면 위험해요. 꼭 횡단보도 신호를 기다려 주세요.</p>' : /신호/.test(q) ? '<p class="ok">BRT 정류장 앞 횡단보도는 걷기 편하게 신호를 넉넉히 줄 예정이에요.</p>' : /의자|밝아/.test(q) ? '<p class="ok">쉼터에 의자와 조명이 생겨요. 밤에도 밝게 비춰요.</p>' : '';
    out = bot(card('walk', `${extra}${steps(RIDE.slice(0, 3), 0)}`, { src: SRC_JB }), `<a href="#first">${ico('walk', 's')}4단계 모두 보기</a>` + A_SHARE(my.n, 'walk') + A_SAY);
  }
  if (t === 'work') {
    const night = /밤|통제|언제야/.test(q);
    out = bot(card('work', `${night ? `<div class="notice-row">${ico('alert-triangle', 's')}<div><b>1월 10일 밤 금암광장 차로 통제</b><small>밤 10시 ~ 새벽 5시 · 우회해 주세요</small></div></div>` : ''}<p>지금 공사·혼잡 구간은 <em>${JAM.length}곳</em>이에요. 전체 공정률은 약 ${workPct()}%예요 (추정).</p><div class="segs">${WORK_SEC.slice(0, 3).map(w => `<div><span class="grow">${esc(w.n)}</span><span class="sbar"><i style="width:${w.pct}%"></i></span><b>${Math.round(w.pct)}%</b></div>`).join('')}</div>${/언제 끝|얼마나/.test(q) ? '<p class="cap mt">공사는 2027년 2월 임시 개통을 목표로 해요.</p>' : ''}`, { src: night ? '통제 공지는 예시예요' : SRC_JB, ex: night }), A_MAP('#map', '공사 지도 보기') + A_SAY);
  }
  if (t === 'open') {
    if (/BRT가 뭐|좋아져|빨라져/.test(q)) out = bot(card('open', `<p>BRT는 <b>버스만 다니는 길 가운데 차로</b>예요. 버스가 막히지 않고 제때 와요.</p>${kv([['정류장', '길 가운데 45곳'], ['횡단보도', '58곳 → 77곳'], ['버스 시간', '약 5분 줄어요 (전주시 예상)']])}`, { src: SRC_JB }), `<a href="#brt">${ico('info-circle', 's')}BRT 알아보기</a>` + A_SAY);
    else if (/나무/.test(q)) out = bot(card('open', `<p>중앙분리대 나무 <em>252주</em>는 공원과 길가로 옮겨 심어요.</p>`, { src: SRC_JB }), `<a href="#trees">${ico('tree', 's')}나무 이사 정보</a>` + A_SAY);
    else out = bot(card('open', `<p>임시 개통은 <b>2027년 2월</b>이 목표예요.</p>${big(dday(), '일 남았어요')}<p class="cap">누리집에는 아직 2026년 12월로 적혀 있지만, 12월 8일 발표가 더 새로운 소식이에요.</p>`, { src: '전주시 12월 8일 발표' }), `<a href="#notice">${ico('speakerphone', 's')}공지 보기</a><button data-act="alerton" data-k="개통 소식" class="y">${ico('bell', 's')}소식 오면 알림</button>` + A_SAY);
  }
  if (t === 'access') {
    const rows = /엘리베이터|계단|경사로|지팡이/.test(q) ? [['길', '계단 없이 횡단보도로 평평하게'], ['승차', '연석이 저상버스 높이와 맞아요']] : /화장실/.test(q) ? [['화장실', '정류장에는 없어요'], ['가까운 곳', '시청·금암광장 공공화장실 (예시)']] : /더울/.test(q) ? [['쉼터', '지붕 있는 쉼터'], ['여름', '그늘막과 의자 (예시)']] : [['저상버스', (l => l.length ? esc(l.slice(0, 5).join('·')) + '번에 있어요' : '확인된 노선이 없어요')(lowRoutes(my.n))], ['내 정류장', `${mine}`]], lowQ = !/엘리베이터|계단|경사로|지팡이|화장실|더울/.test(q);
    const tools = /글씨/.test(q) ? `<button data-act="setsize" data-v="1" class="y">${ico('text-size', 's')}글자 크게 켜기</button>` : /소리|눈이/.test(q) ? `<button data-act="sound" class="y">${ico('volume', 's')}답 소리로 듣기</button>` : `<a href="#mystop">${ico('wheelchair', 's')}저상버스만 보기</a>`;
    out = bot(card('access', `<p>${/휠체어|유모차/.test(q) ? '네, 저상버스로 탈 수 있어요. 바닥이 낮고 경사판이 나와요.' : /글씨/.test(q) ? '글자를 18px 넘게 키울 수 있어요.' : /소리|눈이/.test(q) ? '답을 소리로 읽어 드릴 수 있어요.' : '이렇게 준비돼요.'}</p>${kv(rows)}`, { src: lowQ ? '전주시 저상버스 보유 현황 2026.9.30 기준' : SRC_JB }), tools + A_SAY);
  }
  if (t === 'fare') out = bot(card('fare', `<p>요금과 갈아타기가 <b>바뀐다는 발표는 아직 없어요</b>.</p>${kv([['교통카드', '지금처럼 찍고 타요'], ['갈아타기', '지금 규칙 그대로 (발표 전)'], ['현금', '지금처럼 낼 수 있어요']])}`, { src: '12.28 기준 전주시 발표를 찾지 못했어요 · 바뀌면 알려 드려요' }), A_SAY);
  if (t === 'alert') {
    const what = /5분|분 전/.test(q) ? '버스 오기 5분 전' : /내릴 때/.test(q) ? '내릴 정류장 한 정거장 전' : /정류장 바뀌/.test(q) ? '내 정류장이 바뀔 때' : /공사/.test(q) ? '공사·통제 소식' : '꼭 필요한 알림만';
    out = bot(card('alert', `<p>${/줄여/.test(q) ? '알림을 꼭 필요한 것만 남길게요.' : `<b>${what}</b> 알려 드릴까요?`}</p><button class="arow" data-act="alerton" data-k="${what}" role="switch" aria-checked="false"><span class="grow"><b>${what}</b><small>${mine}</small></span><span class="sw"></span></button>`, { src: '시연판이라 실제 알림은 가지 않아요' }), `<a href="#alerts">${ico('bell', 's')}알림 모두 보기</a>` + A_SAY);
  }
  if (t === 'family') out = bot(card('family', `<p>이미지 한 장으로 보내 드릴게요. 정류장·버스·건너는 길이 담겨요.</p><div class="shprev" data-act="shareimg" data-n="${my.n}" data-k="family" role="button" aria-label="공유 이미지 미리 보기"><img src="brumi-front.png" alt=""><div><b>${mine} 중앙정류장</b><small>횡단보도 건너 길 가운데</small></div><span>${ico('chevron-right', 's')}</span></div>`, { src: '받는 분 폰에서 바로 볼 수 있어요' }), A_SHARE(my.n, 'family') + `<a href="#family">${ico('users', 's')}가족 도움 모드</a>`);
  if (t === 'report') {
    if (/내가 말한|어떻게 됐/.test(q)) { const r = S.reports.at(-1); out = bot(card('report', r ? `<p><b>${esc(kindOf(r.kind)[1])} · ${r.stop}번</b></p>${steps([['접수', r.t], ['담당 확인', '안전 문제는 바로'], ['결과 알림', '']], 1)}` : '<p>아직 보내신 제보가 없어요.</p>', { src: '이 기기에 저장된 제보' }), `<a href="#report-mine">${ico('list-details', 's')}내 제보 보기</a>` + A_SAY); }
    else { const g = guess(q); out = bot(card('report', `<p>이렇게 정리했어요. 맞으면 보내 주세요.</p>${kv([['종류', esc(kindOf(g.kind)[1])], ['위치', `${g.stop}번 ${esc(shortNear(stopBy(g.stop).near).split(' · ')[0])}`], ['내용', esc(q)]])}`, { src: '사진을 더하면 더 빨리 처리돼요' }), `<button data-act="repfrom" data-q="${esc(q)}" class="p">${ico('send', 's')}이대로 제보하기</button><a href="#report">${ico('camera', 's')}사진 더하기</a>`); }
  }
  if (t === 'clarify') {
    const opts = /시장/.test(q) ? [['모래내시장', '모래내시장 가려면 어디서 내려?'], ['남부시장', '한옥마을 가려면 어떻게 가?'], ['다른 곳', '']] : /병원/.test(q) ? [['전북대병원', '전북대병원 가려면 어디서 내려?'], ['원대한방병원', '원대한방병원 가려면 어디서 내려?'], ['청담한방병원', '청담한방병원 가려면 어디서 내려?']] : /언제 와|언제 오/.test(q) ? [[`내 정류장(${my.n}번)`, '우리 정류장에 지금 오는 버스 뭐 있어?'], ['시청 가는 버스', '시청 가는 버스 언제 와?'], ['전북대 가는 버스', '전북대 쪽 가는 거 금방 와?']] : [[`내 정류장(${my.n}번)`, '내 정류장 어디로 바뀌어?'], ['시청', '시청 가려면 어디서 내려?'], ['한옥마을', '한옥마을 가려면 어떻게 가?']];
    out = bot(card('clarify', `<p>${/언제 와|언제 오/.test(q) ? '어느 쪽 버스를 기다리세요?' : '어디를 말씀하시는지 골라 주세요.'}</p>${chipsQ(opts.filter(o => o[1]))}`), A_SAY);
  }
  if (!out) out = bot(card('none', `<p class="cap">다르게 한 번 더 말씀해 주시면 다시 찾아볼게요.</p>${chipsQ([['내 정류장', '내 정류장 어디로 바뀌어?'], ['공사 구간', '오늘 막힌 길 있어?'], ['타는 법', '길 가운데 정류장 어떻게 가?']])}`, { src: '전화 063-222-1000 (전주시)' }), A_SAY);
  lastAnswer = out;
  return out;
}

// ---------- 상황별 추천 질문 ----------
function suggest() {
  const h = new Date().getHours(), my = stopBy(S.stop);
  const timeQ = h < 5 ? ['막차가 몇 시야?', '밤'] : h < 10 ? ['병원 가는 버스 지금 나가면 탈 수 있어?', '아침'] : h < 17 ? ['시청 가는 버스 언제 와?', '낮'] : ['막차가 몇 시야?', '저녁'];
  timeQ[0] = h >= 5 && h < 10 ? '9시까지 전북대 가야 해' : timeQ[0];
  return { label: `${timeQ[1]} · ${my.n}번 ${shortNear(my.near).split(' · ')[0]} 기준`, list: ['시청에서 전북대 가는데 막혀?', '차로 한옥마을 가는데 우회로 있어?', timeQ[0], '우리 정류장에 지금 오는 버스 뭐 있어?', '내 정류장 어디로 바뀌어?', '오늘 막힌 길 있어?', '병원 앞에서 내리려면 어디서 타?'] };
}
pages.ask = () => {
  const sg = suggest();
  const hello = `<div class="bot"><span class="av"><img src="brumi-front.png" alt=""></span><div class="bb"><p><b>안녕하세요, 브루미예요.</b></p><p>평소 말하듯 물어보세요. 노란 마이크를 누르면 들어요.</p></div></div>`;
  const start = chat.length ? '' : `<section class="askstart"><div class="row"><p class="h3 grow">이렇게 물어보세요</p><span class="cap">${esc(sg.label)}</span></div>
    <div class="qcats">${QCATS.slice(0, 8).map(([k, t, i]) => `<button data-act="qsheet" data-k="${k}"><span class="aic g">${ico(i, 's')}</span><b>${t}</b></button>`).join('')}</div>
    <button class="morebtn" data-act="qsheet" data-k="">${ico('list-search', 's')}예시 질문 ${QLIST.length}개 모두 보기</button></section>`;
  return `${topBar('AI 물어보기', '', `<button class="pill" data-act="sound" aria-pressed="${!!S.sound}">${ico('volume', 's')}${S.sound ? '소리 켬' : '소리 끔'}</button>`)}
  <div class="chat" id="chat" aria-live="polite">${hello}${start}${chat.join('')}</div>
  ${GEM_ON ? '<p class="cap gemn">못 알아들은 말은 구글 제미나이에 보내 풀어요. 이름이나 전화번호는 적지 마세요.</p>' : ''}
  <div style="height:200px"></div>
  <div class="dock">
    <div class="chips">${(chat.length ? ['아까 그거 다시', '내 정류장 어디로 바뀌어?', '오늘 막힌 길 있어?'] : sg.list).map(q => `<button class="chip" data-act="askq" data-q="${esc(q)}">${esc(q)}</button>`).join('')}</div>
    <form data-act="ask"><label class="sr" for="q">질문</label><input id="q" placeholder="글로 적어도 돼요" maxlength="200" autocomplete="off"><button class="mic" type="button" data-act="voice" aria-pressed="false" aria-label="말로 묻기">${ico('microphone')}</button></form>
    <p role="status" id="ask-status" class="cap ask-st"></p>
  </div>`;
};

// ---------- 묻기: 생각 중 → 답 → (소리 켬이면) 읽어 주기 ----------
function ask(q) {
  q = q.trim(); if (!q) return;
  if (location.hash !== '#ask') { pending = q; location.hash = '#ask'; return; }
  chat.push(`<div class="me">${esc(q)}</div>`, `<div class="bot thinking"><span class="av"><img src="brumi-front.png" alt=""></span><div class="bb">${thinker()}</div></div>`);
  render(true);
  const st = $('#ask-status'); if (st) st.textContent = '브루미가 생각 중이에요';
  setTimeout(async () => {
    let a; try { a = await answer(q); } catch (e) { console.error(e); }
    chat.pop(); chat.push(restyleHtml(a || reply(q)));
    if (location.hash !== '#ask') return; render(true);
    if (S.sound) speak([...document.querySelectorAll('#chat .bot')].pop());
  }, matchMedia('(prefers-reduced-motion: reduce)').matches ? 150 : 1500); // 생각하는 모습이 한 번은 보이게
}
function speak(el) {
  if (!el) return;
  if (!('speechSynthesis' in window)) { toast('이 기기에서는 소리로 읽을 수 없어요'); return; }
  speechSynthesis.cancel();
  document.querySelectorAll('.bot.reading').forEach(b => b.classList.remove('reading'));
  const txt = [...el.querySelectorAll('.bb p, .bb dt, .bb dd, .bb .dep b')].map(n => n.innerText).join(' ');
  const u = new SpeechSynthesisUtterance(txt); u.lang = 'ko-KR'; u.rate = .92; setVoice(u);
  el.classList.add('reading');
  if (!el.querySelector('.rd')) el.querySelector('.bb').insertAdjacentHTML('afterbegin', `<button class="rd" data-act="stopsay">${ico('volume', 's')}읽는 중 · 멈추기</button>`);
  u.onend = u.onerror = () => { el.classList.remove('reading'); el.querySelector('.rd')?.remove(); };
  speechSynthesis.speak(u);
}

// ---------- 바텀시트 · 토스트 ----------
function sheet(title, html) {
  closeSheet();
  document.body.insertAdjacentHTML('beforeend', `<div class="sheet-bg" data-act="closesheet"></div><div class="sheet" role="dialog" aria-modal="true" aria-label="${esc(title)}"><i class="grab"></i><header><b>${title}</b><button data-act="closesheet" aria-label="닫기">${ico('x')}</button></header><div class="sbody">${html}</div></div>`);
  requestAnimationFrame(() => document.querySelector('.sheet')?.classList.add('on'));
  document.querySelector('.sheet [data-act=closesheet]')?.focus();
}
function closeSheet() { document.querySelectorAll('.sheet,.sheet-bg').forEach(e => e.remove()); }
function toast(msg) {
  document.querySelector('.toast')?.remove();
  document.body.insertAdjacentHTML('beforeend', `<div class="toast" role="status">${ico('circle-check', 's')}${esc(msg)}</div>`);
  setTimeout(() => document.querySelector('.toast')?.classList.add('out'), 2200);
  setTimeout(() => document.querySelector('.toast.out')?.remove(), 2600);
}
function qSheet(k) {
  const cats = k ? QCATS.filter(c => c[0] === k) : QCATS;
  sheet(k ? QCATS.find(c => c[0] === k)[1] : `예시 질문 ${QLIST.length}개`, `${k ? '' : '<p class="cap" style="margin-bottom:8px">누르면 바로 물어봐요. 말투 그대로 말씀하셔도 돼요.</p>'}${cats.map(([ck, ct, ci]) => `<section class="qgrp"><p class="qh"><span class="aic g">${ico(ci, 's')}</span>${ct}</p>${QLIST.filter(x => x[0] === ck).map(x => `<button class="qrow" data-act="askq" data-q="${esc(x[2])}"><span class="grow">${esc(x[2])}</span>${ico('chevron-right', 's')}</button>`).join('')}</section>`).join('')}`);
}

// ---------- 가족에게 보내기: 이미지 카드 만들기 ----------
const famLead = k => ({ arrive: '버스가 오고 있어요', dest: '여기서 내리세요', change: '정류장이 바뀌어요', walk: '이렇게 건너서 타세요', family: '버스는 여기서 타세요' }[k] || '버스는 여기서 타세요');
async function makeShareImage(n, k) {
  const st = stopBy(n), W = 1080, H = 1350, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const g = cv.getContext('2d'), F = (w, s) => `${w} ${s}px Pretendard, "Pretendard Variable", "Apple SD Gothic Neo", "Noto Sans KR", sans-serif`;
  try { await document.fonts?.ready; } catch {}
  const img = await new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = 'brumi-front.png'; });
  const rr = (x, y, w, h, r, fill) => { g.beginPath(); g.roundRect(x, y, w, h, r); g.fillStyle = fill; g.fill(); };
  g.fillStyle = '#F2F4F6'; g.fillRect(0, 0, W, H);
  rr(0, 0, W, 430, 0, '#0A5540');
  g.fillStyle = '#FFCF4D'; g.font = F(800, 40); g.fillText('브루미길', 72, 104);
  const who = k === 'family' && famWho !== '다른 사람' ? `${famWho},` : '';
  if (img) g.drawImage(img, W - 330, 60, 260, 260 * img.height / img.width);
  g.fillStyle = '#fff'; g.font = F(800, 72);
  if (who) { g.fillText(who, 72, 200); g.fillText(famLead(k), 72, 290); } else g.fillText(famLead(k), 72, 230);
  g.font = F(600, 34); g.fillStyle = 'rgba(255,255,255,.8)'; g.fillText('전주 기린대로 BRT 안내', 72, who ? 346 : 300);
  rr(56, 390, W - 112, 510, 44, '#fff');
  rr(96, 430, 150, 150, 40, '#FFCF4D'); g.fillStyle = '#191F28'; g.font = F(900, 72); g.textAlign = 'center'; g.fillText(String(n), 171, 532); g.textAlign = 'left';
  g.font = F(800, 58); g.fillText(shortNear(st.near).split(' · ')[0].slice(0, 12), 282, 500);
  g.font = F(600, 38); g.fillStyle = '#4E5968'; g.fillText('중앙정류장 · 길 가운데', 282, 560);
  // 건너는 길 조각: 길가 → 횡단보도 → 길 가운데 정류장
  rr(96, 630, W - 192, 150, 28, '#F2F4F6');
  g.fillStyle = '#6B7684'; g.fillRect(140, 700, W - 280, 10);
  for (let x = 380; x < 700; x += 44) { g.fillStyle = '#fff'; g.fillRect(x, 660, 26, 90); }
  g.beginPath(); g.arc(170, 705, 22, 0, 7); g.fillStyle = '#0A5540'; g.fill();
  g.beginPath(); g.arc(W - 170, 705, 30, 0, 7); g.fillStyle = '#FFCF4D'; g.fill(); g.lineWidth = 8; g.strokeStyle = '#191F28'; g.stroke();
  g.font = F(700, 30); g.fillStyle = '#191F28'; g.fillText('지금 여기', 120, 770); g.fillText('횡단보도', 470, 650); g.textAlign = 'right'; g.fillText('정류장', W - 130, 770); g.textAlign = 'left';
  g.font = F(700, 38); g.fillStyle = '#0A5540'; g.fillText('횡단보도로 건너서 타세요. 차도로 건너지 마세요.', 96, 850);
  // 버스
  const list = arrivals(n).slice(0, 2);
  list.forEach((a, i) => { const y = 950 + i * 130; rr(56, y, W - 112, 110, 32, '#fff'); rr(90, y + 25, 130, 60, 18, a.low ? '#0A5540' : '#E6F4EC'); g.fillStyle = a.low ? '#fff' : '#0A5540'; g.font = F(800, 36); g.textAlign = 'center'; g.fillText(a.r, 155, y + 68); g.textAlign = 'left'; g.fillStyle = '#191F28'; g.font = F(700, 40); g.fillText(a.d, 250, y + 70); g.textAlign = 'right'; g.font = F(800, 48); g.fillText(`${a.m}분 뒤`, W - 96, y + 72); g.textAlign = 'left'; });
  g.font = F(600, 28); g.fillStyle = '#6B7684'; g.fillText(`브루미길 · ${clock(0)} 기준 · ${list.some(x => x.live) ? '전주시 실시간 정보' : '시간표로 계산한 추정'}`, 72, H - 60);
  return new Promise(r => cv.toBlob(b => r(b), 'image/png'));
}
let shareBlob = null, shareName = '';
async function openShare(n, k) {
  sheet('가족에게 보내기', `<div class="shimg"><span class="dots"><i></i><i></i><i></i></span><small>이미지를 만들고 있어요</small></div>`);
  shareBlob = await makeShareImage(n, k); shareName = `브루미길-${n}번-정류장.png`;
  const url = URL.createObjectURL(shareBlob), f = new File([shareBlob], shareName, { type: 'image/png' });
  const can = !!navigator.canShare?.({ files: [f] });
  const body = document.querySelector('.sheet .sbody'); if (!body) return;
  body.innerHTML = `<img class="shimg-out" src="${url}" alt="${n}번 정류장 안내 이미지: 정류장 이름, 건너는 길, 오는 버스"><p class="cap" style="margin:10px 0">받는 분은 사진처럼 바로 볼 수 있어요.</p>
    ${can ? `<button class="btn p" data-act="sharego">${ico('share', 's')}카톡·문자로 보내기</button>` : ''}
    <a class="btn ${can ? 'g' : 'p'} mt" href="${url}" download="${shareName}">${ico('download', 's')}이미지 저장하기</a>
    ${can ? '' : '<p class="cap mt">이 브라우저는 바로 보내기를 지원하지 않아요. 저장한 뒤 카톡에서 사진으로 보내 주세요.</p>'}`;
}

// ---------- 새 버튼 ----------
document.addEventListener('click', e => {
  const t = e.target.closest('[data-act]'); if (!t) return;
  const a = t.dataset.act;
  if (a === 'qsheet') qSheet(t.dataset.k);
  if (a === 'closesheet') closeSheet();
  if (a === 'askq' && t.closest('.sheet')) closeSheet();
  if (a === 'shareimg') openShare(+t.dataset.n || S.stop, t.dataset.k || 'family');
  if (a === 'famimg') openShare(S.stop, 'family');
  if (a === 'sharego' && shareBlob) navigator.share({ files: [new File([shareBlob], shareName, { type: 'image/png' })], title: '브루미길 정류장 안내' }).then(() => { closeSheet(); toast('보냈어요'); }).catch(() => {});
  if (a === 'stopsay') { speechSynthesis?.cancel(); t.closest('.bot')?.classList.remove('reading'); t.remove(); }
  if (a === 'alerton') { const on = t.getAttribute('aria-checked') !== 'true'; if (t.hasAttribute('aria-checked')) t.setAttribute('aria-checked', on); toast(on ? `${t.dataset.k} 알림을 켰어요 (시연)` : '알림을 껐어요'); }
  if (a === 'repfrom') { const q = t.dataset.q; draft = Object.assign({ text: q, photo: '' }, guess(q)); location.hash = '#report-confirm'; }
});
addEventListener('keydown', e => { if (e.key === 'Escape') closeSheet(); });
addEventListener('hashchange', closeSheet);


