import { T, I, icon } from '../lib/ui.js';
import { C } from '../lib/store.js';
import { nowStep } from '../lib/road.js';
export default { html: () => `<div class="wrap head"><h1>${T('work.title')}</h1><p class="lead">${T('work.lead')}</p></div><div class="wrap"><div class="card two"><div><b class="mid">${T(`work.steps.${nowStep()}.title`)}</b><p>${T('work.nowLabel')}</p></div><div><b class="mid">${T('work.openTitle')}</b><p>${T('work.openNote')}</p></div></div></div>` };
