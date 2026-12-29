// 화면이 바뀔 때의 움직임. 화면을 통째로 다시 그리므로, 바꾸기 전 자리를 기억해 두었다가 새 자리로 이어 줘요.
// 기기에서 '동작 줄이기'를 켜면 모두 꺼져요.
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const EASE = 'cubic-bezier(.2,.8,.2,1)';
let navDir = 0; // 1 들어가기, -1 뒤로
const segKey = s => s.getAttribute('aria-label') || '';
const spot = s => { const b = s.querySelector('[aria-pressed=true]'); return b && { x: b.offsetLeft, y: b.offsetTop, w: b.offsetWidth, h: b.offsetHeight }; };
const swKey = b => b.innerText.trim();
function motionBefore(main) {
  return { seg: new Map([...main.querySelectorAll('.seg')].map(s => [segKey(s), spot(s)])), sw: new Map([...main.querySelectorAll('[role=switch]')].map(b => [swKey(b), b.getAttribute('aria-checked')])), chosen: main.querySelector('[data-act=mapmode][aria-pressed=true]')?.dataset.k };
}
function placeThumb(s) {
  const p = spot(s); let t = s.querySelector('.thumb'); if (!p || !p.w) { t?.remove(); return null; }
  if (!t) { t = document.createElement('i'); t.className = 'thumb'; t.setAttribute('aria-hidden', 'true'); s.prepend(t); s.classList.add('slid'); }
  Object.assign(t.style, { left: p.x + 'px', top: p.y + 'px', width: p.w + 'px', height: p.h + 'px' });
  return [t, p];
}
function motionAfter(main, keep, was) {
  main.querySelectorAll('.seg').forEach(s => { // 고른 표시가 미끄러지듯 옮겨 가요
    const r = placeThumb(s), o = keep && was.seg.get(segKey(s)); if (!r || !o || calm.matches) return;
    const [t, p] = r; if (o.x !== p.x || o.y !== p.y) t.animate([{ transform: `translate(${o.x - p.x}px,${o.y - p.y}px)`, width: o.w + 'px' }, { transform: 'none', width: p.w + 'px' }], { duration: 300, easing: EASE });
  });
  if (calm.matches) return;
  if (keep) {
    main.querySelectorAll('[role=switch]').forEach(b => { const v = b.getAttribute('aria-checked'), o = was.sw.get(swKey(b)); const w = b.querySelector('.sw'); if (o && o !== v && w) { const on = v === 'true', move = getComputedStyle(w, ':after').transform !== 'none' || b.classList.contains('arow') ? [{ transform: `translateX(${on ? 0 : 20}px)` }, { transform: `translateX(${on ? 20 : 0}px)` }] : [{ left: on ? '3px' : '23px' }, { left: on ? '23px' : '3px' }]; w.animate(move, { duration: 240, easing: EASE, pseudoElement: '::after' }); } });
    const k = main.querySelector('[data-act=mapmode][aria-pressed=true]')?.dataset.k; if (k && was.chosen && k !== was.chosen) rise([...main.querySelectorAll('.mpk>*:not(.mh)')]);
    return;
  }
  rise([...main.querySelectorAll('.wrap>*')].filter(e => e.getBoundingClientRect().top < innerHeight), navDir * 18);
  navDir = 0;
}
// 카드가 차례로 떠올라요
function rise(list, dx = 0) { list.slice(0, 7).forEach((e, i) => e.animate([{ opacity: 0, transform: `translate(${dx}px,${dx ? 0 : 12}px)` }, { opacity: 1, transform: 'none' }], { duration: 320, delay: i * 35, easing: EASE, fill: 'backwards' })); }
addEventListener('resize', () => document.querySelectorAll('.seg').forEach(placeThumb));

// 홈의 브루미: 걷다가 누르면 멈춰 서서 손을 흔들고 다시 걸어요. 화면을 다시 그려도 걸음이 처음으로 돌아가지 않게 장면을 그대로 옮겨요
const HEY = ['안녕하세요!', '반가워요!', '오늘도 조심히 다녀오세요!']; let heyN = 0, heyT = 0;
function keepWalking(main, scn, hey) {
  const run = [...scn.getAnimations({ subtree: true }), ...hey.getAnimations({ subtree: true })].map(a => [a, a.currentTime]), had = document.activeElement === hey;
  const hi = heyT && main.heyText;
  main.querySelector('.hero .scn').replaceWith(scn); main.querySelector('.hero .hey').replaceWith(hey);
  if (had) hey.focus({ preventScroll: true });
  const now = [...scn.getAnimations({ subtree: true }), ...hey.getAnimations({ subtree: true })]; run.forEach(([, t], i) => { if (now[i]) now[i].currentTime = t; });
  if (hi) heyShow(main.querySelector('.hero'), hi);
}
function heyShow(h, t) { const b = h.querySelector('.bub'); h.classList.add('hi'); b.dataset.was ??= b.querySelector('b').innerHTML; b.querySelector('b').textContent = t; }
function sayHey() {
  const main = document.querySelector('#main'), h = main.querySelector('.hero'); if (!h || heyT) return;
  main.heyText = HEY[heyN++ % HEY.length]; heyShow(h, main.heyText);
  heyT = setTimeout(() => { heyT = 0; const n = main.querySelector('.hero.hi'); if (!n) return; n.classList.remove('hi'); const b = n.querySelector('.bub'); b.querySelector('b').innerHTML = b.dataset.was; delete b.dataset.was; }, 3200);
}
document.addEventListener('click', e => { if (e.target.closest('[data-act=hey]')) sayHey(); });
