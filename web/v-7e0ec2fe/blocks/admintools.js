import { T, icon } from '../lib/ui.js';
import { C } from '../lib/store.js';
export default { html: () => `<div class="wrap"><div class="card"><h2>${T('admin.toolsTitle')}</h2><div class="row"><button class="btn" data-act="edit">${icon('pencil', 20)}${T('admin.editBtn')}</button><button class="btn soft" data-act="log">${icon('bug', 20)}${T('admin.logBtn')}</button></div></div></div>` };
