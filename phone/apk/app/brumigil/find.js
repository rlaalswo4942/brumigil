// 정류장 찾기: 글자를 치면 아래에 뜨는 목록, 내 주변 정류장
const CHO = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';
const choOf = s => [...s].map(c => { const k = c.charCodeAt(0) - 44032; return k >= 0 && k < 11172 ? CHO[Math.floor(k / 588)] : c; }).join('');
let findIdx = null;
const FIND_PLACES = ['한옥마을', '전북대병원', '덕진공원', '전주역', '전북대학교', '전주시청'];
function placeHits(q) { // 앞에서부터 맞는 이름 → 가운데가 맞는 이름 → 첫소리(ㅈㅂㄷ). 버스가 많이 서는 곳 먼저
  if (!D) return [];
  if (!findIdx) { placeByStop(''); findIdx = [...FIND_PLACES.filter(n => !stopNames[n]).map(n => [n, 99]), ...Object.entries(stopNames).filter(([n]) => n.length > 1).map(([n, ids]) => [n, new Set(ids.flatMap(id => routesAt[id].map(x => x.r.no))).size])].map(([n, k]) => ({ n, k, t: n.replace(/\s/g, ''), c: choOf(n.replace(/\s/g, '')) })); }
  const t = q.replace(/\s/g, ''), cho = /^[ㄱ-ㅎ]+$/.test(t), at = x => (cho ? x.c : x.t).indexOf(t);
  return findIdx.filter(x => at(x) >= 0).sort((a, b) => !!at(a) - !!at(b) || b.k - a.k || a.n.length - b.n.length).slice(0, 5).map(x => x.n);
}
const favName = n => shortNear(stopBy(n).near).split(' · ')[0];
const isFind = e => e?.matches?.('[data-act=tripin]');
let findEl = null; // 지금 고르고 있는 칸
const findBuses = p => p.city != null ? cityNos(p.city) : [...new Set(p.ids.flatMap(id => (routesAt[id] || []).map(x => x.r.no)))];
// 한 줄: 아이콘 · 이름과 서는 버스 · 거리
function findRow(name, k, q, from) {
  const p = placeOf(name); if (!p) return '';
  const i = q ? name.indexOf(q) : -1, t = i < 0 ? esc(name) : `${esc(name.slice(0, i))}<mark>${esc(q)}</mark>${esc(name.slice(i + q.length))}`, b = findBuses(p), m = from && farM(from.lat, from.lng, p.lat, p.lng);
  return `<li role="option" data-v="${esc(name)}"><i class="ac-i ${k}">${ico({ star: 'star', old: 'clock' }[k] || 'bus-stop', 's')}</i><span class="ac-t"><b>${t}</b>${b.length ? `<span class="ac-b">${b.slice(0, 3).map(n => `<em>${esc(n)}</em>`).join('')}${b.length > 3 ? `<small>외 ${b.length - 3}개</small>` : ''}</span>` : ''}</span>${m > 30 ? `<small class="ac-d">${mText(m)}</small>` : ''}</li>`;
}
// 지도에서는 검색칸 아래를 가득 채우고, 길 살펴보기에서는 칸 바로 아래에 붙어요
function findShow(el) {
  if (!D) return; const map = el.closest('.mapp'), to = el.dataset.k === 'to', v = el.value.trim(), q = v === '내 정류장' ? '' : v; findHide(); findEl = el;
  const from = to ? (T.none ? null : placeOf(T.from || '내 정류장')) : favOwn() ? myPlace() : null, rows = (l, k) => [...new Set(l)].map(n => findRow(n, k, q, from)).join('');
  const head = (t, on) => `<p class="ac-h"><b>${t}</b>${on && from ? `<small>${esc(from.name)}에서</small>` : ''}</p>`;
  let html = '';
  if (q) html = rows(placeHits(q), 'stop') + cityHits(q, 30).filter(x => !stopNames[cityShort(x.id)]).slice(0, 5).map(x => `<li role="option" data-v="${esc(x.name)}" data-city="${x.id}"><i class="ac-i stop">${ico('bus-stop', 's')}</i><span class="ac-t"><b>${esc(cityName(x.id))}</b><span class="ac-b">${cityNos(x.id).slice(0, 3).map(n => `<em>${esc(n)}</em>`).join('')}</span></span></li>`).join('') || (q.length > 1 ? '<div class="ac-n"><img src="brumi-front.webp" alt=""><b>맞는 정류장이 없어요</b><small>이름을 짧게 적어 보세요</small></div>' : '');
  else {
    const old = (Array.isArray(S.recent) ? S.recent : []).filter(n => typeof n === 'string').slice(0, 3), favs = [...S.cities.filter(c => c !== cityMine()).map(c => nameParts(c.n)[0]), ...(S.own ? S.favs.filter(n => n !== S.stop || cityMine()).map(favName) : [])].slice(0, 2), quick = QUICK.filter(n => !old.includes(n) && !favs.includes(n) && n !== from?.name).slice(0, old.length ? 2 : 4);
    html = `<div class="ac-g"><button type="button" role="option" data-near="1">${ico('current-location')}<b>${to ? '내 주변에서 출발' : '내 주변 정류장'}</b></button>${to ? '' : `<button type="button" role="option" data-v="내 정류장">${ico('star')}<b>내 정류장</b></button>`}</div>`
      + (old.length ? head('최근에 찾은 곳', to) + rows(old, 'old') : '') + (favs.length ? head('별표한 정류장') + rows(favs, 'star') : '') + head('바로 고르기', to && !old.length) + rows(quick, 'stop');
  }
  if (html) (map || el.closest('.ft')).insertAdjacentHTML('beforeend', `<ul class="acl${map ? ' full' : ''}" role="listbox" aria-label="정류장 목록"${map ? ` style="padding-top:${map.querySelector('.msearch').offsetHeight + 24 * unit()}px"` : ''}>${html}${map ? '<li class="ac-x"><button type="button" data-act="acx">닫기</button></li>' : ''}</ul>`);
  el.setAttribute('aria-expanded', !!html);
}
const findHide = () => { document.querySelectorAll('.acl').forEach(e => e.remove()); document.querySelectorAll('[data-act=tripin][aria-expanded=true]').forEach(e => e.setAttribute('aria-expanded', false)); };
function findPick(el, name) {
  const from = el.dataset.k === 'from', map = !!el.closest('.msearch'); T[el.dataset.k] = from && name === '내 정류장' ? '' : name; if (from) T.none = 0; el.value = name; T.res = null; T.err = ''; findHide();
  if (T.to.trim() && map) { el.blur(); if (!T.busy) runTrip(); return; }
  if (from) { if (map) { T.pick = 1; render(true); } $(map ? '#mq' : '#tt')?.focus(); } else el.blur();
}
document.addEventListener('focusin', e => { if (isFind(e.target)) findShow(e.target); });
document.addEventListener('input', e => { if (isFind(e.target)) findShow(e.target); });
document.addEventListener('focusout', e => { if (isFind(e.target)) setTimeout(() => { if (isFind(document.activeElement)) return; findHide(); if (T.none && T.old) { T.old = T.pick = 0; MV = null; render(true); } }, 120); });
document.addEventListener('mousedown', e => { if (e.target.closest('.acl')) e.preventDefault(); }); // 목록을 누르는 동안 입력칸을 놓지 않게
document.addEventListener('click', e => {
  const li = e.target.closest('.acl [role=option]'), t = e.target.closest('[data-act=nearmap],[data-act=nearfrom],[data-act=nearoff]');
  if (li?.dataset.near && findEl) { findHide(); document.activeElement?.blur(); return goNear(); }
  if (li?.dataset.city) { const n = cityShort(+li.dataset.city); cityLast[n] = +li.dataset.city; return findPick(findEl, n); }
  if (li?.dataset.v) return findPick(findEl, li.dataset.v);
  if (e.target.closest('[data-act=acx]')) { findHide(); return document.activeElement?.blur(); }
  if (t?.dataset.act === 'nearmap') goNear();
  if (t?.dataset.act === 'nearoff') { NEAR = null; MV = null; render(true); }
  if (t?.dataset.act === 'nearfrom') nearFrom(t.dataset.n);
});
document.addEventListener('keydown', e => {
  if (e.target.closest?.('g[data-act=nearfrom]') && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); return nearFrom(e.target.closest('g').dataset.n); }
  if (!isFind(e.target) || e.isComposing) return; const l = [...document.querySelectorAll('.acl [role=option]')], i = l.findIndex(x => x.classList.contains('on'));
  if (e.key === 'Escape') return findHide();
  if (e.key === 'Enter' && i >= 0) { e.preventDefault(); return l[i].click(); }
  if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && l.length) { e.preventDefault(); l[i]?.classList.remove('on'); l[(i + (e.key === 'ArrowDown' ? 1 : l.length - (i < 0 ? 0 : 1))) % l.length].classList.add('on'); }
});

