import { T, $, $$, on, esc, icon } from '../lib/ui.js';
import { C, get } from '../lib/store.js';
import { settle } from '../lib/settle.js';
import { editing } from '../lib/editor.js';
// 단계마다 짧은 영상 하나: img/ride-now-1.mp4 … img/ride-after-5.mp4. 같은 이름의 webp는 그 단계의 대표 장면이에요 (만드는 법: design/ride-video/README.md)
// 단계마다 카메라가 움직여서 이름표도 단계마다 자리가 달라요 [왼쪽 %, 위 %]. 정류장 이름은 그림 속 지붕에 있어요
const MARK = { now: [[33.5, 26], [16, 27], [28.3, 25.3]], after: [[44.7, 32.4], [44.1, 38.6], [50, 54], [80.1, 57.1], [81.9, 57.2]] };
const calm = matchMedia('(prefers-reduced-motion: reduce)');
let mode = 'after', step = 0, turn = 0;
const words = () => C.home.try[mode], src = () => `img/ride-${mode}-${step + 1}`;
const pic = s => `<img src="${esc(s)}.webp" width="1600" height="900" alt="">`;
const mark = () => { const [x, y] = MARK[mode][step]; return `<span class="rd-m" style="left:${x}%;top:${y}%"><b>${T(`home.try.marks.${mode}.0`)}</b></span>`; };
const steps = () => words().map((w, i) => `<li><button data-act="try-step" data-i="${i}"><i class="rd-bar"></i><small><i>${i + 1}</i>${icon('check', 16)}</small><b>${T(`home.try.${mode}.${i}.0`)}</b><span class="rd-t">${T(`home.try.${mode}.${i}.1`)}</span></button></li>`).join('');
// 새 영상이 준비될 때까지 앞 장면을 그대로 두어 깜빡이지 않게 해요. 영상을 못 틀면 대표 장면 그림을 보여 줘요
function play(el) {
  $('.rd-ms', el).innerHTML = mark(); // 카메라가 멈춘 뒤에 나와요 (blocks.css의 rd-pop)
  const box = $('.rd-v', el), li = $$('.rd-s li', el)[step], my = ++turn, s = src(), still = () => { if (my === turn) { box.innerHTML = pic(s); li.className = 'on full'; } };
  li.className = 'on'; if (calm.matches) return still();
  const v = Object.assign(document.createElement('video'), { muted: true, playsInline: true, preload: 'auto', width: 1600, height: 900 });
  v.setAttribute('aria-hidden', 'true'); v.onerror = still;
  v.onended = () => { if (my === turn && step < words().length - 1) { step++; put(el); } }; // 끝까지 보면 다음 단계로. 마지막 단계에서는 멈춰요
  v.onloadeddata = () => { if (my !== turn) return; box.replaceChildren(v); li.style.setProperty('--t', v.duration + 's'); li.className = 'on run'; v.play().catch(still); };
  v.src = s + '.mp4'; v.load();
}
function put(el, go = true) {
  const w = words(), last = step === w.length - 1;
  $$('.rd-s li', el).forEach((x, i) => { x.className = i < step ? 'full' : i === step ? 'on' : ''; const b = $('button', x); if (i === step) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current'); });
  $('[data-act=try-next] span', el).textContent = C.home.try[last ? 'again' : 'next'];
  $('.rd-p', el).setAttribute('aria-label', `${get('home.try.tabs.' + (mode === 'now' ? 0 : 1))}: ${w[step][0]}`);
  if (go) { $('.rd-live', el).textContent = `${step + 1} / ${w.length}. ${w[step].join('. ')}`; play(el); }
}
function fill(el) { $('.rd', el).dataset.mode = mode; $('.rd-ms', el).innerHTML = mark(); const l = $('.rd-s', el); l.style.setProperty('--n', words().length); l.innerHTML = steps(); }
export default {
  html: () => `<div class="wrap"><h2>${T('home.try.title')}</h2><p class="lead">${T('home.try.lead')}</p><div class="card try"><div class="seg" role="group" aria-label="지금과 개통 뒤 고르기">${['now', 'after'].map((m, i) => `<button data-act="try-mode" data-m="${m}" aria-pressed="${m === mode}">${T('home.try.tabs.' + i)}</button>`).join('')}</div><div class="rd"><div class="rd-p" role="img"><div class="rd-v">${pic(`img/ride-${mode}-${step}`)}</div></div><div class="rd-ms"></div></div><ol class="rd-s"></ol><p class="sr rd-live" aria-live="polite"></p><div class="rd-b"><button class="btn" data-act="try-next">${icon('arrow-right', 20)}<span></span></button><button class="btn soft" data-act="try-replay">${T('home.try.replay')}</button><p class="rd-n">${T('home.try.note')}</p></div></div></div>`,
  // 화면에 절반쯤 보일 때 첫 장면을 한 번 틀어요
  mount: el => { fill(el); put(el, false); const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { io.disconnect(); play(el); } }, { threshold: .5 }); io.observe($('.rd', el)); const free = editing() ? () => {} : settle(['tryride', 'compare', 'videos']);
    return () => { io.disconnect(); free(); turn++; }; }
};
const el = b => b.closest('.blk'), go = (b, i) => { step = i; put(el(b)); };
on('try-mode', b => { mode = b.dataset.m; step = 0; const e = el(b); $$('[data-m]', e).forEach(x => x.setAttribute('aria-pressed', x.dataset.m === mode)); fill(e); go(b, 0); });
on('try-next', b => go(b, (step + 1) % words().length));
on('try-step', b => go(b, +b.dataset.i));
on('try-replay', b => play(el(b)));
