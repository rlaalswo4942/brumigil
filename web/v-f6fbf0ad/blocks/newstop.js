import { T, icon } from '../lib/ui.js';
import { C } from '../lib/store.js';
import { pct } from '../lib/road.js';
import { news } from '../lib/pic.js';
// 첫 화면 맨 위: 가장 새 공지 하나를 크게, 다음 셋은 옆에
export default { html: () => { const l = C.notices.list; return `<div class="wrap"><h1 class="sr">${T('site.name')} ${T('notices.title')}</h1>
  <div class="facts"><a href="#news-open"><small>${T('home.facts.open')}</small><b>${T('home.facts.openNum')}</b></a><a href="#work"><small>${T('home.facts.pct')}</small><b>${pct()}%</b></a><a href="#work"><small>${T('home.facts.jam')}</small><b>${C.work.jam.length}곳</b></a></div>
  ${l.length ? `<div class="top">${news(l[0], 0, 'lead', 'h2')}<div class="next">${l.slice(1, 4).map((n, i) => news(n, i + 1)).join('')}<a class="more" href="#news">${T('notices.all')}${icon('chevron-right', 18)}</a></div></div>` : `<p class="note">${T('notices.empty')}</p>`}</div>`; } };
