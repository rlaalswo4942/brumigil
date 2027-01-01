// 브루미길 앱: design/brumigil-v1 시안 화면에 실제 시간표·실시간 도착·지도·에이전트를 연결했어요
// 주소 뒤 #이름으로 화면을 바꾸는 한 페이지 앱이에요. node app/serve.mjs로 열어요.
// 아래 탭: 홈 · 정류장 · AI 물어보기 · 지도 · 메뉴
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const ico = (n, c = '') => `<svg class="ic ${c}" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICONS[n] || ''}</svg>`;
const ext = (href, text, cls = 'btn g') => `<a class="${cls}" href="${href}" target="_blank" rel="noopener">${text} ${ico('external-link', 's')}<span class="sr">(새 창)</span></a>`;
const EX = '<span class="tag ex">예시</span>';

// 상태 (이 기기에만 저장)
let saved = {}; try { saved = JSON.parse(localStorage.getItem('brumigil') || '{}'); } catch {}
const S = Object.assign({ stop: 19, reports: [], big: false, low: false, sound: false, agent: null, cfg: {}, log: [] }, saved);
S.size ||= S.big ? '1' : 'auto'; // 예전에 '크게'를 골라 둔 사람은 그대로 크게
if (!CENTRAL.some(c => c.n === S.stop)) S.stop = saved.stop = 19; // 저장값이 망가졌으면 처음 값으로
// 정류장을 직접 정했는지. 안 정했으면 19번을 보기로 보여 줘요
S.own = saved.own ?? ((saved.favs || []).length > 1 || (!!saved.stop && saved.stop !== 19));
S.favs = [...new Set([S.stop, ...(S.favs || [])])].filter(n => CENTRAL.some(c => c.n === n)).slice(0, 5).sort((a, b) => (saved.favs || []).indexOf(a) - (saved.favs || []).indexOf(b));
S.cities = (Array.isArray(S.cities) ? S.cities : []).filter(c => typeof c?.n === 'string' && Number.isFinite(c.lat) && Number.isFinite(c.lng)).slice(0, 5); // 기린대로 밖에서 담은 정류장 (city.js)
S.cityOn = typeof S.cityOn === 'string' ? S.cityOn : '';
let helloOn = !S.seen; // 처음 안내를 보는 중 (정류장을 고르러 가도 안내로 돌아와요)
const save = () => { try { localStorage.setItem('brumigil', JSON.stringify({ own: S.own, stop: S.stop, reports: S.reports, big: S.big, size: S.size, low: S.low, sound: S.sound, user: S.user, accts: S.accts, agent: S.agent, cfg: S.cfg, log: S.log, side: S.side, sides: S.sides, favs: S.favs, cities: S.cities, cityOn: S.cityOn, seen: S.seen, voice: S.voice, trips: S.trips, recent: S.recent })); } catch {} };
let chat = [], draft = null, segOn = -1;

// 계산
const workRange = () => { const p = WORK_SEC.map(x => Math.round(x.pct)); return `${Math.min(...p)}~${Math.max(...p)}%`; }; // 누리집에는 구간별 공정률만 있어요. 전체를 하나로 계산해 보여 주지 않아요
const OPEN = Infinity; // 개통한 때부터 '개통으로 바뀐 점' 화면이 나와요. 날짜가 발표되면 new Date('2027-02-28T00:00:00+09:00')처럼 적어 주세요
const stopBy = n => CENTRAL.find(c => c.n === +n) || CENTRAL[0];
// '기린대로.원대한방병원'처럼 길 이름이 앞에 붙은 정류장도 이름이 비지 않게 다듬어요
const nameParts = s => { const p = String(s || '').replace(/^기린대로[\s.]*/, '').split('.').map(x => x.trim()).filter(Boolean); return p.length ? p : [String(s || '').trim()]; };
const shortNear = s => nameParts(s).join(' · ');
const jamAt = axis => JAM.find(([a, b]) => axis >= a - 150 && axis <= b + 150);
const checked = SRC.checked.slice(5).replace('-', '.');

const walkMin = () => AG.rules.walkMin; // 메뉴 > 브루미 설정에서 바꿔요

// ---------- 공통 조각 ----------
function depRow(a, small = false, plain = false) { // plain: 위에 이미 "시간표 추정"이라고 적혀 있으면 줄마다 또 적지 않아요
  return `<div class="dep"><span class="rb${a.low === false ? ' l' : ''}">${a.r}</span><div class="grow"><b>${a.d}</b><span class="cap">${plain && a.low == null && !S.low ? '' : lowText(a)}</span></div><div class="t"><b>${a.m < 1 ? '<span class="soon">곧 도착</span>' : inMin(a.m)}</b>${small || farOff(a.m) ? '' : `<span class="cap" style="justify-content:flex-end">${clock(a.m)}쯤</span>`}</div></div>`;
}
const lowText = a => a.low ? ico('wheelchair', 's') + '저상버스' : a.low === false ? '일반버스' : S.low ? '저상 확인 안 됨' : a.live ? '실시간' : '시간표 기준';
function clock(min) {
  const d = new Date(Date.now() + min * 60000), h = d.getHours();
  return `${h < 12 ? '오전' : '오후'} ${h % 12 || 12}시 ${d.getMinutes()}분`;
}
function goBox(n, a, next = false, w = walkMin(n)) { // next: 위에 적은 버스가 아니라 그다음에 오는 같은 번호
  const left = a ? a.m - w : 0, no = a ? `${next ? '다음 ' : ''}${a.r}번은 ` : '';
  const t = !a ? noBus() : left < 0 ? `${no}놓치기 쉬워요` : left <= 2 ? `${no}지금 나서면 딱 맞아요` : `${no}${farOff(left) ? busAt(left) : left + '분 뒤'}에 나서면 돼요`;
  return `<div class="go">${ico('walk')}<b>${t}</b><small>걸어서 약 ${w}분</small></div>`;
}
function steps(list, on = -1) {
  return `<div class="steps">${list.map(([t, d], i) => `<div class="st${i === on ? ' on' : i < on ? ' d' : ''}"><span class="n">${i + 1}</span><div><b>${t}</b>${d ? `<small>${d}</small>` : ''}</div></div>`).join('')}</div>`;
}
function stopOptions(sel) {
  return CENTRAL.map(c => `<option value="${c.n}"${c.n === sel ? ' selected' : ''}>${c.n}번 · ${esc(shortNear(c.near).split(" · ")[0])}</option>`).join('');
}
const topBar = (title, back = '', act = '') => `<header class="top">${back ? `<a class="back" href="${back}" aria-label="뒤로">${ico('chevron-left', 'l')}</a>` : ''}<h1>${title}</h1>${act ? `<div class="act">${act}</div>` : ''}</header>`;
// 글자 크기: auto는 휴대폰 설정을 따라가고, 0 작게(12) m 중간(15) 1 크게(18)는 고른 크기로 고정해요
const SIZES = [['auto', '자동'], ['0', '작게'], ['m', '중간'], ['1', '크게']], sizeNow = () => S.size;
const SIZE_NEXT = { 0: 'm', m: '1', 1: '0' }, sizeName = v => SIZES.find(x => x[0] === v)[1];
const sizeTell = () => `글자 크기 ${sizeName(sizeShown())}, 누르면 ${sizeName(SIZE_NEXT[sizeShown()])}`;
// 홈 위의 동그란 단추: 누를 때마다 작게, 중간, 크게로 바로 바뀌어요. 아래 점 세 개가 지금 크기를 알려 줘요. 크게 다음은 작게라서 그때만 +가 −로 바뀌어요
const sizeDots = () => `<span class="szd" aria-hidden="true">${SIZES.slice(1).map(([v]) => `<u${v === sizeShown() ? ' class="on"' : ''}></u>`).join('')}</span>`;
const sizeDot = () => `<button class="bell szb s${sizeShown()}" data-act="size" aria-label="${sizeTell()}"><b aria-hidden="true">가<sup>${S.big ? '−' : '+'}</sup></b>${sizeDots()}</button>`;
const sizeBtn = () => `<button class="pill" data-act="size" aria-label="${sizeTell()}">${ico('text-size', 's')}글자 ${sizeName(sizeShown())}</button>`;

const SEC_RANGE = [[0, 3770], [3770, 7100], [7100, ROAD_LEN]];
// 홈 공사 진행 카드. WKV: 'B' 단계 아이콘(지금 단계가 차오름), 'C' 막대 + 큰 개통 제목
var WKV = 'C'; // 12-29 혜린: C안(막대 + 큰 개통 제목)으로 정함
const STAGE = [['착공', 'shovel'], ['인도', 'walk'], ['정류장', 'bus-stop'], ['개통', 'bus'], ['마무리', 'circle-check']];
const NOW = 2; // 지금 단계: 중앙 정류장·차로 공사 (전주시 발표 기준)
function wkCard() {
  const head = `<div class="row"><span class="tag r">${ico('traffic-cone', 's')}공사 중</span><span class="sub">전주시 누리집 ${checked} 확인</span></div>
      <p class="big mt"><em>2027년 2월</em> 임시 개통 목표</p>
      <p class="sub">정확한 날짜는 발표 전 · 구간별 ${workRange()} 진행</p>`;
  const foot = `<div class="go2"><i></i>지금 <b style="color:var(--ink);margin-left:calc(4*var(--u))">정류장 공사 중</b><strong>지도 ${ico('chevron-right', 's')}</strong></div>`;
  if (WKV === 'C') return `<a class="card wk wkc" href="#map" aria-label="공사 진행 상황, 지도에서 보기">${head}
      <div class="sbar5" role="img" aria-label="5단계 중 3단계 정류장 공사 진행 중">${STAGE.map((_, i) => `<i class="${i < NOW ? 'd' : i === NOW ? 'n' : ''}"></i>`).join('')}</div>
      <div class="slab5">${STAGE.map(([t], i) => `<span class="${i < NOW ? 'd' : i === NOW ? 'n' : ''}">${t}</span>`).join('')}</div></a>`;
  return `<a class="card wk wkb" href="#map" aria-label="공사 진행 상황, 지도에서 보기">${head}
      <div class="stage2">${STAGE.map(([t, n], i) => `<span class="${i < NOW ? 'd' : i === NOW ? 'n' : ''}"><i>${i === NOW ? '<b class="fill"></b>' : ''}${ico(i < NOW ? 'check' : n)}</i>${t}${i === NOW ? '<small>진행 중</small>' : ''}</span>`).join('')}</div>${foot}</a>`;
}

