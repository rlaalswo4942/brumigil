// 화면이 바뀔 때의 움직임. 화면을 통째로 다시 그리므로, 바꾸기 전 자리를 기억해 두었다가 새 자리로 이어 줘요.
// 기기에서 '동작 줄이기'를 켜면 모두 꺼져요.
const calm = matchMedia('(prefers-reduced-motion: reduce)');
// 느린 기기(메모리 2GB 이하, 코어 2개 이하)나 데이터 절약을 켠 기기: 큰 움직이는 그림 대신 작은 그림을 써요. ?lite=1 로 미리 볼 수 있어요
if (LITE) document.documentElement.classList.add('lite');
// 화면 밖에 있는 움직임은 멈춰 둬요
const seen = new IntersectionObserver(l => l.forEach(e => e.target.classList.toggle('offs', !e.isIntersecting)), { rootMargin: '40px' });
// 아래에 있던 카드는 내려가서 보일 때 한 번만 떠올라요
const later = new IntersectionObserver(l => l.forEach(e => { if (!e.isIntersecting) return; later.unobserve(e.target); e.target.animate([{ opacity: .2, transform: 'translateY(calc(22*var(--u))) scale(.985)' }, { opacity: 1, transform: 'none' }], { duration: 420, easing: EASE }); }));
// 배경 사진: 처음 볼 때만 가까이 왔을 때 받고, 한 번 받은 사진은 바로 보여요
const bgOn = new Set(), bgPic = src => bgOn.has(src) ? `style="background-image:url(${src})"` : `data-bg="${src}"`;
const bgNear = new IntersectionObserver(l => l.forEach(e => { if (!e.isIntersecting) return; bgNear.unobserve(e.target); bgOn.add(e.target.dataset.bg); e.target.style.backgroundImage = `url(${e.target.dataset.bg})`; }), { rootMargin: '300px 160px' });
const EASE = 'cubic-bezier(.2,.8,.2,1)';
let navDir = 0; // 1 들어가기, -1 뒤로
const segKey = s => s.getAttribute('aria-label') || '';
const spot = s => { const b = s.querySelector('[aria-pressed=true]'); return b && { x: b.offsetLeft, y: b.offsetTop, w: b.offsetWidth, h: b.offsetHeight }; };
const swKey = b => b.innerText.trim();
const starKey = b => b.dataset.n || b.innerText;
const NUMS = '.next .n,.next .dep .t b,.msr-n'; // 도착 시간 숫자
function motionBefore(main) {
  return { star: new Set([...main.querySelectorAll('.star[aria-pressed=true]')].map(starKey)), hasStar: !!main.querySelector('.star'), num: [...main.querySelectorAll(NUMS)].map(e => e.textContent), seg: new Map([...main.querySelectorAll('.seg')].map(s => [segKey(s), spot(s)])), sw: new Map([...main.querySelectorAll('[role=switch]')].map(b => [swKey(b), b.getAttribute('aria-checked')])), chosen: main.querySelector('[data-act=mapmode][aria-pressed=true]')?.dataset.k };
}
function placeThumb(s) {
  const p = spot(s); let t = s.querySelector('.thumb'); if (!p || !p.w) { t?.remove(); return null; }
  if (!t) { t = document.createElement('i'); t.className = 'thumb'; t.setAttribute('aria-hidden', 'true'); s.prepend(t); s.classList.add('slid'); }
  Object.assign(t.style, { left: p.x + 'px', top: p.y + 'px', width: p.w + 'px', height: p.h + 'px' });
  return [t, p];
}
// 고른 표시가 미끄러지듯 옮겨 가요. 자리만 옮기고 너비는 다를 때만 바꿔서, 느린 폰에서도 끊기지 않아요
function segSlide(main, was) {
  const l = [...main.querySelectorAll('.seg')].map(s => [placeThumb(s), was && was.seg.get(segKey(s))]);
  if (!calm.matches) l.forEach(([r, o]) => { if (!r || !o) return; const [t, p] = r; if (o.x === p.x && o.y === p.y) return; const a = { transform: `translate(${o.x - p.x}px,${o.y - p.y}px)` }, b = { transform: 'none' }; if (Math.abs(o.w - p.w) > 1) { a.width = o.w + 'px'; b.width = p.w + 'px'; } t.animate([a, b], { duration: 220, easing: EASE }); });
}
function motionAfter(main, keep, was) {
  rideWatch(main); seen.disconnect(); later.disconnect(); bgNear.disconnect(); main.querySelectorAll('[data-bg]').forEach(e => bgNear.observe(e)); main.querySelectorAll('.hero,.cpic,.c3,.th3,.gm,.trv,.chat .av').forEach(e => seen.observe(e));
  segSlide(main, keep && was);
  if (calm.matches || LITE) return;
  growWatch(main, keep);
  if (keep) {
    const nums = [...main.querySelectorAll(NUMS)]; if (nums.length === was.num.length) nums.forEach((e, i) => { if (e.textContent !== was.num[i]) e.animate([{ opacity: .2, transform: 'translateY(calc(6*var(--u)))' }, { opacity: 1, transform: 'none' }], { duration: 260, easing: EASE }); }); // 시간이 바뀐 숫자만 조용히 올라와요
    if (was.hasStar) main.querySelectorAll('.star[aria-pressed=true]').forEach(b => { if (!was.star.has(starKey(b))) b.querySelector('.ic')?.animate([{ transform: 'scale(.4) rotate(-40deg)' }, { transform: 'scale(1.35) rotate(8deg)', offset: .6 }, { transform: 'none' }], { duration: 420, easing: 'ease-out' }); }); // 별이 톡 튀어요
    main.querySelectorAll('[role=switch]').forEach(b => { const v = b.getAttribute('aria-checked'), o = was.sw.get(swKey(b)); const w = b.querySelector('.sw'); if (o && o !== v && w) { const on = v === 'true', move = getComputedStyle(w, ':after').transform !== 'none' || b.classList.contains('arow') ? [{ transform: `translateX(calc(${on ? 0 : 20}*var(--u)))` }, { transform: `translateX(calc(${on ? 20 : 0}*var(--u)))` }] : [{ left: `calc(${on ? 3 : 23}*var(--u))` }, { left: `calc(${on ? 23 : 3}*var(--u))` }]; w.animate(move, { duration: 240, easing: EASE, pseudoElement: '::after' }); } });
    const k = main.querySelector('[data-act=mapmode][aria-pressed=true]')?.dataset.k; if (k && was.chosen && k !== was.chosen) rise([...main.querySelectorAll('.mpk>*:not(.mh)')]);
    return;
  }
  const all = [...main.querySelectorAll('.wrap>*,.hel>h1,.hel>.hel-p,.hel>.hel-a')], top = all.map(e => e.getBoundingClientRect().top < innerHeight); // 자리는 한 번만 재요
  rise(all.filter((_, i) => top[i]), navDir * 18);
  all.forEach((e, i) => { if (!top[i]) later.observe(e); });
  navDir = 0;
}
// 나무 이사의 막대·나무: 내려가서 보일 때 한 번만 자라요. 다시 그려도 이미 본 것은 되풀이하지 않아요
const grown = new Set(), growing = new IntersectionObserver(l => l.forEach(e => { if (!e.isIntersecting) return; growing.unobserve(e.target); grow(e.target); }), { threshold: .4 });
function growWatch(main, keep) { growing.disconnect(); if (!keep) grown.clear(); main.querySelectorAll('[data-grow]').forEach(e => { if (grown.has(e.dataset.grow)) return; e.classList.add('wait'); growing.observe(e); }); }
function grow(e) {
  const k = e.dataset.grow, go = (x, frames, duration, delay = 0) => x.animate(frames, { duration, delay, easing: EASE, fill: 'backwards' }); grown.add(k); e.classList.remove('wait');
  if (k === 'to') e.querySelectorAll('u').forEach((u, i) => { go(u, [{ transform: 'translateX(-100%)' }, { transform: 'none' }], 900, i * 180); go(u.firstChild, [{ transform: 'rotate(-300deg)' }, { transform: 'none', offset: .8 }, { transform: 'scale(1.3)', offset: .9 }, { transform: 'none' }], 1100, i * 180); }); // 나무가 굴러가며 막대를 채워요
  if (k === 'move') { // 새 자리에 가까운 나무부터 떠서, 넘어가서, 심어요
    const mv = [...e.querySelectorAll('.mv')], pit = e.querySelectorAll('.pit'), mnd = e.querySelectorAll('.mnd');
    mv.forEach((m, i) => { const at = 500 + (2 - i) * 1000, p = (x, y) => `translate(${x}px,${y}px)`;
      go(m, [{ transform: p(-188, 0) }, { transform: p(-188, -24), offset: .25 }, { transform: p(-94, -42), offset: .55 }, { transform: p(0, -24), offset: .82 }, { transform: p(0, 0) }], 1500, at);
      go(m.firstChild, [{ transform: 'none' }, { transform: 'scale(1.1,.86)', offset: .35 }, { transform: 'scale(.97,1.05)', offset: .7 }, { transform: 'none' }], 460, at + 1440);
      go(pit[i], [{ opacity: 0 }, { opacity: 1 }], 260, at + 160); go(mnd[i], [{ transform: 'scale(0)' }, { transform: 'scale(1.3)', offset: .6 }, { transform: 'none' }], 420, at + 1400); });
  }
  if (k === 'care') e.querySelectorAll('span').forEach((s, i) => { go(s, [{ opacity: 0, transform: 'scale(.5)' }, { opacity: 1, transform: 'none' }], 380, i * 200); go(s.firstChild, [['none', 'translateY(calc(5*var(--u)))', 'translateY(calc(-4*var(--u)))', 'none'], ['none', 'rotate(-22deg)', 'rotate(14deg)', 'none'], ['none', 'scale(1.25)', 'scale(.95)', 'none']][i].map(transform => ({ transform })), 700, 300 + i * 200); });
}
// 카드가 차례로 떠올라요
function rise(list, dx = 0) { list.slice(0, 7).forEach((e, i) => e.animate([{ opacity: 0, transform: `translate(calc(${dx}*var(--u)),calc(${dx ? 0 : 12}*var(--u)))` }, { opacity: 1, transform: 'none' }], { duration: 320, delay: i * 35, easing: EASE, fill: 'backwards' })); }
addEventListener('resize', () => document.querySelectorAll('.seg').forEach(placeThumb));

