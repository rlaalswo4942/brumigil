import { T } from '../lib/ui.js';
import { C } from '../lib/store.js';
export default { html: () => `<div class="wrap"><div class="card"><h2>${T('brt.unknownTitle')}</h2><ul>${C.brt.unknown.map((_, i) => `<li>${T('brt.unknown.' + i)}</li>`).join('')}</ul></div></div>` };