// ---------- 화면 ----------
const pages = {};

pages.home = () => {
  const c = stopBy(S.stop), my = cityMine(), a = my ? cityArr(my) : arrivals(c.n), f = a[0], own = favOwn(); // my: 기린대로 밖의 내 정류장
  const one = onceEach(a), ok = x => x.m >= walkMin(c.n), can = one.find(ok) || a.find(ok) || f, two = can !== f && one.includes(can) ? can : one[1]; // 걸어가서 탈 수 있는 버스를 둘째 줄에. 같은 버스를 두 줄로 적지 않아요
  const allT = !a.some(x => x.live); // allT: 모두 시간표로 낸 추정
  const notices = [
    ['alert-triangle', '1월 10일 밤 금암광장 차로 통제', '밤 10시 ~ 새벽 5시', 'ride-now', true, '#notice-road'],
    ['tree', '중앙분리대 나무 252그루 이사', '옮겨 심는 곳 보기', 'road-now', false, '#trees']];
  return `
  <section class="hero" aria-label="브루미 인사">
    <div class="scn" aria-hidden="true"><i class="l1"></i><i class="l2"></i><i class="l3"></i><i class="l4"></i></div>
    <div class="bar"><span class="logo"><img src="logo.svg" alt="" width="38" height="38"><img class="wm" src="wordmark.svg" alt="전주버스ON" width="156" height="28"></span>${sizeDot()}<a class="bell" href="#alerts" aria-label="알림">${ico('bell')}${S.log.some(x => !x.seen) || newsNew().length ? '<i></i>' : ''}</a></div>
    <button class="hey" data-act="hey" aria-label="브루미에게 인사하기"><i class="spr walk"></i><i class="spr wave"></i></button>
    <a class="bub" href="${own ? '#mystop' : '#ask'}" aria-live="polite">${!own ? `<b>${heyHello()}</b>` : f ? `<b><em>${f.r}번</em>${firstBus(f.m) ? ' 첫차가' : '이'}<br> ${f.m < 1 ? '곧 도착해요!' : (farOff(f.m) ? busAt(f.m) : f.m + '분 뒤') + '에 와요!'}</b>` : `<b>${D ? '오늘 버스가<br> 모두 끝났어요' : '안녕하세요,<br> 브루미예요!'}</b>`}<small>${own ? '내 정류장 보기' : '눌러서 물어보세요'}</small><svg class="tail0" viewBox="0 0 44 26" aria-hidden="true"><path d="M14 0h30v2C34 5 24 16 1 25 11 17 15 9 14 0z" fill="currentColor"/></svg><svg class="tail" viewBox="0 0 16 16" aria-hidden="true"><rect width="16" height="16" rx="3" fill="currentColor"/></svg></a>
  </section>
  ${window.rideCard?.() || ''}
  <section class="card next" aria-labelledby="h-next">
    <div class="hd">${own ? '<span class="tag y">내 정류장</span>' : '<a class="tag y" href="#stops">정류장 정하기</a>'}<span id="h-next">${my ? esc(cityFavName(my)) : `<i class="no">${c.n}번 · </i>${esc(nameParts(c.near)[0])}`}</span><button class="live" data-act="relook" aria-label="${a.some(x => x.live) ? '실시간' : '시간표 추정'}, 다시 확인">${a.some(x => x.live) ? '실시간' : '시간표 추정'}${ico('refresh', 's')}</button></div>
    ${f ? `<div class="main"><span class="rb">${f.r}</span><div class="grow"><b>${f.d}</b><br><span class="cap">${allT && f.low == null && !S.low ? '' : lowText(f)}</span></div><span class="n${f.m < 1 ? " now" : ""}">${f.m < 1 ? "곧 도착" : inMin(f.m)}</span></div>
    ${f.live && f.stops ? `<div class="way" role="img" aria-label="${f.stops}정거장 전"><p><i class="bs">${ico('bus', 's')}</i>${'<i></i>'.repeat(Math.min(f.stops - 1, 5))}<i class="me2"></i></p><span>${f.stops}정거장 전</span><span>내 정류장</span></div>` : ''}` : `<p class="sub mt">${my ? cityNone(my) : noBus()}</p>`}
    ${two ? depRow(two, true, allT) : ''}
    ${can ? goBox(c.n, can, can !== f && !one.includes(can)) : ''}
    ${S.low && !my ? `<button class="pill mt" data-act="low">${ico('wheelchair', 's')}모든 버스 보기</button>` : ''}
    <p class="cap src1">지금 길가 정류장 기준이에요</p>
  </section>
  <div class="wrap mt">
    <div class="sec first"><h2>공지사항</h2><a href="#notice">전체 보기</a></div>
    <div class="hsw"><div class="hs" tabindex="0" role="group" aria-label="공지사항, 옆으로 넘겨 보세요">${newsCards()}${notices.map(([i, t, d, k, ex, h]) => `<a class="ban" ${linkTo(h)}><span class="art pic" ${bgPic(`${k}.webp`)}><span class="chip">${ico(i)}</span></span><b>${t}</b><small>${d}${ex ? ' · 예시' : /^http/.test(h) ? ' · 기사 보기' : ''}</small></a>`).join('')}</div><div class="fvd" aria-hidden="true">${[...newsFresh().slice(0, 1), ...notices].map((_, i) => `<i${i ? '' : ' class="on"'}></i>`).join('')}</div></div>
    <div class="sec"><h2>무엇을 도와드릴까요?</h2></div>
    <div class="quad">
      <a class="q4 a" href="#trip"><b>어디로 갈까?</b><small>막힘 보고 길 찾기</small><img src="brumi-map.webp" alt=""></a>
      ${my ? '' : `<button class="q4 b" data-act="gochange" ${bgPic((D && shotOf(sideOf(c.n))?.src) || 'road-now.webp')}><b>내 정류장</b><small>이렇게 바뀌어요</small></button>`}
      <a class="q4 c" href="#first"><b>BRT 타는 법</b><small>영상으로 쉽게</small><img src="brumi-smile.webp" alt=""></a>
      ${S.agent ? '' : `<button class="q4 e" data-act="agset"><b>출근 알림</b><small>먼저 알려 줘요</small><img src="brumi-front.webp" alt=""></button>`}
      <a class="q4 d" href="#report"><b>제보하기</b><small>사진이나 말로</small><img src="brumi-wave.webp" alt=""></a>
    </div>
    ${S.agent ? restyleHtml(agentCard()) : ''}
    <div class="sec"><h2>공사 진행 상황</h2><a href="#map">지도에서 보기</a></div>
    ${wkCard()}
    <section class="card list"><a class="li" href="${SRC.insta}" target="_blank" rel="noopener"><span class="ii">${ico('brand-instagram')}</span><b class="grow">전주 BRT 인스타그램</b>${ico('external-link', 's')}</a></section>
  </div>`;
};

// 내 정류장: 사진·이름·방향·오는 버스를 카드 하나로 이어서 보여 줘요
const busRow = (a, i, all) => { const w = a.low ? ico('wheelchair', 's') + '저상버스' : S.low && a.low == null ? '저상 확인 안 됨' : a.low == null && !a.live && all.some(x => x.live) ? '시간표 추정' : ''; return `<div class="msr${i ? '' : ' one'}"><span class="rb">${a.r}</span><span class="msr-t"><b>${a.d}</b>${w ? `<small>${w}</small>` : ''}</span><span class="msr-n">${a.m < 1 ? '곧 도착' : inMin(a.m, '분')}</span></div>`; };
pages.mystop = () => {
  const find = D ? `<div class="msf">${findBox()}${nearBtn(true)}</div>` : '';
  const c = stopBy(S.stop), id = D && sideOf(c.n), a = arrivals(c.n, id), j = jamAt(c.axis), live = a.some(x => x.live), t = live ? '실시간' : '시간표 추정', my = cityMine();
  return `${topBar('정류장', '', `<a class="pill" href="#stops">${ico('list-details', 's')}전체 보기</a>`)}
  <div class="wrap">
    ${find}
    ${my ? favTabs() + cityStop(my) : favBox(c, `<div class="msb">${sideSeg(c.n)}
      <div class="msh"><h2 class="h2">오는 버스</h2><button class="live" data-act="relook" aria-label="${t}, 다시 확인">${t}${ico('refresh', 's')}</button><button class="msl" role="switch" aria-checked="${!!S.low}" data-act="low">${ico(S.low ? 'check' : 'wheelchair', 's')}저상버스만</button></div>
      ${a.length ? a.map(busRow).join('') : `<p class="sub mt">${id && arrivals(c.n).length ? '이쪽 방향은 지금 오는 버스가 없어요' : noBus()}</p>`}
      ${a.length ? goBox(c.n, a.find(x => x.m >= walkMin(c.n)) || a[0]) : ''}
      ${j ? `<p class="msj">${ico('barrier-block', 's')}근처 공사: ${esc(j[2])}</p>` : ''}
      ${live ? `<p class="cap">${arrivalSrc(a)}</p>` : ''}</div>`)}
    ${D && !my ? changeCard(c) : ''}
  </div>`;
};

