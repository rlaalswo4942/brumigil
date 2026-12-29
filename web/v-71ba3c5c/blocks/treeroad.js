import { T, link } from '../lib/ui.js';
import { C } from '../lib/store.js';
export default { html: () => `<div class="wrap"><h2>${T('trees.roadTitle')}</h2><p class="lead">${T('trees.roadText')}</p><div class="grid4">${C.trees.road.map((_, i) => `<article class="card"><h3>${T(`trees.road.${i}.name`)}</h3><b class="num">${T(`trees.road.${i}.num`)}</b><p>${T(`trees.road.${i}.note`)}</p></article>`).join('')}</div>${link(C.trees.roadUrl, 'trees.btn')}</div>` };
