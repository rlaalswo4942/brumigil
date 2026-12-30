import { T, I, icon } from '../lib/ui.js';
import { C } from '../lib/store.js';
// 한 줄: 이름, 지금, 개통 뒤, 지금 덧붙임, 개통 뒤 덧붙임, 아이콘. 단위가 같은 숫자끼리만 차이를 적어요
const num = s => s.match(/^(\d+)(개|곳)$/), diff = ([, a, b]) => { const x = num(a), y = num(b); if (!x || !y || x[2] !== y[2]) return ''; const n = y[1] - x[1]; return n ? `<em>${Math.abs(n)}${y[2]} ${n > 0 ? '늘어남' : '줄어듦'}</em>` : '<em class="same">그대로</em>'; };
const cell = (r, i, k) => `<b>${T(`brt.compare.${i}.${k}`)}</b>${r[k + 2] ? `<small>${T(`brt.compare.${i}.${k + 2}`)}</small>` : ''}`;
// 꼭 볼 숫자만 칸으로 보여 주고, 전체 표는 '자세히 보기'(more.js)에 접어 둬요
const TOP = ['정류장', '횡단보도', '유턴'];
export default { html: () => `<div class="wrap"><h2>${T('brt.compareTitle')}</h2><div class="grid3">${C.brt.compare.map((r, i) => TOP.includes(r[0]) ? `<article class="card cnum"><h3>${I(`brt.compare.${i}.5`, 22)}${T(`brt.compare.${i}.0`)}${diff(r)}</h3><div><p><small>${T('brt.compareHead.1')}</small>${T(`brt.compare.${i}.1`)}</p>${icon('arrow-right', 22)}<p><small>${T('brt.compareHead.2')}</small><b>${T(`brt.compare.${i}.2`)}</b></p></div></article>` : '').join('')}</div></div>` };
export const table = () => `<table class="ba"><thead><tr><td></td><th scope="col">${T('brt.compareHead.1')}</th><th scope="col">${T('brt.compareHead.2')}</th></tr></thead><tbody>${C.brt.compare.map((r, i) => `<tr><th scope="row"><span>${I(`brt.compare.${i}.5`, 22)}${T(`brt.compare.${i}.0`)}</span></th><td>${cell(r, i, 1)}</td><td><div><p>${cell(r, i, 2)}</p>${diff(r)}</div></td></tr>`).join('')}</tbody></table>`;