// 이름이 같은 정류장이 여럿이면(병무청 3곳, 금암광장 2곳) 어느 쪽 것인지 알려 줘요
function sideHint(c) {
  const nm = x => shortNear(x.near), i = CENTRAL.indexOf(c), same = CENTRAL.filter(x => nm(x) === nm(c)); if (same.length < 2) return '';
  if (c !== same[0] && c !== same.at(-1)) return '가운데'; const o = CENTRAL[c === same[0] ? i - 1 : i + 1]; return o ? (nameParts(o.near).find(p => p !== nameParts(c.near)[0]) || nm(o)) + ' 쪽' : '';
}
pages.stops = arg => {
  if (arg) {
    const c = stopBy(arg), j = jamAt(c.axis), i = CENTRAL.indexOf(c), prev = CENTRAL[i - 1], next = CENTRAL[i + 1];
    return `${topBar(`${esc(nameParts(c.near)[0])} 정류장`, '#stops')}
    <div class="wrap">
      <section class="card">${favSlide(c.n, true)}
        ${kv([['위치', `${esc(c.gu)} ${esc(c.dong)}`], ['가까운 곳', esc(shortNear(c.near))], ['개통 뒤', `길 가운데 ${c.n}번 정류장${est('pos')}`]])}
        ${sideSeg(c.n)}
        ${j ? `<div class="warn mt">${ico('barrier-block', 's')}근처 공사: ${esc(j[2])}</div>` : ''}
        ${starBtn(c.n, true)}</section>
      <section class="card"><div class="row"><h2 class="h2 grow">오는 버스</h2>${liveTag(arrivals(c.n))}</div>${arrivals(c.n).map(busRow).join('') || `<p class="sub mt">${noBus()}</p>`}<p class="cap mt">개통 전이라 지금의 길가 정류장 기준이에요 · ${arrivalSrc(arrivals(c.n))}</p></section>
      <section class="card"><h2 class="h2">개통 뒤 타는 방법</h2>${crossPic()}</section>
      <div class="btns">${prev ? `<a class="btn g" href="#stop-${prev.n}">${ico('chevron-left', 's')}${prev.n}번</a>` : ''}${next ? `<a class="btn g" href="#stop-${next.n}">${next.n}번${ico('chevron-right', 's')}</a>` : ''}</div>
      <p class="cap">번호와 위치는 전북도 공고(2025-03-27) 위치도로 본 추정이에요. 바뀔 수 있어요.</p>
    </div>`;
  }
  return `${topBar('정류장 고르기', helloOn ? '#hello-5' : '#mystop')}${helloOn ? '<div class="pickbar"><a class="btn p" href="#hello-5">다 골랐어요</a></div>' : ''}
  <div class="wrap">
    <div class="msf"><label class="sr" for="filter">정류장 이름으로 찾기</label><input class="field" type="text" id="filter" data-act="filter" placeholder="정류장 이름으로 찾기">${D ? nearBtn(true) : ''}</div>
    <p class="sub favn">별을 누르면 내 정류장이 돼요 <b>${favCount()}/5곳</b></p>
    <section class="card list" id="stoplist">${CENTRAL.map(c => `<div class="lis" data-name="${esc(c.near)}"><a class="li" href="#stop-${c.n}"><span class="ii${isFav(c.n) ? ' y' : ''}">${c.n}</span><span class="grow"><b>${esc(shortNear(c.near))}</b>${sideHint(c) || jamAt(c.axis) ? `<small>${[sideHint(c) && esc(sideHint(c)), jamAt(c.axis) && '<em class="wk">근처 공사</em>'].filter(Boolean).join(' · ')}</small>` : ''}</span></a>${starBtn(c.n)}</div>`).join('')}</section>
    <section class="card list" id="stop-city" hidden></section>
    <section class="card list" id="stop-near" hidden><div class="row" style="padding-top:calc(12*var(--u))"><img src="brumi-map.webp" alt="" style="width:calc(72*var(--u))"><p class="h2">혹시 이곳인가요?</p></div><div id="near-list"></div><p class="cap" style="padding:calc(8*var(--u)) 0 calc(12*var(--u))">여기 없으면 이름을 조금 다르게 적어 주세요.</p></section>
    <p class="cap">호남제일문 쪽에서 한옥마을 쪽 순서 · 중앙정류장 ${CENTRAL.length}곳</p>
  </div>`;
};

pages.ask = () => {
  const qs = ['내 정류장 어디로 바뀌어요?', '공사 어디서 해요?', '길 가운데 정류장 어떻게 가요?', '언제 개통해요?'];
  const hello = `<div class="bot"><span class="av"><img src="brumi-front.webp" alt=""></span><div class="bb"><p><b>안녕하세요, 브루미예요.</b></p><p>정류장 이름이나 궁금한 것을 말이나 글로 물어보세요.</p></div></div>`;
  return `${topBar('AI 물어보기', '', `<button class="pill" data-act="sound" aria-pressed="${!!S.sound}">${ico('volume', 's')}${S.sound ? '소리 켬' : '소리 끔'}</button>`)}
  <div class="chat" id="chat" aria-live="polite">${hello}${chat.join('')}</div>
  <div style="height:calc(${chat.length ? 190 : 250}*var(--u))"></div>
  <div class="dock">
    ${chat.length ? '' : `<div class="chips">${qs.map(q => `<button class="chip" data-act="askq" data-q="${q}">${q}</button>`).join('')}</div>`}
    <form data-act="ask"><label class="sr" for="q">질문</label><input id="q" placeholder="글로 적어도 돼요" maxlength="80" autocomplete="off"><button class="mic" type="button" data-act="voice" aria-pressed="false" aria-label="말로 묻기">${ico('microphone')}</button></form>
    <p role="status" id="ask-status" class="cap" style="margin-top:calc(6*var(--u))"></p>
  </div>`;
};

// 지도: 고른 것 하나만 보여 줘요 (지금 도로 → 막힘, 공사·혼잡 → 공사, 예정 노선 → 계획)
// 지도 안내 창: [접어도 보이는 것, 올리면 보이는 것]
const mapInfo = {
  now: () => { if (!DET) return ['<p class="lead2">지도를 불러오고 있어요</p>', '']; const secs = DET.sections.map((_, i) => secInfo(i)), know = secs.some(s => s.kmh), ask = T.as === 'car' ? '어디로 운전하세요?' : '버스로 어디 가세요?'; // 막힘을 모르면 모른다고 적지 않고 어디 가는지부터 물어요
    return [`${asSeg()}<div class="row"><p class="lead2 grow">${esc(know ? AG.roadAdvice(secs, T.as === 'car').text : ask)}</p><button class="ref" data-act="relook" aria-label="다시 확인">${ico('refresh', 's')}</button></div>${know ? secStrip(secs) : `<p class="cap">${RD.busy || !RD.t ? '길이 막히는지 확인하고 있어요' : noBusHour() ? '막힘은 버스가 다니는 시간에 색으로 보여요' : '지금은 막힘 정보를 받지 못했어요'}</p>`}`,
      `${know ? `<h3 class="h3">${ask}</h3>` : ''}<div class="chips">${QUICK.map(q => `<button class="chip" data-act="mapgo" data-q="${q}">${q}</button>`).join('')}</div><p class="cap">${know ? `버스 속도로 본 추정${RD.t ? ' · ' + clockOf(RD.t) : ''}<br>` : ''}지도를 크게 보고 회색 점을 누르면 오는 버스가 나와요.</p>`]; },
  work: () => [`<div class="row"><p class="lead2 grow">정류장 공사 중이에요</p><span class="cap">${checked} 확인</span></div>
      <div class="sbar5" role="img" aria-label="5단계 중 3단계 정류장 공사 진행 중">${STAGE.map((_, i) => `<i class="${i < NOW ? 'd' : i === NOW ? 'n' : ''}"></i>`).join('')}</div>
      <div class="slab5">${STAGE.map(([t], i) => `<span class="${i < NOW ? 'd' : i === NOW ? 'n' : ''}">${t}</span>`).join('')}</div>`,
    `<div style="display:grid;gap:calc(8*var(--u))">${WORK_SEC.map((w, i) => `<button class="seg-row${segOn === i ? ' on' : ''}" data-act="seg" data-i="${i}" aria-expanded="${segOn === i}" style="text-align:left"><span class="no">${i + 1}</span><span class="grow"><b>${w.n}</b><span class="sbar"><i style="width:${w.pct}%"></i></span></span><span class="pc">${Math.round(w.pct)}%</span></button>${segOn === i ? `<div class="wk1">${w.now.map(t => `<p>${esc(t)}</p>`).join('')}</div>` : ''}`).join('')}</div>
      <p class="cap">주황색은 누리집 11월 24일 안내의 공사·혼잡 구간이에요.</p>${ext(SRC.jbrt, '전주시 BRT 누리집')}`],
  chg: () => D ? changeInfo() : ['<p class="lead2">지도를 불러오고 있어요</p>', ''],
  plan: () => [`<p class="lead2">앞으로 이렇게 넓어질 계획이에요</p>${mapLegend()}<p class="cap">계획이라 바뀔 수 있어요.</p>`, ''],
};
const MODES = [['now', '지금 막힘', 'road'], ['chg', '바뀌는 정류장', 'bus-stop'], ['work', '공사', 'traffic-cone'], ['plan', '예정 노선', 'route']];
const mapParts = () => T.busy ? [thinker('길을 살펴보고 있어요'), ''] : mapMode === 'now' && T.res ? tripParts(T.res, T.as).map(restyleHtml) : mapMode === 'now' && NEAR ? nearParts() : mapInfo[mapMode]();
const mapSheet = ([pk, more] = mapParts()) => `<div class="mpk" data-grab>${T.busy ? '' : `<button class="mh" data-act="sheettoggle" aria-expanded="${!!sheetUp}" aria-label="${sheetSay(!!more)}"><i></i></button>`}${pk}</div>${more ? `<div class="mmore"${sheetUp ? '' : ' inert'}>${more}</div>` : ''}`;
pages.map = () => {
  const trip = T.res && mapMode === 'now', near = NEAR && !trip && mapMode === 'now', parts = mapParts(), more = parts[1];
  return `<h1 class="sr">지도</h1><div class="mapp${sheetUp && more ? ' up' : sheetLow ? ' low' : ''}" style="--sh:${sheetPx}px">
    ${trip && !T.busy ? mapBox(tripMap(T.res)) : mapBox(near ? { near: NEAR } : {})}
    <div class="mtop">${mapSearch()}${mapMode === 'now' && (trip || T.busy) ? tripModes() : `<div class="mchips" role="group" aria-label="지도에 볼 것">${MODES.map(([k, l, i]) => `<button data-act="mapmode" data-k="${k}" aria-pressed="${mapMode === k}">${ico(i, 's')}${l}</button>`).join('')}</div>`}</div>
    <section class="msheet" aria-label="지도 안내">${mapSheet(parts)}</section></div>`;
};
pages.work = pages.map;

