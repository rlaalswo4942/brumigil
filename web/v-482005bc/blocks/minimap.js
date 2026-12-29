import { T, $, esc, icon } from '../lib/ui.js';
import { C } from '../lib/store.js';
import { mini, find } from './mapmain.js';
import { loadCity } from '../lib/city.js';
// 첫 화면 공지 바로 아래의 작은 지도. 노선을 자세히 보는 일은 앱이 하고, 여기서는 내 정류장이 어디로 가는지만 찾아요
export default { html: () => `<div class="wrap"><div class="card mm"><div class="mm-l"><h2>${T('home.mapTitle')}</h2><p class="lead">${T('home.mapLead')}</p><label class="find">${icon('search')}<input id="mfind" type="search" placeholder="${esc(C.home.mapHint)}" aria-label="${esc(C.home.mapLead)}"></label><div class="panel" aria-live="polite"></div><div class="row"><a class="more" href="#stops">${T('home.stopsBtn')}${icon('chevron-right', 18)}</a><a class="more" href="#map">${T('home.mapBtn')}${icon('chevron-right', 18)}</a></div><div class="mm-app"><p>${T('home.appLead')}</p><a class="btn" href="../?v=app">${icon('device-mobile', 20)}${T('home.appBtn')}</a></div></div><div class="mapbox"><div id="map" aria-label="기린대로 작은 지도"></div></div></div></div>`,
  mount(el) { const box = $('#mfind', el); box.onfocus = loadCity; box.oninput = async e => { $('.panel', el).innerHTML = find(e.target.value); if (await loadCity()) $('.panel', el).innerHTML = find(box.value); }; return mini(el, n => { location.hash = 'stop-' + n; }); } };
