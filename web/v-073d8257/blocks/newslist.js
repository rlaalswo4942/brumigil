import { T, $, $$, on, esc, icon } from '../lib/ui.js';
import { C } from '../lib/store.js';
import { news } from '../lib/pic.js';
import { order, hasViews } from '../lib/notices.js';
import { rise } from '../lib/motion.js';
// 공지 모두 보기: 찾기, 분류, 순서. 고정한 공지는 늘 맨 위예요. 인기순은 조회수가 모였을 때만 나와요
let kind = '', by = 'new', q = '';
const flat = s => String(s).toLowerCase().replace(/\s/g, ''), words = n => flat([n.title, n.body, n.kind, ...(n.full || []), ...(n.pts || []).flat()].join(' '));
const rows = () => { const l = order(by).filter(({ n }) => (!kind || n.kind === kind) && (!q || words(n).includes(flat(q)))); return l.map(({ n, i, pin }) => `<li>${news(n, i, 'h2', pin)}</li>`).join('') || `<li class="none">${T(C.notices.list.length ? 'notices.none' : 'notices.empty')}</li>`; };
export default {
  html: () => { const ks = [...new Set(order().map(x => x.n.kind))]; if (!ks.includes(kind)) kind = ''; if (by === 'hot' && !hasViews()) by = 'new'; return `<div class="wrap head"><h1>${T('notices.title')}</h1><p class="lead">${T('notices.lead')}</p></div><div class="wrap"><div class="ntop"><div class="row nkinds" role="group" aria-label="공지 종류">${['', ...ks].map(k => `<button class="chip" data-act="nkind" data-k="${esc(k)}" aria-pressed="${k === kind}">${esc(k || '전체')}</button>`).join('')}</div><label class="find">${icon('search')}<input id="nfind" type="search" value="${esc(q)}" placeholder="${esc(C.notices.find)}" aria-label="${esc(C.notices.find)}"></label><div class="nsort" role="group" aria-label="순서">${Object.keys(C.notices.sorts).filter(k => k !== 'hot' || hasViews()).map(k => `<button data-act="nsort" data-k="${esc(k)}" aria-pressed="${k === by}">${T('notices.sorts.' + k)}</button>`).join('')}</div></div>
  <ul class="nlist" aria-live="polite">${rows()}</ul></div>`; },
  mount(el) { $('#nfind', el).oninput = e => { q = e.target.value; $('.nlist', el).innerHTML = rows(); }; },
};
const redo = b => { const e = b.closest('.blk'); $$('button', b.parentNode).forEach(x => x.setAttribute('aria-pressed', x === b)); $('.nlist', e).innerHTML = rows(); rise($$('.nlist li', e)); };
on('nkind', b => { kind = b.dataset.k; redo(b); }); on('nsort', b => { by = b.dataset.k; redo(b); });