// 메뉴: 아래 탭에 이미 있는 것은 빼고, 하려는 일끼리 세 묶음으로
const mrow = ([h, i, t, d = '', k = '']) => { const out = /^http/.test(h); return `<a class="li" href="${h}"${out ? ' target="_blank" rel="noopener"' : ''}><span class="ii ${k}">${ico(i)}</span><b class="grow">${t}</b>${d ? `<small>${d}</small>` : ''}<span class="chev">${ico(out ? 'external-link' : 'chevron-right', out ? 's' : '')}</span></a>`; };
pages.menu = () => `${topBar('메뉴')}
  <div class="wrap menu">
    <a class="card row acct" href="${S.user ? '#join-done' : '#login'}"><span class="ii">${ico('users')}</span><span class="grow"><b>${S.user ? esc(S.user.name) + '님' : '로그인하기'}</b><small>${S.user ? '내 정보 · 로그아웃' : '카카오 · 네이버 · Google · 아이디'}</small></span><span class="chev">${ico('chevron-right')}</span></a>
    <section class="card"><h2 class="mh2">내 설정</h2>
      <div class="mset msz"><span>글자 크기<small>자동은 휴대폰 설정을 따라가요</small></span><div class="seg seg4" role="group" aria-label="글자 크기">${SIZES.map(([v, t]) => `<button data-act="setsize" data-v="${v}" aria-pressed="${sizeNow() === v}">${t}</button>`).join('')}</div></div>
      <button class="mset" role="switch" aria-checked="${!!S.sound}" data-act="sound"><span>AI 답 소리로 듣기</span><span class="sw"></span></button>
      <a class="mset" href="#agent"><span>브루미 말투 · 알림</span><span class="chev">${ico('chevron-right')}</span></a></section>
    <section class="card list"><h2 class="mh2">BRT 알아보기</h2>${[
      ['#notice', 'speakerphone', '공지사항', '', 'y'],
      ['#first', 'walk', 'BRT 타는 법'],
      ['#brt', 'info-circle', '무엇이 바뀌나요?'],
      ['#trees', 'tree', '나무 이사']].map(mrow).join('')}</section>
    <section class="card list"><h2 class="mh2">함께 쓰기</h2>${[
      ['#family', 'share', '공유하기', '', 'y'],
      ['#report', 'camera', '불편한 곳 제보'],
      ...(S.reports.length ? [['#report-mine', 'list-details', '내가 보낸 제보', S.reports.length + '건', 'gy']] : []),
      [SRC.insta, 'brand-instagram', '전주 BRT 인스타그램', '', 'p']].map(mrow).join('')}</section>
    <p class="mfoot"><a href="#hello">처음 안내 다시 보기</a><a href="tel:063-222-1000">전화 문의</a><a href="#admin">담당자 화면 (시연)</a></p>
  </div>`;

pages.first = () => `${topBar('BRT 처음 타는 법', '#home')}
  <div class="wrap">
    <section class="card"><p class="big">버스 정류장이<br><em>길 가운데</em>로 옮겨 가요</p><p class="sub mt"><b>${RIDE_NOW}</b> 개통하면 횡단보도로 건너가 타요. (2027년 2월 목표)</p></section>
    <section class="card">${crossPic()}</section>
    <div class="warn">${ico('alert-triangle', 's')}차도로 바로 건너지 말고 꼭 신호를 기다려요.</div>
    <section class="card"><h2 class="h2">영상으로 보기</h2><p class="sub">전주시BRT 유튜브 '슬기로운 전주 BRT 생활'</p><div class="list mt">${YT.map(([v, t]) => `<a class="li" href="https://www.youtube.com/watch?v=${v}" target="_blank" rel="noopener"><span class="ii r">${ico('player-play')}</span><b class="grow">${t}</b>${ico('external-link', 's')}</a>`).join('')}</div></section>
    <a class="btn p" href="#mystop">내 정류장 보러 가기</a>
  </div>`;

const brtRows = (l, i) => `<div class="list">${l.map(([t, d]) => `<div class="li"><span class="ii">${ico(i)}</span><span class="grow"><b>${t}</b><small>${d}</small></span></div>`).join('')}</div>`;
pages.brt = () => `${topBar('BRT 알아보기', '#menu')}
  <div class="wrap">
    <section class="card"><p class="big">버스만 다니는 길이<br><em>길 가운데</em>에 생겨요</p>
      <ol class="trc">${[['bus', '제시간에', '와요'], ['bus-stop', '정류장이', '길 가운데로'], ['walk', '횡단보도가', '늘어나요']].map(([i, a, b]) => `<li><span>${ico(i)}</span><b>${a} <br>${b}</b></li>`).join('')}</ol></section>
    <section class="card"><dl class="brn">${[[0, 'BRT 길'], [1, '새 정류장'], [2, '횡단보도']].map(([i, k]) => `<div><dt>${k}</dt><dd>${FACTS[i][0]}</dd></div>`).join('')}</dl></section>
    <section class="card brf">${treeMore('about', 'BRT가 뭐예요?', ABOUT.map(t => `<p>${esc(t)}</p>`).join(''))}
      ${treeMore('cmp', '무엇이 바뀌어요?', `<table class="tbl"><caption class="sr">지금과 개통 뒤 비교</caption><thead><tr><td></td><th scope="col">지금</th><th scope="col">개통 뒤</th></tr></thead><tbody>${COMPARE.map(([k, a, b]) => `<tr><th scope="row">${k}</th><td>${a}</td><td><b>${a === b ? '그대로' : b}</b></td></tr>`).join('')}</tbody></table>`)}
      ${treeMore('fac', '새로 생기는 것', brtRows(FACILITY, 'circle-check'))}
      ${treeMore('why', '왜 하나요?', brtRows(WHY.map(([v, k, d]) => [k + ' ' + v, d]), 'info-circle'))}
      ${treeMore('unk', '아직 안 정해진 것', UNKNOWN.map(u => `<p class="row mt" style="gap:calc(8*var(--u));align-items:flex-start">${ico('clock', 's')}${esc(u)}</p>`).join(''))}
      ${treeMore('src', '출처', `<p>전주시 기린대로 BRT 누리집 내용을 쉬운 말로 옮겼어요 · ${SRC.checked} 확인</p><p>길이는 ${FACTS[0][1]} 구간이에요</p>${ext(PAGES_SRC.about, '누리집 원문 보기')}`)}</section>
  </div>`;

