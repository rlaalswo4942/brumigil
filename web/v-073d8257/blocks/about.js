import { T, esc } from '../lib/ui.js';
import { C } from '../lib/store.js';
// 조감도: 전주시 BRT 누리집의 가련광장 조감도에서 로고가 있는 윗부분만 잘랐어요. 공개 허락 전에는 build.mjs가 우리 3D 장면(view-brt)으로 바꿔 담아요
export default { html: () => `<div class="wrap"><div class="bh"><img src="img/aerial-garyeon.webp" alt="${esc(C.brt.heroAlt)}" width="1280" height="620"><div><h1>${T('brt.title')}</h1><h2>${T('brt.aboutTitle')}</h2>${C.brt.about.map((_, i) => `<p>${T('brt.about.' + i)}</p>`).join('')}</div><small>${T('brt.heroNote')}</small></div></div>` };