// 홈의 브루미: 걷다가 누르면 멈춰 서서 손을 흔들고 다시 걸어요. 화면을 다시 그려도 걸음이 처음으로 돌아가지 않게 장면을 그대로 옮겨요
let heyT = 0;
function keepWalking(main, scn, hey) {
  const run = [...scn.getAnimations({ subtree: true }), ...hey.getAnimations({ subtree: true })].map(a => [a, a.currentTime]), had = document.activeElement === hey;
  const hi = heyT && main.heyText;
  main.querySelector('.hero .scn').replaceWith(scn); main.querySelector('.hero .hey').replaceWith(hey);
  if (had) hey.focus({ preventScroll: true });
  const now = [...scn.getAnimations({ subtree: true }), ...hey.getAnimations({ subtree: true })]; run.forEach(([, t], i) => { if (now[i]) now[i].currentTime = t; });
  if (hi) heyShow(main.querySelector('.hero'), hi);
}
// 할 말은 hey.js에 있어요. 이어서 볼 것이 있으면 말풍선이 그리로 가는 단추가 돼요
function heyShow(h, [t, go]) {
  const b = h.querySelector('.bub'), s = b.querySelector('small'); h.classList.add('hi'); b.dataset.was ??= b.querySelector('b').innerHTML; b.dataset.sm ??= s.textContent; b.querySelector('b').textContent = t;
  b.classList.toggle('go', !!go); if (go) { s.textContent = HEY_GO[go][0]; b.dataset.go = HEY_GO[go][1]; } else delete b.dataset.go;
}
function heyEnd() { clearTimeout(heyT); heyT = 0; const n = document.querySelector('#main .hero.hi'); if (!n) return; n.classList.remove('hi'); const b = n.querySelector('.bub'); b.querySelector('b').innerHTML = b.dataset.was; b.querySelector('small').textContent = b.dataset.sm; b.classList.remove('go'); ['was', 'sm', 'go'].forEach(k => delete b.dataset[k]); }
// 홈 맨 위: 처음엔 큰 브루미와 두 줄 말풍선, 내리면 작은 브루미와 한 줄 말풍선으로 줄어요. 자리를 차지하는 높이는 그대로라 아래 카드가 튀지 않아요
let foldD = 0;
function fold(e) {
  const h = document.querySelector('#main .hero'); if (!h) return;
  if (!e || e.type === 'resize' || !foldD) foldD = Math.max(1, h.offsetHeight - (parseFloat(getComputedStyle(h).getPropertyValue('--hc')) || 226));
  const p = Math.min(1, Math.max(0, scrollY / foldD)), q = calm.matches ? +(p > .2) : p;
  const mini = q > .56, turn = h.classList.contains('tucked') !== mini;
  h.style.setProperty('--p', q.toFixed(3)); h.style.setProperty('--s', (parseFloat(getComputedStyle(h).getPropertyValue('--hw1')) / h.querySelector('.hey').offsetWidth || .4).toFixed(3)); h.classList.toggle('tucked', mini);
  if (e && turn && !calm.matches) h.querySelector('.bub b').animate([{ opacity: 0 }, { opacity: 1 }], { duration: 220, easing: 'ease-out' });
}
addEventListener('scroll', fold, { passive: true }); addEventListener('resize', fold);
// 인사하는 그림은 커서, 첫 화면이 다 뜬 뒤에 받아요. 그 전에 누르면 말풍선이 먼저 인사하고 그림은 받는 대로 바뀌어요
let hiAsk = null;
const hiReady = () => LITE ? null : hiAsk ||= (i => (i.src = 'brumi-hi.webp', i.decode().then(() => document.documentElement.classList.add('hi-ok'), () => { hiAsk = null; })))(new Image());
if (!LITE) addEventListener('load', () => setTimeout(() => { if (document.querySelector('.hero')) hiReady(); }, 6000));
function sayHey() { // 말하는 동안 또 누르면 바로 다음 이야기로 넘어가요
  hiReady();
  const main = document.querySelector('#main'), h = main.querySelector('.hero'); if (!h) return;
  clearTimeout(heyT); main.heyText = heyNext(); heyShow(h, main.heyText);
  const b = h.querySelector('.bub'); if (!calm.matches) b.animate([{ transform: 'scale(.96)' }, { transform: 'none' }], { duration: 220, easing: EASE });
  heyT = setTimeout(heyEnd, main.heyText[1] ? 7000 : 5000);
}
document.addEventListener('click', e => { const b = e.target.closest('.hero .bub[data-go]'); if (!b) return; e.preventDefault(); const go = b.dataset.go; heyEnd(); if (go[0] === '#') location.hash = go; else ask(go); });
document.addEventListener('click', e => { if (e.target.closest('[data-act=hey]')) sayHey(); });
// 글꼴: 화면에 쓰인 글자 조각만, 첫 화면을 막지 않고 받아요. 데이터 절약을 켠 기기는 기기 글꼴을 써요
// 글꼴은 자료까지 다 그린 뒤에 받아요 (글자 자리를 여러 번 다시 잡지 않게)
const needFont = () => { if (!navigator.connection?.saveData) document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href: 'https://cdn.jsdelivr.net/npm/pretendard@1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css' })); };
// 옆으로 넘기는 줄: 손가락은 원래대로, 마우스는 끌어서도 넘겨요
{
  const near = (b, d) => { const l = [...b.children].map(e => e.offsetLeft - b.children[0].offsetLeft), i = l.reduce((m, x, k) => Math.abs(x - b.scrollLeft) < Math.abs(l[m] - b.scrollLeft) ? k : m, 0); return l[Math.max(0, Math.min(l.length - 1, i + d))]; };
  const slide = (b, x) => b.scrollTo({ left: x, behavior: calm.matches || LITE ? 'auto' : 'smooth' });
  document.addEventListener('scroll', e => { const b = e.target; if (!b.matches?.('.hsw>.hs')) return; const l = [...b.children].map(c => c.offsetLeft - b.children[0].offsetLeft), end = b.scrollLeft > b.scrollWidth - b.clientWidth - 4, k = end ? l.length - 1 : l.reduce((m, x, i) => Math.abs(x - b.scrollLeft) < Math.abs(l[m] - b.scrollLeft) ? i : m, 0); b.parentNode.querySelectorAll('.fvd i').forEach((d, i) => d.classList.toggle('on', i === k)); }, { capture: true, passive: true });
  let g = null;
  document.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse' || e.button) return; const b = e.target.closest('.hs,.chips,.mchips,.favs'); if (b && b.scrollWidth > b.clientWidth + 2) g = { b, x: e.clientX, l: b.scrollLeft, on: false }; });
  document.addEventListener('pointermove', e => { if (!g) return; const d = e.clientX - g.x; if (!g.on && Math.abs(d) < 6) return; g.on = true; g.b.classList.add('drg'); g.b.scrollLeft = g.l - d; });
  const end = e => { if (!g) return; const { b, x, l, on } = g; g = null; if (!on) return; const d = x - e.clientX, to = b.matches('.hs,.favs') ? (() => { const s = b.scrollLeft; b.scrollLeft = l; const t = near(b, Math.abs(d) > 40 ? Math.sign(d) * Math.max(1, Math.round(Math.abs(d) / b.children[0].offsetWidth)) : 0); b.scrollLeft = s; return t; })() : null;
    if (to != null) slide(b, to); setTimeout(() => b.classList.remove('drg'), 380);
    const no = c => { c.preventDefault(); c.stopPropagation(); }; addEventListener('click', no, { capture: true, once: true }); setTimeout(() => removeEventListener('click', no, true), 60); };
  document.addEventListener('pointerup', end); document.addEventListener('pointercancel', end);
  document.addEventListener('dragstart', e => { if (e.target.closest?.('.hs,.favs')) e.preventDefault(); });
}
