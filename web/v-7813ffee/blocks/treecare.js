import { T } from '../lib/ui.js';
import { C } from '../lib/store.js';
export default { html: () => `<div class="wrap"><div class="card"><h2>${T('trees.careTitle')}</h2><ol>${C.trees.care.map((_, i) => `<li>${T('trees.care.' + i)}</li>`).join('')}</ol></div></div>` };