// ---------- 내 주변 정류장: 위치는 누를 때만 확인하고 기기 안에서만 써요 ----------
let nearLook = false;
function nearStops(lat, lng) {
  if (CITY) return cityNear(lat, lng);
  placeByStop('');
  return Object.entries(stopNames).map(([n, ids]) => ids.reduce((b, id) => { const p = D.stops[id], m = farM(lat, lng, p[1], p[2]); return !b || m < b.m ? { n, m, lat: p[1], lng: p[2] } : b; }, null)).sort((a, b) => a.m - b.m).slice(0, 5);
}
function goNear() {
  if (nearLook || !D) return;
  if (!navigator.geolocation) return toast('이 기기에서는 위치를 쓸 수 없어요. 이름으로 찾아 주세요');
  nearLook = true; toast('내 위치를 찾고 있어요');
  const city = cityWait(6000);
  navigator.geolocation.getCurrentPosition(async p => { await city; nearLook = false; nearAt(p.coords); }, e => { nearLook = false; toast(e.code === 1 ? '위치 권한이 꺼져 있어요. 브라우저 설정에서 켜거나 이름으로 찾아 주세요' : '위치를 못 찾았어요. 잠시 뒤 다시 하거나 이름으로 찾아 주세요'); }, { enableHighAccuracy: true, timeout: 10000, maximumAge: 10000 });
}
function nearAt({ latitude: lat, longitude: lng, accuracy }) {
    const list = nearStops(lat, lng);
    if (list[0].m > NEAR_MAX) return toast(`가까운 정류장이 없어요. ${list[0].n}까지 약 ${mText(list[0].m)}예요`);
    if (accuracy > 500) return toast('위치가 정확하지 않아요. 밖에서 다시 하거나 이름으로 찾아 주세요');
    document.querySelector('.toast')?.remove(); NEAR = { lat, lng, list: list.filter(x => x.m <= NEAR_MAX) }; T = { ...T, res: null, err: '' }; mapMode = 'now'; MV = null; sheetUp = sheetLow = false;
    if (location.hash === '#map') render(true); else location.hash = '#map';
}
// 한 곳: 지도 번호 · 이름과 거리 · 곧 오는 버스 두 대(시간표 추정)
function nearRow(x, i) {
  const now = nowMin(), seen = new Set(), ids = stopNames?.[x.n] || [], next = x.i != null ? BrumiGo.board(CITY, x.i, new Date()).filter(b => b.at != null).slice(0, 2).map(b => ({ r: b, m: b.at })) : ids.flatMap(passes).filter(p => p.m >= now).sort((a, b) => a.m - b.m).filter(p => !seen.has(p.r.no) && seen.add(p.r.no)).slice(0, 2);
  const bus = next.length ? next.map(p => { const m = Math.round(p.m - now); return `<span><em>${esc(p.r.no)}</em>${m < 1 ? '곧 도착' : m < 60 ? m + '분' : hm(p.m)}</span>`; }).join('') : findBuses({ ids }).slice(0, 3).map(n => `<span><em>${esc(n)}</em></span>`).join('');
  return `<button type="button" class="nrw${i ? '' : ' one'}" data-act="${x.i == null ? 'nearfrom' : 'cityopen'}" data-n="${esc(x.n)}" data-i="${x.i ?? ''}"><i>${i + 1}</i><span class="nrw-t"><b>${esc(x.n)}</b><span class="nrw-b">${bus}</span></span><small>${mText(x.m)}</small></button>`;
}
function nearParts() {
  const l = NEAR.list.map(nearRow);
  return [`<div class="row nrw-h"><p class="grow"><b>어디에서 탈까요?</b>${est('time')}</p><button class="ref" data-act="nearoff" aria-label="닫기">${ico('x', 's')}</button></div><div class="nrw-l">${l.slice(0, 2).join('')}</div>`, `<div class="nrw-l">${l.slice(2).join('')}</div>`];
}
// 주변 정류장을 누르면 출발지로 넣고, 가는 곳을 바로 적게 해요
function nearFrom(n) { NEAR = null; MV = null; T = { ...T, from: n, none: 0, pick: 1, res: null, err: '' }; if (T.to.trim()) return runTrip(); render(true); $('#mq')?.focus(); }
