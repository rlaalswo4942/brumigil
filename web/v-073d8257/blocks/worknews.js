import { T, link } from '../lib/ui.js';
import { C } from '../lib/store.js';
export default { html: () => `<div class="wrap"><div class="card"><h2>${T('work.newsTitle')}</h2><p>${T('work.news')}</p><div class="row">${link(C.site.link.insta, 'work.newsBtn')}${link(C.site.link.jbrt, 'work.siteBtn')}</div></div></div>` };
