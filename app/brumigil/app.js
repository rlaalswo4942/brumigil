// 브루미길 앱: design/brumigil-v1/app-v2 화면에 실제 시간표·실시간 도착·지도·에이전트를 연결했어요
// 주소 뒤 #이름으로 화면을 바꾸는 한 페이지 앱이에요. node app/serve.mjs로 열어요.
// 아래 탭: 홈 · 정류장 · AI 물어보기 · 지도 · 메뉴
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const ico = (n, c = '') => `<svg class="ic ${c}" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICONS[n] || ''}</svg>`;
const ext = (href, text, cls = 'btn g') => `<a class="${cls}" href="${href}" target="_blank" rel="noopener">${text} ${ico('external-link', 's')}<span class="sr">(새 창)</span></a>`;
const EX = '<span class="tag ex">예시</span>';

// 상태 (이 기기에만 저장)
let saved = {}; try { saved = JSON.parse(localStorage.getItem('brumigil') || '{}'); } catch {}
const S = Object.assign({ stop: 19, reports: [], big: false, low: false, sound: false, agent: null, cfg: {}, log: [] }, saved);
S.favs = [...new Set([S.stop, ...(S.favs || [])])].filter(n => CENTRAL.some(c => c.n === n)).slice(0, 5).sort((a, b) => (saved.favs || []).indexOf(a) - (saved.favs || []).indexOf(b));
const save = () => { try { localStorage.setItem('brumigil', JSON.stringify({ stop: S.stop, reports: S.reports, big: S.big, low: S.low, sound: S.sound, user: S.user, agent: S.agent, cfg: S.cfg, log: S.log, side: S.side, sides: S.sides, favs: S.favs, seen: S.seen, voice: S.voice })); } catch {} };
let chat = [], draft = null, segOn = -1;

// 계산
const workPct = () => Math.round(WORK_SEC.reduce((a, x) => a + x.pct * x.len, 0) / WORK_SEC.reduce((a, x) => a + x.len, 0));
const OPEN = new Date('2027-02-01T00:00:00+09:00');
const dday = () => Math.max(0, Math.ceil((OPEN - Date.now()) / 86400000));
const stopBy = n => CENTRAL.find(c => c.n === +n) || CENTRAL[0];
const shortNear = s => s.replace(/^기린대로\s?/, '').replace(/\./g, ' · ');
const jamAt = axis => JAM.find(([a, b]) => axis >= a - 150 && axis <= b + 150);
const checked = SRC.checked.slice(5).replace('-', '.');

const walkMin = () => AG.rules.walkMin; // 메뉴 > 브루미 설정에서 바꿔요

// ---------- 공통 조각 ----------
function depRow(a, small = false) {
  return `<div class="dep"><span class="rb${a.low === false ? ' l' : ''}">${a.r}</span><div class="grow"><b>${a.d}</b><span class="cap">${lowText(a)}</span></div><div class="t"><b>${a.m}<small>분 뒤</small></b>${small ? '' : `<span class="cap" style="justify-content:flex-end">${clock(a.m)}쯤</span>`}</div></div>`;
}
const lowText = a => a.low ? ico('wheelchair', 's') + '저상버스' : a.low === false ? '일반버스' : '시간표 기준';
function clock(min) {
  const d = new Date(Date.now() + min * 60000), h = d.getHours();
  return `${h < 12 ? '오전' : '오후'} ${h % 12 || 12}시 ${d.getMinutes()}분`;
}
function goBox(n, a) {
  const w = walkMin(n), left = a ? a.m - w : 0, no = a ? `${a.r}번은 ` : '';
  const t = !a ? noBus() : left < 0 ? `${no}놓치기 쉬워요` : left <= 2 ? `${no}지금 나서면 딱 맞아요` : `${no}${left}분 뒤에 나서면 돼요`;
  return `<div class="go">${ico('walk')}<b>${t}</b><small>걸어서 약 ${w}분</small></div>`;
}
function steps(list, on = -1) {
  return `<div class="steps">${list.map(([t, d], i) => `<div class="st${i === on ? ' on' : i < on ? ' d' : ''}"><span class="n">${i + 1}</span><div><b>${t}</b>${d ? `<small>${d}</small>` : ''}</div></div>`).join('')}</div>`;
}
function stopOptions(sel) {
  return CENTRAL.map(c => `<option value="${c.n}"${c.n === sel ? ' selected' : ''}>${c.n}번 · ${esc(shortNear(c.near).split(" · ")[0])}</option>`).join('');
}
const topBar = (title, back = '', act = '') => `<header class="top">${back ? `<a class="back" href="${back}" aria-label="뒤로">${ico('chevron-left', 'l')}</a>` : ''}<h1>${title}</h1>${act ? `<div class="act">${act}</div>` : ''}</header>`;
const sizeBtn = () => `<button class="pill" data-act="size" aria-pressed="${!!S.big}">${ico('text-size', 's')}${S.big ? '글자 보통' : '글자 크게'}</button>`;

const SEC_RANGE = [[0, 3770], [3770, 7100], [7100, ROAD_LEN]];
// 홈 공사 진행 카드. WKV: 'B' 단계 아이콘(지금 단계가 차오름), 'C' 막대 + 큰 개통 제목
var WKV = 'C'; // 12-29 혜린: C안(막대 + 큰 개통 제목)으로 정함
const STAGE = [['착공', 'shovel'], ['보도', 'walk'], ['정류장', 'bus-stop'], ['개통', 'bus'], ['마무리', 'circle-check']];
const NOW = 2; // 지금 단계: 중앙 정류장·차로 공사 (전주시 발표 기준)
function wkCard() {
  const head = `<div class="row"><span class="tag r">${ico('traffic-cone', 's')}공사 중</span><span class="sub">전주시 누리집 ${checked} 확인</span></div>
      <p class="big mt"><em>2월</em> 임시 개통 예정</p>
      <p class="sub">개통까지 ${dday()}일 · 전체 약 ${workPct()}% (추정)</p>`;
  const foot = `<div class="go2"><i></i>지금 <b style="color:var(--ink);margin-left:4px">정류장 공사 중</b><strong>지도 ${ico('chevron-right', 's')}</strong></div>`;
  if (WKV === 'C') return `<a class="card wk wkc" href="#map" aria-label="공사 진행 상황, 지도에서 보기">${head}
      <div class="sbar5" role="img" aria-label="5단계 중 3단계 정류장 공사 진행 중">${STAGE.map((_, i) => `<i class="${i < NOW ? 'd' : i === NOW ? 'n' : ''}"></i>`).join('')}</div>
      <div class="slab5">${STAGE.map(([t], i) => `<span class="${i < NOW ? 'd' : i === NOW ? 'n' : ''}">${t}</span>`).join('')}</div>${foot}</a>`;
  return `<a class="card wk wkb" href="#map" aria-label="공사 진행 상황, 지도에서 보기">${head}
      <div class="stage2">${STAGE.map(([t, n], i) => `<span class="${i < NOW ? 'd' : i === NOW ? 'n' : ''}"><i>${i === NOW ? '<b class="fill"></b>' : ''}${ico(i < NOW ? 'check' : n)}</i>${t}${i === NOW ? '<small>진행 중</small>' : ''}</span>`).join('')}</div>${foot}</a>`;
}

// ---------- 화면 ----------
const pages = {};

