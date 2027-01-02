// 폰의 뒤로 단추와 화면 위의 뒤로(‹)를 맞춰요
// 기록마다 차례(i)를 적어 둬서, 새로 연 화면인지 되돌아온 화면인지 헷갈리지 않아요. 팝업도 기록 한 칸(s)을 써서, 폰의 뒤로를 누르면 팝업만 닫혀요
let HI = history.state?.i || 0, shownI = HI; // 지금 기록의 차례, 마지막으로 그린 화면의 차례
const trail = []; trail[HI] = [location.hash || '#home', 0]; // 차례마다 [화면, 보던 자리]
history.replaceState({ i: HI }, '');
// 주소가 바뀌었을 때: 되돌아왔으면 true, 새 화면이면 false, 벌써 그린 화면이면 null
function arrive() {
  const h = location.hash || '#home', i = history.state?.i;
  if (i == null) { trail.length = ++HI; trail[HI] = [h, 0]; shownI = HI; history.replaceState({ i: HI }, ''); return false; }
  if (i === shownI && trail[i]?.[0] === h) return null;
  const back = i < shownI; HI = shownI = i; if (back) trail.length = i + 1; if (trail[i]?.[0] !== h) trail[i] = [h, 0]; return back;
}
const wasAt = () => trail[HI - 1]?.[0]; // 바로 앞에 보던 화면
// 기록을 늘리지 않고 지금 화면을 바꿔요
function swapTo(h) { history.replaceState({ i: HI }, '', h); shownI = HI + 1; dispatchEvent(new Event('hashchange')); }
// 앞 화면으로: 바로 앞에 보던 곳이면 되돌아가고, 아니면 지금 화면을 바꿔요. 어느 쪽이든 나온 화면으로 다시 돌아가지 않아요
function backTo(h) { if (wasAt() === h) history.back(); else swapTo(h); }
// 처음 안내를 마쳤을 때: 안내가 쌓은 기록을 걷어 내고 그 자리에 홈을 놓아요. 그래서 홈에서 폰의 뒤로를 누르면 안내로 돌아가지 않아요
let jump = null;
function leaveGuide(h) {
  let k = HI; while (k && /^#(hello|stop)/.test(trail[k - 1]?.[0] || '')) k--;
  if (k === HI) return swapTo(h); jump = { i: k, h }; history.go(k - HI);
}
// ---------- 팝업 ----------
const popOpen = () => !!document.querySelector('.sheet:not(.bye)');
let popBack = 0, popAgain = false; // popBack: 닫은 팝업의 기록을 걷어 내는 중 (누른 때)
function popIn() { // 팝업이 열렸을 때
  if (Date.now() - popBack < 1000) { popAgain = true; return; } if (history.state?.s) return;
  trail[HI + 1] = trail[HI]; trail.length = HI + 2; shownI = ++HI; history.pushState({ i: HI, s: 1 }, '');
}
function popOut() { // 화면에서 닫았을 때. 곧바로 다른 화면으로 가거나 새 팝업이 열리면 그대로 둬요
  setTimeout(() => { if (!popOpen() && history.state?.s && Date.now() - popBack >= 1000) { popBack = Date.now(); history.back(); } });
}
addEventListener('popstate', () => {
  const s = history.state, i = s?.i, same = (location.hash || '#home') === trail[HI]?.[0];
  if (i == null) { if (same) history.replaceState({ i: HI }, ''); return; } // 보던 화면의 단추를 또 눌렀을 때
  if (jump && i === jump.i) { const h = jump.h; jump = null; HI = i; trail.length = i + 1; return swapTo(h); }
  if (s.s) { if (!popOpen()) { HI = i; popBack = Date.now(); history.back(); } return; } // 벌써 닫힌 팝업의 자리는 건너뛰어요
  const mine = popBack; popBack = 0;
  if (i < HI && same) { HI = shownI = i; trail.length = i + 1; if (!mine) byeSheet(); else if (popAgain && popOpen()) popIn(); }
  popAgain = false;
});