// 나무 이사: 그림과 숫자로 먼저 보여 주고, 누리집의 표와 긴 설명은 '자세히'에 접어 둬요
const treeAt = (x, y, k = 1, c = '#3E9B5F') => `<g transform="translate(${x} ${y}) scale(${k})"><path d="M-2.5 0h5v15h-5z" fill="#8A6242"/><circle cy="-9" r="14" fill="${c}"/><circle cx="-9" cy="-1" r="9" fill="${c}"/><circle cx="9" cy="-1" r="9" fill="${c}"/></g>`;
// 3D 영상 (만든 곳: design/tree-video). 보일 때만 틀고 멈추는 것은 view.js의 rideOn이 해요
const treeScene = () => `<div class="cpic"><span class="rv" data-ride="tree" role="img" aria-label="길 가운데 나무를 흙째 떠서 트럭에 싣고 공원에 옮겨 심는 영상. 브루미가 이사했어요 하고 손을 흔들어요"><img src="ride-tree.webp" alt=""></span>${stillOnly() ? '' : `<button class="rv-b" data-act="ridestop" aria-label="영상 멈추기">${ico('player-stop', 's')}</button>`}</div>`;
// 구간별 표에 적힌 '옮긴 곳'을 장소마다 더해요
const treeTo = () => { const m = {}; TREES_CENTER.flatMap(r => r[3].split(', ')).forEach(t => { const [, n, c] = t.match(/^(.+) (\d+)주$/); const k = n.replace('(공원)', ' 공원'); m[k] = (m[k] || 0) + +c; }); return Object.entries(m).sort((a, b) => b[1] - a[1]); };
// 기린대로에서 나무를 흙째 떠서 새 자리에 옮겨 심는 그림. 움직임은 motion.js의 grow('move')가 맡아요
const moveScene = () => `<div class="trv" data-grow="move" role="img" aria-label="기린대로 길가의 나무를 뿌리 흙까지 떠서 새 자리로 옮겨 심는 그림"><svg viewBox="0 -16 320 138" aria-hidden="true"><path d="M66 22Q160-22 254 22" fill="none" stroke="#BFD6C8" stroke-width="3" stroke-linecap="round" stroke-dasharray="1 9"/>${[214, 254, 294].map(x => `<g class="mv"><g class="sw"><ellipse cx="${x}" cy="97" rx="13" ry="9" fill="#8A6242"/>${treeAt(x, 73.5, 1.25)}</g></g>`).join('')}<rect y="92" width="132" height="30" rx="10" fill="#CBD3CE"/><path d="M14 109h104" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-dasharray="14 12"/><rect x="188" y="92" width="132" height="30" rx="10" fill="#BFE3C8"/>${[26, 66, 106].map(x => `<ellipse class="pit" cx="${x}" cy="94" rx="14" ry="4.500" fill="#8A6242"/>`).join('')}${[214, 254, 294].map(x => `<ellipse class="mnd" cx="${x}" cy="93" rx="14" ry="4.500" fill="#A57B55"/>`).join('')}</svg><p><span>기린대로</span><span>새 자리</span></p></div>`;
const treeOpen = new Set();
addEventListener('toggle', e => { const k = e.target.dataset?.tree; if (k) treeOpen[e.target.open ? 'add' : 'delete'](k); }, true);
const treeMore = (k, t, body) => `<details class="msd trm" data-tree="${k}"${treeOpen.has(k) ? ' open' : ''}><summary><span>${t}</span>${ico('chevron-right', 's')}</summary><div>${body}</div></details>`;
pages.trees = () => { const to = treeTo(), left = 252 - to.reduce((a, [, c]) => a + c, 0), [stay, ...moved] = TREES_ROAD, num = t => t.replace('주', ''), gr = t => esc(t.replace(/(\d)주/g, '$1그루'));
  return `${topBar('나무 이사', '#menu')}
  <div class="wrap">
    <section class="card trh">${treeScene()}<p class="big">길 가운데 나무 <em>252그루</em>가<br>공원과 녹지로 이사해요</p><p class="aig">이해를 돕는 예시예요</p></section>
    <section class="card"><h2 class="h2">어디로 갔나요?</h2>
      <ul class="trb" data-grow="to">${to.slice(0, 3).map(([n, c]) => `<li><b>${esc(n)}</b><span><em>${c}</em>그루</span><i><u style="width:${Math.round(c / to[0][1] * 100)}%"><svg viewBox="0 0 28 38" aria-hidden="true">${treeAt(14, 22, .82)}</svg></u></i></li>`).join('')}</ul>
      ${treeMore('to', '구간별로 자세히', TREES_CENTER.map(([, r, , t]) => `<div class="trk"><b>${r}</b><ul>${t.split(', ').map(x => x.match(/^(.+) (\d+)주$/)).map(([, n, c]) => `<li>${esc(n.replace('(공원)', ' 공원'))}<em>${c}그루</em></li>`).join('')}</ul></div>`).join('') + `<p class="cap">${left}그루는 옮긴 곳이 누리집에 없어요.</p>`)}</section>
    <section class="card"><h2 class="h2">길가 나무 <em class="tre">340그루</em>는<br>새 자리에 옮겨 심어요</h2>
      ${moveScene()}
      ${treeMore('road', '길가 나무 자세히', `<ul class="trt">${['옮겨 심어요', '잠시 옮겨요', '정리했어요'].map((t, i) => `<li><b>${t}</b><span><em>${num(moved[i][1])}</em>그루</span></li>`).join('')}</ul><div class="trk"><ul>${[['그대로 둔 나무', num(stay[1]) + '그루'], ['옮기는 곳', '삼천동 · 탄소산단'], ['정리한 까닭', '상태가 안 좋았어요']].map(([k, v]) => `<li>${k}<em>${v}</em></li>`).join('')}</ul></div>${ext(PAGES_SRC.street, '옮겨 심는 곳 지도')}`)}</section>
    <section class="card"><h2 class="h2">이렇게 조심히 옮겨요</h2>
      <ol class="trc" data-grow="care">${[['뿌리 흙까지', '크게 떠요', '<circle cx="12" cy="6.5" r="4.5"/><path d="M12 7v7"/><path d="M5 14h14a7 7 0 0 1-14 0"/><path d="M9.5 17.200l1-1M13.500 17.200l1-1"/>'], ['가지를', '두 번 다듬어요', '<circle cx="6" cy="7" r="3"/><circle cx="6" cy="17" r="3"/><path d="M8.6 8.6 19 19M8.6 15.4 19 5"/>'], ['자른 자리에', '약을 발라요', '<path d="M12 3a12 12 0 0 0 8.5 3A12 12 0 0 1 12 21 12 12 0 0 1 3.5 6 12 12 0 0 0 12 3"/><path d="M12 9v6M9 12h6"/>']].map(([a, b, p], i) => `<li><span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg></span><b>${a} <br>${b}</b></li>`).join('')}</ol></section>
    <section class="card trw"><h2 class="h2">시민과 함께 정했어요</h2><p class="cap">2024년 9월 기린대로 BRT 시민 대토론회</p>
      ${treeMore('talk', '함께한 과정 보기', steps([['나무를 함께 조사했어요', '2024년 4~6월'], ['심을 나무와 옮길 기준을 정했어요', '2024년 6~7월'], ['부산·창원 BRT를 살펴봤어요', '2025년 4~6월'], ['옮길 나무를 확인했어요', '2025년 9월'], ['옮기기 전에 의견을 모았어요', '2026년 4월']]))}</section>
    <p class="cap">전주시 기린대로 BRT 누리집 '가로·중앙 녹지 이식 안내' · ${SRC.checked} 확인</p>
  </div>`; };

// 누르면 해당 글이나 원문으로 (밖으로 나가는 것은 새 창)
const linkTo = h => /^http/.test(h) ? `href="${h}" target="_blank" rel="noopener"` : `href="${h}"`;
const NOTES = () => [
  ['#notice-road', 'alert-triangle', '1월 10일 밤 금암광장 차로 통제', '밤 10시 ~ 새벽 5시', 'y', true],
  [SRC.open, 'bus-stop', '임시 개통 2027년 2월 목표', '12월 8일 전주시 발표 · 뉴스핌 기사'],
  [SRC.jbrt, 'barrier-block', `공사·혼잡 구간 ${JAM.length}곳`, '전주시 BRT 누리집'],
  ['#trees', 'tree', '길 가운데 나무 252그루 이사', '어디로 갔는지 그림으로 보기']];
pages.notice = arg => newsAll().some(n => n.id === arg) ? newsPage(newsAll().find(n => n.id === arg)) : arg === 'road' ? `${topBar('공지사항', '#notice')}
  <div class="wrap"><section class="card"><img class="shot" src="ride-now.webp" alt="지금 정류장을 그린 그림"><h2 class="big mt">1월 10일 밤<br>금암광장 차로 통제</h2><p class="sub">시연용 예시 글이에요. 실제 공지가 아니에요.</p>
    ${kv([['언제', '1월 10일 밤 10시 ~ 새벽 5시'], ['어디', '금암광장'], ['안내', '우회도로를 이용해 주세요']])}</section>
    <a class="btn p" href="#map">지도에서 막힘 보기</a>${ext(SRC.insta, '실제 공사 소식은 인스타그램에서')}</div>` : `${topBar('공지사항', '#home')}
  <div class="wrap">
    ${newsTabs()}
    ${newsTab === 'bus' && !newsFresh().length ? '' : `<section class="card list">${newsTab === 'work' ? '' : newsFresh().map(newsRow).join('')}${newsTab === 'bus' ? '' : NOTES().map(([h, i, t, d, k = '', ex]) => `<a class="li" ${linkTo(h)}><span class="ii ${k}">${ico(i)}</span><span class="grow"><b>${t}</b><small>${d}${ex ? ' · 예시' : ''}</small></span><span class="chev">${ico(/^http/.test(h) ? 'external-link' : 'chevron-right', /^http/.test(h) ? 's' : '')}</span></a>`).join('')}</section>`}
    ${newsTab === 'bus' ? newsPast() : `<div class="btns2">${ext(SRC.notice, '전북도 공고 원문')}${ext(SRC.insta, '인스타그램 소식')}</div>`}
  </div>`;