pages.home = () => {
  const c = stopBy(S.stop), a = arrivals(c.n), f = a[0];
  const can = a.find(x => x.m >= walkMin(c.n)) || f, two = can && can !== f ? can : a[1]; // 걸어가서 탈 수 있는 버스를 둘째 줄에
  const pct = workPct();
  const notices = [
    ['alert-triangle', '1월 10일 밤 금암광장 차로 통제', '밤 10시 ~ 새벽 5시 · 우회해 주세요', '30915', true, 'brumi-map.png'],
    ['bus-stop', '임시 개통 2027년 2월 목표', `전주시 12월 8일 발표 · ${dday()}일 남았어요`, '31083', false, 'brumi-wave.png'],
    ['tree', '중앙분리대 나무 252주 이사', '옮겨 심는 곳을 확인해 보세요', '30862', false, 'brumi-smile.png']];
  return `
  <section class="hero" aria-label="브루미 인사">
    <div class="scn" aria-hidden="true"><i class="l1"></i><i class="l2"></i><i class="l3"></i><i class="l4"></i></div>
    <div class="bar"><span class="logo"><img src="brumi-front.png" alt="">브루미길</span>${sizeBtn()}<a class="bell" href="#alerts" aria-label="알림">${ico('bell')}${S.log.some(x => !x.seen) ? '<i></i>' : ''}</a></div>
    <button class="hey" data-act="hey" aria-label="브루미에게 인사하기"><i class="spr walk"></i><i class="spr wave"></i></button>
    <a class="bub" href="#trip" aria-live="polite">${f ? `<b><em>${f.r}번</em>이<br>${f.m < 1 ? '곧 도착해요!' : f.m + '분 뒤에 와요!'}</b>` : `<b>${D ? '오늘 버스가<br>모두 끝났어요' : '안녕하세요,<br>브루미예요!'}</b>`}<small>어디까지 가세요?</small><svg class="tail" viewBox="0 0 44 26" aria-hidden="true"><path d="M14 0h30v2C34 5 24 16 1 25 11 17 15 9 14 0z" fill="currentColor"/></svg></a>
  </section>
  <section class="card next" aria-labelledby="h-next">
    <div class="hd"><span class="tag y">내 정류장</span><span id="h-next"><i class="no">${c.n}번 · </i>${esc(c.near.replace(/^기린대로\s?/, '').split('.')[0])}</span><button class="live" data-act="relook" aria-label="${a.some(x => x.live) ? '실시간' : '시간표 추정'}, 다시 확인">${a.some(x => x.live) ? '실시간' : '시간표 추정'}${ico('refresh', 's')}</button></div>
    ${f ? `<div class="main"><span class="rb">${f.r}</span><div class="grow"><b>${f.d}</b><br><span class="cap">${lowText(f)}<span class="clk"> · ${clock(f.m)}쯤</span></span></div><span class="n${f.m < 1 ? " now" : ""}">${f.m < 1 ? "곧 도착" : `${f.m}<small>분 뒤</small>`}</span></div>
    ${f.live && f.stops ? `<div class="way" role="img" aria-label="${f.stops}정거장 전"><p><i class="bs">${ico('bus', 's')}</i>${'<i></i>'.repeat(Math.min(f.stops - 1, 5))}<i class="me2"></i></p><span>${f.stops}정거장 전</span><span>내 정류장</span></div>` : ''}` : `<p class="sub mt">${noBus()}</p>`}
    ${two ? depRow(two, true) : ''}
    ${goBox(c.n, can)}
    <p class="cap src1">지금 길가 정류장 기준 · ${arrivalSrc(a).replace(/\s*\(공공데이터포털\)/, '')}</p>
  </section>
  <div class="wrap mt">
    <div class="sec first"><h2>공지사항</h2><a href="#notice">전체 보기</a></div>
    <div class="hs" aria-label="공지사항, 옆으로 넘겨 보세요">${notices.map(([i, t, d, k, ex, im], n) => `<a class="ban" href="#notice"><span class="art pic" style="background-image:url(../photos/stops/${k}.jpg)"><span class="chip">${ico(i)}</span><img src="${im}" alt="" loading="lazy"><em>${n + 1} / ${notices.length}</em></span><b>${t}</b><small>${d}${ex ? ' · 예시' : ''}</small></a>`).join('')}</div>
    <div class="sec"><h2>무엇을 도와드릴까요?</h2></div>
    <div class="hs quad" aria-label="자주 쓰는 것, 옆으로 넘겨 보세요">
      <a class="q4 a" href="#trip"><b>어디로 갈까?</b><small>막힘 보고 길 찾기</small><img src="brumi-map.png" alt=""></a>
      <button class="q4 b" data-act="gochange"${D && shotOf(sideOf(c.n)) ? ` style="background-image:url(${shotOf(sideOf(c.n)).src})"` : ''}><b>내 정류장</b><small>이렇게 바뀌어요</small></button>
      <a class="q4 c" href="#first"><b>BRT 타는 법</b><small>그림으로 쉽게</small><img src="brumi-smile.png" alt=""></a>
      ${S.agent ? '' : `<button class="q4 e" data-act="agset"><b>출근 알림</b><small>먼저 알려 줘요</small><img src="brumi-front.png" alt=""></button>`}
      <a class="q4 d" href="#report"><b>제보하기</b><small>사진이나 말로</small><img src="brumi-wave.png" alt=""></a>
    </div>
    ${S.agent ? restyleHtml(agentCard()) : ''}
    <div class="sec"><h2>공사 진행 상황</h2><a href="#map">지도에서 보기</a></div>
    ${wkCard()}
    <div class="sec"><h2>전주 BRT 인스타그램</h2><a href="${SRC.insta}" target="_blank" rel="noopener">@jbrt_2026</a></div>
    <div class="hs">${[['31085', 'barrier-block', '이번 주 야간 차로 통제'], ['30992', 'bus-stop', '정류장 소식 모아 보기'], ['31142', 'walk', '횡단보도로 건너요']].map(([bg, i, t]) => `<a class="ins" href="${SRC.insta}" target="_blank" rel="noopener"><span class="art pic" style="background-image:url(../photos/stops/${bg}.jpg)">${ico(i, 'l')}</span><b>${t}</b><small>게시물 예시 · 새 창</small></a>`).join('')}</div>
  </div>`;
};

pages.mystop = () => {
  const c = stopBy(S.stop), id = D && sideOf(c.n), a = arrivals(c.n, id), j = jamAt(c.axis), p = id && shotOf(id);
  return `${topBar('정류장', '', `<a class="pill" href="#stops">${ico('list-details', 's')}전체 보기</a>`)}
  <div class="wrap">
    ${D ? findBox() : ''}
    ${favBox(c, j)}
    <section class="card" aria-labelledby="h-arr">
      <div class="row"><h2 class="h2 grow" id="h-arr">오는 버스</h2>${liveTag(a)}<button class="ref" data-act="relook" aria-label="다시 확인">${ico('refresh', 's')}</button></div>
      ${a.length ? a.map(x => depRow(x)).join('') : `<p class="sub mt">${noBus()}</p>`}
      <div class="mt">${goBox(c.n, a[0])}</div>
      <button class="toggle mt" role="switch" aria-checked="${!!S.low}" data-act="low"><span class="row" style="gap:8px">${ico('wheelchair')}저상버스만 보기</span><span class="sw"></span></button>
      <p class="cap mt">${arrivalSrc(a)}</p>
    </section>
    ${D ? changeCard(c) : ''}
    <a class="btn g" href="#first">${ico('player-play', 's')}타는 법 영상 보기</a>
  </div>`;
};

