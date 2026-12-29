import { T, I, $, $$, esc, icon } from '../lib/ui.js';
import { C } from '../lib/store.js';
import { pct } from '../lib/road.js';
import { free, pic, day } from '../lib/pic.js';
// 첫 화면 맨 위: 새 공지 셋이 큰 사진 배너로 차례로 넘어가고, 옆에는 자주 찾는 메뉴, 아래에는 한눈에 보는 숫자. 배너를 누르면 그 공지가 열려요
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const banner = (n, i) => `<li><a class="bn" href="#news-${esc(n.id)}" draggable="false">${free(n.photo ? n : { ...n, photo: 'news-bus165' }, 0) || pic(n, 0)}<div><p><span class="kd">${T(`notices.list.${i}.kind`)}</span><small>${esc(day(n.date))}</small></p><h2>${T(`notices.list.${i}.title`)}</h2><span class="bn-go">${T('home.leadBtn')}${icon('chevron-right', 18)}</span></div></a></li>`;
const slides = l => `<section class="sl" aria-label="새 공지 ${l.length}개"><ul class="sl-t">${l.map(banner).join('')}</ul>${l.length > 1 ? `<div class="sl-c"><button class="sl-b pc" data-go="-1" aria-label="앞 공지">${icon('chevron-left', 20)}</button>${l.map((n, i) => `<button class="sl-d" data-n="${i}" aria-label="${i + 1}번째 공지: ${esc(n.title)}" aria-current="${!i}"><i></i></button>`).join('')}<button class="sl-b pc" data-go="1" aria-label="다음 공지">${icon('chevron-right', 20)}</button>${calm.matches ? '' : `<button class="sl-b" data-hold></button>`}</div>` : ''}</section>`;
export default {
  html: () => { const l = C.notices.list.slice(0, 3); return `<div class="wrap"><h1 class="sr">${T('site.name')} ${T('notices.title')}</h1><div class="hero">${l.length ? slides(l) : `<p class="note">${T('notices.empty')}</p>`}
  <nav class="qm" aria-label="${esc(C.home.quickTitle)}"><h2>${T('home.quickTitle')}</h2><div>${C.home.quick.map((q, i) => `<a href="#${esc(q.go)}">${I(`home.quick.${i}.icon`, 28)}${T(`home.quick.${i}.text`)}</a>`).join('')}</div></nav></div>
  <div class="facts"><a href="#news-open"><small>${T('home.facts.open')}</small><b>${T('home.facts.openNum')}</b></a><a href="#work"><small>${T('home.facts.pct')}</small><b>${pct()}%</b></a><a href="#work"><small>${T('home.facts.jam')}</small><b>${C.work.jam.length}곳</b></a></div></div>`; },
  mount(el) {
    const box = $('.sl', el), t = box && $('.sl-t', box), n = t?.children.length; if (!(n > 1)) return;
    const dots = $$('.sl-d', box), hold = $('[data-hold]', box); let i = 0, from = null, dx = 0, moved = false, stop = false;
    // 끝에서 처음으로도 같은 방향으로 이어지게 앞뒤에 한 장씩 더 붙여요
    const copy = [t.firstElementChild, t.lastElementChild].map(x => { const c = x.cloneNode(true); c.setAttribute('aria-hidden', 'true'); return c; }); t.append(copy[0]); t.prepend(copy[1]);
    const put = (d = 0) => { t.style.transform = `translateX(${(d - i - 1) * 100}%)`; };
    const show = move => { const k = (i + n) % n; t.classList.toggle('mv', move && !calm.matches); put(); dots.forEach((b, j) => b.setAttribute('aria-current', j === k)); [...t.children].forEach((s, j) => { s.inert = j !== k + 1; }); };
    const settle = () => { if (i < 0 || i >= n) { i = (i + n) % n; show(false); t.offsetWidth; } };
    const go = k => { settle(); i = k; show(true); if (calm.matches) settle(); };
    const label = () => { if (hold) { hold.innerHTML = icon(stop ? 'player-play' : 'player-pause', 18); hold.setAttribute('aria-label', stop ? '공지 자동으로 넘기기' : '공지 넘김 멈추기'); } box.classList.toggle('stop', stop); };
    t.addEventListener('transitionend', e => { if (e.target === t) settle(); });
    // 점이 다 차면 다음 공지로 넘어가요. 멈추는 조건은 news.css에서 채우기를 멈추는 것으로 정해요
    box.addEventListener('animationend', e => { if (e.animationName === 'sl-fill') { settle(); go(i + 1); } });
    box.addEventListener('click', e => { if (moved) { e.preventDefault(); e.stopPropagation(); return; } const b = e.target.closest('.sl-c button'); if (!b) return; if (b === hold) { stop = !stop; label(); } else { settle(); go(b.dataset.go ? i + +b.dataset.go : +b.dataset.n); } }, true);
    // 손가락이나 마우스로 끌면 따라오고, 놓으면 가까운 쪽으로 붙어요
    const down = e => { moved = false; if (e.button || e.target.closest('.sl-c')) return; settle(); from = [e.clientX, e.clientY]; dx = 0; };
    const drag = e => { if (!from) return; dx = (e.clientX - from[0]) / box.clientWidth; if (!moved && Math.abs(e.clientX - from[0]) < 8) return; moved = true; box.classList.add('drag'); t.classList.remove('mv'); put(Math.max(-1, Math.min(1, dx))); };
    const up = () => { if (!from) return; from = null; box.classList.remove('drag'); if (moved) { i += dx < -.12 ? 1 : dx > .12 ? -1 : 0; show(true); if (calm.matches) settle(); } };
    box.addEventListener('pointerdown', down); addEventListener('pointermove', drag); addEventListener('pointerup', up); addEventListener('pointercancel', up); t.addEventListener('dragstart', e => e.preventDefault());
    const io = new IntersectionObserver(([e]) => box.classList.toggle('away', !e.isIntersecting), { threshold: .3 }); io.observe(box); show(false); label();
    return () => { io.disconnect(); removeEventListener('pointermove', drag); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); };
  },
};
