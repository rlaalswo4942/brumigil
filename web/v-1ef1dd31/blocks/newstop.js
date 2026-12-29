import { T, I, esc, icon } from '../lib/ui.js';
import { C } from '../lib/store.js';
import { pct } from '../lib/road.js';
import { pic, day } from '../lib/pic.js';
// 첫 화면 맨 위: 가장 새 공지는 크게, 옆에는 자주 찾는 메뉴, 아래에는 한눈에 보는 숫자
export default { html: () => { const n = C.notices.list[0]; return `<div class="wrap"><h1 class="sr">${T('site.name')} ${T('notices.title')}</h1>
  <div class="hero">${n ? `<article class="hl"><div><span class="kd">${T('notices.list.0.kind')}</span><h2>${T('notices.list.0.title')}</h2><p>${T('notices.list.0.body')}</p><small>${esc(day(n.date))}</small><a class="btn" href="#news-${esc(n.id)}">${T('home.leadBtn')}${icon('chevron-right', 18)}</a></div>${pic(n, 0)}</article>` : `<p class="note">${T('notices.empty')}</p>`}
  <nav class="qm" aria-label="${esc(C.home.quickTitle)}"><h2>${T('home.quickTitle')}</h2><div>${C.home.quick.map((q, i) => `<a href="#${esc(q.go)}">${I(`home.quick.${i}.icon`, 28)}${T(`home.quick.${i}.text`)}</a>`).join('')}</div></nav></div>
  <div class="facts"><a href="#news-open"><small>${T('home.facts.open')}</small><b>${T('home.facts.openNum')}</b></a><a href="#work"><small>${T('home.facts.pct')}</small><b>${pct()}%</b></a><a href="#work"><small>${T('home.facts.jam')}</small><b>${C.work.jam.length}곳</b></a></div></div>`; } };