pages.stops = arg => {
  if (arg) {
    const c = stopBy(arg), j = jamAt(c.axis), i = CENTRAL.indexOf(c), prev = CENTRAL[i - 1], next = CENTRAL[i + 1];
    return `${topBar(`${c.n}번 중앙정류장`, '#stops')}
    <div class="wrap">
      <section class="card">${favSlide(c.n, true)}
        ${kv([['위치', `${esc(c.gu)} ${esc(c.dong)}`], ['가까운 곳', esc(shortNear(c.near))], ['개통 뒤', `길 가운데 ${c.n}번 정류장 (위치 추정)`]])}
        ${sideSeg(c.n)}
        ${j ? `<div class="warn mt">${ico('barrier-block', 's')}근처 공사: ${esc(j[2])}</div>` : ''}
        ${starBtn(c.n, true)}</section>
      <section class="card"><div class="row"><h2 class="h2 grow">오는 버스</h2>${liveTag(arrivals(c.n))}</div>${arrivals(c.n).map(x => depRow(x)).join('') || `<p class="sub mt">${noBus()}</p>`}<p class="cap mt">개통 전이라 지금의 길가 정류장 기준이에요 · ${arrivalSrc(arrivals(c.n))}</p></section>
      <section class="card"><h2 class="h2">개통 뒤 타는 방법</h2>${crossPic()}</section>
      <div class="btns">${prev ? `<a class="btn g" href="#stop-${prev.n}">${ico('chevron-left', 's')}${prev.n}번</a>` : ''}${next ? `<a class="btn g" href="#stop-${next.n}">${next.n}번${ico('chevron-right', 's')}</a>` : ''}</div>
      <p class="cap">번호와 위치는 기린대로 BRT 실시계획안 위치도(전북도 공고 2025-03-27)에서 추정했어요. 정확한 이름은 전주시 발표 뒤 바뀔 수 있어요.</p>
    </div>`;
  }
  return `${topBar('정류장 고르기', '#mystop')}
  <div class="wrap">
    <p class="sub favn">별표를 누르면 내 정류장이 돼요 · <b>${S.favs.length} / 5곳</b></p>
    <label class="sr" for="filter">정류장 이름으로 찾기</label><input class="field" type="text" id="filter" data-act="filter" placeholder="정류장 이름으로 찾기 (예: 시청, 전북대)">
    <section class="card list" id="stoplist">${CENTRAL.map(c => `<div class="lis" data-name="${esc(c.near)}"><a class="li" href="#stop-${c.n}"><span class="ii${isFav(c.n) ? ' y' : ''}">${c.n}</span><span class="grow"><b>${esc(shortNear(c.near))}</b><small>${esc(c.gu)} ${esc(c.dong)}${jamAt(c.axis) ? ' · 근처 공사 중' : ''}${isFav(c.n) ? ' · 내 정류장' : ''}</small></span></a>${starBtn(c.n)}</div>`).join('')}</section>
    <section class="card list" id="stop-near" hidden><div class="row" style="padding-top:12px"><img src="brumi-map.png" alt="" style="width:72px"><p class="h2">혹시 이곳인가요?</p></div><div id="near-list"></div><p class="cap" style="padding:8px 0 12px">여기 없으면 이름을 조금 다르게 적어 주세요.</p></section>
    <p class="cap">호남제일문 쪽에서 한옥마을 쪽 순서 · 중앙정류장 ${CENTRAL.length}곳</p>
  </div>`;
};

pages.ask = () => {
  const qs = ['내 정류장 어디로 바뀌어요?', '공사 어디서 해요?', '길 가운데 정류장 어떻게 가요?', '언제 개통해요?'];
  const hello = `<div class="bot"><span class="av"><img src="brumi-front.png" alt=""></span><div class="bb"><p><b>안녕하세요, 브루미예요.</b></p><p>정류장 이름이나 궁금한 것을 말이나 글로 물어보세요.</p></div></div>`;
  return `${topBar('AI 물어보기', '', `<button class="pill" data-act="sound" aria-pressed="${!!S.sound}">${ico('volume', 's')}${S.sound ? '소리 켬' : '소리 끔'}</button>`)}
  <div class="chat" id="chat" aria-live="polite">${hello}${chat.join('')}</div>
  <div style="height:${chat.length ? 190 : 250}px"></div>
  <div class="dock">
    ${chat.length ? '' : `<div class="chips">${qs.map(q => `<button class="chip" data-act="askq" data-q="${q}">${q}</button>`).join('')}</div>`}
    <form data-act="ask"><label class="sr" for="q">질문</label><input id="q" placeholder="글로 적어도 돼요" maxlength="80" autocomplete="off"><button class="mic" type="button" data-act="voice" aria-pressed="false" aria-label="말로 묻기">${ico('microphone')}</button></form>
    <p role="status" id="ask-status" class="cap" style="margin-top:6px"></p>
  </div>`;
};

// 지도: 고른 것 하나만 보여 줘요 (지금 도로 → 막힘, 공사·혼잡 → 공사, 예정 노선 → 계획)
// 지도 안내 창: [접어도 보이는 것, 올리면 보이는 것]
const mapInfo = {
  now: () => { if (!DET) return ['<p class="lead2">지도를 불러오고 있어요</p>', '']; const secs = DET.sections.map((_, i) => secInfo(i));
    return [`<div class="row"><p class="lead2 grow">${esc(RD.busy && !RD.t ? '버스 속도를 재고 있어요' : AG.roadAdvice(secs, false).text)}</p><button class="ref" data-act="relook" aria-label="다시 확인">${ico('refresh', 's')}</button></div>${secStrip(secs)}<p class="cap">버스 속도로 본 추정${RD.t ? ' · ' + clockOf(RD.t) : ''}</p>`,
      `<h3 class="h3">어디로 운전하세요?</h3><div class="chips">${QUICK.map(q => `<button class="chip" data-act="mapgo" data-q="${q}">${q}</button>`).join('')}</div>`]; },
  work: () => [`<div class="row"><p class="lead2 grow">정류장 공사 중이에요</p><span class="cap">${checked} 확인</span></div>
      <div class="sbar5" role="img" aria-label="5단계 중 3단계 정류장 공사 진행 중">${STAGE.map((_, i) => `<i class="${i < NOW ? 'd' : i === NOW ? 'n' : ''}"></i>`).join('')}</div>
      <div class="slab5">${STAGE.map(([t], i) => `<span class="${i < NOW ? 'd' : i === NOW ? 'n' : ''}">${t}</span>`).join('')}</div>`,
    `<div style="display:grid;gap:8px">${WORK_SEC.map((w, i) => `<button class="seg-row${segOn === i ? ' on' : ''}" data-act="seg" data-i="${i}" aria-expanded="${segOn === i}" style="text-align:left"><span class="no">${i + 1}</span><span class="grow"><b>${w.n}</b><span class="sbar"><i style="width:${w.pct}%"></i></span></span><span class="pc">${Math.round(w.pct)}%</span></button>${segOn === i ? `<div class="wk1">${w.now.map(t => `<p>${esc(t)}</p>`).join('')}</div>` : ''}`).join('')}</div>
      <p class="cap">주황색은 누리집 11월 24일 안내의 공사·혼잡 구간이에요.</p>${ext(SRC.jbrt, '전주시 BRT 누리집')}`],
  chg: () => D ? changeInfo() : ['<p class="lead2">지도를 불러오고 있어요</p>', ''],
  plan: () => [`<p class="lead2">앞으로 이렇게 넓어질 계획이에요</p>${mapLegend()}<p class="cap">계획이라 바뀔 수 있어요.</p>`, ''],
};
const MODES = [['now', '지금 도로', 'road'], ['chg', '바뀌는 곳', 'bus-stop'], ['work', '공사', 'traffic-cone'], ['plan', '예정 노선', 'route']];
pages.map = () => {
  const trip = T.res && mapMode === 'now', [pk, more] = T.busy ? [thinker('길을 살펴보고 있어요'), ''] : trip ? tripParts(T.res, T.as).map(restyleHtml) : mapInfo[mapMode]();
  return `<h1 class="sr">지도</h1><div class="mapp${sheetUp && more ? ' up' : ''}">
    ${trip && !T.busy ? mapBox(tripMap(T.res)) : mapBox()}
    <div class="mtop">${mapSearch()}<div class="mchips" role="group" aria-label="지도에 볼 것">${MODES.map(([k, l, i]) => `<button data-act="mapmode" data-k="${k}" aria-pressed="${mapMode === k}">${ico(i, 's')}${l}</button>`).join('')}</div></div>
    <section class="msheet" aria-label="지도 안내"><div class="mpk" data-grab>${more ? `<button class="mh" data-act="sheettoggle" aria-expanded="${!!sheetUp}" aria-label="${sheetUp ? '안내 접기' : '안내 더 보기'}"><i></i></button>` : ''}${pk}</div>${more ? `<div class="mmore"${sheetUp ? '' : ' inert'}>${more}</div>` : ''}</section></div>`;
};
pages.work = pages.map;

