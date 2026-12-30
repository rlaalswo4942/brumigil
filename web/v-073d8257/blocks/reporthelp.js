import { T, icon, links } from '../lib/ui.js';
import { C } from '../lib/store.js';
export default { html: () => `<div class="wrap"><h2>${T('report.cityTitle')}</h2>${links(C.report.city, 'report.city')}</div><div class="wrap"><h2>${T('report.helpTitle')}</h2>${C.report.help.map((_, i) => `<details class="fold"><summary>${T(`report.help.${i}.0`)}${icon('chevron-right', 20)}</summary><div><p>${T(`report.help.${i}.1`)}</p></div></details>`).join('')}</div>` };
