import { T } from '../lib/ui.js';
import { C } from '../lib/store.js';
export default { html: () => `<div class="wrap head"><h1>${T('trees.title')}</h1><p class="lead">${T('trees.lead')}</p></div><div class="wrap"><div class="card inrow"><b class="huge">${T('trees.totalNum')}</b><p>${T('trees.total')}</p></div></div>` };
