import { T } from '../lib/ui.js';
import { C } from '../lib/store.js';
export default { html: () => `<div class="wrap"><h2>${T('brt.facilityTitle')}</h2><div class="grid3">${C.brt.facility.map((_, i) => `<article class="card"><h3>${T(`brt.facility.${i}.0`)}</h3><p>${T(`brt.facility.${i}.1`)}</p></article>`).join('')}</div></div>` };
