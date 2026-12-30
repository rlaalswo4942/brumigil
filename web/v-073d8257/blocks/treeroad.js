import { T, link } from '../lib/ui.js';
import { C } from '../lib/store.js';
import { moveRoad, watch } from '../lib/treemove.js';
export default { html: () => `<div class="wrap"><h2>${T('trees.roadTitle')}</h2><p class="lead">${T('trees.roadText')}</p><div class="card tr">${moveRoad()}<div class="tr-n">${C.trees.road.map((_, i) => `<article><h3>${T(`trees.road.${i}.name`)}</h3><b class="num">${T(`trees.road.${i}.num`)}</b><p>${T(`trees.road.${i}.note`)}</p></article>`).join('')}</div></div>${link(C.trees.roadUrl, 'trees.btn')}</div>`, mount: watch };
