import { T, link } from '../lib/ui.js';
import { C } from '../lib/store.js';
export default { html: () => `<div class="wrap head"><h1>${T('brt.title')}</h1></div><div class="wrap"><div class="card inrow"><div><h2>${T('brt.aboutTitle')}</h2>${C.brt.about.map((_, i) => `<p>${T('brt.about.' + i)}</p>`).join('')}</div>${link(C.brt.aboutUrl, 'brt.aboutBtn')}</div></div>` };
