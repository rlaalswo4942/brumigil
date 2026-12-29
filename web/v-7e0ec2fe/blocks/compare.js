import { T } from '../lib/ui.js';
import { C } from '../lib/store.js';
export default { html: () => `<div class="wrap"><h2>${T('brt.compareTitle')}</h2><div class="card pad0"><table><thead><tr><td></td><th scope="col">${T('brt.compareHead.1')}</th><th scope="col">${T('brt.compareHead.2')}</th></tr></thead><tbody>${C.brt.compare.map((_, i) => `<tr><th scope="row">${T(`brt.compare.${i}.0`)}</th><td>${T(`brt.compare.${i}.1`)}</td><td><b>${T(`brt.compare.${i}.2`)}</b></td></tr>`).join('')}</tbody></table></div></div>` };
