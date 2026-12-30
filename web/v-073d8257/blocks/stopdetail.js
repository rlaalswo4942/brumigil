import { T, esc, icon } from '../lib/ui.js';
import { C } from '../lib/store.js';
import { loadGeo } from '../lib/store.js';
import { stopCard } from '../lib/stopcard.js';
export default { async html(n) { const c = C.stops.central.find(x => x.n === n); if (!c) return `<div class="wrap"><h1>없는 정류장</h1><a class="btn" href="#stops">${T('stops.back')}</a></div>`; await loadGeo(); return `<div class="wrap"><a class="btn plain" href="#stops">${icon('chevron-left', 20)}${T('stops.back')}</a><div class="card big-stop">${stopCard(c, true)}</div><div class="row">${n > 1 ? `<a class="btn soft" href="#stop-${n - 1}">${icon('chevron-left', 20)}${n - 1}번 정류장</a>` : ''}${n < C.stops.central.length ? `<a class="btn soft" href="#stop-${n + 1}">${n + 1}번 정류장${icon('chevron-right', 20)}</a>` : ''}</div></div>`; } };
