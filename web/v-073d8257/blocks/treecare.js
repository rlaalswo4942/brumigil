import { T, icon } from '../lib/ui.js';
import { C } from '../lib/store.js';
import { watch } from '../lib/treemove.js';
export default { html: () => `<div class="wrap"><h2>${T('trees.careTitle')}</h2><ul class="a-pts three" data-grow="care">${C.trees.care.map((c, i) => `<li>${icon(c[2], 26)}<div><h3>${T(`trees.care.${i}.0`)}</h3><p>${T(`trees.care.${i}.1`)}</p></div></li>`).join('')}</ul><p class="dim">${T('trees.careNote')}</p></div>`, mount: watch };