pages.menu = () => `${topBar('메뉴')}
  <div class="wrap">
    <a class="card row acct" href="${S.user ? '#join-done' : '#login'}"><span class="ii">${ico('users')}</span><span class="grow"><b>${S.user ? esc(S.user.name) + '님' : '로그인하고 어디서나 쓰기'}</b><small>${S.user ? '내 정류장·알림이 저장돼 있어요' : '카카오·네이버·Google 간편 로그인'}</small></span><span class="chev">${ico('chevron-right')}</span></a>
    <a class="card row" href="#report" style="background:var(--brand);color:#fff"><span class="ii" style="width:48px;height:48px;border-radius:16px;background:var(--mine);color:var(--brand);display:grid;place-items:center">${ico('camera')}</span><span class="grow"><b style="font-size:var(--t-title)">불편한 곳 제보하기</b><br><span style="opacity:.85;font-size:var(--t-small)">사진이나 말로 알려 주세요</span></span>${ico('chevron-right')}</a>
    <a class="card row" href="#agent"><span class="aic g" style="width:48px;height:48px;border-radius:16px">${ico('sparkles')}</span><span class="grow"><b style="font-size:var(--t-title)">브루미 설정</b><br><span class="sub">말투 · 알림 시각 · 막힘 기준</span></span>${ico('chevron-right')}</a>
    <section class="card"><h2 class="h2">보기 편하게</h2><p class="sub">글자 크기를 골라 주세요. 크게는 글자가 18px 이상이에요.</p>
      <div class="seg seg2 mt" role="group" aria-label="글자 크기"><button data-act="setsize" data-v="0" aria-pressed="${!S.big}">보통</button><button data-act="setsize" data-v="1" aria-pressed="${!!S.big}" style="font-size:20px">크게</button></div>
      <button class="toggle mt" role="switch" aria-checked="${!!S.sound}" data-act="sound"><span>AI 답을 소리로 읽어 주기</span><span class="sw"></span></button></section>
    <section class="card list">${[
      ['#hello', 'player-play', '처음 안내 다시 보기', '브루미길에서 할 수 있는 것', ''],
      ['#first', 'walk', 'BRT 처음 타는 법', '그림과 영상으로 보기', ''],
      ['#family', 'users', '가족에게 보내기', '가족 도움 모드로 대신 정해 드려요', 'y'],
      ['#brt', 'info-circle', 'BRT 알아보기', '왜 하는지, 무엇이 바뀌는지', ''],
      ['#notice', 'speakerphone', '공지사항', '공사·통제·개통 소식', 'y'],
      ['#trees', 'tree', '나무 이사 정보', '중앙분리대 나무 252주', ''],
      ['#stops', 'bus-stop', '정류장 목록', `중앙정류장 ${CENTRAL.length}곳`, 'gy'],
      ['#report-mine', 'list-details', '내가 보낸 제보', `${S.reports.length}건`, 'gy']].map(([h, i, t, d, k]) => `<a class="li" href="${h}"><span class="ii ${k}">${ico(i)}</span><span class="grow"><b>${t}</b><small>${d}</small></span><span class="chev">${ico('chevron-right')}</span></a>`).join('')}</section>
    <section class="card list">
      <a class="li" href="tel:063-222-1000"><span class="ii gy">${ico('phone')}</span><span class="grow"><b>전화로 묻기</b><small>063-222-1000 전주시 대표</small></span></a>
      <a class="li" href="${SRC.insta}" target="_blank" rel="noopener"><span class="ii p">${ico('brand-instagram')}</span><span class="grow"><b>인스타그램 @jbrt_2026</b><small>새 창으로 열려요</small></span></a>
      <a class="li" href="#admin"><span class="ii gy">${ico('settings')}</span><span class="grow"><b>담당자 화면</b><small>시연용</small></span><span class="chev">${ico('chevron-right')}</span></a>
    </section>
  </div>`;

pages.first = () => `${topBar('BRT 처음 타는 법', '#home')}
  <div class="wrap">
    <section class="card"><p class="big">버스 정류장이<br><em>길 가운데</em>로 옮겨 가요</p><p class="sub mt">길가에서 기다리지 말고 횡단보도로 건너가 타요.</p></section>
    <section class="card">${crossPic()}</section>
    <div class="warn">${ico('alert-triangle', 's')}차도로 바로 건너지 말고 꼭 신호를 기다려요.</div>
    <section class="card"><h2 class="h2">영상으로 보기</h2><p class="sub">전주시BRT 유튜브 '슬기로운 전주 BRT 생활'</p><div class="list mt">${YT.map(([v, t]) => `<a class="li" href="https://www.youtube.com/watch?v=${v}" target="_blank" rel="noopener"><span class="ii r">${ico('player-play')}</span><b class="grow">${t}</b>${ico('external-link', 's')}</a>`).join('')}</div></section>
    <a class="btn p" href="#mystop">내 정류장 보러 가기</a>
  </div>`;

pages.brt = () => `${topBar('BRT 알아보기', '#menu')}
  <div class="wrap">
    <section class="card" style="background:var(--brand);color:#fff"><h2 class="h2">BRT가 뭐예요?</h2>${ABOUT.map(t => `<p style="margin-top:8px">${esc(t)}</p>`).join('')}</section>
    <div class="two">${FACTS.slice(0, 4).map(([v, k]) => `<div class="num"><small>${k}</small><b>${v}</b></div>`).join('')}</div>
    <section class="card"><h2 class="h2">무엇이 바뀌어요?</h2><table class="tbl mt"><caption class="sr">지금과 BRT 도입 뒤 비교</caption><tbody>${COMPARE.map(([k, a, b]) => `<tr><th scope="row">${k}</th><td>${a}<br><b>→ ${b}</b></td></tr>`).join('')}</tbody></table></section>
    <section class="card"><h2 class="h2">왜 하나요?</h2><div class="list">${WHY.map(([v, k, s]) => `<div class="li"><span class="ii">${ico('info-circle')}</span><span class="grow"><b>${k} ${v}</b><small>${s}</small></span></div>`).join('')}</div></section>
    <section class="card"><h2 class="h2">새로 생기는 것</h2><div class="list">${FACILITY.map(([t, d]) => `<div class="li"><span class="ii">${ico('circle-check')}</span><span class="grow"><b>${t}</b><small>${d}</small></span></div>`).join('')}</div></section>
    <section class="card"><h2 class="h2">아직 정해지지 않은 것</h2>${UNKNOWN.map(u => `<p class="row mt" style="gap:8px;align-items:flex-start">${ico('clock', 's')}${esc(u)}</p>`).join('')}<div class="mt">${ext(PAGES_SRC.about, '누리집 원문 보기')}</div></section>
    <p class="cap">전주시 기린대로 BRT 누리집 내용을 쉬운 말로 옮겼어요 · ${SRC.checked} 확인</p>
  </div>`;

