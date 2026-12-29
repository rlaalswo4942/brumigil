import { T, esc } from '../lib/ui.js';
import { C } from '../lib/store.js';
import { level } from '../lib/road.js';
export default { html: () => `<div class="wrap"><h2>${T('work.sectionsTitle')}</h2><div class="grid3">${C.work.sections.map((s, i) => `<article class="card lv-${level(s.pct).key}"><h3>${T(`work.sections.${i}.name`)}</h3><b class="num">${T(`work.sections.${i}.pct`)}%</b> <span class="lv">${esc(level(s.pct).text)}</span><div class="bar"><i style="width:${+s.pct}%"></i></div><ul>${s.now.map((_, j) => `<li>${T(`work.sections.${i}.now.${j}`)}</li>`).join('')}</ul></article>`).join('')}</div></div>` };
