// 버스 공지: 전주시 누리집에 올라온 글을 보여 줘요. 원문은 늘 링크로 같이 보여 줘요
//   새 공지는 우리 서버가 3시간마다 받아 둔 목록(web/supabase/bus_news.sql)에서 와요. 제목과 날짜, 담당자가 적은 쉬운 설명(easy)이 있어요
//   서버가 안 되면 마지막으로 받은 목록을, 그것도 없으면 아래에 적어 둔 것을 보여 줘요. 공지가 비는 일은 없어요
//   NEWS: 사람이 원문과 맞춰 보고 버스마다 풀어 쓴 글. uid가 같은 서버 공지 대신 나와요. 포스터 그림은 담지 않아요(공공누리 4유형: 출처 표시, 상업적 이용 금지, 변경 금지)
//   rows: [버스 번호들, 번호 칸에 적을 글, 한 줄, 덧붙임]. 번호는 내 정류장에 오는 버스인지 볼 때도 써요
const NEWS_ITS = 'https://its.jeonju.go.kr/its/main.view?lang=ko'; // 전주시 교통정보센터. 지난 버스 공지를 모아 볼 수 있어요
const NEWS = [{
  id: 'b1224', uid: '9be517a8a2a6f84a01a2a722126b08fa', date: '2026-12-24', title: '1월 1일부터 버스가 바뀌었어요', raw: '시내-마을버스 노선변경 및 탄력운행 예비차 운행 일시 종료 안내', when: '1월 1일 첫차부터',
  rows: [
    [['102'], '102', '에코시티종점에서 출발해요', '송천동종점에는 이제 안 가요'],
    [['644', '684', '685'], '644·684', '시간표가 바뀌었어요', '원평은 하루 9번에서 5번으로, 신성리는 이제 안 가요'],
    [['119'], '119', '출근 시간 추가 버스가 쉬어요', '평화동 7:30, 전주대 9:40 출발 버스'],
    [['3002'], '3002', '출근 시간 추가 버스가 쉬어요', '송천동 7:12, 삼천동 9:00 출발 버스'],
    [['18'], '마을 18', '이제 김제시가 운영해요', '노선과 시간표는 그대로예요']],
  next: ['1월 중에 또 바뀌어요', '탄소산업진입도로가 열리면 644번과 684번이 송천동종점까지 가요. 날짜는 아직 안 나왔어요.'],
  old: '앱에 나오는 시각도 1월 1일 시간표로 바꿨어요.' }];
