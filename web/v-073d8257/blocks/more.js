import { T, I, link, icon } from '../lib/ui.js';
import { C } from '../lib/store.js';
import { table } from './compare.js';
import { moveTo, watch } from '../lib/treemove.js';
// 자주 안 보는 내용은 접어 두고, 펼치면 그림과 짧은 칸으로 보여 줘요
const fold = (t, body) => `<details class="fold"><summary>${T(t)}${icon('chevron-right', 20)}</summary><div>${body}</div></details>`;
const things = () => `<ul class="m-new">${C.brt.facility.map((f, i) => { const q = `brt.facility.${i}.`, img = /^ride-(now|after)-\d$/.test(f[3]) && f[3]; return `<li class="${img ? 'big' : ''}">${img ? `<img src="img/${img}.webp" alt="" loading="lazy">` : I(q + 2, 26)}<div><h3>${T(q + 0)}</h3><p>${T(q + 1)}</p></div></li>`; }).join('')}</ul><p class="dim">${T('notices.drawNote')}</p>`;
const views = () => `<ul class="m-view">${C.brt.views.map((v, i) => `<li>${icon('map-pin', 26)}<h3>${T(`brt.views.${i}.0`)}</h3><ul>${v.slice(1).map((_, k) => `<li>${icon('check', 18)}${T(`brt.views.${i}.${k + 1}`)}</li>`).join('')}</ul></li>`).join('')}</ul><div class="row"><a class="btn" href="brt-3d/#look">${icon('view-360', 20)}${T('brt.viewsTry')}</a>${link(C.brt.viewsUrl, 'brt.viewsBtn')}</div>`;
const trees = () => `${moveTo()}<ul class="a-nums three">${C.brt.treeNums.map((_, i) => `<li><b class="num">${T(`brt.treeNums.${i}.0`)}</b><small>${T(`brt.treeNums.${i}.1`)}</small></li>`).join('')}</ul><a class="btn soft" href="#trees">${T('brt.treeBtn')}${icon('arrow-right', 18)}</a>`;
export default { html: () => `<div class="wrap"><h2>${T('brt.more')}</h2>${fold('brt.compareAll', table())}${fold('brt.facilityTitle', things())}${fold('brt.viewsTitle', views())}${fold('brt.treeTitle', trees())}</div>`, mount: watch };
