import { T, I, esc, icon } from '../lib/ui.js';
import { C } from '../lib/store.js';
import { pic, day, news } from '../lib/pic.js';
export default { html: id => { const i = C.notices.list.findIndex(n => n.id === id), n = C.notices.list[i]; if (!n) return `<div class="wrap"><h1>없는 공지예요</h1><a class="btn" href="#news">${T('notices.back')}</a></div>`;
  const rest = C.notices.list.map((x, k) => [x, k]).filter(([, k]) => k !== i).slice(0, 3);
  return `<article class="wrap art1"><a class="btn plain" href="#news">${icon('chevron-left', 20)}${T('notices.back')}</a><span class="kd">${T(`notices.list.${i}.kind`)}</span><h1>${T(`notices.list.${i}.title`)}</h1><small>${esc(day(n.date))} · ${T(`notices.list.${i}.src`)}</small>${pic(n, i, true)}<p class="lead">${T(`notices.list.${i}.body`)}</p>${(n.full || []).map((_, k) => `<p>${T(`notices.list.${i}.full.${k}`)}</p>`).join('')}
  <div class="row">${n.go ? `<a class="btn" href="#${esc(n.go)}">${T('notices.go')}${icon('arrow-right', 18)}</a>` : ''}${/^https:\/\//.test(n.url) ? `<a class="btn soft" href="${esc(n.url)}" target="_blank" rel="noopener">${T('notices.origin')}${icon('external-link', 18)}<span class="sr">(새 창)</span></a>` : ''}</div></article>
  ${rest.length ? `<div class="wrap art1"><h2>다른 공지</h2><div class="next">${rest.map(([x, k]) => news(x, k)).join('')}</div></div>` : ''}`; } };
