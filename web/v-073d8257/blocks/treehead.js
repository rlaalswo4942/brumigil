import { T } from '../lib/ui.js';
import { moveTo, watch } from '../lib/treemove.js';
export default { html: () => `<div class="wrap head"><h1>${T('trees.title')}</h1><p class="lead">${T('trees.lead')}</p></div><div class="wrap"><div class="card"><div class="inrow tm-h"><b class="huge">${T('trees.totalNum')}</b><p>${T('trees.total')}</p></div>${moveTo()}</div></div>`, mount: watch };
