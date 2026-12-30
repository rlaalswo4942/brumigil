import { T, icon, link } from '../lib/ui.js';
import { C } from '../lib/store.js';
export default { html: () => `<div class="wrap"><h2>${T('brt.unknownTitle')}</h2><ul class="a-pts three">${C.brt.unknown.map((_, i) => `<li>${icon('help-circle', 24)}<div><h3>${T(`brt.unknown.${i}.0`)}</h3><p>${T(`brt.unknown.${i}.1`)}</p></div></li>`).join('')}</ul><p class="origin">${link(C.brt.aboutUrl, 'brt.aboutBtn')}</p></div>` };
