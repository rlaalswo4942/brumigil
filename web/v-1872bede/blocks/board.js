import { T, $$, on, esc, icon } from '../lib/ui.js';
import { C } from '../lib/store.js';
import { day } from '../lib/pic.js';
import { rise } from '../lib/motion.js';
// 첫 화면 공지 목록: 전체는 위 배너 셋 다음부터, 종류를 고르면 새 것부터 다섯 개를 보여 줘요
const rows = k => { const ks = C.notices.tabs[k].kinds; return C.notices.list.map((n, i) => [n, i]).filter(([n, i]) => ks.length ? ks.includes(n.kind) : i > 2).slice(0, 5).map(([n, i]) => `<li><a href="#news-${esc(n.id)}"><span class="tag">${T(`notices.list.${i}.kind`)}</span><b>${T(`notices.list.${i}.title`)}</b><small>${esc(day(n.date))}</small></a></li>`).join('') || `<li class="none">${T('notices.empty')}</li>`; };
export default { html: () => `<div class="wrap"><div class="row between"><h2>${T('notices.title')}</h2><a class="more" href="#news">${T('notices.all')}${icon('chevron-right', 18)}</a></div><div class="btabs" role="group" aria-label="공지 종류">${C.notices.tabs.map((_, i) => `<button data-act="btab" data-n="${i}" aria-pressed="${!i}">${T(`notices.tabs.${i}.name`)}</button>`).join('')}</div><ul class="board">${rows(0)}</ul></div>` };
on('btab', b => { const e = b.closest('.blk'); $$('.btabs button', e).forEach(x => x.setAttribute('aria-pressed', x === b)); e.querySelector('.board').innerHTML = rows(+b.dataset.n); rise(e.querySelectorAll('.board li')); });