pages.trees = () => `${topBar('나무 이사 정보', '#menu')}
  <div class="wrap">
    <section class="card"><p class="big">중앙분리대 나무<br><em>252주</em>가 이사해요</p><p class="sub mt">길 가운데 분리대에 있던 나무를 공원으로 옮겨요.</p></section>
    <section class="card list">${TREES_CENTER.map(([g, r, n, to]) => `<div class="li" style="align-items:flex-start;padding:14px 0"><span class="ii">${ico('tree')}</span><span class="grow"><b>${g} · ${r}</b><small>${esc(n)} → ${esc(to)}</small></span></div>`).join('')}</section>
    <p class="cap">누리집 표에는 1공구 69주 가운데 59주의 옮긴 곳만 적혀 있어요.</p>
    <section class="card"><h2 class="h2">길가 나무</h2><p class="mt">${TREES_STREET}</p>${kv(TREES_ROAD.map(([k, n, d]) => [k, `${n} <small class="sub">${d}</small>`]))}<div class="mt">${ext(PAGES_SRC.street, '이식 장소 지도 보기')}</div></section>
    <section class="card"><h2 class="h2">안전하게 이사하도록</h2>${steps(TREE_CARE.map(t => [t, '']))}</section>
    <section class="card"><h2 class="h2">시민과 함께 정했어요</h2>${steps(TREE_TALK.map(([d, t]) => [t, d]))}<p class="sub mt">주관 ${TREE_GROUP.host}</p></section>
    <p class="cap">전주시 기린대로 BRT 누리집 '가로·중앙 녹지 이식 안내' · ${SRC.checked} 확인</p>
  </div>`;

pages.notice = () => `${topBar('공지사항', '#home')}
  <div class="wrap">
    <section class="card list">
      <div class="li" style="align-items:flex-start;padding:14px 0"><span class="ii y">${ico('alert-triangle')}</span><span class="grow"><b>1월 10일 밤 금암광장 차로 통제 ${EX}</b><small>밤 10시 ~ 새벽 5시. 우회도로를 이용해 주세요. 시연용 예시 공지예요.</small></span></div>
      <div class="li" style="align-items:flex-start;padding:14px 0"><span class="ii">${ico('bus-stop')}</span><span class="grow"><b>임시 개통 2027년 2월 목표</b><small>전주시 12월 8일 발표. 남은 공사는 5월까지예요. 정확한 날짜는 발표 뒤 알려 드려요.</small></span></div>
      <div class="li" style="align-items:flex-start;padding:14px 0"><span class="ii">${ico('barrier-block')}</span><span class="grow"><b>공사·혼잡 구간 ${JAM.length}곳</b><small>${JAM.map(j => esc(j[2])).join(', ')}</small></span></div>
      <div class="li" style="align-items:flex-start;padding:14px 0"><span class="ii">${ico('tree')}</span><span class="grow"><b>중앙분리대 나무 252주 이사</b><small>옮겨 심는 곳은 나무 이사 정보에서 볼 수 있어요.</small></span></div>
    </section>
    ${ext(SRC.notice, '전북도 공고 원문')}${ext(SRC.insta, '인스타그램 공사 소식')}
  </div>`;


// 가족에게 보내기 · 가족 도움 모드
let famWho = '할머니', famOn = true;
const famMsg = () => { const c = stopBy(S.stop); return `${famWho === '다른 사람' ? '' : famWho + ', '}버스는 ${c.n}번 ${c.near.replace(/^기린대로\s?/, '').split('.')[0]} 중앙정류장에서 타세요. 횡단보도 건너서 길 가운데예요.`; };
pages.family = () => {
  const c = stopBy(S.stop);
  return `${topBar('가족에게 보내기', '#menu')}
  <div class="wrap">
    <section class="card"><h2 class="h2">누구에게 보낼까요?</h2>
      <div class="who">${[['할머니', 'y'], ['엄마', 'g'], ['다른 사람', '']].map(([n, k]) => `<button data-act="famwho" data-n="${n}" aria-pressed="${famWho === n}"><i class="${k}">${n === '다른 사람' ? '+' : n[0]}</i>${n}</button>`).join('')}</div>
      <h2 class="h2 mt2">이렇게 보내져요</h2>
      <div class="fmsg"><p id="fam-msg">${esc(famMsg())}</p><div class="lk"><img src="brumi-front.png" alt=""><span><b>브루미길 · 건너는 길 보기</b><small>누르면 길 안내가 열려요</small></span></div></div>
    </section>
    <button class="btn p" data-act="famimg">${ico('photo', 's')}${famWho === '다른 사람' ? '이미지로 보내기' : famWho + '께 이미지로 보내기'}</button>
    <button class="btn g" data-act="famcopy">${ico('copy', 's')}글로 복사하기</button>
    <p class="cap">정류장·건너는 길·오는 버스가 담긴 사진 한 장으로 보내져요.</p>
    <section class="card fam">
      <button class="fh" role="switch" aria-checked="${famOn}" data-act="famon"><span class="fi">${ico('users', 'l')}</span><span class="grow"><b>가족 도움 모드</b><span class="fd2">${famWho === '다른 사람' ? '가족' : famWho} 폰의 글자 크기와 내 정류장을 대신 정해 드려요</span></span><span class="sw"></span></button>
      ${famOn ? `<div class="fr"><span>글자 크게 보기</span><em>켜짐</em></div><div class="fr"><span>내 정류장</span><em>${c.n}번 ${esc(c.near.replace(/^기린대로\s?/, '').split('.')[0])}</em></div><div class="fr"><span>저상버스만 보기</span><em>켜짐</em></div>` : ''}
    <p class="cap mt">시연판이라 가족 도움 모드는 실제 폰에 적용되지 않아요.</p>
    </section>
    <p role="status" id="fam-status" class="cap"></p>
  </div>`;
};


pages.alerts = () => `${topBar('알림', '#home')}
  <div class="wrap">
    ${S.log.length ? `<section class="card list">${S.log.map(x => `<div class="li"><span class="ii y">${ico('bell-ringing')}</span><span class="grow"><b>${esc(x.m)}</b><small>브루미 출근 알림 · ${x.t}</small></span></div>`).join('')}</section>` : agentCard()}
    <h2 class="h2 mt">다른 알림 ${EX}</h2>
    <section class="card list">${[
      ['bus', '', '970번이 2정거장 전이에요', `${S.stop}번 정류장 · 지금 나서면 딱 맞아요 · 방금`, true],
      ['message-report', 'y', '보내 주신 제보를 고쳤어요', '시청 앞 인도 펜스 · 담당자가 치웠어요 · 1시간 전', true],
      ['barrier-block', 'r', '오늘 밤 금암광장 차로 통제', '밤 10시 ~ 새벽 5시 · 우회해 주세요 · 3시간 전', false],
      ['arrows-exchange', '', '내 버스 타는 곳이 바뀌어요', `2월부터 길 가운데 ${S.stop}번에서 타요 · 어제`, false],
      ['speakerphone', 'gy', '임시 개통 2027년 2월 목표', '전주시 12월 8일 발표', false]].map(([i, k, t, d, n]) => `<div class="li"><span class="ii ${k}">${ico(i)}</span><span class="grow"><b>${t}</b><small>${d}</small></span>${n ? '<span class="dotn"></span>' : ''}</div>`).join('')}</section>
    <p class="cap">아래쪽 알림 내용은 예시예요.</p>
  </div>`;

