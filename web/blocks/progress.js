import { T } from '../lib/ui.js';
import { C } from '../lib/store.js';
import { pct } from '../lib/road.js';
export default { html: () => `<div class="wrap"><h2>${T('home.progressTitle')}</h2><div class="card two"><div><b class="huge">${pct()}%</b><p>${T('work.pctLabel')}</p></div><div>${C.work.sections.map((s, i) => `<div class="line"><span>${T(`work.sections.${i}.name`)}</span><b>${T(`work.sections.${i}.pct`)}%</b><div class="bar"><i style="width:${+s.pct}%"></i></div></div>`).join('')}<a class="btn soft" href="#work">${T('home.progressBtn')}</a></div></div></div>` };
