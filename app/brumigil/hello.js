// 처음 켰을 때 나오는 안내 4장. 한 번 보면 다시 안 나오고, 메뉴의 '처음 안내 다시 보기'로 볼 수 있어요
const HELLO = [
  ['<i class="spr wave" aria-hidden="true"></i>', '안녕하세요,<br>브루미예요!', '전주 기린대로 BRT를<br>쉽게 타도록 도와드릴게요', '시작하기'],
  [`<span class="gm"><img src="road-brt.webp" alt="횡단보도를 건너 길 가운데 정류장에서 버스를 타는 그림"><svg viewBox="0 0 400 300" aria-hidden="true">${pinS(202, 70, '#0A5540', '#fff')}</svg></span><small class="aig">제미나이(AI)가 그린 예시 그림</small>`, '버스 타는 곳이<br>길 가운데로 바뀌어요', '2027년 2월 임시 개통이 목표예요.<br>내 정류장이 어디로 가는지 보여 드려요', '다음'],
  ['<i class="spr think" aria-hidden="true"></i><span class="say"><i>전북대병원 가는데 막혀?</i><i>시청 앞에서 타던 버스 어디로 갔대?</i></span>', '메뉴를 몰라도<br>말로 물어보세요', '편한 말로 물으면<br>브루미가 찾아 드려요', '다음'],
  [null, '보기 편하게<br>맞춰 드릴게요', '나중에 언제든 바꿀 수 있어요', '']];
const helloHash = i => i ? `#hello-${i + 1}` : '#hello';
HELLO.forEach(([art, h, p, next], i) => {
  const k = helloHash(i).slice(1);
  pages[k] = () => `<div class="login hel">
    <div class="hel-t">${i ? `<a class="back" href="${helloHash(i - 1)}" aria-label="앞으로 돌아가기">${ico('chevron-left', 'l')}</a>` : '<span></span>'}${i < 3 ? '<button class="hel-s" data-act="helloend" data-to="#home">건너뛰기</button>' : ''}</div>
    <div class="hel-a">${art || `<div class="hel-c" role="group" aria-label="글자 크기">${[[0, '보통'], [1, '크게']].map(([v, t]) => `<button data-act="setsize" data-v="${v}" aria-pressed="${+!!S.big === v}"><b style="font-size:${v ? 34 : 24}px">가</b><span>${t}</span></button>`).join('')}</div>
      <a class="card row hel-f" href="#stops" data-act="helloend" data-to="#stops"><span class="ii y">${ico('star')}</span><span class="grow"><b>내 정류장 담기</b><br><small>지금은 ${S.favs.map(n => n + '번').join(', ')} · 5곳까지</small></span>${ico('chevron-right')}</a>`}</div>
    <h1>${h}</h1><p class="hel-p">${p}</p>
    <div class="hel-d" role="img" aria-label="4장 중 ${i + 1}번째">${HELLO.map((_, x) => `<i class="${x === i ? 'on' : ''}"></i>`).join('')}</div>
    ${next ? `<a class="btn p" href="${helloHash(i + 1)}">${next}</a>` : '<button class="btn p" data-act="helloend" data-to="#login">로그인·가입하고 시작</button><button class="btn g mt" data-act="helloend" data-to="#home">그냥 둘러보기</button>'}
    ${i ? '' : '<button class="hel-l" data-act="helloend" data-to="#login">이미 가입했어요</button>'}
  </div>`;
  TABS[k] = '#home'; TITLES[k] = '처음 안내';
});
document.addEventListener('click', e => { const t = e.target.closest('[data-act=helloend]'); if (!t) return; e.preventDefault(); S.seen = true; save(); location.hash = t.dataset.to; });
if (!S.seen && !location.hash) { history.replaceState(null, '', '#hello'); trail[0][0] = '#hello'; }
