// 처음 켰을 때 나오는 안내 3장: 인사와 글자 크기 → 정류장이 어떻게 바뀌는지 → 내 정류장. 단추를 누르거나 옆으로 밀어서 넘겨요. 한 번 보면 다시 안 나오고, 메뉴의 '처음 안내 다시 보기'로 볼 수 있어요
const helSize = () => `<p class="hel-p">글자 크기를 골라 주세요</p><div class="hel-c" role="group" aria-label="글자 크기">${SIZES.slice(1).map(([v, t], x) => `<button data-act="setsize" data-v="${v}" aria-pressed="${sizeShown() === v}"><b style="font-size:calc(${[22, 28, 34][x]}*var(--u))">가</b><span>${t}</span></button>`).join('')}</div>`;
const helStop = () => `<a class="card row hel-f" href="#stops"><span class="ii y${favOwn() ? ' on' : ''}">${ico('star')}</span><span class="grow"><b>${favOwn() ? '내 정류장' : '내 정류장 고르기'}</b><br><small>${!favOwn() ? '자주 타는 곳에 별표를 눌러 주세요' : [...S.cities.map(c => nameParts(c.n)[0]), ...(S.own ? S.favs.map(n => nameParts(stopBy(n).near)[0]) : [])].slice(0, 2).join(', ')}${favCount() > 2 ? ` 외 ${favCount() - 2}곳` : ''}${favOwn() ? ' · 눌러서 바꾸기' : ''}</small></span>${ico('chevron-right')}</a>${nearBtn()}`;
// 지금은 그림으로, 개통 뒤만 영상으로 보여요. 둘이 함께 움직이면 어디를 볼지 흩어져요
const helV = `<div class="hel-v"><figure class="now"><span class="gm rv"><img src="ride-now.webp" alt="지금은 길가 인도의 정류장에서 타요"></span><figcaption>지금</figcaption></figure><figure class="after"><span class="gm rv" data-ride="after"><img src="ride-after.webp" alt="개통 뒤에는 횡단보도를 건너 길 가운데 정류장에서 타요"></span><figcaption>개통 뒤</figcaption></figure></div><small class="aig">이해를 돕는 예시</small>`;
const HELLO = [
  [() => `<i class="spr wave" aria-hidden="true"></i>${helSize()}`, '안녕하세요,<br>브루미예요!', '전주 기린대로 BRT를<br>쉽게 타도록 도와드릴게요'],
  [() => helV, '정류장이 길 가운데로<br>옮겨 가요', '2027년 2월 임시 개통이 목표예요'],
  [helStop, '자주 타는 정류장을<br>골라 주세요', '나중에 골라도 돼요']];
const helloHash = i => i ? `#hello-${i + 1}` : '#hello';
HELLO.forEach(([art, h, p], i) => {
  const k = helloHash(i).slice(1), last = i === HELLO.length - 1;
  pages[k] = () => (helloOn = true, `<div class="login hel">
    <div class="hel-t">${i ? `<a class="back" href="${helloHash(i - 1)}" aria-label="앞으로 돌아가기">${ico('chevron-left', 'l')}</a>` : '<span></span>'}<div class="hel-d" role="img" aria-label="${HELLO.length}장 중 ${i + 1}번째">${HELLO.map((_, x) => `<i class="${x === i ? 'on' : ''}"></i>`).join('')}</div>${last ? '<span></span>' : '<button class="hel-s" data-act="helloend" data-to="#home">건너뛰기</button>'}</div>
    <h1>${h}</h1><p class="hel-p">${p}</p>
    <div class="hel-a">${art()}</div>
    ${last ? '<button class="btn p" data-act="helloend" data-to="#home">전주버스ON 시작하기</button>' : `<a class="btn p" href="${helloHash(i + 1)}">다음</a>`}
  </div>`);
  TABS[k] = '#home'; TITLES[k] = '처음 안내';
});
document.addEventListener('click', e => { const t = e.target.closest('[data-act=helloend]'); if (!t) return; e.preventDefault(); S.seen = true; helloOn = false; save(); leaveGuide(t.dataset.to); });
if (!S.seen && !location.hash) { history.replaceState({ i: HI }, '', '#hello'); trail[HI][0] = '#hello'; }
// 옆으로 밀어서 넘기기
let helX = null, helSwipe = -1e4;
document.addEventListener('pointerdown', e => { helX = e.isPrimary && e.target.closest('.hel') ? [e.clientX, e.clientY] : null; });
document.addEventListener('pointercancel', () => { helX = null; });
document.addEventListener('pointerup', e => {
  if (!helX) return; const dx = e.clientX - helX[0], dy = e.clientY - helX[1]; helX = null;
  if (Math.abs(dx) < 48 || Math.abs(dx) < Math.abs(dy) * 1.4) return;
  const i = HELLO.findIndex((_, x) => helloHash(x) === location.hash) + (dx < 0 ? 1 : -1);
  if (i < 0 || i >= HELLO.length) return;
  helSwipe = e.timeStamp; if (dx > 0) backTo(helloHash(i)); else location.hash = helloHash(i);
});
addEventListener('click', e => { if (e.timeStamp - helSwipe < 350) { e.preventDefault(); e.stopPropagation(); } }, true); // 밀다가 놓은 자리의 단추는 눌리지 않게
