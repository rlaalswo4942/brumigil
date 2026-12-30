// 처음 켰을 때 나오는 안내 5장. 단추를 누르거나 옆으로 밀어서 넘겨요. 한 번 보면 다시 안 나오고, 메뉴의 '처음 안내 다시 보기'로 볼 수 있어요
const helV = (m, t, alt) => `<div class="hel-v"><figure class="${m}"><span class="gm rv" data-ride="${m}"><img src="ride-${m}.webp" alt="${alt}"></span><figcaption>${t}</figcaption></figure></div><small class="aig">이해를 돕는 예시</small>`;
const HELLO = [
  ['<i class="spr wave" aria-hidden="true"></i>', '안녕하세요,<br>브루미예요!', '전주 기린대로 BRT를<br>쉽게 타도록 도와드릴게요', '시작하기'],
  [helV('now', '지금', '지금은 길가 인도의 정류장에서 타요'), '지금은<br>길가에서 타요', '다른 차와 같은 길이라 막힐 때가 많아요', '다음'],
  [helV('after', '개통 뒤', '개통 뒤에는 횡단보도를 건너 길 가운데 정류장에서 타요'), '개통하면<br>길 가운데에서 타요', '2027년 2월 임시 개통이 목표예요', '다음'],
  ['<i class="spr think" aria-hidden="true"></i><div class="hel-q" role="img" aria-label="대화 예시. 전북대병원 가는데 막혀? 조금 막혀요, 돌아가는 길을 알려 드릴게요. 시청 앞에서 타던 버스 어디로 갔대? 길 가운데 19번 정류장으로 바뀌어요"><i class="me">전북대병원 가는데 막혀?</i><i>조금 막혀요. 돌아가는 길을 알려 드릴게요</i><i class="me hq2">시청 앞에서 타던 버스 어디로 갔대?</i><i class="hq2">길 가운데 19번 정류장으로 바뀌어요</i></div><small class="aig">대화 예시</small>', '메뉴를 몰라도<br>말로 물어보세요', '편한 말로 물으면 브루미가 찾아 드려요', '다음'],
  [null, '글자 크기와 정류장을<br>골라 주세요', '나중에 언제든 바꿀 수 있어요', '']];
const helloHash = i => i ? `#hello-${i + 1}` : '#hello';
HELLO.forEach(([art, h, p, next], i) => {
  const k = helloHash(i).slice(1);
  pages[k] = () => (helloOn = true, `<div class="login hel">
    <div class="hel-t">${i ? `<a class="back" href="${helloHash(i - 1)}" aria-label="앞으로 돌아가기">${ico('chevron-left', 'l')}</a>` : '<span></span>'}<div class="hel-d" role="img" aria-label="${HELLO.length}장 중 ${i + 1}번째">${HELLO.map((_, x) => `<i class="${x === i ? 'on' : ''}"></i>`).join('')}</div>${next ? '<button class="hel-s" data-act="helloend" data-to="#home">건너뛰기</button>' : '<span></span>'}</div>
    <h1>${h}</h1><p class="hel-p">${p}</p>${i ? '' : sizeBtn()}
    <div class="hel-a">${art || `<div class="hel-c" role="group" aria-label="글자 크기">${SIZES.slice(1).map(([v, t], x) => `<button data-act="setsize" data-v="${v}" aria-pressed="${sizeShown() === v}"><b style="font-size:calc(${[22, 28, 34][x]}*var(--u))">가</b><span>${t}</span></button>`).join('')}</div>
      <a class="card row hel-f" href="#stops"><span class="ii y${favOwn() ? ' on' : ''}">${ico('star')}</span><span class="grow"><b>${favOwn() ? '내 정류장' : '내 정류장 고르기'}</b><br><small>${!favOwn() ? '자주 타는 곳에 별표를 눌러 주세요' : [...S.cities.map(c => nameParts(c.n)[0]), ...(S.own ? S.favs.map(n => nameParts(stopBy(n).near)[0]) : [])].slice(0, 2).join(', ')}${favCount() > 2 ? ` 외 ${favCount() - 2}곳` : ''}${favOwn() ? ' · 눌러서 바꾸기' : ''}</small></span>${ico('chevron-right')}</a>${nearBtn()}`}</div>
    ${next ? `<a class="btn p" href="${helloHash(i + 1)}">${next}</a>` : S.user ? '<button class="btn p" data-act="helloend" data-to="#home">다 봤어요</button>' : '<button class="btn p" data-act="helloend" data-to="#login">로그인·가입하고 시작</button><button class="btn g mt" data-act="helloend" data-to="#home">가입 없이 둘러보기</button>'}
    ${i || S.user ? '' : '<button class="hel-l" data-act="helloend" data-to="#login">이미 가입했어요</button>'}
  </div>`);
  TABS[k] = '#home'; TITLES[k] = '처음 안내';
});
document.addEventListener('click', e => { const t = e.target.closest('[data-act=helloend]'); if (!t) return; e.preventDefault(); S.seen = true; helloOn = false; save(); location.hash = t.dataset.to; });
if (!S.seen && !location.hash) { history.replaceState(null, '', '#hello'); trail[0][0] = '#hello'; }
// 옆으로 밀어서 넘기기
let helX = null, helSwipe = -1e4;
document.addEventListener('pointerdown', e => { helX = e.isPrimary && e.target.closest('.hel') ? [e.clientX, e.clientY] : null; });
document.addEventListener('pointercancel', () => { helX = null; });
document.addEventListener('pointerup', e => {
  if (!helX) return; const dx = e.clientX - helX[0], dy = e.clientY - helX[1]; helX = null;
  if (Math.abs(dx) < 48 || Math.abs(dx) < Math.abs(dy) * 1.4) return;
  const i = HELLO.findIndex((_, x) => helloHash(x) === location.hash) + (dx < 0 ? 1 : -1);
  if (i < 0 || i >= HELLO.length) return;
  helSwipe = e.timeStamp; location.hash = helloHash(i);
});
addEventListener('click', e => { if (e.timeStamp - helSwipe < 350) { e.preventDefault(); e.stopPropagation(); } }, true); // 밀다가 놓은 자리의 단추는 눌리지 않게