// 공유하기 · 가족 도움 모드
let famOn = false;
const famMsg = (n = S.stop) => { const c = stopBy(n); return `${Date.now() < OPEN ? '전주 BRT가 개통하면 ' : ''}버스는 ${shortNear(c.near).split(' · ')[0]} ${n}번 중앙정류장에서 타요. 위치는 ${stopAddr(n)}(추정), 횡단보도로 건너가는 길 가운데예요.`; };
pages.family = () => {
  const c = stopBy(S.stop);
  return `${topBar('공유하기', '#menu')}
  <div class="wrap">
    <div id="shpage">${shareWait}</div>
    <section class="card fam">
      <button class="fh" role="switch" aria-checked="${famOn}" data-act="famon"><span class="fi">${ico('users', 'l')}</span><span class="grow"><b>가족 도움 모드</b><span class="fd2">가족 폰 설정을 대신 정해요 (시연)</span></span><span class="sw"></span></button>
      ${famOn ? `<div class="fr"><span>글자 크게 보기</span><em>켜짐</em></div><div class="fr"><span>내 정류장</span><em>${c.n}번 ${esc(nameParts(c.near)[0])}</em></div><div class="fr"><span>저상버스만 보기</span><em>켜짐</em></div>` : ''}
    </section>
  </div>`;
};


pages.alerts = () => `${topBar('알림', '#home')}
  <div class="wrap">
    ${window.rideCard?.() || ''}
    ${newsNew().length ? `<section class="card list">${newsNew().map(newsRow).join('')}</section>` : ''}
    ${S.log.length ? `<section class="card list">${S.log.map(x => `<div class="li"><span class="ii y">${ico('bell-ringing')}</span><span class="grow"><b>${esc(x.m)}</b><small>브루미 출근 알림 · ${esc(x.t)}</small></span></div>`).join('')}</section>` : agentCard()}
    <h2 class="h2 mt">다른 알림 ${EX}</h2>
    <section class="card list">${[
      ['bus', '', '970번이 2정거장 전이에요', '방금 · 지금 나서면 딱 맞아요', true],
      ['barrier-block', 'r', '오늘 밤 금암광장 차로 통제', '밤 10시 ~ 새벽 5시', false]].map(([i, k, t, d, n]) => `<div class="li"><span class="ii ${k}">${ico(i)}</span><span class="grow"><b>${t}</b><small>${d}</small></span>${n ? '<span class="dotn"></span>' : ''}</div>`).join('')}</section>
  </div>`;

// 제보: 사진·말 → AI가 종류·위치·내용 정리 → 확인 → 보내기
const KINDS = [['work', '공사·길막힘', 'barrier-block'], ['move', '정류장 임시 이동', 'bus-stop'], ['slip', '미끄러워요', 'alert-triangle'], ['sign', '안내판이 헷갈려요', 'info-circle'], ['etc', '기타', 'message-report']];
const kindOf = k => KINDS.find(x => x[0] === k) || KINDS[4];
// 제보 칸: "위치: …" 줄과 "불편한 점: …" 줄. 이 모양이 아니면 적은 글 전체를 불편한 점으로 봐요
const REP_BAD = ['인도가 막혔어요', '정류장이 옮겨졌어요', '길이 미끄러워요', '안내판이 헷갈려요'];
const repLoc = () => CENTRAL.filter(c => isFav(c.n)).slice(0, 3).map(c => nameParts(c.near)[0]);
function repRead(v) {
  const loc = v.match(/^위치:[ \t]*(.*)$/m), bad = v.match(/불편한 점:\s*([\s\S]*)$/);
  return { loc: loc ? loc[1].trim() : '', bad: (bad ? bad[1] : v.replace(/^위치:.*$/m, '')).trim() };
}
function repFill(k, v) {
  const ta = $('#rep-text'), r = repRead(ta.value);
  if (k === 'loc') r.loc = r.loc === v ? '' : v; else r.bad = r.bad === v ? '' : !r.bad || REP_BAD.includes(r.bad) ? v : r.bad.includes(v) ? r.bad : r.bad + ' ' + v; // 직접 적은 글은 지우지 않고 뒤에 붙여요
  ta.value = r.loc || r.bad ? `위치: ${r.loc}\n불편한 점: ${r.bad}` : ''; repMark();
}
document.addEventListener('input', e => { if (e.target.id === 'rep-text') repMark(); });
const repMark = () => { const r = repRead($('#rep-text').value); document.querySelectorAll('[data-act=repex]').forEach(b => b.setAttribute('aria-pressed', r[b.dataset.k] === b.dataset.v)); };
function guess(text, loc = '') {
  const own = loc && CENTRAL.find(c => isFav(c.n) && nameParts(c.near)[0] === loc);
  const kind = /공사|막|펜스|통제|공사장/.test(text) ? 'work' : /옮|이동|없어졌|임시/.test(text) ? 'move' : /미끄|얼|눈|빙판|물/.test(text) ? 'slip' : /안내|표지|방향|헷갈/.test(text) ? 'sign' : 'etc';
  const words = (loc || text).split(/\s+/).map(w => w.replace(/(에서|으로|로|에|앞|은|는|이|가|을|를)$/, '')).filter(w => w.length > 1);
  const hit = own || CENTRAL.find(c => c.near.split(/[.\s]/).map(w => w.replace('기린대로', '')).some(n => n.length > 1 && words.some(w => n.includes(w) || w.includes(n))));
  return { kind, stop: hit ? hit.n : baseN(), found: !!hit, here: !hit && HERE?.n != null };
}
pages.report = arg => {
  if (arg === 'mine') return `${topBar('내가 보낸 제보', '#menu')}<div class="wrap">${S.reports.length ? `<section class="card list">${S.reports.slice().reverse().map(r => `<div class="li"><span class="ii y">${ico(kindOf(r.kind)[2])}</span><span class="grow"><b>${kindOf(r.kind)[1]} · ${esc(r.stop)}번</b><small>${esc(r.text)} · ${esc(r.t)}</small></span><span class="tag g">접수</span></div>`).join('')}</section>` : `<section class="card"><p class="big">아직 보낸 제보가 없어요</p><a class="btn p mt" href="#report">제보하기</a></section>`}<p class="cap">이 기기에만 저장돼요.</p></div>`;
  if (arg === 'done') return `${topBar('제보 완료', '#home')}<div class="wrap"><section class="card" style="text-align:center"><span style="color:var(--brand)">${ico('circle-check', 'l')}</span><p class="big mt">제보를 받았어요</p><p class="sub mt">시연판이라 이 기기에만 저장했어요. 실제 서비스에서는 처리 결과를 알려 드려요.</p><a class="btn p mt" href="#report-mine">내 제보 보기</a><a class="btn g mt" href="#home">처음으로</a></section></div>`;
  if (arg === 'confirm' && draft) {
    const k = kindOf(draft.kind), c = stopBy(draft.stop);
    return `${topBar('이렇게 보낼까요?', '#report')}
    <div class="wrap">
      <div class="flow"><span class="d">1 알려 주기</span>${ico('chevron-right', 's')}<span class="c">2 확인</span>${ico('chevron-right', 's')}<span>3 보내기</span></div>
      <section class="card">
        <div class="row"><span class="av" style="width:calc(40*var(--u));height:calc(40*var(--u));border-radius:calc(13*var(--u));background:var(--brand-soft);overflow:hidden"><img src="brumi-smile.webp" alt="" style="width:calc(40*var(--u))"></span><p class="grow"><b>AI가 정리했어요.</b><br><span class="sub">틀린 곳은 눌러서 고쳐 주세요.</span></p></div>
        ${draft.photo ? `<div class="ph mt"><img src="${draft.photo}" alt="넣은 사진"></div>` : ''}
        <div class="mt">
          <div class="fd"><small>종류</small><label class="sr" for="rk">종류</label><select id="rk" data-act="dkind">${KINDS.map(([v, l]) => `<option value="${v}"${v === draft.kind ? ' selected' : ''}>${l}</option>`).join('')}</select></div>
          <div class="fd"><small>위치</small><label class="sr" for="rs">위치</label><select id="rs" data-act="dstop">${stopOptions(draft.stop)}</select></div>
          <div class="fd"><small>내용</small><b>${esc(draft.text)}</b></div>
        </div>
        ${draft.found ? '' : `<p class="cap mt">${ico('info-circle', 's')}위치는 ${draft.here ? '지금 계신 곳에서 가까운' : '내'} 정류장(${c.n}번)으로 넣어 두었어요. 다른 곳이면 바꿔 주세요.</p>`}
      </section>
      <p class="cap">얼굴과 차 번호판이 나오지 않게 해 주세요. 이름과 전화번호는 적지 마세요.</p>
      <div class="btns"><a class="btn g" href="#report">다시 쓰기</a><button class="btn p" data-act="sendrep">${ico('send', 's')}이대로 보내기</button></div>
    </div>`;
  }
  return `${topBar('불편한 곳 제보', '#home')}
  <div class="wrap">
    <div class="flow"><span class="c">1 알려 주기</span>${ico('chevron-right', 's')}<span>2 확인</span>${ico('chevron-right', 's')}<span>3 보내기</span></div>
    <p class="big">사진이나 말로<br>알려 주세요</p><p class="sub">시연판이라 전주시에 보내지지 않아요.</p>
    <form class="card" data-act="report">
      <div class="pick2">
        <label style="background:var(--brand);color:#fff"><span class="o" style="background:var(--mine);color:var(--brand)">${ico('camera', 'l')}</span><span id="ph-l">사진 찍기</span><input type="file" id="rep-photo" name="photo" accept="image/*" capture="environment" hidden data-act="photo"></label>
        <span class="pick-voice"><button type="button" class="mic big" data-act="repvoice" aria-pressed="false" aria-label="말로 하기">${ico('microphone', 'l')}</button><span id="rv-l">말로 하기</span></span>
      </div>
      <label for="rep-text" class="sub" style="display:block;margin-top:calc(16*var(--u))">무엇이 불편했나요?</label>
      <textarea id="rep-text" name="text" rows="4" required placeholder="예) 위치: 시청 앞 정류장&#10;불편한 점: 공사 펜스가 인도를 막아요" style="margin-top:calc(6*var(--u))"></textarea>
      ${[['loc', '위치', repLoc()], ['bad', '불편한 점', REP_BAD]].filter(x => x[2].length).map(([k, t, l]) => `<div class="repx" role="group" aria-label="${t} 눌러서 넣기"><span>${t}</span><div>${l.map(v => `<button type="button" class="chip" data-act="repex" data-k="${k}" data-v="${esc(v)}" aria-pressed="false">${esc(v)}</button>`).join('')}</div></div>`).join('')}
      <p role="status" id="rep-status" class="cap" style="margin-top:calc(6*var(--u))"></p>
      <button class="btn p mt">${ico('sparkles', 's')}AI에게 정리 맡기기</button>
    </form>
    <section class="card brf">${treeMore('rep', '보내면 어떻게 되나요?', `<p class="sub">시연판이라 지금은 이 기기에만 저장돼요. 실제 서비스에서는 이렇게 해요.</p>${steps([['받기', '사진·글·전화로 받아요.'], ['AI 정리', '종류를 나누고 같은 곳 제보는 묶어요.'], ['담당 확인', '안전 문제는 바로, 나머지는 하루 두 번 확인해요.'], ['결과 알리기', '처리 결과를 알려 드려요.']])}`)}</section>
    <a class="btn g" href="tel:063-222-1000">${ico('phone', 's')}전화로 알리기 063-222-1000</a>
  </div>`;
};

