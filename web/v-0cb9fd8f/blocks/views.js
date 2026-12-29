import { T, link } from '../lib/ui.js';
import { C } from '../lib/store.js';
export default { html: () => `<div class="wrap"><div class="card"><h2>${T('brt.viewsTitle')}</h2>${C.brt.views.map((_, i) => `<h3>${T(`brt.views.${i}.0`)}</h3><p>${T(`brt.views.${i}.1`)}</p>`).join('')}${link(C.brt.viewsUrl, 'brt.viewsBtn')}</div></div>` };