// 제보: 사진·말 → AI가 종류·위치·내용 정리 → 확인 → 보내기
const KINDS = [['work', '공사·길막힘', 'barrier-block'], ['move', '정류장 임시 이동', 'bus-stop'], ['slip', '미끄러워요', 'alert-triangle'], ['sign', '안내판이 헷갈려요', 'info-circle'], ['etc', '기타', 'message-report']];
const kindOf = k => KINDS.find(x => x[0] === k) || KINDS[4];
function guess(text) {
  const kind = /공사|막|펜스|통제|공사장/.test(text) ? 'work' : /옮|이동|없어졌|임시/.test(text) ? 'move' : /미끄|얼|눈|빙판|물/.test(text) ? 'slip' : /안내|표지|방향|헷갈/.test(text) ? 'sign' : 'etc';
  const words = text.split(/\s+/).map(w => w.replace(/(에서|으로|로|에|앞|은|는|이|가|을|를)$/, '')).filter(w => w.length > 1);
  const hit = CENTRAL.find(c => c.near.split(/[.\s]/).map(w => w.replace('기린대로', '')).some(n => n.length > 1 && words.some(w => n.includes(w) || w.includes(n))));
  return { kind, stop: hit ? hit.n : S.stop, found: !!hit };
}
pages.report = arg => {
  if (arg === 'mine') return `${topBar('내가 보낸 제보', '#menu')}<div class="wrap">${S.reports.length ? `<section class="card list">${S.reports.slice().reverse().map(r => `<div class="li"><span class="ii y">${ico(kindOf(r.kind)[2])}</span><span class="grow"><b>${kindOf(r.kind)[1]} · ${r.stop}번</b><small>${esc(r.text)} · ${r.t}</small></span><span class="tag g">접수</span></div>`).join('')}</section>` : `<section class="card"><p class="big">아직 보낸 제보가 없어요</p><a class="btn p mt" href="#report">제보하기</a></section>`}<p class="cap">이 기기에만 저장돼요.</p></div>`;
  if (arg === 'done') return `${topBar('제보 완료', '#home')}<div class="wrap"><section class="card" style="text-align:center"><span style="color:var(--brand)">${ico('circle-check', 'l')}</span><p class="big mt">제보를 받았어요</p><p class="sub mt">시연판이라 이 기기에만 저장했어요. 실제 서비스에서는 처리 결과를 알려 드려요.</p><a class="btn p mt" href="#report-mine">내 제보 보기</a><a class="btn g mt" href="#home">처음으로</a></section></div>`;
  if (arg === 'confirm' && draft) {
    const k = kindOf(draft.kind), c = stopBy(draft.stop);
    return `${topBar('이렇게 보낼까요?', '#report')}
    <div class="wrap">
      <div class="flow"><span class="d">1 알려 주기</span>${ico('chevron-right', 's')}<span class="c">2 확인</span>${ico('chevron-right', 's')}<span>3 보내기</span></div>
      <section class="card">
        <div class="row"><span class="av" style="width:40px;height:40px;border-radius:13px;background:var(--brand-soft);overflow:hidden"><img src="brumi-smile.png" alt="" style="width:40px"></span><p class="grow"><b>AI가 정리했어요.</b><br><span class="sub">틀린 곳은 눌러서 고쳐 주세요.</span></p></div>
        ${draft.photo ? `<div class="ph mt"><img src="${draft.photo}" alt="넣은 사진"></div>` : ''}
        <div class="mt">
          <div class="fd"><small>종류</small><label class="sr" for="rk">종류</label><select id="rk" data-act="dkind">${KINDS.map(([v, l]) => `<option value="${v}"${v === draft.kind ? ' selected' : ''}>${l}</option>`).join('')}</select></div>
          <div class="fd"><small>위치</small><label class="sr" for="rs">위치</label><select id="rs" data-act="dstop">${stopOptions(draft.stop)}</select></div>
          <div class="fd"><small>내용</small><b>${esc(draft.text)}</b></div>
        </div>
        ${draft.found ? '' : `<p class="cap mt">${ico('info-circle', 's')}위치는 내 정류장(${c.n}번)으로 넣어 두었어요. 다른 곳이면 바꿔 주세요.</p>`}
      </section>
      <p class="cap">얼굴과 차 번호판이 나오지 않게 해 주세요. 이름과 전화번호는 적지 마세요.</p>
      <div class="btns"><a class="btn g" href="#report">다시 쓰기</a><button class="btn p" data-act="sendrep">${ico('send', 's')}이대로 보내기</button></div>
    </div>`;
  }
  return `${topBar('불편한 곳 제보', '#home')}
  <div class="wrap">
    <div class="flow"><span class="c">1 알려 주기</span>${ico('chevron-right', 's')}<span>2 확인</span>${ico('chevron-right', 's')}<span>3 보내기</span></div>
    <p class="big">사진이나 말로<br>알려 주세요</p><p class="sub">종류와 위치는 AI가 채워요. 시연판이라 전주시에 보내지지 않아요.</p>
    <form class="card" data-act="report">
      <div class="pick2">
        <label style="background:var(--brand);color:#fff"><span class="o" style="background:var(--mine);color:var(--brand)">${ico('camera', 'l')}</span><span id="ph-l">사진 찍기</span><input type="file" id="rep-photo" name="photo" accept="image/*" capture="environment" hidden data-act="photo"></label>
        <span class="pick-voice"><button type="button" class="mic big" data-act="repvoice" aria-pressed="false" aria-label="말로 하기">${ico('microphone', 'l')}</button><span id="rv-l">말로 하기</span></span>
      </div>
      <label for="rep-text" class="sub" style="display:block;margin-top:16px">무엇이 불편했나요?</label>
      <textarea id="rep-text" name="text" rows="3" required placeholder="예: 시청 앞 인도가 공사 펜스로 막혀서 차도로 돌아가요" style="margin-top:6px"></textarea>
      <p role="status" id="rep-status" class="cap" style="margin-top:6px"></p>
      <button class="btn p mt">${ico('sparkles', 's')}AI에게 정리 맡기기</button>
    </form>
    <section class="card"><h2 class="h2">제보는 이렇게 처리돼요</h2>${steps([['받기', '사진·글·전화로 받아요.'], ['AI 정리', '종류를 나누고 같은 곳 제보는 묶어요.'], ['담당 확인', '안전 문제는 바로, 나머지는 하루 두 번 확인해요.'], ['결과 알리기', '처리 결과를 알려 드려요.']])}</section>
    <a class="btn g" href="tel:063-222-1000">${ico('phone', 's')}전화로 알리기 063-222-1000</a>
  </div>`;
};

pages.admin = () => `${topBar('담당자 화면', '#menu', EX)}
  <div class="wrap">
    <div class="two">${[['긴급 제보', 2], ['오늘 제보', 14 + S.reports.length], ['처리 중', 6], ['이번 주 고친 곳', 9]].map(([k, v], i) => `<div class="num"><small>${k}</small><b${i ? '' : ' style="color:var(--alert)"'}>${v}건</b></div>`).join('')}</div>
    <section class="card"><h2 class="h2">최근 제보 ${EX}</h2><div class="list">${[['r', '안전', '19번 시청 앞 인도 공사 펜스 쓰러짐', '09:12'], ['y', '안내', '12번 전북대 안내판 방향 표시 헷갈림', '08:40'], ['', '시설', '14번 금암광장 대기 의자 부족', '어제']].map(([c, k, t, d]) => `<div class="li"><span class="tag ${c}">${k}</span><span class="grow"><b>${t}</b><small>${d}</small></span></div>`).join('')}</div></section>
    <form class="card" data-act="notice"><h2 class="h2">공지 쓰기</h2><label class="sub" for="ntc-t" style="display:block;margin-top:12px">제목</label><input class="field" type="text" id="ntc-t" name="t" required placeholder="예: 1월 10일 밤 금암광장 차로 통제" style="margin-top:6px"><button class="btn p mt">공지 올리기</button><p role="status" class="cap mt" id="notice-status"></p></form>
  </div>`;

