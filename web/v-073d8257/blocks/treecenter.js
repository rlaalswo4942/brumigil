import { T, link } from '../lib/ui.js';
import { C } from '../lib/store.js';
export default { html: () => `<div class="wrap"><h2>${T('trees.centerTitle')}</h2><div class="grid3">${C.trees.center.map((_, i) => `<article class="card"><small>${T(`trees.center.${i}.part`)}</small><h3>${T(`trees.center.${i}.range`)}</h3><p>${T(`trees.center.${i}.trees`)}</p><p><b>새집</b> ${T(`trees.center.${i}.to`)}</p></article>`).join('')}</div><p class="dim">${T('trees.centerNote')}</p>${link(C.trees.centerUrl, 'trees.btn')}</div>` };
