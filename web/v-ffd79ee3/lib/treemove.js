import { T, esc, icon, on, $, $$ } from './ui.js';
import { C } from './store.js';
// 앱 '나무 이사'에서 가져온 영상(만드는 법: design/tree-video), 자라나는 막대, 옮겨 심는 그림. 보일 때 한 번씩 움직여요
const calm = matchMedia('(prefers-reduced-motion: reduce)'), EASE = 'cubic-bezier(.22,1,.36,1)';
const tree = (x, y, k) => `<g transform="translate(${x} ${y}) scale(${k})"><path d="M-2.5 0h5v15h-5z" fill="#8A6242"/><circle cy="-9" r="14" fill="#3E9B5F"/><circle cx="-9" cy="-1" r="9" fill="#3E9B5F"/><circle cx="9" cy="-1" r="9" fill="#3E9B5F"/></g>`;
// 구간별로 적힌 '옮긴 곳'을 장소마다 더해요
const places = () => { const m = {}; C.trees.center.flatMap(r => r.to.split(', ')).forEach(t => { const x = t.match(/^(.+) (\d+)그루$/); if (x) { const k = x[1].replace('(공원)', ' 공원'); m[k] = (m[k] || 0) + +x[2]; } }); return Object.entries(m).sort((a, b) => b[1] - a[1]); };
export const moveTo = () => { const to = places(); return `<div class="tm"><div><div class="tm-v"><img src="img/ride-tree.webp" width="960" height="720" loading="lazy" alt="${esc(C.trees.movieAlt)}">${calm.matches ? '' : `<button data-act="tm-stop" aria-label="영상 멈추기">${icon('player-pause', 22)}</button>`}</div><p class="dim tm-c">${T('trees.movieNote')}</p></div><div class="tm-b"><h3>${T('trees.toTitle')}</h3><ul data-grow="to">${to.map(([n, c]) => `<li><b>${esc(n)}</b><span><em>${c}</em>그루</span><i><u style="width:${Math.max(9, Math.round(c / to[0][1] * 100))}%"><svg viewBox="0 0 28 38" aria-hidden="true">${tree(14, 22, .82)}</svg></u></i></li>`).join('')}</ul><p class="dim">${T('trees.toNote')}</p></div></div>`; };
export const moveRoad = () => `<div class="tv" data-grow="move" role="img" aria-label="${esc(C.trees.moveAlt)}"><svg viewBox="0 -16 320 138" aria-hidden="true"><path d="M66 22Q160-22 254 22" fill="none" stroke="#BFD6C8" stroke-width="3" stroke-linecap="round" stroke-dasharray="1 9"/>${[214, 254, 294].map(x => `<g class="mv"><g><ellipse cx="${x}" cy="97" rx="13" ry="9" fill="#8A6242"/>${tree(x, 73.5, 1.25)}</g></g>`).join('')}<rect y="92" width="132" height="30" rx="10" fill="#CBD3CE"/><path d="M14 109h104" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-dasharray="14 12"/><rect x="188" y="92" width="132" height="30" rx="10" fill="#BFE3C8"/>${[26, 66, 106].map(x => `<ellipse class="pit" cx="${x}" cy="94" rx="14" ry="4.5" fill="#8A6242"/>`).join('')}${[214, 254, 294].map(x => `<ellipse class="mnd" cx="${x}" cy="93" rx="14" ry="4.5" fill="#A57B55"/>`).join('')}</svg><p><span>${T('trees.moveFrom')}</span><span>${T('trees.moveTo')}</span></p></div>`;
function countUp(e, delay) {
  const n = +e.textContent, t0 = performance.now() + delay; if (!n) return; e.textContent = 0;
  const step = t => { const p = Math.min(1, Math.max(0, (t - t0) / 800)); e.textContent = Math.round(n * (1 - (1 - p) ** 3)); if (p < 1 && e.isConnected) requestAnimationFrame(step); };
  requestAnimationFrame(step); setTimeout(() => { e.textContent = n; }, delay + 1000); // 화면이 멈춰 있었어도 끝에는 꼭 맞는 숫자
}
function grow(e) {
  const k = e.dataset.grow, go = (x, frames, duration, delay = 0) => x.animate(frames, { duration, delay, easing: EASE, fill: 'backwards' });
  $$('em', e).forEach((x, i) => countUp(x, i * 180));
  if (k === 'to') $$('u', e).forEach((u, i) => { go(u, [{ transform: 'translateX(-100%)' }, { transform: 'none' }], 900, i * 180); go(u.firstChild, [{ transform: 'rotate(-300deg)' }, { transform: 'none', offset: .8 }, { transform: 'scale(1.3)', offset: .9 }, { transform: 'none' }], 1100, i * 180); });
  if (k === 'move') $$('.mv', e).forEach((m, i) => { const at = 400 + (2 - i) * 1000, p = (x, y) => `translate(${x}px,${y}px)`;
    go(m, [{ transform: p(-188, 0) }, { transform: p(-188, -24), offset: .25 }, { transform: p(-94, -42), offset: .55 }, { transform: p(0, -24), offset: .82 }, { transform: p(0, 0) }], 1500, at);
    go(m.firstChild, [{ transform: 'none' }, { transform: 'scale(1.1,.86)', offset: .35 }, { transform: 'scale(.97,1.05)', offset: .7 }, { transform: 'none' }], 460, at + 1440);
    go($$('.pit', e)[i], [{ opacity: 0 }, { opacity: 1 }], 260, at + 160); go($$('.mnd', e)[i], [{ transform: 'scale(0)' }, { transform: 'scale(1.3)', offset: .6 }, { transform: 'none' }], 420, at + 1400); });
  if (k === 'care') $$('.ic', e).forEach((s, i) => go(s, [{ transform: 'scale(.5)' }, { transform: 'scale(1.15)', offset: .6 }, { transform: 'none' }], 600, i * 160));
}
const label = (box, stopped) => { const b = $('button', box); if (b) { b.innerHTML = icon(stopped ? 'player-play' : 'player-pause', 22); b.setAttribute('aria-label', stopped ? '영상 다시 틀기' : '영상 멈추기'); } };
function play(box) {
  let v = $('video', box); if (box.dataset.stop) return;
  if (!v) { v = Object.assign(document.createElement('video'), { muted: true, loop: true, playsInline: true, src: 'img/ride-tree.mp4' }); v.setAttribute('aria-hidden', 'true'); v.onplaying = () => v.classList.add('on'); v.onerror = () => { v.remove(); $('button', box)?.remove(); }; $('img', box).after(v); }
  v.play().catch(() => {});
}
on('tm-stop', b => { const box = b.closest('.tm-v'), v = $('video', box); if (box.dataset.stop) { delete box.dataset.stop; label(box, false); play(box); } else { box.dataset.stop = 1; v?.pause(); label(box, true); } });
export function watch(el) {
  if (calm.matches) return () => {};
  const g = new IntersectionObserver(l => l.forEach(e => { if (e.isIntersecting) { g.unobserve(e.target); grow(e.target); } }), { threshold: .4 });
  const s = new IntersectionObserver(l => l.forEach(e => e.isIntersecting ? play(e.target) : $('video', e.target)?.pause()), { threshold: .35 });
  $$('[data-grow]', el).forEach(e => g.observe(e)); $$('.tm-v', el).forEach(e => s.observe(e)); return () => { g.disconnect(); s.disconnect(); };
}
