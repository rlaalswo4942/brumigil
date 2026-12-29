import { T, $, on, esc, icon } from '../lib/ui.js';
import { C } from '../lib/store.js';
// 위에서 본 길. [브루미 자리, 버스 자리, 건너는 불]
const POS = { now: [[[395, 268], -190, 0], [[395, 268], 300, 0], [[352, 226], 300, 0]], after: [[[200, 268], -190, 0], [[200, 193], -190, 1], [[345, 193], -190, 0], [[345, 193], 250, 0], [[345, 162], 250, 0]] };
let mode = 'after', step = 0;
const words = () => C.home.try[mode];
const scene = () => { const a = mode === 'after'; return `<svg viewBox="0 0 640 300" role="img" aria-label="위에서 내려다본 길 그림"><rect width="640" height="300" fill="#E4E8EC"/><rect y="50" width="640" height="200" fill="#6B747E"/>
  ${a ? '<rect y="122" width="640" height="56" class="lane"/><rect x="60" y="96" width="0" height="0"/><rect x="255" y="180" width="230" height="26" rx="6" class="isle"/><rect x="180" y="180" width="75" height="26" class="isle low"/><rect x="420" y="94" width="200" height="26" rx="6" class="isle"/>' : '<rect x="330" y="254" width="120" height="12" rx="4" class="isle"/>'}
  <path d="M0 150H640" stroke="#FFCF4D" stroke-width="3"/><path d="${a ? 'M0 88H640M0 214H640' : 'M0 100H640M0 200H640'}" stroke="#fff" stroke-width="2.5" stroke-dasharray="16 14"/>
  ${a ? `<g fill="#fff">${[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(i => `<rect x="180" y="${54 + i * 20}" width="44" height="10"/>`).join('')}</g><circle id="sig" cx="166" cy="262" r="9"/>` : ''}
  <g fill="#fff" font-size="15" font-weight="700">${a ? '<text x="500" y="168">버스 전용 길</text><text x="374" y="199" fill="#0A5540">길 가운데 정류장</text>' : '<text x="20" y="180">모든 차가 같이 써요</text>'}</g><text x="16" y="284" font-size="15" font-weight="700" fill="#3D4651">인도</text>
  <g id="bus" class="mv"><rect width="150" height="34" rx="8" fill="#1E63D8"/><rect x="118" y="5" width="24" height="24" rx="4" fill="#CFE0FF"/><text x="42" y="23" fill="#fff" font-size="16" font-weight="700">버스</text></g><image id="bru" class="mv" href="img/brumi-smile.webp" width="54" height="54"/></svg>`; };
function put(el) { const [[x, y], bx, go] = POS[mode][step], w = words()[step], n = words().length, bus = $('#bus', el), by = mode === 'after' ? 146 : 208; bus.style.transform = `translate(${bx}px,${by}px)`; $('#bru', el).style.transform = `translate(${x - 27}px,${y - 34}px)`; const sc = $('.scene', el); sc.scrollTo({ left: x * sc.scrollWidth / 640 - sc.clientWidth / 2, behavior: 'smooth' }); const s = $('#sig', el); if (s) s.setAttribute('fill', go ? '#2E8B62' : '#D64545');
  $('.say', el).innerHTML = `<small>${step + 1} / ${n}</small><h3>${T(`home.try.${mode}.${step}.0`)}</h3><p>${T(`home.try.${mode}.${step}.1`)}</p>`; $('[data-act=try-next] span', el).textContent = C.home.try[step < n - 1 ? 'next' : 'again']; }
export default { html: () => `<div class="wrap"><h2>${T('home.try.title')}</h2><p class="lead">${T('home.try.lead')}</p><div class="card try"><div class="seg" role="group" aria-label="지금과 개통 뒤 고르기">${['now', 'after'].map((m, i) => `<button data-act="try-mode" data-m="${m}" aria-pressed="${m === mode}">${T('home.try.tabs.' + i)}</button>`).join('')}</div><div class="scene">${scene()}</div><div class="say" aria-live="polite"></div><button class="btn" data-act="try-next">${icon('arrow-right', 20)}<span></span></button></div></div>`, mount: put };
const el = b => b.closest('.blk');
on('try-mode', b => { mode = b.dataset.m; step = 0; const e = el(b); $('.scene', e).innerHTML = scene(); e.querySelectorAll('[data-m]').forEach(x => x.setAttribute('aria-pressed', x.dataset.m === mode)); put(e); });
on('try-next', b => { step = (step + 1) % Math.min(words().length, POS[mode].length); put(el(b)); });
