import { T } from '../lib/ui.js';
import { C } from '../lib/store.js';
export default { html: () => `<div class="wrap"><h2>${T('report.stepsTitle')}</h2><ol class="steps three">${C.report.steps.map((_, i) => `<li class="next"><b>${T(`report.steps.${i}.0`)}</b><p>${T(`report.steps.${i}.1`)}</p></li>`).join('')}</ol></div>` };