// ---------- AI 물어보기 (시연: 질문 낱말로 알맞은 답과 화면을 보여 줘요) ----------
function bot(html, acts = '') {
  return `<div class="bot"><span class="av"><img src="brumi-front.png" alt=""></span><div class="bb">${html}${acts ? `<div class="acts">${acts}</div>` : ''}</div></div>`;
}
function reply(q) {
  const words = q.split(/\s+/).map(w => w.replace(/(에서|으로|로|에|가려면|가요|은|는|이|가|을|를|앞)$/, '')).filter(w => w.length > 1 && !/정류장|버스|어디|기린대로/.test(w));
  const hit = CENTRAL.find(c => c.near.split(/[.\s]/).map(w => w.replace('기린대로', '')).some(n => n.length > 1 && words.some(w => n.includes(w))));
  const say = '<button data-act="say" class="g">' + ico('volume', 's') + '다시 듣기</button>';
  if (hit) {
    const a = arrivals(hit.n)[0];
    return bot(`<p>${esc(shortNear(hit.near))} 근처는 <em>${hit.n}번 중앙정류장</em>이에요.</p><p>개통하면 길 가운데에서 타요. 횡단보도로 건너가세요.</p>${a ? `<div class="mini">${depRow(a, true)}</div><p class="cap mt">도착 시간은 예시예요</p>` : ''}`,
      `<a href="#stop-${hit.n}">${ico('map-pin', 's')}정류장 보기</a><button data-act="mystop" data-n="${hit.n}" class="y">${ico('check', 's')}내 정류장으로</button><a href="#family" class="g">${ico('users', 's')}가족에게 보내기</a>${say}`);
  }
  if (/공사|막혀|혼잡|우회|통제/.test(q)) return bot(`<p>지금 공사·혼잡 구간은 <em>${JAM.length}곳</em>이에요.</p><p>${JAM.slice(0, 3).map(j => esc(j[2])).join(', ')} 등이에요. 전체 공정률은 ${workPct()}%예요.</p>`, `<a href="#map">${ico('map', 's')}지도에서 보기</a>${say}`);
  if (/개통|언제|끝나/.test(q)) return bot(`<p>임시 개통은 <em>2027년 2월</em>이 목표예요. 약 ${dday()}일 남았어요.</p><p>정확한 날짜는 전주시 발표 뒤 알려 드려요.</p>`, `<a href="#notice">${ico('speakerphone', 's')}공지 보기</a>${say}`);
  if (/어떻게|건너|타요|타는|가운데|처음/.test(q)) return bot(`<p>길 가운데 정류장은 <em>횡단보도로 건너서</em> 가요.</p>${steps(RIDE.slice(0, 2), 0)}`, `<a href="#first">${ico('walk', 's')}4단계 모두 보기</a>${say}`);
  if (/저상|휠체어|유모차/.test(q)) return bot(`<p>내 정류장 화면에서 <em>저상버스만 보기</em>를 켜면 저상버스만 보여요.</p>`, `<a href="#mystop">${ico('wheelchair', 's')}내 정류장 보기</a>${say}`);
  if (/정류장|바뀌/.test(q)) { const c = stopBy(S.stop); return bot(`<p>내 정류장은 <em>${c.n}번</em>, ${esc(shortNear(c.near))} 앞 길 가운데로 바뀌어요.</p>`, `<a href="#mystop">${ico('bus-stop', 's')}내 정류장 보기</a>${say}`); }
  if (/불편|제보|신고|고장/.test(q)) return bot(`<p>사진 한 장이나 말 한마디로 제보할 수 있어요.</p>`, `<a href="#report">${ico('camera', 's')}제보하기</a>${say}`);
  if (/나무/.test(q)) return bot(`<p>중앙분리대 나무 <em>252주</em>를 공원으로 옮겨 심어요.</p>`, `<a href="#trees">${ico('tree', 's')}나무 이사 정보</a>${say}`);
  return bot(`<p><b>이걸 찾으셨을까요?</b></p><p class="cap" style="margin-top:6px">다르게 한 번 더 말씀해 주시면 다시 찾아볼게요. 전화 063-222-1000으로 물어보셔도 돼요.</p>`, `<a href="#mystop">${ico('bus-stop', 's')}내 정류장</a><a href="#map">${ico('map', 's')}공사 구간</a><a href="#first">${ico('walk', 's')}처음 타는 법</a>`);
}
function speak(el) {
  if (!('speechSynthesis' in window) || !el) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(el.querySelector('.bb').innerText.split('\n').filter(t => !/다시 듣기|보기|내 정류장으로/.test(t)).join(' '));
  u.lang = 'ko-KR'; u.rate = .95; setVoice(u); speechSynthesis.speak(u);
}
function ask(q) {
  q = q.trim(); if (!q) return;
  if (location.hash !== '#ask') { pending = q; location.hash = '#ask'; return; }
  chat.push(`<div class="me">${esc(q)}</div>`, reply(q));
  render(true);
  if (S.sound) speak([...document.querySelectorAll('#chat .bot')].pop());
}
let pending = '', rec = null;
function listen(onText, status, btn) {
  const R = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!R) { status.textContent = '여기서는 마이크를 쓸 수 없어요. 글로 적어 주시면 바로 찾아 드릴게요.'; return; }
  if (rec) { rec.abort(); rec = null; status.textContent = '듣기를 멈췄어요.'; btn?.setAttribute('aria-pressed', 'false'); return; }
  rec = new R(); rec.lang = 'ko-KR'; status.textContent = '듣고 있어요. 다시 누르면 멈춰요.'; btn?.setAttribute('aria-pressed', 'true');
  rec.onresult = e => onText(e.results[0][0].transcript);
  rec.onerror = () => { status.textContent = '한 번 더 말씀해 주시겠어요? 글로 적어 주셔도 돼요.'; };
  rec.onend = () => { rec = null; btn?.setAttribute('aria-pressed', 'false'); };
  try { rec.start(); } catch { rec = null; }
}

