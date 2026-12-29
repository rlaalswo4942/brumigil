import { T, $, on, esc, icon } from '../lib/ui.js';
import { C } from '../lib/store.js';
import { level } from '../lib/road.js';
// 기린대로를 한 줄로 편 그림. 브루미가 걷다가 공사하는 곳에서 멈춤 표지판을 들어요
const calm = matchMedia('(prefers-reduced-motion: reduce)'); let play = true, walker;
const at = m => m / C.map.roadLen * 100, mid = j => at((j.from + j.to) / 2);
export default {
  html: () => { const onWork = location.hash === '#work'; return `<div class="wrap"><div class="row between"><h2>${T('home.roadTitle')}</h2>${calm.matches ? '' : `<button class="btn plain sm" data-act="road-play"></button>`}</div><p class="lead">${T('home.roadLead')}</p>
    <div class="card rl"><div class="rl-walk" aria-hidden="true"><div class="rl-b"><span></span><img alt="" width="110" height="89"></div></div>
      <div class="rl-road" aria-hidden="true">${C.work.sections.map(s => `<i class="sec lv-${esc(level(s.pct).key)}" style="left:${at(s.from)}%;width:${at(s.to - s.from)}%"></i>`).join('')}${C.work.jam.map(j => `<i class="jm" style="left:${at(j.from)}%;width:${at(j.to - j.from)}%"></i>`).join('')}</div>
      <div class="rl-ends"><span>${T('home.roadFrom')}</span><span>${T('home.roadTo')}</span></div>
      ${onWork ? '' : `<div class="rl-secs">${C.work.sections.map((s, i) => `<div class="lv-${esc(level(s.pct).key)}"><small>${T(`work.sections.${i}.name`)}</small><b>${T(`work.sections.${i}.pct`)}%</b><span class="lv">${esc(level(s.pct).text)}</span></div>`).join('')}</div>`}
      <div class="rl-jam"><b><i class="dotj"></i>${T('work.jamText')}</b><div class="row">${C.work.jam.map((j, i) => `<button class="chip" data-act="road-go" data-n="${i}">${T(`work.jam.${i}.name`)}</button>`).join('')}</div></div></div>
    ${onWork ? `<p class="dim">${T('work.jamNote')}</p>` : `<a class="more" href="#work">${T('home.roadBtn')}${icon('chevron-right', 18)}</a>`}</div>`; },
  mount(el) {
    const b = $('.rl-b', el), img = $('img', b), say = $('span', b), btn = $('[data-act=road-play]', el), J = C.work.jam; let x = 0, t, seen = false, i = -1;
    const show = (n, words) => { const f = `img/${n}.webp`; if (!img.src.endsWith(f)) img.src = f; say.textContent = words; say.hidden = !words; };
    // 그림이 화면 끝에서 잘리지 않게 양 끝을 조금 비워요
    const put = (p, ms) => { b.style.transitionDuration = ms + 'ms'; b.style.left = Math.max(6, Math.min(94, p)) + '%'; b.classList.toggle('back', p < x); b.dataset.side = p < 25 ? 'l' : p > 75 ? 'r' : ''; x = p; };
    const stopAt = (k, go = true) => { clearTimeout(t); i = k; const p = mid(J[k]), ms = calm.matches ? 0 : Math.max(350, Math.abs(p - x) * 95); if (ms) show('move-walk', ''); put(p, ms); t = setTimeout(() => { b.classList.remove('back'); show(calm.matches ? 'still-stop' : 'move-stop', `${J[k].name} ${C.home.roadStop}`); if (go) t = setTimeout(next, 3600); }, ms); };
    const next = () => { if (!play || !seen || calm.matches) return; if (i + 1 < J.length) return stopAt(i + 1); i = -1; show('move-hello', C.home.roadEnd); t = setTimeout(() => { show('move-walk', ''); put(0, 6500); t = setTimeout(() => { b.classList.remove('back'); show('move-read', ''); t = setTimeout(next, 2200); }, 6500); }, 2800); };
    const label = () => { if (btn) { btn.innerHTML = `${icon(play ? 'player-pause' : 'player-play', 18)}${T(play ? 'home.roadPause' : 'home.roadPlay')}`; btn.setAttribute('aria-pressed', !play); } };
    walker = { go: k => { stopAt(k, play); }, flip: () => { play = !play; label(); clearTimeout(t); if (play) next(); else { put(x = parseFloat(getComputedStyle(b).left) / b.parentNode.clientWidth * 100, 0); b.classList.remove('back'); show('still-read', ''); } } };
    put(0, 0); label(); if (calm.matches || !play) stopAt(0, false); else show('still-read', '');
    const io = new IntersectionObserver(([e]) => { const was = seen; seen = e.isIntersecting; if (seen && !was && play) { clearTimeout(t); t = setTimeout(next, 700); } if (!seen) clearTimeout(t); }, { threshold: .2 }); io.observe($('.rl', el));
    return () => { clearTimeout(t); io.disconnect(); walker = null; };
  },
};
on('road-go', b => walker?.go(+b.dataset.n)); on('road-play', () => walker?.flip());
