import { T, I, esc, icon } from '../lib/ui.js';
import { C } from '../lib/store.js';
import { pic, meta, news } from '../lib/pic.js';
import { order, seen } from '../lib/notices.js';
// 공지 내용을 줄글 대신 숫자, 전과 뒤, 날짜 순서, 그림, 짧은 설명 칸으로 보여 줘요. 있는 것만 나와요 (content/notices.json)
const parts = (n, k) => {
  const p = `notices.list.${k}.`, each = (f, g) => (Array.isArray(n[f]) ? n[f] : []).map((x, i) => g(`${p}${f}.${i}.`, x)).join('');
  const nums = each('nums', q => `<li><b class="num">${T(q + 0)}</b><small>${T(q + 1)}</small></li>`), pts = each('pts', q => `<li>${I(q + 0, 24)}<div><h2>${T(q + 1)}</h2><p>${T(q + 2)}</p></div></li>`);
  const vs = each('vs', q => `<li><small>${T(q + 0)}</small><p class="fromto"><small><i>${T('notices.vs.0')}</i>${T(q + 1)}</small>${icon('arrow-right', 22)}<b><i>${T('notices.vs.1')}</i>${T(q + 2)}</b></p></li>`), flow = each('flow', q => `<li><b>${T(q + 0)}</b><span>${T(q + 1)}</span></li>`);
  const show = n.show === 'jam' ? `<div class="rl-g">${C.work.jam.map((_, i) => `<a href="#work"><i>${i + 1}</i>${T(`work.jam.${i}.name`)}</a>`).join('')}</div>` : /^(ride-(now|after)-\d|next-map)$/.test(n.show) ? `<figure class="a-shot"><img src="img/${n.show}.webp" alt="" loading="lazy"><figcaption>${T(n.show === 'next-map' ? 'notices.mapNote' : 'notices.drawNote')}</figcaption></figure>` : '';
  return (vs && `<ul class="a-vs">${vs}</ul>`) + (flow && `<ol class="a-flow">${flow}</ol>`) + (nums && `<ul class="a-nums">${nums}</ul>`) + show + (pts && `<ul class="a-pts">${pts}</ul>`);
};
export default { mount: (el, id) => { if (C.notices.list.some(n => n.id === id)) seen(id); }, html: id => { const all = order(), i = C.notices.list.findIndex(n => n.id === id), n = C.notices.list[i]; if (!n) return `<div class="wrap"><h1>없는 공지</h1><a class="btn" href="#news">${T('notices.back')}</a></div>`;
  const rest = all.filter(x => x.i !== i).slice(0, 3);
  return `<article class="wrap art1"><a class="btn plain" href="#news">${icon('chevron-left', 20)}${T('notices.back')}</a>${meta(n, i)}<h1>${T(`notices.list.${i}.title`)}</h1><small>${T(`notices.list.${i}.src`)}</small>${pic(n, i, true)}<p class="lead">${T(`notices.list.${i}.body`)}</p>${parts(n, i)}${(n.full || []).map((_, k) => `<p>${T(`notices.list.${i}.full.${k}`)}</p>`).join('')}
  <div class="row">${n.go ? `<a class="btn" href="#${esc(n.go)}">${T('notices.go')}${icon('arrow-right', 18)}</a>` : ''}${/^https:\/\//.test(n.url) ? `<a class="btn soft" href="${esc(n.url)}" target="_blank" rel="noopener">${T('notices.origin')}${icon('external-link', 18)}<span class="sr">(새 창)</span></a>` : ''}</div></article>
  ${rest.length ? `<div class="wrap art1"><h2>다른 공지</h2><div class="next">${rest.map(x => news(x.n, x.i)).join('')}</div></div>` : ''}`; } };