// ---------- 화면 바꾸기 ----------
const TABS = { alerts: '#home', family: '#menu', home: '#home', mystop: '#mystop', stops: '#mystop', ask: '#ask', map: '#map', work: '#map', menu: '#menu', brt: '#menu', trees: '#menu', notice: '#home', first: '#home', report: '#menu', admin: '#menu' };
const TITLES = { alerts: '알림', family: '가족에게 보내기', home: '홈', mystop: '정류장', stops: '정류장 고르기', ask: 'AI 물어보기', map: '지도', work: '지도', menu: '메뉴', brt: 'BRT 알아보기', trees: '나무 이사', notice: '공지사항', first: '처음 타는 법', report: '제보', admin: '담당자' };
function render(keep) {
  const h = location.hash.replace(/^#/, '') || 'home';
  const m = h.match(/^(stop|report)-(\w+)$/);
  let page = m ? (m[1] === 'stop' ? 'stops' : 'report') : h;
  if (!pages[page]) page = 'home';
  const arg = m?.[2];
  // 다시 그려도 걷는 영상과 옆으로 넘긴 자리는 그대로 둬요
  const main = $('#main'), vid = keep && main.querySelector('.hero .scn'), hey = keep && main.querySelector('.hero .hey'), mo = motionBefore(main), bars = keep ? seenBars(main) : [], hs = keep ? [...main.querySelectorAll('.hs,.chips')].map(e => e.scrollLeft) : [];
  main.innerHTML = pages[page](arg) + (page === 'ask' ? '' : foot());
  if (keep) main.querySelector('.hero')?.classList.add('still0');
  favPlace(main); watchBars(main, bars); motionAfter(main, keep, mo);
  if (vid && main.querySelector('.hero .scn')) keepWalking(main, vid, hey);
  if (hs.some(Boolean)) main.querySelectorAll('.hs,.chips').forEach((e, i) => { if (hs[i]) e.scrollLeft = hs[i]; });
  paintMap();
  if (!keep) onShow(page, arg);
  const cur = TABS[page];
  document.querySelectorAll('.tabbar a').forEach(a => a.getAttribute('href') === cur ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  document.title = `${TITLES[page] || '홈'} · 브루미길`;
  if (page === 'ask') { const c = $('#chat'); const me = [...main.querySelectorAll('#chat .me')].at(-1); scrollTo(0, me ? me.getBoundingClientRect().top + scrollY - 12 : 0); if (pending) { const q = pending; pending = ''; ask(q); } }
  else if (!keep) scrollTo(0, 0);
}
// 뒤로 가면 보던 자리로 돌아가요
history.scrollRestoration = 'manual';
const trail = [[location.hash || '#home', 0]];
addEventListener('scroll', () => { if (trail.at(-1)[0] === (location.hash || '#home')) trail.at(-1)[1] = scrollY; }, { passive: true });
function go() {
  const h = location.hash || '#home', back = trail.at(-2)?.[0] === h;
  navDir = back ? -1 : 1;
  if (back) trail.pop(); else trail.push([h, 0]);
  const y = trail.at(-1)[1]; render(); if (back && h !== '#ask') scrollTo(0, y);
}
// 화면을 새로 열 때만 실시간 정보를 물어요 (하루 호출 한도를 아끼려고)
function onShow(page, arg) {
  if (!D) return;
  if (page === 'home' || page === 'mystop') lookArrivals(S.stop);
  if (page === 'stops' && arg) lookArrivals(+arg);
  if (page === 'map') { MV = null; paintMap(); if (mapMode === 'now') roadLook().then(() => { if (location.hash === '#map') render(true); }); }
  if (page === 'alerts' && S.log.some(x => !x.seen)) { S.log.forEach(x => { x.seen = true; }); save(); }
}
const foot = () => `<footer class="foot">브루미길 · 전주 기린대로 BRT 안내 (시연판)<br>공사 현황 출처: <a href="${SRC.jbrt}" target="_blank" rel="noopener">전주시 기린대로 BRT 누리집</a> · 전화 <a href="tel:063-222-1000">063-222-1000</a><br>사진: 기린대로 정류장 현장 촬영 (2025.12)<br>'예시'라고 적힌 정보는 실제가 아니에요. 타기 전에 현장 표지판을 확인해 주세요.</footer>`;
function setBig(v) { S.big = v; save(); document.documentElement.classList.toggle('large', S.big); render(true); }

addEventListener('hashchange', go);
document.addEventListener('click', e => {
  const t = e.target.closest('[data-act]'); if (!t || t.tagName === 'FORM' || t.tagName === 'SELECT' || t.tagName === 'INPUT') return;
  const a = t.dataset.act;
  if (a === 'size') setBig(!S.big);
  if (a === 'setsize') setBig(t.dataset.v === '1');
  if (a === 'low') { S.low = !S.low; save(); render(true); }
  if (a === 'sound') { S.sound = !S.sound; save(); render(true); }
  if (a === 'mystop') { if (!favAdd(+t.dataset.n)) return; if (location.hash === '#ask') { chat.push(bot(`<p>내 정류장을 <em>${S.stop}번</em>으로 정했어요.</p>`)); render(true); } else render(true); }
  if (a === 'seg') { const i = +t.dataset.i; segOn = segOn === i ? -1 : i; render(true); }
  if (a === 'askq') ask(t.dataset.q);
  if (a === 'famwho') { famWho = t.dataset.n; render(true); }
  if (a === 'famon') { famOn = !famOn; render(true); }
  if (a === 'famcopy') { const st = $('#fam-status'); navigator.clipboard?.writeText(famMsg()).then(() => { toast('글을 복사했어요. 카톡에 붙여 넣어 보내 주세요'); }).catch(() => { st.textContent = '위 메시지를 길게 눌러 복사해 주세요.'; }) ?? (st.textContent = '위 메시지를 길게 눌러 복사해 주세요.'); }
  if (a === 'say') speak(t.closest('.bot'));
  if (a === 'voice') listen(txt => { $('#q').value = txt; ask(txt); }, $('#ask-status'), t);
  if (a === 'repvoice') listen(txt => { const ta = $('#rep-text'); ta.value = (ta.value ? ta.value + ' ' : '') + txt; }, $('#rep-status'), t);
  if (a === 'sendrep' && draft) { S.reports.push({ kind: draft.kind, stop: draft.stop, text: draft.text, t: new Date().toLocaleString('ko-KR', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' }) }); draft = null; save(); location.hash = '#report-done'; }
});
document.addEventListener('change', e => {
  const a = e.target.dataset.act;
  if (a === 'dkind' && draft) draft.kind = e.target.value;
  if (a === 'dstop' && draft) { draft.stop = +e.target.value; draft.found = true; }
  if (a === 'photo') { const f = e.target.files?.[0]; if (!f) return; const r = new FileReader(); r.onload = () => { photo = r.result; $('#ph-l').textContent = '사진 넣었어요'; }; r.readAsDataURL(f); }
});
let photo = '';
document.addEventListener('input', e => {
  if (e.target.dataset.act !== 'filter') return;
  const q = e.target.value.trim();
  let shown = 0;
  document.querySelectorAll('#stoplist .lis').forEach(l => { l.hidden = q && !l.dataset.name.includes(q); if (!l.hidden) shown++; });
  $('#stoplist').hidden = !shown;
  const near = $('#stop-near'); if (!near) return;
  near.hidden = shown > 0;
  if (!shown) {
    const chars = [...q.replace(/\s/g, '')];
    const score = c => chars.filter(ch => c.near.includes(ch)).length;
    const best = CENTRAL.map(c => [score(c), c]).filter(x => x[0] >= Math.min(2, chars.length)).sort((a, b) => b[0] - a[0]).slice(0, 3).map(x => x[1]);
    const list = best.length ? best : [stopBy(S.stop), stopBy(12), stopBy(15)];
    $('#near-list').innerHTML = list.map(c => `<a class="li" href="#stop-${c.n}"><span class="ii">${ico('map-pin')}</span><span class="grow"><b>${esc(shortNear(c.near))}</b><small>${c.n}번 중앙정류장</small></span><span class="chev">${ico('chevron-right')}</span></a>`).join('');
  }
});
document.addEventListener('submit', e => {
  const f = e.target, a = f.dataset.act; if (!a) return; e.preventDefault();
  if (a === 'ask') { const q = $('#q').value; $('#q').value = ''; ask(q); }
  if (a === 'report') { const text = $('#rep-text').value.trim(); if (!text) return; draft = Object.assign({ text, photo }, guess(text)); photo = ''; location.hash = '#report-confirm'; }
  if (a === 'notice') { $('#notice-status').textContent = '공지를 올렸어요 (시연: 이 화면에서만 보여요).'; f.reset(); }
});
document.documentElement.classList.toggle('large', !!S.big);
