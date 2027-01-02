import { T, esc } from '../lib/ui.js';
import { C } from '../lib/store.js';
// 조감도: 전주시 BRT 누리집의 가련광장 조감도에서 로고가 있는 윗부분만 잘랐어요. 써도 된다는 답을 받아서 공개판에도 담아요 (2027-01-01). 다시 빼야 하면 그림은 view-brt, 설명은 heroNoteOwn으로 바꿔요
export default { html: () => `<div class="wrap"><div class="bh"><img src="img/aerial-garyeon.webp" alt="${esc(C.brt.heroAlt)}" width="1280" height="620"><div><h1>${T('brt.title')}</h1><h2>${T('brt.aboutTitle')}</h2>${C.brt.about.map((_, i) => `<p>${T('brt.about.' + i)}</p>`).join('')}</div><small>${T('brt.heroNote')}</small></div></div>` };