pages.admin = () => `${topBar('담당자 화면', '#menu', EX)}
  <div class="wrap">
    <div class="two">${[['긴급 제보', 2], ['오늘 제보', 14 + S.reports.length], ['처리 중', 6], ['이번 주 고친 곳', 9]].map(([k, v], i) => `<div class="num"><small>${k}</small><b${i ? '' : ' style="color:var(--alert)"'}>${v}건</b></div>`).join('')}</div>
    <section class="card"><h2 class="h2">최근 제보 ${EX}</h2><div class="list">${[['r', '안전', '19번 시청 앞 인도 공사 펜스 쓰러짐', '09:12'], ['y', '안내', '12번 전북대 안내판 방향 표시 헷갈림', '08:40'], ['', '시설', '14번 금암광장 대기 의자 부족', '어제']].map(([c, k, t, d]) => `<div class="li"><span class="tag ${c}">${k}</span><span class="grow"><b>${t}</b><small>${d}</small></span></div>`).join('')}</div></section>
    <form class="card" data-act="notice"><h2 class="h2">공지 쓰기</h2><label class="sub" for="ntc-t" style="display:block;margin-top:calc(12*var(--u))">제목</label><input class="field" type="text" id="ntc-t" name="t" required placeholder="예: 1월 10일 밤 금암광장 차로 통제" style="margin-top:calc(6*var(--u))"><button class="btn p mt">공지 올리기</button><p role="status" class="cap mt" id="notice-status"></p></form>
  </div>`;

