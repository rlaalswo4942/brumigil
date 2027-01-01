import { T, I, $, $$, esc, icon, on, dialog, toast, short, unit } from '../lib/ui.js';
import { C, D, S, saveMe, loadGeo, setEdit } from '../lib/store.js';
import { stopName, stopArea, build, road, spot, stopSpot, dist, nowStep, level } from '../lib/road.js';
import { stopCard } from '../lib/stopcard.js';
import { editing } from '../lib/editor.js';
import { CITY, G, loadCity, cityName, cityBuses } from '../lib/city.js';
let tab = 'work', pick = null, map, layers = {}, me, lib, open = null, shown = {}, spotAt = null; // spotAt: 지도를 열면 보여 줄 전체 정류장 하나
const leaflet = () => lib ??= new Promise((ok, no) => { const u = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet', c = document.createElement('link'), s = document.createElement('script'); c.rel = 'stylesheet'; c.href = u + '.css'; c.integrity = 'sha256-p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY='; c.crossOrigin = ''; s.src = u + '.js'; s.integrity = 'sha256-20nQCchB9co0qIjJZRGuk2/Z9VM+kNiyxNV1lvTlZBo='; s.crossOrigin = ''; const fail = () => { lib = null; no(new Error('지도 도구를 못 받음')); }; s.onload = () => ok(window.L); s.onerror = fail; setTimeout(fail, 5000); document.head.append(c, s); });
const flat = s => s.replace(/\s/g, '');

const panel = () => tab === 'work' ? `<p><b class="mid">${T('work.openTitle')}</b></p><p>${T('work.nowLabel')} <b>${T(`work.steps.${nowStep()}.title`)}</b></p>${C.work.jam.map((_, i) => `<button class="tile work" data-act="go-jam" data-n="${i}">${I(`work.jam.${i}.icon`)}<b>${T(`work.jam.${i}.name`)}</b></button>`).join('')}<p class="dim">${T('work.jamNote')}</p><a class="btn soft" href="#work">${T('home.roadBtn')}</a>`
  : C.stops.central.map((c, i) => `<button class="tile ${S.stop === c.n ? 'my' : ''}" data-act="go-stop" data-n="${+c.n}"><i class="no">${+c.n}</i><span><b>${esc(stopName(c))}</b><small>${esc(stopArea(c))}</small></span></button>`).join('') + `<p class="dim">${T('map.note')}</p>`;
export function find(q) { q = flat(q); if (q.length < 2) return ''; const out = [], add = (t, sub, n) => { if (out.length < 12 && !out.some(o => o[0] === t && o[2] === n)) out.push([t, sub, n]); };
  C.stops.central.filter(c => flat(c.near).includes(q)).forEach(c => add(c.near, '새 정류장', c.n)); D.docs?.forEach(m => { if (m.central && flat(m.name).includes(q)) add(m.name, m.type === 'stop' ? '지금 정류장' : '가까운 장소', m.central); });
  const city = CITY ? G().seek(CITY, q, 6).map(x => `<button class="tile" data-act="go-city" data-n="${x.id}">${icon('bus-stop')}<span><b>${esc(cityName(x.id))}</b><small>${esc([...new Set(cityBuses(x.id).map(b => b.no))].slice(0, 5).join(' · '))}번</small></span></button>`).join('') : '';
  return out.length || city ? out.map(([t, s, n]) => `<button class="tile" data-act="go-stop" data-n="${+n}"><i class="no">${+n}</i><span><b>${esc(t)}</b><small>${s} · 2월부터 ${+n}번</small></span></button>`).join('') + city : `<p class="dim">찾는 곳이 없어요. 브루미에게 물어보세요.</p>`; }

export default {
  html: () => `<h1 class="sr">${esc(C.site.name)} 지도</h1><div id="sr-live" class="sr" aria-live="polite"></div><div class="mapwrap ${S.side ? '' : 'fold'}"><aside class="side" aria-label="공사와 정류장"><div class="shead"><div class="tabs" role="group" aria-label="보고 싶은 것">${Object.keys(C.map.tabs).map(k => `<button data-act="tab" data-k="${k}" aria-pressed="${k === tab}">${T('map.tabs.' + k)}</button>`).join('')}</div><button class="btn plain foldb" data-act="fold" aria-expanded="${S.side}" aria-label="옆 칸 ${esc(S.side ? C.map.fold : C.map.unfold)}">${icon(S.side ? 'layout-sidebar-left-collapse' : 'layout-sidebar-left-expand')}</button></div><label class="find">${icon('search')}<input id="mfind" type="search" placeholder="${esc(C.map.search)}" aria-label="${esc(C.map.search)}"></label><div class="panel" tabindex="0" aria-label="목록">${panel()}</div></aside>
    <div class="mapbox ${['cross', 'plan'].filter(k => shown[k]).map(k => 'on-' + k).join(' ')}"><div id="map" aria-label="기린대로 지도"></div><div class="lays">${C.map.layers.map((l, i) => `<button class="chip" data-act="layer" data-k="${esc(l.id)}" aria-pressed="${shown[l.id] ?? l.on}">${I(`map.layers.${i}.icon`, 20)}${T(`map.layers.${i}.text`)}</button>`).join('')}<button class="chip" data-act="me">${icon('current-location', 20)}${T('map.meText')}</button></div><div class="mcard" hidden></div>
    <div class="mfoot"><ul class="leg">${C.work.levels.map((l, i) => `<li><i class="lv-${esc(l.key)}"></i>${T(`work.levels.${i}.text`)}</li>`).join('')}<li><i class="jm"></i>${T('work.jamText')}</li><li class="lg-cross"><i class="zb"></i>${T('map.legend.cross')}</li><li class="lg-cross"><i class="zb no-sig"></i>${T('map.legend.crossNo')}</li><li class="lg-plan"><i class="pl"></i>${T('map.legend.plan')}</li></ul><div class="secbar">${C.work.sections.map((s, i) => `<button class="lv-${esc(level(s.pct).key)}" data-act="go-sec" data-n="${i}"><span>${T(`work.sections.${i}.name`)}</span><b>${T(`work.sections.${i}.pct`)}%</b><i class="bar"><i style="width:${+s.pct}%"></i></i></button>`).join('')}</div></div></div></div>`,
  mount(el) {
    pick = null; let dead = false; const box = $('#mfind', el); box.onfocus = loadCity; box.oninput = async e => { await loadCity(); if (dead) return; $('.panel', el).innerHTML = find(e.target.value) || panel(); };
    (async () => { await loadGeo(); build(); let L; try { L = await leaflet(); } catch (e) { console.warn(e.message); if (!dead) strip(el); return; } if (!dead) { draw(L, el); if (open) card(el, open); } await loadCity(); if (!dead) { cityDots(L); if (spotAt != null) cityOpen(spotAt); spotAt = null; } })().catch(e => { console.error('지도를 못 그림: ' + e.message); if (!dead) $('#map', el).innerHTML = `<p class="note">${T('map.offline')}</p>`; });
    return () => { dead = true; map?.remove(); map = null; layers = {}; };
  },
};

// 작은 지도: 첫 화면과 제보 화면에서 써요. 번호를 누르면 f(번호)를 불러요
export function mini(el, f) {
  let dead = false; pick = f; open = null; const see = new ResizeObserver(() => map?.invalidateSize({ pan: false })); // 옆 칸이 길어져 지도가 커져도 빈 곳이 안 생기게
  (async () => { await loadGeo(); build(); let L; try { L = await leaflet(); } catch (e) { console.warn(e.message); if (!dead) $('.mapbox', el).hidden = true; return; } if (!dead) { draw(L, el); see.observe($('#map', el)); } })().catch(e => { console.error('작은 지도를 못 그림: ' + e.message); if (!dead) $('.mapbox', el).hidden = true; });
  return () => { dead = true; see.disconnect(); pick = null; map?.remove(); map = null; layers = {}; };
}
// 고른 정류장으로 다가가고, 다시 길 전체로 물러나요
let fitAll; const still = matchMedia('(prefers-reduced-motion: reduce)');
export function zoomTo(n) { const c = C.stops.central.find(x => x.n === n); if (!map || !c) return false; map.setView(stopSpot(c), Math.max(map.getZoom(), 16 + zoomUp()), { animate: !still.matches }); return true; }
export const zoomAll = () => fitAll?.();
// 제보 화면: 내 위치를 따라가요. 움직일 때마다 f(가까운 정류장, 거리 m, 오차 m)을 불러요. 잠깐 끊기면 lost()를 불러요. 돌려준 함수를 부르면 멈추고 점도 지워요
export function follow(f, bad, lost) {
  let id, got = false, dead = false; const stop = () => { dead = true; navigator.geolocation?.clearWatch(id); me = null; layers.me?.remove(); };
  const fail = code => { if (dead) return; stop(); bad(code); };
  loadGeo().then(() => { build(); if (dead) return; if (!navigator.geolocation) return fail(2);
    id = navigator.geolocation.watchPosition(p => { if (dead) return; got = true; me = [p.coords.latitude, p.coords.longitude]; if (map) dot(); const [m, c] = C.stops.central.map(c => [dist(me, stopSpot(c)), c]).sort((a, z) => a[0] - z[0])[0]; f(c, m, p.coords.accuracy); },
      e => { if (e.code === 1 || !got) fail(e.code); else if (!dead) lost(); }, { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }); }).catch(e => { console.error('내 위치를 못 씀: ' + e.message); fail(2); });
  return stop;
}
// 내 위치 점과 정류장이 함께 보이게 해요
export function zoomMe(n) { const c = C.stops.central.find(x => x.n === n); if (!map || !me || !c) return false; map.fitBounds(window.L.latLngBounds([me, stopSpot(c)]), { padding: [45 * unit(), 45 * unit()], maxZoom: 16 + zoomUp(), animate: !still.matches }); return true; }
let ring; export function mark(n) { const c = C.stops.central.find(x => x.n === n); if (!map || !c) return; ring?.remove(); ring = window.L.circleMarker(stopSpot(c), { radius: 15 * unit(), color: C.site.theme.me, weight: 4 * unit(), fill: false, interactive: false }).addTo(map); }

// 화면이 u배 크면 지도도 u배 크게 보여 줘요. 그래야 어느 화면에서나 같은 범위가 보여요
const zoomUp = () => Math.log2(unit());
// 공사 표지끼리 겹치지 않게: 길의 오른쪽 위와 왼쪽 아래에서 빈 곳에 놓아요. 다 차면 가까이 볼 때까지 숨겨요 (빨간 길은 그대로 보여요)
const SIDES = [[10, -46], [-48, 8], [32, -24], [-72, -14], [58, -46]];
function conesApart() { const u = unit(), kept = []; layers.work?.eachLayer(m => { const e = m.getElement?.(); if (!e?.querySelector('.cone')) return; const p = map.latLngToLayerPoint(m.getLatLng()), at = SIDES.map(([a, b]) => [p.x + a * u, p.y + b * u]), k = at.findIndex(([a, b]) => kept.every(q => Math.abs(q[0] - a) >= 46 * u || Math.abs(q[1] - b) >= 46 * u)); e.style.display = k < 0 ? 'none' : ''; if (k < 0) return; kept.push(at[k]); e.style.marginLeft = SIDES[k][0] * u + 'px'; e.style.marginTop = SIDES[k][1] * u + 'px'; }); }
function draw(L, el, keep) {
  const u = unit(), css = k => C.site.theme[k]; map = L.map($('#map', el), { zoomSnap: 0, zoomControl: false, scrollWheelZoom: !pick, dragging: !pick || innerWidth > 860, tap: !pick || innerWidth > 860, attributionControl: false }).setView(C.map.center, C.map.zoom); L.control.attribution({ position: 'bottomleft', prefix: '' }).addTo(map); L.control.zoom({ position: 'topright', zoomInTitle: '크게', zoomOutTitle: '작게' }).addTo(map);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, className: 'tiles', attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>' }).addTo(map);
  const all = road(); L.polyline(all, { color: '#fff', weight: 13 * u, opacity: .9, interactive: false }).addTo(map); L.polyline(all, { color: css('sub'), weight: 7 * u, opacity: .5, interactive: false }).addTo(map); C.work.sections.forEach(s => L.polyline(road(s.from, s.to), { color: css('lv-' + level(s.pct).key), weight: 7 * u, interactive: false }).addTo(map));
  const pin = (cls, html, s, anchor) => L.divIcon({ className: '', html: `<span class="pin ${cls}">${html}</span>`, iconSize: [s * u, s * u], ...(anchor && { iconAnchor: anchor.map(x => x * u) }) });
  layers.work = L.layerGroup(C.work.jam.flatMap((j, i) => [L.polyline(road(j.from, j.to), { color: css('jam'), weight: 11 * u, interactive: false }), ...(pick ? [] : [L.marker(spot((j.from + j.to) / 2), { icon: pin('cone', icon(j.icon, 20), 38, [-10, 46]), title: j.name + ' 공사 중', alt: j.name + ' 공사 중' }).bindPopup(`<b>${esc(j.name)}</b><br>공사로 길이 막혀요 (위치 추정)`)])]));
  layers.central = L.layerGroup(C.stops.central.map((c, i) => { const mine = c.n === S.stop, m = L.marker(stopSpot(c), { icon: pin(mine ? 'stop my' : 'stop', +c.n, mine ? 42 : 32), zIndexOffset: mine ? 900 : 500, title: `${c.n}번 ${c.near}`, alt: `${c.n}번 ${c.near}`, draggable: editing() && !pick }); m.on('click', () => pick ? pick(c.n) : card(el, c.n)); m.on('dragend', () => { const p = m.getLatLng(); setEdit(`stops.central.${i}.pos`, [+p.lat.toFixed(6), +p.lng.toFixed(6)]); toast(`${c.n}번 자리를 옮겼어요`); }); return m; }));
  layers.city = null; cityDots(L); layers.now = L.layerGroup(D.axis.map(a => L.circleMarker([a[1], a[2]], { radius: 7 * u, color: '#fff', weight: 2 * u, fillColor: css('sub'), fillOpacity: 1 }).bindTooltip(`${esc(a[3])} (지금 길가 정류장)`)));
  layers.cross = L.layerGroup(); layers.plan = L.layerGroup(D.plans.flatMap(p => p.lines.map(l => { const o = []; for (let i = 0; i < l.length; i += 2) o.push([l[i], l[i + 1]]); return L.polyline(o, { color: css('me'), weight: 5 * u, dashArray: `${2 * u} ${10 * u}`, opacity: .85 }).bindTooltip(`${esc(p.name)} (계획)`, { sticky: true }); })));
  (pick ? C.map.layers.filter(l => l.id === 'work' || l.id === 'central') : C.map.layers).forEach(l => { if (pick || (shown[l.id] ?? l.on)) layers[l.id]?.addTo(map); }); if (me) dot(); const far = () => { const z = map.getZoom() - zoomUp(), k = map.getContainer().classList; k.toggle('far', z < 14); k.toggle('dots', z < 13); crossings(L, z); citySize(z); conesApart(); if (pick && innerWidth <= 860) { const big = map.getZoom() > baseZ + .3; if (big) { map.dragging.enable(); map.tap?.enable?.(); } else { map.dragging.disable(); map.tap?.disable?.(); } } }; map.on('zoomend', far); map.on('layeradd', e => { if (e.layer === layers.work) conesApart(); }); let touched = false; let baseZ = -Infinity; const pad = pick ? [[22, 22], [22, 22]] : [[30, 75], [30, 165]], home = () => { map.fitBounds(L.latLngBounds(all.flat()), { paddingTopLeft: pad[0].map(x => x * u), paddingBottomRight: pad[1].map(x => x * u), animate: false }); baseZ = map.getZoom(); }; fitAll = () => { home(); touched = false; }; home(); if (keep) map.setView(keep.at, keep.zoom + zoomUp(), { animate: false }); map.on('zoomstart movestart', () => { touched = true; }); touched = !!keep; far();
  // 화면 크기가 바뀌면 표시와 길 굵기도 새 비율로 다시 그려요. 보던 자리는 그대로 둬요
  const now = map; let t; map.on('resize', () => { clearTimeout(t); t = setTimeout(() => { if (map !== now) return; if (Math.abs(unit() / u - 1) > .01) { const k = touched || open ? { at: map.getCenter(), zoom: map.getZoom() - Math.log2(u) } : null; map.remove(); draw(L, el, k); } else if (!touched && !open) { home(); touched = false; } }, 150); });
}
// 전주시 전체 정류장: 작은 회색 점. 문제가 있는 기린대로(공사, 막힘, 새 정류장 번호)는 지금처럼 크게 보여 줘요
let dotR; const dotSize = z => z < 13 ? 2 : z < 14.5 ? 3 : z < 16 ? 5.5 : 8;
function cityDots(L) {
  if (!map || !CITY || pick || layers.city) return; const leg = $('.leg'); if (leg && !$('.lg-city', leg)) leg.insertAdjacentHTML('beforeend', `<li class="lg-city"><i class="cd"></i>${T('map.legend.city')}</li>`);
  const u = unit(), pane = map.getPane('city') || map.createPane('city'); pane.style.zIndex = 390; dotR = dotSize(map.getZoom() - zoomUp());
  const r = L.canvas({ pane: 'city', tolerance: 6 * u }), axis = D.axis;
  layers.city = L.layerGroup(CITY.stops.flatMap((s, i) => axis.some(a => dist([s[1], s[2]], [a[1], a[2]]) < 15) ? [] : [L.circleMarker([s[1], s[2]], { renderer: r, radius: dotR * u, color: '#fff', weight: dotR > 3 ? 2 * u : 0, fillColor: '#4e5968', fillOpacity: dotR > 3 ? 1 : .75 }).on('click', () => cityOpen(i))]));
  if (shown.city ?? C.map.layers.find(l => l.id === 'city')?.on) layers.city.addTo(map);
}
function citySize(z) { const n = dotSize(z), u = unit(); if (!layers.city || n === dotR) return; dotR = n; layers.city.eachLayer(m => m.setRadius(n * u).setStyle({ weight: n > 3 ? 2 * u : 0, fillOpacity: n > 3 ? 1 : .75 })); }
function cityOpen(i) {
  if (!map) return; const s = CITY.stops[i], l = cityBuses(i), soon = l.filter(b => b.left != null).slice(0, 5), box = $('.mcard'); if (box) box.hidden = true; open = null;
  map.setView([s[1], s[2]], Math.max(map.getZoom(), 16 + zoomUp()), { animate: false }); map.panBy([innerWidth > 860 ? 0 : 22 * unit(), -60 * unit()], { animate: false });
  window.L.popup({ className: 'cpop', maxWidth: (innerWidth > 860 ? 300 : 235) * unit(), offset: [0, -4 * unit()] }).setLatLng([s[1], s[2]]).setContent(`<h3>${esc(cityName(i))}</h3>${soon.length ? `<ul>${soon.map(b => `<li><b>${esc(b.no)}</b><span>${esc(b.to)} 방향</span><em>${b.left < 1 ? '곧 와요' : b.left < 60 ? b.left + '분 뒤' : G().clock(b.at)}</em></li>`).join('')}</ul><p>${T('map.cityNote')}</p>` : `<p>${T(l.length ? 'map.cityEnd' : 'map.cityOff')}</p>`}`).openOn(map);
}
// 횡단보도: 멀리서는 가까운 것끼리 묶어 개수로, 가까이 가면 하나씩 횡단보도 모양으로 보여 줘요
let step;
function crossings(L, z) {
  const s = z >= 15.5 ? 0 : z >= 14 ? 400 : 1200; if (!layers.cross || (s === step && layers.cross.getLayers().length)) return; step = s; layers.cross.clearLayers(); const u = unit(), all = [...D.crosswalks].sort((a, b) => a.axis - b.axis), one = (at, html, w, h, tip) => L.marker(at, { icon: L.divIcon({ className: '', html, iconSize: [w * u, h * u] }), title: tip, alt: tip }).bindTooltip(tip).addTo(layers.cross);
  if (!s) return all.forEach(c => one([c.lat, c.lng], `<span class="zb ${c.signal ? '' : 'no-sig'}"></span>`, 30, 22, `횡단보도 · 신호등 ${c.signal ? '있음' : '없음'}${c.low ? ' · 턱 낮춤' : ''}`));
  const gs = {}; for (const c of all) (gs[Math.floor(c.axis / s)] ??= []).push(c);
  for (const g of Object.values(gs)) { const m = k => g.reduce((t, c) => t + c[k], 0) / g.length; one([m('lat'), m('lng')], `<span class="zg">${icon('walk', 16)}${g.length}</span>`, 58, 30, `횡단보도 ${g.length}개 (2021년 자료, 옆길 포함). 크게 보면 하나씩 보여요`).on('click', e => map.setView(e.latlng, (s === 400 ? 16 : 14.3) + zoomUp())); }
}
// 지도를 못 받았을 때: 곧은 노선 그림
function strip(el) { $('#map', el).innerHTML = `<div class="strip"><p>${T('map.offline')}</p><ol>${C.stops.central.map(c => `<li><button class="tile ${C.work.jam.some(j => c.axis >= j.from && c.axis <= j.to) ? 'work' : ''}" data-act="go-stop" data-n="${+c.n}"><i class="no">${+c.n}</i><b>${esc(c.near)}</b></button></li>`).join('')}</ol></div>`; }
function card(el, n) { const c = C.stops.central.find(x => x.n === n); if (!c) return; open = n; const k = $('.mcard', el); k.innerHTML = `<button class="x" data-act="card-off" aria-label="닫기">${icon('x')}</button>${stopCard(c)}`; k.hidden = false; k.scrollTop = 0; map?.setView(stopSpot(c), Math.max(map.getZoom(), 16 + zoomUp()), { animate: false }); if (map && innerWidth > 860) map.panBy([-190 * unit(), 0], { animate: false }); else map?.panBy([0, 130 * unit()], { animate: false }); }
const box = b => b.closest('.blk');
function dot() { layers.me?.remove(); layers.me = window.L.marker(me, { icon: window.L.divIcon({ className: '', html: '<span class="pin me"></span>', iconSize: [24 * unit(), 24 * unit()] }), title: '내 위치', alt: '내 위치', zIndexOffset: 1000, interactive: false }).addTo(map); }
on('tab', b => { tab = b.dataset.k; const e = box(b); $$('.tabs button', e).forEach(x => x.setAttribute('aria-pressed', x === b)); $('#mfind', e).value = ''; $('.panel', e).innerHTML = panel(); $('.panel', e).scrollTop = 0; if (!S.side) toggle(e); });
const toggle = e => { S.side = !S.side; saveMe(); $('.mapwrap', e).classList.toggle('fold', !S.side); const b = $('.foldb', e); b.setAttribute('aria-expanded', S.side); b.setAttribute('aria-label', '옆 칸 ' + C.map[S.side ? 'fold' : 'unfold']); b.innerHTML = icon(S.side ? 'layout-sidebar-left-collapse' : 'layout-sidebar-left-expand'); setTimeout(() => map?.invalidateSize(), 260); };
on('fold', b => toggle(box(b))); on('card-off', b => { open = null; b.closest('.mcard').hidden = true; });
on('layer', b => { const k = b.dataset.k, v = b.getAttribute('aria-pressed') !== 'true'; shown[k] = v; b.setAttribute('aria-pressed', v); b.closest('.mapbox').classList.toggle('on-' + k, v); if (map && layers[k]) v ? layers[k].addTo(map) : layers[k].remove(); });
on('go-city', b => { const i = +b.dataset.n; if (pick) { spotAt = i; location.hash = 'map'; return; } cityOpen(i); if (innerWidth <= 860) $('.mapbox').scrollIntoView({ behavior: 'smooth' }); });
on('go-stop', b => { if (pick) return pick(+b.dataset.n); card(box(b), +b.dataset.n); if (innerWidth <= 860) box(b).scrollIntoView({ behavior: 'smooth' }); });
const fit = (a, z) => { const p = road(a, z).flat(); if (!map || !p.length) return false; map.fitBounds(window.L.latLngBounds(p), { padding: [50 * unit(), 50 * unit()], maxZoom: 17 + zoomUp() }); if (innerWidth <= 860) $('.mapbox').scrollIntoView({ behavior: 'smooth' }); return true; };
on('go-jam', b => { const j = C.work.jam[b.dataset.n]; const ok = fit(j.from, j.to), sr = document.getElementById('sr-live'); if (sr) sr.textContent = ok ? `${j.name} 공사 구간으로 이동` : '지도를 불러오지 못해 이동하지 못했어요'; }); on('go-sec', b => { const s = C.work.sections[b.dataset.n]; fit(s.from, s.to); });
on('me', b => { const e = box(b), d = dialog(C.map.consent.title, `<ul>${C.map.consent.body.map((_, i) => `<li>${T('map.consent.body.' + i)}</li>`).join('')}</ul><div class="row"><button class="btn yes">${T('map.consent.yes')}</button><button class="btn soft" data-act="dlg-close">${T('map.consent.no')}</button></div>`);
  $('.yes', d).onclick = () => { d.close(); if (!navigator.geolocation) return toast('이 브라우저는 위치를 못 써요'); toast('위치 찾는 중'); loadCity(); navigator.geolocation.getCurrentPosition(async p => { me = [p.coords.latitude, p.coords.longitude]; const near = C.stops.central.map(c => [dist(me, stopSpot(c)), c]).sort((a, z) => a[0] - z[0])[0]; if (map) dot(); const all = near[0] > 500 && await loadCity(), c = all && G().close(all, me[0], me[1], 1)[0]; if (c && c.m < near[0] && c.m < 3000) { cityDots(window.L); cityOpen(c.id); return toast(`가장 가까운 정류장: ${cityName(c.id)} (직선 약 ${Math.round(c.m / 10) * 10}m)`); } if (near[0] > 5000) return toast('전주시 정류장에서 멀리 있어요. 이름으로 찾아 주세요'); card(e, near[1].n); toast(`가장 가까운 새 정류장은 ${near[1].n}번이에요 (직선 약 ${Math.round(near[0] / 10) * 10}m)`); }, x => toast(x.code === 1 ? '위치를 안 쓸게요. 이름으로 찾아 주세요' : '위치를 못 찾았어요. 이름으로 찾아 주세요'), { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }); }; });
on('map-cross', () => { shown.cross = true; location.hash = 'map'; }); on('map-plan', () => { shown.plan = true; location.hash = 'map'; });
