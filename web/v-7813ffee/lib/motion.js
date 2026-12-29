// 화면 움직임. 공개된 UI 애니메이션(모두 MIT)을 우리 화면에 맞게 옮겨 썼어요. 받은 곳과 고친 점은 web/README.md의 '움직임'에 있어요
//  - 떠오르기: Magic UI 'Blur Fade' (글이 흐려 보이지 않게 흐림은 뺐어요)
//  - 숫자 올라가기: Magic UI 'Number Ticker'
//  - 쫀득한 느낌(SPRING): Motion의 spring과 generateLinearEasing
// 화면 고치기 중이거나 기기에서 '동작 줄이기'를 켰으면 아무것도 움직이지 않아요. 이 파일이 멈춰도 글과 숫자는 그대로 보여요
import { $$ } from './ui.js';
import { editing } from './editor.js';
export const calm = matchMedia('(prefers-reduced-motion: reduce)');
// 용수철 곡선을 CSS linear()로 바꿔요. 감쇠가 클수록 덜 튀어요
const spring = (stiffness, damping, sec) => { const z = damping / 2 / Math.sqrt(stiffness), w = Math.sqrt(stiffness), d = w * Math.sqrt(1 - z * z), f = t => 1 - Math.exp(-z * w * t) * (Math.cos(d * t) + z * w / d * Math.sin(d * t)), n = 36; return `linear(${Array.from({ length: n + 1 }, (_, i) => i === n ? 1 : +f(sec * i / n).toFixed(3)).join(', ')})`; };
const can = globalThis.CSS?.supports?.('transition-timing-function', 'linear(0, 1)'), SPRING = can ? spring(170, 19, .8) : 'cubic-bezier(.2,.9,.3,1)';
document.documentElement.style.setProperty('--spring', can ? spring(260, 17, .7) : 'cubic-bezier(.3,1.6,.5,1)');
export const rise = (els, gap = 55) => { if (!calm.matches) [...els].forEach((e, i) => e.animate([{ opacity: 0, transform: 'translateY(1.1rem)' }, { opacity: 1, transform: 'none' }], { duration: 800, delay: Math.min(i, 7) * gap, easing: SPRING, fill: 'backwards' })); };
export const pop = (e, from = 'center') => { if (!e || calm.matches) return; e.style.transformOrigin = from; e.animate([{ opacity: 0, transform: 'scale(.86) translateY(1rem)' }, { opacity: 1, transform: 'none' }], { duration: 700, easing: SPRING }); };
const GROUP = '.grid3,.grid4,.steps,.tiles,.links,.how,.board,.nlist', NUM = '.facts b,.huge,.num,.chg b,.rl-secs b,.fromto b';
// 숫자가 들어 있는 글 조각만 찾아요. 연도와 날짜는 세지 않아요
function count(b) {
  if (/년|월/.test(b.textContent)) return; const w = document.createTreeWalker(b, NodeFilter.SHOW_TEXT); let n; while ((n = w.nextNode()) && !/\d/.test(n.data)); if (!n) return;
  const full = n.data, m = full.match(/\d[\d,]*(?:\.\d+)?/), to = +m[0].replace(/,/g, ''), dot = (m[0].split('.')[1] || '').length; if (!to) return;
  const say = v => full.slice(0, m.index) + v.toLocaleString('ko-KR', { minimumFractionDigits: dot, maximumFractionDigits: dot, useGrouping: m[0].includes(',') }) + full.slice(m.index + m[0].length), t0 = performance.now(), ms = 1100;
  const step = t => { if (!n.isConnected) return; const p = Math.min(1, Math.max(0, t - t0) / ms); n.data = p < 1 ? say(to * (1 - (1 - p) ** 4)) : full; if (p < 1) requestAnimationFrame(step); }; n.data = say(0); requestAnimationFrame(step);
}
// 화면을 새로 그릴 때마다 main.js가 불러요
export function enter(main) {
  if (calm.matches || editing()) return () => {};
  const items = $$('.blk>.wrap>*', main).filter(e => !e.closest('#b-mapmain,.off') && !e.matches('.sr')).flatMap(e => e.matches(GROUP) ? [...e.children] : [e]), fold = innerHeight, below = items.filter(e => e.getBoundingClientRect().top > fold);
  rise(items.filter(e => !below.includes(e)), 45); below.forEach(e => e.classList.add('hide-rise'));
  const see = (els, opt, f) => { const io = new IntersectionObserver(l => { const on = l.filter(x => x.isIntersecting).map(x => x.target); on.forEach(e => io.unobserve(e)); if (on.length) f(on); }, opt); els.forEach(e => io.observe(e)); return io; };
  const a = see(below, { rootMargin: '0px 0px -4% 0px' }, on => { on.forEach(e => e.classList.remove('hide-rise')); rise(on); }), b = see([...$$(NUM, main), ...$$('.bar i', main)], { threshold: .6 }, on => on.forEach(e => e.matches('i') ? e.animate([{ transform: 'scaleX(0)' }, { transform: 'none' }], { duration: 1100, easing: 'cubic-bezier(.2,.8,.2,1)' }) : count(e)));
  return () => { a.disconnect(); b.disconnect(); };
}
