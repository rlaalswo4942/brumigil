import { T, $, $$, on, esc } from '../lib/ui.js';
import { C } from '../lib/store.js';
import { news } from '../lib/pic.js';
export default { html: () => { const ks = [...new Set(C.notices.list.map(n => n.kind))]; return `<div class="wrap head"><h1>${T('notices.title')}</h1><p class="lead">${T('notices.lead')}</p></div><div class="wrap"><div class="row" role="group" aria-label="공지 종류">${['전체', ...ks].map((k, i) => `<button class="chip" data-act="nkind" data-k="${i ? esc(k) : ''}" aria-pressed="${!i}">${esc(k)}</button>`).join('')}</div>
  <ul class="nlist">${C.notices.list.map((n, i) => `<li data-k="${esc(n.kind)}">${news(n, i, '', 'h2')}</li>`).join('') || `<li>${T('notices.empty')}</li>`}</ul></div>`; } };
on('nkind', b => { const e = b.closest('.blk'), k = b.dataset.k; $$('.chip', e).forEach(x => x.setAttribute('aria-pressed', x === b)); $$('.nlist li', e).forEach(li => { li.hidden = !!k && li.dataset.k !== k; }); });