// 서버 목록을 한 번도 못 받았을 때 보여 줄 지난 공지
const NEWS_OLD = [['2026-11-09', '태조어진 행사로 교통 통제와 노선 변경'], ['2026-10-29', '인라인마라톤으로 노선 변경'], ['2026-10-01', '시내버스와 마을버스 노선 변경'], ['2026-07-23', '늘렸던 시내버스 운행 끝']];
const newsUrl = n => n.uid ? `https://www.jeonju.go.kr/planweb/board/view.9is?contentUid=ff8080818990c349018b041a87373953&boardUid=ff8080818990c349018b1dbaa78e4b41&dataUid=${n.uid}` : NEWS_ITS;
// 읽은 공지와 서버에서 마지막으로 받은 목록은 따로 저장해요
S.news = []; S.newsGot = []; try { const o = JSON.parse(localStorage.getItem('brumigil.news')) || {}; if (Array.isArray(o.read)) S.news = o.read; if (Array.isArray(o.got)) S.newsGot = o.got.filter(g => g && /^g\d+$/.test(g.id) && /^([0-9a-f]{32})?$/.test(g.uid) && /^20\d\d-\d\d-\d\d$/.test(g.date) && typeof g.title === 'string' && typeof g.easy === 'string').map(({ id, uid, date, title, easy }) => ({ id, uid, date, title, easy })); /* 저장된 것이 망가졌으면 그 줄만 버려요 */ } catch {}
const newsSave = () => { try { localStorage.setItem('brumigil.news', JSON.stringify({ read: S.news, got: S.newsGot })); } catch {} };
let newsTab = 'all';
// 서버 답에서 쓸 수 있는 줄만 골라요. 하나도 없으면 null (그러면 전에 받은 목록을 그대로 써요)
function newsRead(l) {
  const t = (v, n) => typeof v === 'string' ? v.trim().slice(0, n) : '';
  const o = (Array.isArray(l) ? l : []).filter(x => x && Number.isSafeInteger(x.id) && /^20\d\d-\d\d-\d\d$/.test(x.at) && t(x.title, 120).length > 3).slice(0, 12)
    .map(x => ({ id: 'g' + x.id, uid: /^[0-9a-f]{32}$/.test(x.uid) ? x.uid : '', date: x.at, title: t(x.title, 120), easy: t(x.easy, 600) }));
  return o.length ? o : null;
}
const newsKey = t => t.replace(/[^0-9A-Za-z가-힣]/g, '');
// 풀어 쓴 글과 서버 목록을 합쳐 새것부터. rows가 있으면 풀어 쓴 글이에요
const newsAll = () => [...NEWS, ...S.newsGot.filter(g => !NEWS.some(n => g.uid ? n.uid === g.uid : newsKey(g.title) === newsKey(n.raw) && Math.abs(Date.parse(g.date) - Date.parse(n.date)) < 31 * 864e5))].sort((a, b) => b.date.localeCompare(a.date));
// 올라온 지 45일까지는 새 소식, 그 뒤는 지난 공지
const newsFresh = () => { const d = new Date(); d.setDate(d.getDate() - 45); const from = ymd(d); return newsAll().filter(n => n.date >= from); };
const newsDay = d => `${+d.slice(5, 7)}월 ${+d.slice(8)}일`;
const newsNos = n => n.rows ? n.rows.map(r => r[1]) : [...new Set([...(n.title + ' ' + n.easy).matchAll(/(\d{2,4})(?=번(?!째|의))/g)].map(m => m[1]))].slice(0, 6);
// 내 정류장(별표로 담은 곳)에 오는 버스인가요? 아직 안 정했으면 아무것도 표시하지 않아요
const newsHere = nos => !!D && !!favOwn() && nos.some(no => (S.own ? S.favs : []).some(s => stopsHere(s, no)) || S.cities.some(c => { const i = cityId(c); return i != null && cityNos(i).some(x => sameNo(x, no)); }));
const newsMine = n => (n.rows || newsNos(n).map(x => [[x], x])).filter(r => newsHere(r[0]));
const newsNew = () => newsFresh().filter(n => !S.news.includes(n.id));
const newsSub = n => { const m = newsMine(n); return m.length ? `내 정류장에 오는 ${m.map(r => r[1]).join(', ')}번` : `전주시 · ${newsDay(n.date)}`; };
// 홈의 공지 카드: 그림 대신 바뀐 버스 번호를 바로 보여 줘요
const newsCards = () => newsFresh().slice(0, 1).map(n => { const l = newsNos(n); return `<a class="ban" href="#notice-${n.id}"><span class="art nwa"><span class="chip">${ico('bus')}</span><span class="nwn">${(l.length ? l : ['버스 공지']).map(t => `<i>${t}</i>`).join('')}</span></span><b>${esc(n.title)}</b><small>${newsSub(n)}</small></a>`; }).join('');
const newsRow = n => `<a class="li" href="#notice-${n.id}"><span class="ii">${ico('bus')}</span><span class="grow"><b>${esc(n.title)}</b><small>${newsSub(n)}</small></span>${S.news.includes(n.id) ? '' : '<span class="dotn"><span class="sr">새 공지</span></span>'}<span class="chev">${ico('chevron-right')}</span></a>`;
const newsTabs = () => `<div class="seg" role="group" aria-label="공지 나눠 보기">${[['all', '전체'], ['bus', '버스'], ['work', '공사·개통']].map(([k, t]) => `<button data-news="${k}" aria-pressed="${newsTab === k}">${t}</button>`).join('')}</div>`;
function newsPast() {
  const f = newsFresh(), l = [...newsAll().filter(n => !f.includes(n)), ...(S.newsGot.length ? [] : NEWS_OLD.map(([date, title]) => ({ date, title })))];
  return l.length ? `<div class="sec"><h2>지난 버스 공지</h2></div><section class="card list">${l.slice(0, 8).map(n => `<a class="li" ${n.rows || n.easy ? `href="#notice-${n.id}"` : linkTo(newsUrl(n))}><span class="grow"><b>${esc(n.title)}</b><small>${newsDay(n.date)} · ${n.uid ? '전주시청' : '전주시 교통정보센터'}</small></span><span class="chev">${n.rows || n.easy ? ico('chevron-right') : ico('external-link', 's')}</span></a>`).join('')}</section>` : '';
}
function newsPage(n) {
  if (!S.news.includes(n.id)) { S.news = [...S.news, n.id].slice(-40); newsSave(); }
  const mine = new Set(newsMine(n).map(r => r[1])), rows = n.rows && [...n.rows].sort((a, b) => mine.has(b[1]) - mine.has(a[1])), tag = '<span class="tag y">내 정류장에 와요</span>';
  return `${topBar('공지사항', '#notice')}
  <div class="wrap">
    <section class="card"><h2 class="big">${esc(n.title)}</h2><p class="sub">${n.when ? n.when + ' · ' : ''}전주시 공지 · ${newsDay(n.date)}</p></section>
    ${rows ? `<section class="card list nwl">${rows.map(r => `<div class="li"><span class="rb">${r[1]}</span><span class="grow">${mine.has(r[1]) ? tag : ''}<b>${r[2]}</b><small>${r[3]}</small></span></div>`).join('')}</section>
    <section class="card"><h2 class="h2">${n.next[0]}</h2><p class="sub">${n.next[1]}</p></section>
    <p class="cap nwc">${ico('info-circle', 's')}<span>${n.old}</span></p>`
    : `<section class="card">${mine.size ? `<p class="nwm">${[...mine].map(x => `<span class="rb">${x}</span>`).join('')}${tag}</p>` : ''}<p class="nwt">${n.easy ? esc(n.easy) : '자세한 내용은 전주시 원문에 있어요.'}</p></section>`}
    <div class="btns2">${ext(newsUrl(n), '전주시 원문 보기', 'btn p')}<a class="btn g" href="tel:063-222-1000">${ico('phone', 's')}전화 문의</a></div>
  </div>`;
}
// 새 목록 받기: 화면을 열 때와, 한 시간 넘게 지나 다시 돌아왔을 때. 안 되면 조용히 넘어가고 전에 받은 것을 써요
let newsAt = 0;
async function newsLoad() {
  if (Date.now() - newsAt < 3600000) return; newsAt = Date.now();
  try {
    const late = new Promise((_, no) => setTimeout(() => no(new Error('늦음')), 8000));
    const l = newsRead(await Promise.race([late, (async () => {
      const c = await fetch('../../web/go/live.json').then(r => r.json()); if (!c.url || !c.key) return null;
      const r = await fetch(`${c.url}/rest/v1/bus_news?select=id,uid,at,title,easy&order=at.desc,id.desc&limit=12`, { headers: { apikey: c.key } }); return r.ok ? r.json() : null;
    })()]));
    if (!l || JSON.stringify(l) === JSON.stringify(S.newsGot)) return;
    S.newsGot = l; newsSave(); if (/^(#home|#notice.*|#alerts)?$/.test(location.hash)) render(true);
  } catch { newsAt = Date.now() - 3000000; } // 10분 뒤에는 다시 해 볼 수 있어요
}
newsLoad(); document.addEventListener('visibilitychange', () => { if (!document.hidden) newsLoad(); });
document.addEventListener('click', e => { const b = e.target.closest('[data-news]'); if (!b) return; newsTab = b.dataset.news; render(true); document.querySelector(`[data-news=${newsTab}]`)?.focus({ preventScroll: true }); });
