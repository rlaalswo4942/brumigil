import { T } from '../lib/ui.js';
import { C } from '../lib/store.js';
const say = { done: '끝남', now: '지금', next: '앞으로' };
export default { html: () => `<div class="wrap"><h2>${T('work.stepsTitle')}</h2><ol class="steps">${C.work.steps.map((s, i) => `<li class="${say[s.state] ? s.state : 'next'}"><span class="tag">${say[s.state] || say.next}</span><small>${T(`work.steps.${i}.date`)}</small><b>${T(`work.steps.${i}.title`)}</b>${s.note ? `<p>${T(`work.steps.${i}.note`)}</p>` : ''}</li>`).join('')}</ol></div>` };
