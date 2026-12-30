import { T } from '../lib/ui.js';
import { C } from '../lib/store.js';
export default { html: () => `<div class="wrap"><h2>${T('brt.whyTitle')}</h2><p class="lead">${T('brt.whyLead')}</p><div class="grid3">${C.brt.why.map((_, i) => `<article class="card"><b class="num">${T(`brt.why.${i}.num`)}</b><h3>${T(`brt.why.${i}.name`)}</h3><p>${T(`brt.why.${i}.note`)}</p></article>`).join('')}</div></div>` };
