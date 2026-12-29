import { T, links } from '../lib/ui.js';
import { C } from '../lib/store.js';
export default { html: () => `<div class="wrap"><h2>${T('home.cityTitle')}</h2>${links(C.home.city, 'home.city')}<p class="dim">${T('home.cityNote')}</p></div>` };
