import { T, $, on, esc, icon } from '../lib/ui.js';
import { C } from '../lib/store.js';
import { level, nowStep } from '../lib/road.js';
// 기린대로를 한 줄로 편 그림. 브루미가 걷다가 공사하는 곳에서 멈춤 표지판을 들어요
const calm = matchMedia('(prefers-reduced-motion: reduce)'); let play = true, walker;
const at = m => m / C.map.roadLen * 100, mid = j => Math.min(98.5, at((j.from + j.to) / 2));
// 구간이 나뉘는 곳의 이름: 여의광장 · 추천대교 · 금암광장 · 오목대
const stops = () => { const s = C.work.sections; return [...s.map(x => [x.name.split(' ~ ')[0], at(x.from)]), [s.at(-1).name.split(' ~ ')[1], 100]]; };
// 막히는 곳이 어느 구간에 있는지, 그리고 누르면 브루미가 그곳으로 가는 단추
const part = j => stops().slice(1, -1).filter(([, m]) => m <= at((j.from + j.to) / 2)).length;
const go = i => `<button data-act="road-go" data-n="${i}"><i>${i + 1}</i>${T(`work.jam.${i}.name`)}</button>`;
export default {
  html: () => { const onWork = location.hash === '#work'; return `<div class="wrap"><div class="row between"><h2>${T('home.roadTitle')}</h2>${calm.matches ? '' : `<button class="btn plain sm" data-act="road-play"></button>`}</div><p class="lead">${T('home.roadLead')}</p>
    <div class="card rl">${onWork ? '' : `<div class="rl-h"><a href="#news-open"><span>${T('home.facts.open')}</span><b>${T('home.facts.openNum')}</b></a><a href="#work"><span>${T('work.nowLabel')}</span><b class="rl-now">${T(`work.steps.${nowStep()}.title`)}</b></a></div>`}
      <div class="rl-m">${onWork ? '' : `<p class="rl-k"><i></i>${T('work.jamText')} <b>${C.work.jam.length}곳</b></p>`}<div class="rl-walk" aria-hidden="true"><div class="rl-b"><span></span><img alt="" width="110" height="89"></div></div>
        <div class="rl-road" aria-hidden="true">${C.work.jam.map((j, i) => `<i class="jm" style="left:${at(j.from)}%;width:${at(j.to - j.from)}%"></i><b style="left:${mid(j)}%">${i + 1}</b>`).join('')}</div>
        <ol class="rl-st${onWork ? '' : ' m'}">${stops().map(([name, m]) => `<li style="left:${m}%">${esc(name)}</li>`).join('')}</ol>
      ${onWork ? `</div><div class="rl-c"><h3>${T('work.jamText')} <em>${C.work.jam.length}곳</em></h3><div class="rl-g one">${C.work.jam.map((_, i) => go(i)).join('')}</div></div>`
        : `<div class="rl-cs" style="--cols:${stops().slice(1).map(([, m], i) => `minmax(0,${(m - stops()[i][1]).toFixed(2)}fr)`).join(' ')}">${C.work.sections.map((s, i) => `<section class="rl-s"><h3>${T(`work.sections.${i}.name`)}</h3><em>${esc(level(s.pct).text)}</em><strong class="cnt">${T(`work.sections.${i}.pct`)}%</strong><span class="bar"><i style="width:${+s.pct}%"></i></span><div>${C.work.jam.map((j, k) => part(j) === i ? go(k) : '').join('')}</div></section>`).join('')}</div></div>`}</div>
    ${onWork ? `<p class="dim">${T('work.jamNote')}</p>` : `<a class="more" href="#work">${T('home.roadBtn')}${icon('chevron-right', 18)}</a>`}</div>`; },
  mount(el) {
    const b = $('.rl-b', el), img = $('img', b), say = $('span', b), btn = $('[data-act=road-play]', el), J = C.work.jam; let x = 0, t, seen = false, i = -1;
    // 브루미가 멈춘 곳은 길 위 번호와 아래 목록이 함께 켜져요
    const mark = k => ['.rl-road b', '[data-act=road-go]'].forEach(q => el.querySelectorAll(q).forEach((e, n) => e.classList.toggle('on', n === k)));
    const show = (n, words) => { const f = `img/${n}.webp`; if (!img.src.endsWith(f)) img.src = f; say.textContent = words; say.hidden = !words; };
    // 그림이 화면 끝에서 잘리지 않게 양 끝을 조금 비워요
    const put = (p, ms) => { const e = b.offsetWidth / 2 / b.parentNode.clientWidth * 100 || 6; b.style.transitionDuration = ms + 'ms'; b.style.left = Math.max(e, Math.min(100 - e, p)) + '%'; b.classList.toggle('back', p < x); b.dataset.side = p < 30 ? 'l' : p > 60 ? 'r' : ''; x = p; };
    const stopAt = (k, go = true) => { clearTimeout(t); mark(-1); i = k; const p = mid(J[k]), ms = calm.matches ? 0 : Math.max(350, Math.abs(p - x) * 95); if (ms) show('move-walk', ''); put(p, ms); t = setTimeout(() => { b.classList.remove('back'); mark(k); show(calm.matches ? 'still-stop' : 'move-stop', `${J[k].name} ${C.home.roadStop}`); if (go) t = setTimeout(next, 3600); }, ms); };
    const next = () => { if (!play || !seen || calm.matches) return; if (i + 1 < J.length) return stopAt(i + 1); i = -1; mark(-1); show('move-hello', C.home.roadEnd); t = setTimeout(() => { show('move-walk', ''); put(0, 6500); t = setTimeout(() => { b.classList.remove('back'); show('move-read', ''); t = setTimeout(next, 2200); }, 6500); }, 2800); };
    const label = () => { if (btn) { btn.innerHTML = `${icon(play ? 'player-pause' : 'player-play', 18)}${T(play ? 'home.roadPause' : 'home.roadPlay')}`; btn.setAttribute('aria-pressed', !play); } };
    walker = { go: k => { stopAt(k, play); }, flip: () => { play = !play; label(); clearTimeout(t); if (play) next(); else { put(x = parseFloat(getComputedStyle(b).left) / b.parentNode.clientWidth * 100, 0); b.classList.remove('back'); mark(-1); show('still-read', ''); } } };
    put(0, 0); label(); if (calm.matches || !play) stopAt(0, false); else show('still-read', '');
    const io = new IntersectionObserver(([e]) => { const was = seen; seen = e.isIntersecting; if (seen && !was && play) { clearTimeout(t); t = setTimeout(next, 700); } if (!seen) clearTimeout(t); }, { threshold: .2 }); io.observe($('.rl', el));
    return () => { clearTimeout(t); io.disconnect(); walker = null; };
  },
};
on('road-go', b => walker?.go(+b.dataset.n)); on('road-play', () => walker?.flip());