// ---------- AI 물어보기 (시연: 질문 낱말로 알맞은 답과 화면을 보여 줘요) ----------
function bot(html, acts = '') {
  return `<div class="bot">${faceStill()}<div class="bb">${html}${acts ? `<div class="acts">${acts}</div>` : ''}</div></div>`;
}
function reply(q) {
  const words = q.split(/\s+/).map(w => w.replace(/(에서|으로|로|에|가려면|가요|은|는|이|가|을|를|앞)$/, '')).filter(w => w.length > 1 && !/정류장|버스|어디|기린대로/.test(w));
  const hit = CENTRAL.find(c => c.near.split(/[.\s]/).map(w => w.replace('기린대로', '')).some(n => n.length > 1 && words.some(w => n.includes(w))));
  const say = '<button data-act="say" class="g">' + ico('volume', 's') + '다시 듣기</button>';
  if (hit) {
    const a = arrivals(hit.n)[0];
    return bot(`<p>${esc(shortNear(hit.near))} 근처는 <em>${hit.n}번 중앙정류장</em>이에요.</p><p>개통하면 길 가운데에서 타요. 횡단보도로 건너가세요.</p>${a ? `<div class="mini">${depRow(a, true)}</div><p class="cap mt">도착 시간은 예시예요</p>` : ''}`,
      `<a href="#stop-${hit.n}">${ico('map-pin', 's')}정류장 보기</a><button data-act="mystop" data-n="${hit.n}" class="y">${ico('check', 's')}내 정류장으로</button><a href="#family" class="g">${ico('share', 's')}공유하기</a>${say}`);
  }
  if (/공사|막혀|혼잡|우회|통제/.test(q)) return bot(`<p>지금 공사·혼잡 구간은 <em>${JAM.length}곳</em>이에요.</p><p>${JAM.slice(0, 3).map(j => esc(j[2])).join(', ')} 등이에요. 공정률은 구간마다 ${workRange()}예요.</p>`, `<a href="#map">${ico('map', 's')}지도에서 보기</a>${say}`);
  if (/개통|언제|끝나/.test(q)) return bot(`<p>임시 개통은 <em>2027년 2월</em>이 목표예요.</p><p>정확한 날짜는 전주시 발표 뒤 알려 드려요.</p>`, `<a href="#notice">${ico('speakerphone', 's')}공지 보기</a>${say}`);
  if (/어떻게|건너|타요|타는|가운데|처음/.test(q)) return bot(`<p>길 가운데 정류장은 <em>횡단보도로 건너서</em> 가요.</p>${steps(RIDE.slice(0, 2), 0)}`, `<a href="#first">${ico('walk', 's')}4단계 모두 보기</a>${say}`);
  if (/저상|휠체어|유모차/.test(q)) return bot(`<p>내 정류장 화면에서 <em>저상버스만 보기</em>를 켜면 저상버스만 보여요.</p>`, `<a href="#mystop">${ico('wheelchair', 's')}내 정류장 보기</a>${say}`);
  if (/정류장|바뀌/.test(q)) { const c = stopBy(S.stop); return bot(`<p>내 정류장은 <em>${c.n}번</em>, ${esc(shortNear(c.near))} 앞 길 가운데로 바뀌어요.</p>`, `<a href="#mystop">${ico('bus-stop', 's')}내 정류장 보기</a>${say}`); }
  if (/불편|제보|신고|고장/.test(q)) return bot(`<p>사진 한 장이나 말 한마디로 제보할 수 있어요.</p>`, `<a href="#report">${ico('camera', 's')}제보하기</a>${say}`);
  if (/나무/.test(q)) return bot(`<p>중앙분리대 나무 <em>252그루</em>를 공원으로 옮겨 심어요.</p>`, `<a href="#trees">${ico('tree', 's')}나무 이사 정보</a>${say}`);
  return bot(`<p><b>이걸 찾으셨을까요?</b></p><p class="cap" style="margin-top:calc(6*var(--u))">다르게 한 번 더 말씀해 주시면 다시 찾아볼게요. 전화 063-222-1000으로 물어보셔도 돼요.</p>`, `<a href="#mystop">${ico('bus-stop', 's')}내 정류장</a><a href="#map">${ico('map', 's')}공사 구간</a><a href="#first">${ico('walk', 's')}처음 타는 법</a>`);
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
let NEAR = null; // 내 주변 정류장 (find.js)
const TITLES = { alerts: '알림', family: '공유하기', home: '홈', mystop: '정류장', stops: '정류장 고르기', ask: 'AI 물어보기', map: '지도', work: '지도', menu: '메뉴', brt: 'BRT 알아보기', trees: '나무 이사', notice: '공지사항', first: '처음 타는 법', report: '제보', admin: '담당자' };
function render(keep) {
  const h = location.hash.replace(/^#/, '') || 'home';
  const m = h.match(/^(stop|report|notice)-(\w+)$/);
  let page = m ? (m[1] === 'stop' ? 'stops' : m[1]) : h;
  if (!pages[page]) page = 'home';
  const arg = m?.[2];
  // 다시 그려도 걷는 영상과 옆으로 넘긴 자리는 그대로 둬요
  const main = $('#main'), same = keep || keep === 0, vid = same && main.querySelector('.hero .scn'), hey = same && main.querySelector('.hero .hey'), mo = motionBefore(main), bars = keep ? seenBars(main) : [], hs = keep ? [...main.querySelectorAll('.hs,.chips')].map(e => e.scrollLeft) : [];
  if (helloOn && S.seen && !/^(hello|stop)/.test(page)) helloOn = false; // 다시 보던 안내에서 뒤로 나왔을 때
  document.body.classList.toggle('hello-on', helloOn && page === 'stops');
  if (keep) favKeep(main);
  const q0 = keep && page === 'ask' && $('#q'), typed = q0 && q0.value && [q0.value, document.activeElement === q0, q0.selectionEnd]; // 다시 그려도 쓰던 글은 그대로 둬요
  main.innerHTML = pages[page](arg) + (page === 'ask' ? '' : foot());
  if (typed) { const q = $('#q'); q.value = typed[0]; if (typed[1]) { q.focus({ preventScroll: true }); q.setSelectionRange(typed[2], typed[2]); } }
  if (keep) main.querySelector('.hero')?.classList.add('still0');
  favPlace(main); watchBars(main, bars); motionAfter(main, keep, mo);
  fold();
  if (vid && main.querySelector('.hero .scn')) keepWalking(main, vid, hey);
  if (hs.some(Boolean)) main.querySelectorAll('.hs,.chips').forEach((e, i) => { if (hs[i] && !e.matches('.ftabs')) e.scrollLeft = hs[i]; });
  if (!keep && page === 'map') MV = null; // 지도는 열 때마다 내 정류장 둘레부터 (realmap.js의 homePts)
  paintMap();
  if (page === 'family') fillShare($('#shpage'), S.stop);
  if (!keep) onShow(page, arg);
  const cur = TABS[page];
  document.querySelectorAll('.tabbar a').forEach(a => a.getAttribute('href') === cur ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  document.title = `${TITLES[page] || '홈'} · 전주버스ON`;
  if (page === 'ask') { faceSee(!keep); const c = $('#chat'); const me = [...main.querySelectorAll('#chat .me')].at(-1); scrollTo(0, me ? me.getBoundingClientRect().top + scrollY - 12 * unit() : 0); if (pending) { const q = pending; pending = ''; ask(q); } }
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
// 화면을 새로 열 때 실시간 정보를 물어요. 켜 둔 동안은 agent-ui.js의 againArr가 다시 물어요
function onShow(page, arg) {
  if (!D) return;
  if (page === 'home' || page === 'mystop') lookMine();
  if (page === 'stops' && arg) lookArrivals(+arg);
  if (page === 'map') { if (mapMode === 'now') roadLook().then(() => { if (location.hash === '#map' && document.activeElement?.tagName !== 'INPUT') render(true); }); }
  if (page === 'alerts' && S.log.some(x => !x.seen)) { S.log.forEach(x => { x.seen = true; }); save(); }
}
const foot = () => `<footer class="foot"><p>추정과 예시가 있어요. 타기 전에 표지판을 확인하세요.</p><details data-tree="foot"${treeOpen.has('foot') ? ' open' : ''}><summary>자료와 문의</summary>전주버스ON · 전주 기린대로 BRT 안내 (시연판)<br>공사 현황 출처: <a href="${SRC.jbrt}" target="_blank" rel="noopener">전주시 기린대로 BRT 누리집</a> · 전화 <a class="nb" href="tel:063-222-1000">063-222-1000</a><br>정류장 사진: BRT 측에서 받은 사진<br>동그라미 느낌표가 붙은 값은 추정이에요. '예시'라고 적힌 정보는 실제가 아니에요.</details></footer>`;
// 휴대폰에서 정해 둔 글자 크기를 읽어요. 브라우저마다 알려 주는 길이 달라서, 아무 데서도 못 읽으면 1(보통)로 봐요
//   drawn: 앱 안 브라우저(웹뷰)가 이미 글자를 키워 그린 배수. 두 번 커지지 않게 --z로 되돌려요
//   아이폰: 시스템 본문 글꼴(기본 17px)의 크기, 안드로이드 크롬: env(preferred-text-scale)
function phoneText() {
  const p = document.createElement('div'); p.setAttribute('aria-hidden', 'true'); p.textContent = '가';
  p.style.cssText = 'position:absolute;visibility:hidden;left:0;top:0;padding:0;line-height:1;white-space:nowrap;font-size:100px;width:calc(100px*env(preferred-text-scale,1))'; document.body.append(p);
  const drawn = p.offsetHeight / 100 || 1, env = p.offsetWidth / 100 || 1; let ios = 1;
  if (CSS.supports('-webkit-touch-callout', 'none') && CSS.supports('font', '-apple-system-body')) { p.style.font = '-apple-system-body'; ios = parseFloat(getComputedStyle(p).fontSize) / 17 || 1; }
  p.remove(); return { drawn, k: [ios, env, drawn].find(x => Math.abs(x - 1) > .02) || 1 };
}
let phoneK = '';
const sizeShown = () => S.big ? '1' : document.documentElement.classList.contains('small') ? '0' : 'm'; // 지금 화면에 보이는 크기
function paintSize() {
  const { drawn, k } = phoneText(), auto = sizeNow() === 'auto', v = auto ? k < .96 ? '0' : k < 1.1 ? 'm' : '1' : sizeNow(), c = document.documentElement;
  S.big = v === '1'; phoneK = drawn + '/' + k; c.classList.toggle('large', S.big); c.classList.toggle('small', v === '0');
  const z = (auto && S.big ? Math.min(1.25, Math.max(1, k / 1.2)) : 1) / drawn; // 휴대폰 글자가 아주 크면 18보다 더 키우되 화면이 깨지지 않는 데까지만
  for (const [n, x] of [['--z', z], ['--z1', 1 / drawn]]) x === 1 ? c.style.removeProperty(n) : c.style.setProperty(n, x.toFixed(3));
}
function setSize(v) { S.size = v; paintSize(); save(); render(true); }
document.addEventListener('visibilitychange', () => { if (document.hidden) return; const { drawn, k } = phoneText(); if (drawn + '/' + k !== phoneK) { paintSize(); render(true); } }); // 설정을 바꾸고 돌아오면 바로 맞춰요

addEventListener('hashchange', go);
// 위쪽 뒤로 단추: 정해 둔 화면이 아니라 바로 앞에 보던 화면으로 (로그인·가입·안내는 순서대로)
document.addEventListener('click', e => {
  const b = e.target.closest('.top .back'), was = trail.at(-2)?.[0], step = /^#(login|join|find|hello|report-)/; if (!b || helloOn || !was || step.test(was) || step.test(location.hash)) return;
  e.preventDefault(); location.hash = was;
});
document.addEventListener('click', e => {
  const t = e.target.closest('[data-act]'); if (!t || t.tagName === 'FORM' || t.tagName === 'SELECT' || t.tagName === 'INPUT') return;
  const a = t.dataset.act;
  if (a === 'size') { setSize(SIZE_NEXT[sizeShown()]); $('[data-act=size]')?.focus({ preventScroll: true }); }
  if (a === 'setsize') setSize(t.dataset.v);
  if (a === 'low') { S.low = !S.low; save(); render(true); }
  if (a === 'sound') { S.sound = !S.sound; save(); render(true); }
  if (a === 'mystop') { if (!favAdd(+t.dataset.n)) return; if (location.hash === '#ask') { chat.push(bot(`<p>내 정류장을 <em>${S.stop}번</em>으로 정했어요.</p>`)); render(true); } else render(true); }
  if (a === 'seg') { const i = +t.dataset.i; segOn = segOn === i ? -1 : i; render(true); }
  if (a === 'askq') ask(t.dataset.q);
  if (a === 'famon') { famOn = !famOn; render(true); }
  if (a === 'famcopy') { const m = famMsg(+t.dataset.n || S.stop), no = () => toast('복사하지 못했어요. 그림을 저장해 보내 주세요'); navigator.clipboard ? navigator.clipboard.writeText(m).then(() => toast('글을 복사했어요'), no) : no(); }
  if (a === 'say') speak(t.closest('.bot'));
  if (a === 'voice') listen(txt => { $('#q').value = txt; ask(txt); }, $('#ask-status'), t);
  if (a === 'repvoice') listen(txt => { const ta = $('#rep-text'); ta.value = (ta.value ? ta.value + ' ' : '') + txt; repMark(); }, $('#rep-status'), t);
  if (a === 'repex') repFill(t.dataset.k, t.dataset.v);
  if (a === 'sendrep' && draft) { S.reports = S.reports.slice(-29); S.reports.push({ kind: draft.kind, stop: draft.stop, text: draft.text, t: new Date().toLocaleString('ko-KR', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' }) }); draft = null; save(); location.hash = '#report-done'; }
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
  const city = $('#stop-city'), found = q ? cityHits(q, 8, true) : []; if (city) { city.hidden = !found.length; city.innerHTML = found.length ? `<h2 class="h3" style="padding-top:calc(14*var(--u))">기린대로 밖 정류장</h2>${cityList(found)}` : ''; }
  const near = $('#stop-near'); if (!near) return;
  near.hidden = shown > 0 || found.length > 0;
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
  if (a === 'ask') { const q = $('#q').value; if (!q.trim()) return $('#q').focus(); $('#q').value = ''; ask(q); }
  if (a === 'report') { const { loc, bad } = repRead($('#rep-text').value); if (!bad) { $('#rep-status').textContent = '불편한 점을 적거나 위에서 골라 주세요.'; return; } draft = Object.assign({ text: loc ? `${loc} · ${bad}` : bad, photo }, guess(bad, loc)); photo = ''; location.hash = '#report-confirm'; }
  if (a === 'notice') { $('#notice-status').textContent = '공지를 올렸어요 (시연: 이 화면에서만 보여요).'; f.reset(); }
});
paintSize();
