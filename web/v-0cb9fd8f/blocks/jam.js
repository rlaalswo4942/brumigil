import { T, I } from '../lib/ui.js';
import { C } from '../lib/store.js';
export default { html: () => `<div class="wrap"><h2>${T('work.jamTitle')}</h2><ul class="tiles">${C.work.jam.map((_, i) => `<li class="tile work">${I(`work.jam.${i}.icon`)}<b>${T(`work.jam.${i}.name`)}</b></li>`).join('')}</ul><p class="dim">${T('work.jamNote')}</p><a class="btn" href="#home">지도에서 보기</a></div>` };
