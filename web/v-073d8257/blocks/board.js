import { T, $$, on, esc, icon } from '../lib/ui.js';
import { C } from '../lib/store.js';
import { meta } from '../lib/pic.js';
import { order } from '../lib/notices.js';
import { rise } from '../lib/motion.js';
// 첫 화면 공지 목록: 고른 종류를 새 것부터 다섯 개 보여 줘요. 위 배너에 나온 공지도 빼지 않아요
const rows = k => { const ks = C.notices.tabs[k].kinds; return order().filter(({ n }) => !ks.length || ks.includes(n.kind)).slice(0, 5).map(({ n, i, pin }) => `<li><a href="#news-${esc(n.id)}">${meta(n, i, pin)}<b>${T(`notices.list.${i}.title`)}</b></a></li>`).join('') || `<li class="none">${T('notices.empty')}</li>`; };
export default { html: () => `<div class="wrap"><div class="row between"><h2>${T('notices.title')}</h2><a class="more" href="#news">${T('notices.all')}${icon('chevron-right', 18)}</a></div><div class="btabs" role="group" aria-label="공지 종류">${C.notices.tabs.map((_, i) => `<button data-act="btab" data-n="${i}" aria-pressed="${!i}">${T(`notices.tabs.${i}.name`)}</button>`).join('')}</div><ul class="board">${rows(0)}</ul></div>` };
on('btab', b => { const e = b.closest('.blk'); $$('.btabs button', e).forEach(x => x.setAttribute('aria-pressed', x === b)); e.querySelector('.board').innerHTML = rows(+b.dataset.n); rise(e.querySelectorAll('.board li')); });
