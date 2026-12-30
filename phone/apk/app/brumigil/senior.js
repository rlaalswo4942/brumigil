// 큰 글씨 모드의 첫 화면. 기본 화면을 키우기만 하지 않고, 어르신이 가장 먼저 찾는 것부터 놓아요: 내 버스 → 말로 묻기 → 할 일 네 가지 → 전화
// 기준: design/고령자_UI_가이드.md (탭만으로 쓰기, 그림에는 글자 붙이기, 한 화면에 주요 단추 네 개까지)
const TEL = '063-222-1000';
const bigWhen = a => a.m < 1 ? '곧 도착' : farOff(a.m) ? (firstBus(a.m) ? '첫차 ' : '') + busAt(a.m) : `${a.m}분 뒤`;
const bigPick = () => { // 첫 버스와, 걸어가서 탈 수 있는 버스 (기본 첫 화면과 같은 기준)
  const my = cityMine(), a = my ? cityArr(my) : arrivals(stopBy(S.stop).n), can = a.find(x => x.m >= walkMin()), two = can && can !== a[0] ? can : a[1];
  return { my, a, can, list: [a[0], two].filter(Boolean), name: my ? cityFavName(my) : nameParts(stopBy(S.stop).near)[0] };
};
const bigBus = a => `<div class="bgb"><p><span class="rb">${a.r}번</span><b>${a.d}</b></p><p><strong>${bigWhen(a)}</strong>${a.m < 1 || farOff(a.m) ? '' : `<span>${clock(a.m)}쯤</span>`}</p>${a.low ? `<small>${lowText(a)}</small>` : ''}</div>`;
const bigRow = ([to, i, t, d, k = '']) => { const tag = to[0] === '@' ? 'button' : 'a', out = /^http/.test(to); return `<${tag} class="li" ${tag === 'a' ? `href="${to}"${out ? ' target="_blank" rel="noopener"' : ''}` : `data-act="${to.slice(1)}"`}><span class="ii ${k}">${ico(i)}</span><span class="grow"><b>${t}</b><small>${d}</small></span><span class="chev">${ico(out ? 'external-link' : 'chevron-right')}</span></${tag}>`; };

const homeBasic = pages.home;
function homeBig() {
  const { my, a, can, list, name } = bigPick(), own = favOwn(), live = a.some(x => x.live), news = S.log.filter(x => !x.seen).length;
  return `<header class="top bgt"><h1 class="logo"><img src="logo.svg" alt="" width="40" height="40"><img class="wm" src="wordmark.svg" alt="전주버스ON" width="134" height="24"></h1><div class="act">${sizeDot()}</div></header>
  <div class="wrap bgh">
    <section class="card" aria-labelledby="h-next">
      <p class="sub">${own ? '내 정류장' : '아직 내 정류장을 안 골랐어요'}</p>
      <h2 class="big" id="h-next">${esc(name)}</h2>
      ${own ? '' : `<a class="btn y mt" href="#stops">${ico('star', 's')}내가 타는 정류장 고르기</a>`}
      ${list.length ? list.map(bigBus).join('') : `<p class="mt">${my ? cityNone(my) : noBus()}</p>`}
      ${can ? goBox(S.stop, can) : ''}
      ${S.low && !my ? '<button class="btn g mt" data-act="low">모든 버스 보기</button>' : ''}
      <div class="btns mt">${list.length ? `<button class="btn s" data-act="bighear">${ico('volume', 's')}소리로 듣기</button>` : ''}<button class="btn s" data-act="relook">${ico('refresh', 's')}새로 고침</button></div>
      <p class="cap mt">${live ? '실시간 버스 정보예요' : '시간표로 계산한 추정이에요'}</p>
    </section>
    <button class="bgm" data-act="bigask">${ico('microphone', 'l')}<span><b>말로 물어보기</b><small>누르고 편하게 말씀하세요</small></span></button>
    ${Date.now() < OPEN ? `<p class="bgn">${ico('info-circle')}<span><b>${RIDE_NOW}</b> 길 가운데 새 정류장은 2027년 2월에 열 예정이에요.</span></p>` : ''}
    <div class="sec"><h2>무엇을 도와드릴까요?</h2></div>
    <section class="card list">${[
      ['#trip', 'route', '길 찾기', '가는 곳을 고르면 버스를 알려 드려요'],
      ...(my ? [] : [['@gochange', 'bus-stop', '바뀌는 정류장', '지금 자리와 새 자리 보기']]),
      ['#first', 'walk', '새 정류장에서 타는 법', '그림과 영상으로 보기', 'y'],
      ['#report', 'camera', '불편한 곳 알리기', '사진이나 말로 하기']].map(bigRow).join('')}</section>
    <a class="btn p bgp" href="tel:${TEL}">${ico('phone')}<span>전화로 물어보기<br><b>${TEL}</b></span></a>
    ${S.agent ? restyleHtml(agentCard()) : ''}
    <div class="sec"><h2>새 소식</h2></div>
    <section class="card list">${NOTES().slice(0, 2).map(([h, i, t, d, k, ex]) => bigRow([h, i, t + (ex ? ' ' + EX : ''), d, k])).join('')}${bigRow(['#notice', 'speakerphone', '소식 모두 보기', '공사와 개통 소식'])}${bigRow(['#alerts', 'bell', '내 알림', news ? `새 알림 ${news}개` : '받은 알림 보기'])}</section>
  </div>`;
}
// 지금은 크게에서도 보통 첫 화면을 그대로 써요(글자만 커짐). homeBig은 어르신용 새 시안이 정해질 때까지 연결하지 않아요

// 화면이 잘 안 보여도 들을 수 있게, 첫 화면의 버스 시각을 읽어 줘요. 다시 누르면 멈춰요
function bigHear() {
  if (!('speechSynthesis' in window)) return toast('이 기기에서는 소리로 읽을 수 없어요');
  if (speechSynthesis.speaking) return speechSynthesis.cancel();
  const { list, name } = bigPick(), say = a => `${a.r}번 ${a.d}, ${a.m < 1 ? '곧 도착해요' : bigWhen(a) + '에 와요'}.`;
  const box = document.createElement('i'); box.innerHTML = `${esc(name)} 정류장이에요. ${list.map(say).join(' ')}`;
  const u = new SpeechSynthesisUtterance(box.textContent); u.lang = 'ko-KR'; u.rate = .85; setVoice(u); speechSynthesis.speak(u);
}
document.addEventListener('click', e => {
  const a = e.target.closest('[data-act]')?.dataset.act;
  if (a === 'bighear') bigHear();
  if (a === 'bigask') { location.hash = '#ask'; setTimeout(() => { if (location.hash === '#ask') document.querySelector('.dock .mic[aria-pressed=false]')?.click(); }, 400); } // 한 번만 눌러도 바로 말할 수 있게
});
