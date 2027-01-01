import { T, $, on, esc, icon, unit } from '../lib/ui.js';
import { C } from '../lib/store.js';
import { level, nowStep } from '../lib/road.js';
// 기린대로를 한 줄로 편 그림. 브루미가 걷다가 공사하는 곳에서 멈춤 표지판을 들어요
const calm = matchMedia('(prefers-reduced-motion: reduce)'); let play = true, walker;
const at = m => m / C.map.roadLen * 100, mid = j => Math.min(98.5, at((j.from + j.to) / 2));
// 번호끼리 가운데 사이가 need만큼은 떨어지게 양쪽으로 조금씩 밀어요 (x: 원래 자리, w: 길의 길이. 자료의 순서가 섞여 있어도 왼쪽부터 놓고, 길 밖으로 안 나가요)
export const spread = (x, need, w) => { x = [...x]; const o = x.map((_, i) => i).sort((a, b) => x[a] - x[b]); for (let n = 0; n < 60; n++) o.forEach((k, i) => { const p = o[i - 1], d = i ? need - (x[k] - x[p]) : 0; if (d > .01) { x[p] -= d / 2; x[k] += d / 2; } if (i === o.length - 1) x[k] = Math.min(x[k], w); if (!i) x[k] = Math.max(x[k], 0); }); return x; };
// 구간이 나뉘는 곳의 이름: 여의광장 · 추천대교 · 금암광장 · 오목대
const stops = () => { const s = C.work.sections; return [...s.map(x => [x.name.split(' ~ ')[0], at(x.from)]), [s.at(-1).name.split(' ~ ')[1], 100]]; };
// 막히는 곳이 어느 구간에 있는지, 그리고 누르면 브루미가 그곳으로 가는 단추
const part = j => stops().slice(1, -1).filter(([, m]) => m <= at((j.from + j.to) / 2)).length;
const go = i => `<button data-act="road-go" data-n="${i}"><i>${i + 1}</i>${T(`work.jam.${i}.name`)}</button>`;
export default {
  html: () => { const onWork = location.hash === '#work'; return `<div class="wrap"><div class="row between"><h2>${T('home.roadTitle')}</h2>${calm.matches ? '' : `<button class="btn plain sm" data-act="road-play"></button>`}</div>
    <div class="card rl">${onWork ? '' : `<a class="op" href="#work"><span>${T('work.nowLabel')}</span><b>${T(`work.steps.${nowStep()}.title`)}</b>${icon('chevron-right', 18)}</a>`}
      <div class="rl-m">${onWork ? '' : `<p class="rl-k"><i></i>${T('work.jamText')} <b>${C.work.jam.length}곳</b></p>`}<div class="rl-walk" aria-hidden="true"><div class="rl-b"><span></span><img alt="" width="110" height="89"></div></div>
        <div class="rl-road" aria-hidden="true">${C.work.jam.map((j, i) => `<i class="jm" style="left:${at(j.from)}%;width:${at(j.to - j.from)}%"></i><b style="left:${mid(j)}%">${i + 1}</b>`).join('')}</div>
        <ol class="rl-st${onWork ? '' : ' m'}">${stops().map(([name, m]) => `<li style="left:${m}%">${esc(name)}</li>`).join('')}</ol>
      ${onWork ? `</div><div class="rl-c"><h3>${T('work.jamText')} <em>${C.work.jam.length}곳</em></h3><div class="rl-g one">${C.work.jam.map((_, i) => go(i)).join('')}</div></div>`
        : `<div class="rl-cs" style="--cols:${stops().slice(1).map(([, m], i) => `minmax(0,${(m - stops()[i][1]).toFixed(2)}fr)`).join(' ')}">${C.work.sections.map((s, i) => `<section class="rl-s"><h3>${T(`work.sections.${i}.name`)}</h3><em>${esc(level(s.pct).text)}</em><strong class="cnt">${T(`work.sections.${i}.pct`)}%</strong><span class="bar"><i style="width:${+s.pct}%"></i></span><small class="rl-n">${T('work.jamText')} ${C.work.jam.filter(j => part(j) === i).length}곳</small></section>`).join('')}</div></div>`}</div>
    ${onWork ? `<p class="dim">${T('work.jamNote')}</p>` : `<a class="more" href="#work">${T('home.roadBtn')}${icon('chevron-right', 18)}</a>`}</div>`; },
  mount(el) {
    const b = $('.rl-b', el), img = $('img', b), say = $('span', b), btn = $('[data-act=road-play]', el), J = C.work.jam; let x = 0, t, seen = false, i = -1, spots = J.map(mid);
    const lay = () => { const r = $('.rl-road', el), n = [...r.querySelectorAll('b')], w = r.clientWidth; if (!w || !n[0]) return; spots = spread(J.map(j => mid(j) / 100 * w), n[0].offsetWidth * 1.1 + 8 * unit(), w * .985).map(p => p / w * 100); n.forEach((b, k) => { b.style.left = spots[k] + '%'; }); }; lay();
    // 브루미가 멈춘 곳은 길 위 번호와 아래 목록이 함께 켜져요
    const mark = k => ['.rl-road b', '[data-act=road-go]'].forEach(q => el.querySelectorAll(q).forEach((e, n) => e.classList.toggle('on', n === k)));
    const show = (n, words) => { const f = `img/${n}.webp`; if (!img.src.endsWith(f)) img.src = f; say.textContent = words; say.hidden = !words; };
    // 그림이 화면 끝에서 잘리지 않게 양 끝을 조금 비워요
    const put = (p, ms) => { const e = b.offsetWidth / 2 / b.parentNode.clientWidth * 100 || 6; b.style.transitionDuration = ms + 'ms'; b.style.left = Math.max(e, Math.min(100 - e, p)) + '%'; b.classList.toggle('back', p < x); b.dataset.side = p < 30 ? 'l' : p > 60 ? 'r' : ''; x = p; };
    const stopAt = (k, go = true) => { clearTimeout(t); if (!J[k]) return; mark(-1); i = k; const p = spots[k], ms = calm.matches ? 0 : Math.max(350, Math.abs(p - x) * 95); if (ms) show('move-walk', ''); put(p, ms); t = setTimeout(() => { b.classList.remove('back'); mark(k); show(calm.matches ? 'still-stop' : 'move-stop', `${J[k].name} ${C.home.roadStop}`); if (go) t = setTimeout(next, 3600); }, ms); };
    const next = () => { if (!play || !seen || calm.matches) return; if (i + 1 < J.length) return stopAt(i + 1); i = -1; mark(-1); show('move-hello', C.home.roadEnd); t = setTimeout(() => { show('still-read', ''); play = false; label(); /* 한 번만 걷고 멈춰요 */ }, 2800); };
    const label = () => { if (btn) { btn.innerHTML = `${icon(play ? 'player-pause' : 'player-play', 18)}${T(play ? 'home.roadPause' : 'home.roadPlay')}`; btn.setAttribute('aria-pressed', !play); } };
    walker = { go: k => { stopAt(k, play); }, flip: () => { play = !play; label(); clearTimeout(t); if (play) next(); else { put(x = parseFloat(getComputedStyle(b).left) / b.parentNode.clientWidth * 100, 0); b.classList.remove('back'); mark(-1); show('still-read', ''); } } };
    put(0, 0); label(); if (calm.matches || !play) stopAt(0, false); else show('still-read', '');
    const io = new IntersectionObserver(([e]) => { const was = seen; seen = e.isIntersecting; if (seen && !was && play) { clearTimeout(t); t = setTimeout(next, 700); } if (!seen) clearTimeout(t); }, { threshold: .2 }); io.observe($('.rl', el)); addEventListener('resize', lay);
    return () => { clearTimeout(t); io.disconnect(); removeEventListener('resize', lay); walker = null; };
  },
};
on('road-go', b => walker?.go(+b.dataset.n)); on('road-play', () => walker?.flip());
