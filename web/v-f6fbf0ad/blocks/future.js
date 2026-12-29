import { T, esc } from '../lib/ui.js';
import { C, D, loadGeo } from '../lib/store.js';
import { build, road } from '../lib/road.js';
// 다음 BRT 노선: 지도 그림 없이 길 모양만 그려요. 실선은 공사 중, 점선은 계획
const W = 640, H = 430;
function draw() {
  const now = road(0, 9474), plans = D.plan.plans.map(p => p.lines.map(l => { const o = []; for (let i = 0; i < l.length; i += 2) o.push([l[i], l[i + 1]]); return o; })), all = [now, ...plans].flat(2);
  const la = all.map(p => p[0]), lo = all.map(p => p[1]), k = Math.cos(35.84 * Math.PI / 180), y1 = Math.max(...la), x0 = Math.min(...lo), w = (Math.max(...lo) - x0) * k, h = y1 - Math.min(...la), s = Math.min((W - 90) / w, (H - 70) / h), dx = (W - w * s) / 2, dy = (H - h * s) / 2;
  const path = ls => ls.map(l => 'M' + l.map(p => `${((p[1] - x0) * k * s + dx).toFixed(1)} ${((y1 - p[0]) * s + dy).toFixed(1)}`).join('L')).join('');
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="전주 BRT 세 노선의 길 모양. 기린대로는 공사 중, 백제대로와 송천중앙로는 계획"><g fill="none" stroke-linecap="round" stroke-linejoin="round">${plans.map((p, i) => `<path class="fp p${i + 2}" d="${path(p)}"/>`).join('')}<path class="fp p1" d="${path(now)}"/></g></svg>`;
}
export default { async html() { let pic = ''; try { await loadGeo(); build(); pic = draw(); } catch (e) { console.warn('노선 그림을 못 그림: ' + e.message); }
  return `<div class="wrap"><h2>${T('brt.futureTitle')}</h2><p class="lead">${T('brt.futureLead')}</p><div class="card fu ${pic ? '' : 'nopic'}">${pic}<ul>${C.brt.future.map((f, i) => `<li><i class="ln p${i + 1}" aria-hidden="true"></i><div><b>${T(`brt.future.${i}.name`)}</b><small>${T(`brt.future.${i}.where`)} · ${T(`brt.future.${i}.len`)}</small></div><span class="tag ${i ? '' : 'on'}">${T(`brt.future.${i}.state`)}</span></li>`).join('')}</ul></div><p class="dim">${T('brt.futureNote')}</p></div>`; } };
