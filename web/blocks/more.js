import { T, I, esc } from '../lib/ui.js';
import { C } from '../lib/store.js';
export default { html: () => `<div class="wrap"><h2>${T('home.moreTitle')}</h2><div class="grid3">${C.home.more.map((m, i) => `<a class="card go" href="#${esc(m.to)}">${I(`home.more.${i}.icon`, 30)}<h3>${T(`home.more.${i}.title`)}</h3><p>${T(`home.more.${i}.text`)}</p></a>`).join('')}</div></div>` };
