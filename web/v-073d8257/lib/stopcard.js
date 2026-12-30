// 정류장 카드: 지금 → 2월부터. 지도와 정류장 화면이 같이 써요
import { C, D, S, saveMe } from './store.js'; import { T, esc, icon, on, toast, short } from './ui.js';
import { sideStops, buses } from './road.js';
const PHOTO = new Set();
export const hasPhoto = id => PHOTO.has(String(id));
export const photoOf = c => sideStops(c).find(a => a[3] === c.near && hasPhoto(a[4]))?.[4];
export function stopCard(c, full) {
  const i = C.stops.central.indexOf(c), m = D.stop[c.near], ph = photoOf(c), b = buses(c), mine = S.stop === c.n, h = full ? 'h1' : 'h2';
  return `<header class="sc"><i class="no">${+c.n}</i><${h}>${T(`stops.central.${i}.near`)}</${h}></header>
  ${ph ? `<figure><img src="../app/photos/stops/${ph}.jpg" alt="${esc(short(c.near))} 길가 정류장 모습" loading="lazy"><figcaption>${T('stops.card.photo')}</figcaption></figure>` : full ? `<p class="dim">${T('stops.card.noPhoto')}</p>` : ''}
  <div class="nownext"><div><small>${T('stops.card.now')}</small><b>길가 정류장</b></div>${icon('arrow-right')}<div class="nx"><small>${T('stops.card.next')}</small><b>길 가운데 ${+c.n}번</b></div></div>
  <dl>${m?.cross ? `<dt>${T('stops.card.cross')}</dt><dd>${esc(m.cross)}</dd>` : ''}${b.length ? `<dt>${T('stops.card.bus')}</dt><dd>${(full ? b : b.slice(0, 8)).map(x => esc(x)).join(', ')}${!full && b.length > 8 ? ' 등' : ''}</dd>` : ''}</dl>
  <div class="row"><button class="btn ${mine ? 'my' : ''}" data-act="mystop" data-n="${+c.n}" aria-pressed="${mine}">${icon(mine ? 'check' : 'map-pin', 20)}${T(mine ? 'stops.card.isMine' : 'stops.card.set')}</button><button class="btn soft" data-act="ask-stop" data-q="${+c.n}번 정류장은 어디예요?">${icon('message-chatbot', 20)}${T('stops.card.ask')}</button>${full ? '' : `<a class="btn soft" href="#stop-${+c.n}">${T('stops.card.more')}</a>`}</div><p class="dim">${T('stops.card.guess')}</p>`;
}
on('mystop', b => { S.stop = +b.dataset.n; saveMe(); toast(`${S.stop}번을 내 정류장으로 저장`); document.dispatchEvent(new Event('rerender')); });
