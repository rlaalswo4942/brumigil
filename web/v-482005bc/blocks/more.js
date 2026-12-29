import { T, link, icon } from '../lib/ui.js';
import { C } from '../lib/store.js';
// 자주 안 보는 내용은 접어 둬요
const fold = (t, body) => `<details class="fold"><summary>${T(t)}${icon('chevron-right', 20)}</summary><div>${body}</div></details>`, pair = (k, a) => a.map((_, i) => `<h3>${T(`${k}.${i}.0`)}</h3><p>${T(`${k}.${i}.1`)}</p>`).join('');
export default { html: () => `<div class="wrap"><h2>${T('brt.more')}</h2>${fold('brt.facilityTitle', pair('brt.facility', C.brt.facility))}${fold('brt.viewsTitle', pair('brt.views', C.brt.views) + link(C.brt.viewsUrl, 'brt.viewsBtn'))}${fold('brt.treeTitle', `<p>${T('brt.treeText')}</p><a class="btn soft" href="#trees">${T('brt.treeBtn')}</a>`)}</div>` };
