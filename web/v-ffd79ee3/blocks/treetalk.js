import { T } from '../lib/ui.js';
import { C } from '../lib/store.js';
export default { html: () => `<div class="wrap"><h2>${T('trees.talkTitle')}</h2><p class="lead">${T('trees.talkLead')}</p><ol class="steps">${C.trees.talk.map((_, i) => `<li class="done"><small>${T(`trees.talk.${i}.0`)}</small><b>${T(`trees.talk.${i}.1`)}</b></li>`).join('')}</ol><p class="dim">주관 ${T('trees.groupHost')} · 함께 ${T('trees.groupWith')}</p></div>` };
