// 눈으로 보는 조각들: 정류장 사진, 바뀌는 점 비교, 건너는 그림, 생각하는 브루미
// 사진: 기린대로 정류장 직접 촬영 (app/photos/stops/정류장번호.jpg, 2025.12). 화면에는 960px로 줄인 .webp를 써요. 없으면 맞은편 같은 이름 정류장 사진을 써요.
const SHOTS = [];
function shotOf(id) {
  if (SHOTS.includes(id)) return { src: `../photos/stops/${id}.webp`, near: false };
  const o = SHOTS.find(x => D.stops[x]?.[0] === D.stops[id]?.[0]);
  return o ? { src: `../photos/stops/${o}.webp`, near: true } : null;
}
const sideAt = n => S.sides?.[n] ?? S.side ?? 0;
const sideOf = n => { const ids = roadside(n); return ids[sideAt(n) ? 1 : 0] || ids[0]; }; // 지금 타는 길가 정류장 (고른 방향)
const stopName = id => nameParts(D.stops[id]?.[0])[0];
const noShot = new Set(); // 못 불러온 사진. 화면을 다시 그릴 때 또 찾느라 빈칸이 보이지 않게 기억해요
const shotBox = (id, cls = '') => { const p = id && shotOf(id); return p && !noShot.has(p.src) ? `<img class="shot ${cls}" src="${p.src}" alt="${esc(stopName(id))} 정류장 사진${p.near ? ' (맞은편)' : ''}" loading="lazy">` : `<span class="shot none ${cls}"><img src="brumi-map.webp" alt=""><small>사진 준비 중</small></span>`; };
// 사진을 빼고 만든 앱·공개판에서는 깨진 그림 대신 '사진 준비 중'을 보여 줘요
addEventListener('error', e => { const i = e.target; if (i.tagName !== 'IMG' || !i.src.includes('/photos/stops/')) return; noShot.add(i.getAttribute('src')); const w = i.parentElement; if (i.matches('.shot')) { w?.querySelector('.cr')?.remove(); i.outerHTML = shotBox(null, i.className.replace('shot', '').trim()); } }, true);
const sideSeg = n => roadside(n).length < 2 ? '' : `<div class="seg seg2 mt" role="group" aria-label="가는 방향">${['한옥마을 쪽', '호남제일문 쪽'].map((t, i) => `<button data-act="side" data-n="${n}" data-v="${i}" aria-pressed="${+sideAt(n) === i}">${t}</button>`).join('')}</div>`;
// 지금 건널 수 있는 기린대로 횡단보도 가운데 가장 가까운 곳 (전북 횡단보도 자료, 2021.9 기준)
function crossNear(axis) { const c = D.crosswalks.filter(x => /기린대로/.test(x.road) && x.lanes >= 5).sort((a, b) => Math.abs(a.axis - axis) - Math.abs(b.axis - axis))[0]; return c && { m: Math.round(Math.abs(c.axis - axis) / 10) * 10, signal: c.signal }; }
const CROSS_NOTE = '없어지거나 새로 생기는 횡단보도 위치는 아직 발표 자료를 찾지 못했어요. 확인되면 여기에 표시할게요.';
const far = m => m < 20 ? '바로 앞' : `약 ${m}m`;

// 인도에서 횡단보도를 건너 길 가운데 정류장까지 (글보다 그림)
const RIDE3 = ['초록불에 횡단보도를 건너요', '길 가운데 정류장에서 기다려요', '버스 번호를 보고 타요'];
const RIDE_AT = [0, 7.5, 15.5]; // 영상에서 각 단계가 시작하는 때 (초)
const crossPic = () => `<div class="cpic"><span class="rv" data-ride="after" role="img" aria-label="브루미가 횡단보도를 건너 길 가운데 정류장에서 버스를 타는 영상"><img src="ride-after.webp" alt=""></span>${stillOnly() ? '' : `<button class="rv-b" data-act="ridestop" aria-label="영상 멈추기">${ico('player-stop', 's')}</button>`}</div>
  <p class="aig">이해를 돕는 예시 · 크기와 차로 수는 실제와 달라요</p>
  <ol class="c3">${RIDE3.map((t, i) => `<li><button data-act="rideto" data-v="${i}"><b>${i + 1}</b><span>${t}</span></button></li>`).join('')}</ol>`;

// 브루미가 버스를 타는 3D 영상 (만든 곳: design/ride-video, 앱에는 960px로 줄여 담음). 보일 때만 틀고, 느린 기기나 '동작 줄이기'에서는 그림만 보여요
const rideBlob = {}, rideT = {}, stillOnly = () => LITE || matchMedia('(prefers-reduced-motion: reduce)').matches;
const rideFile = m => rideBlob[m] ||= fetch(`ride-${m}.mp4`).then(r => r.ok ? r.blob() : Promise.reject(r.status)).then(b => URL.createObjectURL(b)).catch(() => { delete rideBlob[m]; }); // 통째로 받아 두면 아이폰에서도 나오고 단계로 바로 갈 수 있어요
const ridePan = (m, t) => m === 'after' && t < 11.2 ? 4 : 86; // 처음 안내의 정사각 화면이 브루미를 따라가는 자리 (%)
const ridePaused = new Set();
addEventListener('hashchange', () => { for (const m in rideT) delete rideT[m]; ridePaused.clear(); }); // 다른 화면에 갔다 오면 처음부터
async function rideOn(el) {
  const m = el.dataset.ride; let v = el.querySelector('video');
  if (!v) {
    if (el.dataset.wait) return; el.dataset.wait = 1; const u = await rideFile(m); delete el.dataset.wait; if (!u || !el.isConnected) return;
    v = Object.assign(document.createElement('video'), { muted: true, playsInline: true, loop: true, src: u }); el.style.setProperty('--pan', ridePan(m, 0) + '%'); v.setAttribute('aria-hidden', 'true');
    v.onloadedmetadata = () => { if (rideT[m]) v.currentTime = rideT[m]; };
    v.onplaying = () => v.classList.add('on');
    v.ontimeupdate = () => { rideT[m] = v.currentTime; el.style.setProperty('--pan', ridePan(m, v.currentTime) + '%'); const k = RIDE_AT.filter(t => v.currentTime >= t - .05).length - 1; el.closest('.cpic')?.parentNode.querySelectorAll('.c3 li').forEach((l, i) => l.classList.toggle('on', i === k)); };
    el.append(v); if (location.hash.startsWith('#hello')) rideFile('after'); // 다음 장 영상은 미리 받아 둬요
  }
  if (el.dataset.see === '1' && !ridePaused.has(m)) v.play().catch(() => {});
}
const rideSee = new IntersectionObserver(l => l.forEach(e => { e.target.dataset.see = +e.isIntersecting; if (e.isIntersecting) rideOn(e.target); else e.target.querySelector('video')?.pause(); }), { threshold: .35 });
function rideWatch(main) { rideSee.disconnect(); if (!stillOnly()) main.querySelectorAll('[data-ride]').forEach(e => rideSee.observe(e)); }
function rideBtn(box, stop) { const b = box?.querySelector('.rv-b'); if (b) { b.innerHTML = ico(stop ? 'player-play' : 'player-stop', 's'); b.setAttribute('aria-label', stop ? '영상 다시 틀기' : '영상 멈추기'); } }
document.addEventListener('click', e => {
  const t = e.target.closest('[data-act=ridestop],[data-act=rideto]'); if (!t) return;
  const box = t.closest('.card, details')?.querySelector('.cpic') || t.closest('.cpic'), el = box?.querySelector('[data-ride]'), v = el?.querySelector('video'); if (!v) return;
  const m = el.dataset.ride, stop = t.dataset.act === 'ridestop' && !v.paused;
  if (t.dataset.act === 'rideto') v.currentTime = RIDE_AT[+t.dataset.v];
  ridePaused[stop ? 'add' : 'delete'](m); if (stop) v.pause(); else v.play().catch(() => {}); rideBtn(box, stop);
});

// 지금 → 개통 뒤 비교: 같은 길을 두 장으로 똑같이 그리고 정류장 자리만 옮겨요 (서울 통일로 중앙차로 안내의 '현황/개선' 그림 방식)
const pinS = (x, y, f, t) => `<g transform="translate(${x} ${y}) scale(2.1)"><path d="M-6 12h12l-6 9z" fill="${f}"/><circle r="15" fill="${f}" stroke="#fff" stroke-width="3"/><path d="M-6-6h12v9h-12zM-6-1h12M-3.5 3v3M3.5 3v3" fill="none" stroke="${t}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></g>`;
function beforeAfter(c, id) {
  const m = id ? Math.round(Math.abs(axisOf[id] - c.axis) / 10) * 10 : 0;
  return `<div class="ba" role="group" aria-label="정류장이 바뀌는 모습">
    <figure class="a"><figcaption><small>지금</small><b>길가</b></figcaption><span class="gm"><img src="ride-now.webp" alt="지금은 길가 인도의 정류장에서 타요" loading="lazy"><svg viewBox="0 0 400 300" aria-hidden="true">${pinS(173, 172, '#FFCF4D', '#4A2C00')}</svg></span></figure>
    <span class="to">${ico('arrow-right')}</span>
    <figure class="b"><figcaption><small>개통 뒤</small><b>길 가운데 ${c.n}번</b></figcaption><span class="gm"><img src="ride-after.webp" alt="개통 뒤에는 횡단보도를 건너 길 가운데 정류장에서 타요" loading="lazy"><svg viewBox="0 0 400 300" aria-hidden="true">
      <circle cx="190" cy="274" r="13" fill="none" stroke="#4E5968" stroke-width="4" stroke-dasharray="7 5"/><path class="wk0" d="M172 274H40Q26 274 30 262L56 178Q60 168 72 168H132"/><path class="wk1" d="M172 274H40Q26 274 30 262L56 178Q60 168 72 168H132"/><path d="M130 156l19 12-19 12z" fill="#191F28" stroke="#fff" stroke-width="3"/>${pinS(216, 82, '#0A5540', '#fff')}</svg></span></figure></div>
    <p class="bam">${ico('walk', 's')}${m ? `지금보다 <b>약 ${m}m</b> 옮겨요${est('pos')}` : '거의 같은 자리에서 길 가운데로 옮겨요' + est('pos')}</p>`;
}
let chgOpen = false; // 화면을 다시 그려도 펼친 채로 둬요
document.addEventListener('toggle', e => { if (e.target.matches?.('.msd')) chgOpen = e.target.open; }, true);
function changeCard(c) {
  const id = sideOf(c.n), x = crossNear(c.axis), mv = id ? Math.round(Math.abs(axisOf[id] - c.axis) / 10) * 10 : 0;
  return `<section class="card" id="change"><h2 class="h2">내 정류장, 이렇게 바뀌어요</h2>
    ${beforeAfter(c, id)}
    <details class="msd"${chgOpen ? ' open' : ''}><summary>${ico('walk', 's')}<span>건너는 길 영상으로 보기</span>${ico('chevron-right', 's')}</summary>${crossPic()}
    ${kv([['건너는 곳', x ? `지금 가까운 횡단보도 ${far(x.m)}${x.signal ? ' · 신호등 있음' : ''}` : '확인 중'], ['횡단보도 수', '기린대로 전체 58곳 → <em>77곳</em>']])}
    <p class="cap mt">${CROSS_NOTE}</p><a class="btn g mt" href="#first">${ico('player-play', 's')}타는 법 더 보기</a></details></section>`;
}
// 생각하는 브루미: 한 자세로 천천히 갸웃거리고, 생각 풍선의 점이 차례로 커져요
const thinker = (t = '브루미가 생각 중이에요') => `<div class="thk" role="status"><span class="th3" aria-hidden="true"><i class="spr think"></i></span><b>${t}</b></div>`;

document.addEventListener('click', e => {
  const t = e.target.closest('[data-act]');
  if (t?.dataset.act === 'side') { S.sides = { ...S.sides, [t.dataset.n]: +t.dataset.v }; save(); render(true); }
});

// ---------- 버스·정류장 찾기 (정류장 화면) ----------
let finding = '';
const findBox = () => `<div class="find"><label class="msearch"><span class="sr">버스 번호나 정류장 이름으로 찾기</span>${ico('bus', 's')}<input data-act="find" value="${esc(finding)}" placeholder="버스 번호나 정류장 이름" autocomplete="off" enterkeyhint="search"></label><div id="found" aria-live="polite">${findList(finding)}</div></div>`;
const mainRoutes = () => Object.values(D.routes).filter(r => r.main);
// 같은 번호·방향의 버스들. 내 정류장에 서는 길이 따로 있으면 그쪽을 보여 줘요
const sameBus = r => Object.values(D.routes).filter(x => x.no === r.no && x.dir === r.dir);
const busFor = r => { const mine = x => x.stops.some(s => mineIds().includes(s[0])); return mine(r) ? r : sameBus(r).filter(mine).sort((a, b) => b.departures.length - a.departures.length)[0] || r; };
const mineIds = () => { const c = cityMine(); return c ? Object.keys(D.stops).filter(id => D.stops[id][0] === c.n && farM(D.stops[id][1], D.stops[id][2], c.lat, c.lng) < 60) : roadside(S.stop); };
const li2 = (act, i, t, s, k = '') => `<button class="li" ${act}><span class="ii ${k}">${i}</span><span class="grow"><b>${t}</b><small>${s}</small></span><span class="chev">${ico('chevron-right')}</span></button>`;
function findList(q) {
  q = q.trim().replace(/번$/, ''); if (!q || !D) return '';
  const near = r => r.stops.some(s => mineIds().includes(s[0]));
  const bus = /^\d/.test(q) ? mainRoutes().filter(r => r.no.startsWith(q)).map(busFor).sort((a, b) => (b.no === q) - (a.no === q) || near(b) - near(a) || a.no.localeCompare(b.no, 'ko', { numeric: true })).slice(0, 6) : [];
  if (!stopNames) placeByStop('');
  const nq = q.replace(/\s/g, ''), onG = n => stopNames[n].some(id => axisOf[id] != null), full = n => [...new Set(stopNames[n].flatMap(id => nameParts(D.stops[id][0])))].filter(Boolean).join(' · ');
  const stops = /^\d+$/.test(q) ? [] : Object.keys(stopNames).filter(n => n && full(n).replace(/\s/g, '').includes(nq)).sort((a, b) => onG(b) - onG(a) || a.length - b.length).slice(0, 6);
  const city = /^\d+$/.test(q) ? [] : cityHits(q);
  if (!bus.length && !stops.length && !city.length) return `<p class="sub card mt">"${esc(q)}"을(를) 못 찾았어요. 이름을 짧게 적어 보세요. 버스 번호는 기린대로를 지나는 것만 찾을 수 있어요.</p>`;
  return `<section class="card list mt">${bus.map(r => li2(`data-act="busopen" data-std="${r.std}"`, r.no, `${esc(r.to)} 방향`, near(r) ? '내 정류장에 서요' : '내 정류장에는 안 서요', near(r) ? '' : 'gy')).join('')}${stops.map(n => li2(`data-act="stopopen" data-name="${esc(n)}"`, ico('bus-stop'), esc(full(n)), onG(n) ? '기린대로 정류장' : '기린대로 밖 정류장', 'gy')).join('')}${cityList(city)}</section>`;
}
function busSheet(std, here) { // here: 지도에서 누른 버스가 지금 있는 곳
  const r = D.routes[std], at = r.stops.findIndex(s => mineIds().includes(s[0])), all = sameBus(r).flatMap(x => depsFor(x).map(d => ({ d, m: AG.toMin(d), from: x.from, to: x.to }))).sort((a, b) => a.m - b.m), end = x => `${x.d} ${esc(x.from)} 출발${x.to === r.to ? '' : ` (${esc(x.to)}까지)`}`, now = nowMin();
  const next = at < 0 ? [] : passes(r.stops[at][0]).filter(x => x.r.no === r.no && x.r.dir === r.dir && x.m >= now).map(x => x.m).sort((a, b) => a - b).slice(0, 3);
  const my = stopBy(S.stop).axis, near1 = at < 0 && r.stops.map(s => s[0]).filter(id => axisOf[id] != null).sort((a, b) => Math.abs(axisOf[a] - my) - Math.abs(axisOf[b] - my))[0];
  const on = r.stops.map((s, i) => [s[0], i]).filter(([id, i]) => axisOf[id] != null || i === 0 || i === r.stops.length - 1);
  sheet(`${esc(r.no)}번 · ${esc(r.to)} 방향`, `${here ? `<p class="bhere">${ico('bus', 's')}<span>지금 <b>${esc(nameOf(here.id))}</b> 근처예요 (추정)</span></p>` : ''}${next.length ? `<p class="lead1">내 정류장에 ${say(next[0])}쯤 와요</p><p class="sub">${next.length > 1 ? `그다음은 ${next.slice(1).map(say).join(', ')}` : '오늘 마지막 버스예요'} · 시간표 추정</p>` : `<p class="lead1">${at < 0 ? `내 정류장에는 서지 않아요${near1 ? `. ${esc(nameOf(near1))}에서 타세요` : ''}` : '오늘은 더 오지 않아요'}</p>`}
    ${kv([['다니는 곳', `${esc(r.from)} → ${esc(r.to)}`], ...(all.length ? [['첫차', end(all[0])], ['막차', end(all.at(-1))]] : [['첫차 · 막차', '오늘은 쉬어요']])])}
    <h3 class="h3 mt2">기린대로에서 서는 곳</h3><ol class="stopl">${on.map(([id, i]) => `<li class="${i === at ? 'here' : ''}">${esc(D.stops[id][0].replace(/\./g, ' · '))}${i === at ? '<span class="tag y">내 정류장</span>' : ''}</li>`).join('')}</ol>
    <p class="cap mt">전주시 노선정보 시간표 (공공데이터포털)</p>`);
}
function stopSheet(name) {
  const ids = (placeByStop(name), stopNames[name]), axis = ids.map(id => axisOf[id]).find(v => v != null), c = axis == null ? null : [...CENTRAL].sort((a, b) => Math.abs(a.axis - axis) - Math.abs(b.axis - axis))[0], now = nowMin(), seen = new Set();
  const next = ids.flatMap(passes).filter(x => x.m >= now).sort((a, b) => a.m - b.m).filter(x => !seen.has(x.r.no + x.r.to) && seen.add(x.r.no + x.r.to)).slice(0, 4), ph = ids.find(shotOf);
  const pick = c ? `<button class="btn p mt" data-act="pickstop" data-n="${c.n}">${isFav(c.n) ? '내 정류장이에요 · 보기' : '내 정류장에 담기'}</button>` : '';
  sheet(esc(name), `${shotBox(ph)}${kv([['가까운 곳', esc([...new Set(ids.flatMap(id => nameParts(D.stops[id][0])))].slice(0, 3).join(' · '))], c ? ['개통 뒤', `길 가운데 ${c.n}번이 가장 가까워요${est('pos')}`] : ['위치', '기린대로 밖 정류장']])}${pick}<h3 class="h3 mt2">오는 버스 <span class="tag">시간표 추정</span></h3>${next.map(x => depRow({ r: x.r.no, d: x.r.to + ' 방향', low: null, m: Math.round(x.m - now) })).join('') || '<p class="sub mt">오늘은 더 오는 버스가 없어요.</p>'}
    <button class="btn s mt" data-act="tripto2" data-q="${esc(name)}">여기까지 가는 길 살펴보기</button><p class="cap mt">기린대로를 지나는 버스만 보여 드려요</p>`);
}

// ---------- 지도: 바뀌는 정류장과 건너는 곳 ----------
let chgN = null;
const chgStop = () => stopBy(chgN || S.stop);
const crossings = () => D.crosswalks.filter(x => /기린대로/.test(x.road) && x.lanes >= 5);
function changeMap(u, vx, vw, side, top, tight) { // realmap.js의 paintMap이 불러요. 고른 정류장의 "지금"과 "개통 뒤"만 크게 보여 줘요
  const c = chgStop(), id = sideOf(c.n), [x, y, nx, ny] = roadAt(c.axis), now = id ? px(D.stops[id][1], D.stops[id][2]) : null, o = [], boxes = [];
  const dot = (p, f, t) => `<circle cx="${p[0]}" cy="${p[1]}" r="${17 * u}" fill="${f}" stroke="#fff" stroke-width="${4 * u}"/><g transform="translate(${p[0]} ${p[1]}) scale(${u})"><path d="M-6-6h12v9h-12zM-6-1h12M-3.5 3v3M3.5 3v3" fill="none" stroke="${t}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></g>`;
  const tag = (p, up, k, t, bg, fg) => { const w = (tight ? k.length * 14 + 24 : Math.max(k.length * 12, t.length * 15) + 28) * u, h = (tight ? 30 : 50) * u, X = Math.min(vx + vw - w - 10 * u - (up ? side : 0), Math.max(vx + 10 * u, p[0] - w / 2)), Y = up ? p[1] - 27 * u - h : p[1] + 27 * u; boxes.push([X, Y, w, h]); return `<g data-k="tag"><path d="M${p[0] - 7 * u} ${up ? Y + h - u : Y + u}h${14 * u}l${-7 * u} ${(up ? 8 : -8) * u}z" fill="${bg}"/><rect x="${X}" y="${Y}" width="${w}" height="${h}" rx="${14 * u}" fill="${bg}"/><text x="${X + w / 2}" y="${Y + (tight ? 20.5 : 19) * u}" text-anchor="middle" font-size="${(tight ? 15 : 12.5) * u}" font-weight="${tight ? 900 : 700}" fill="${fg}">${k}</text>${tight ? '' : `<text x="${X + w / 2}" y="${Y + 39 * u}" text-anchor="middle" font-size="${17 * u}" font-weight="900" fill="${fg}">${t}</text>`}</g>`; };
  const cw = crossings().map(z => [...px(z.lat, z.lng), z.signal]).sort((p, q) => Math.hypot(p[0] - x, p[1] - y) - Math.hypot(q[0] - x, q[1] - y))[0];
  if (now) {
    const L = Math.hypot(x - now[0], y - now[1]) || 1, ex = (x - now[0]) / L, ey = (y - now[1]) / L, cut = 27 * u;
    if (L > cut * 2.2) { const p = [now[0] + ex * cut, now[1] + ey * cut], q = [x - ex * (cut + 6 * u), y - ey * (cut + 6 * u)], hd = `M${q[0] + ex * 6 * u} ${q[1] + ey * 6 * u}L${q[0] - ex * 8 * u - ey * 9 * u} ${q[1] - ey * 8 * u + ex * 9 * u}L${q[0] - ex * 8 * u + ey * 9 * u} ${q[1] - ey * 8 * u - ex * 9 * u}z`; o.push(`<path d="M${p}L${q}" stroke="#fff" stroke-width="${11 * u}" stroke-linecap="round"/><path d="M${p}L${q}" stroke="#191F28" stroke-width="${5 * u}" stroke-linecap="round" stroke-dasharray="${u} ${10 * u}"/><path d="${hd}" fill="#191F28" stroke="#fff" stroke-width="${2 * u}"/>`); }
  }
  const up = now ? now[1] <= y : false;
  if (now) o.push(dot(now, '#FFCF4D', '#4A2C00'), tag(now, up, '지금 타는 곳', '길가', '#FFCF4D', '#3D2400'));
  o.push(dot([x, y], '#0A5540', '#fff'), tag([x, y], !up, '개통 뒤', `길 가운데 ${c.n}번`, '#0A5540', '#fff'));
  if (cw && Math.hypot(cw[0] - x, cw[1] - y) < 260) { // 가장 가까운 지금 횡단보도 하나만. 이름표와 겹치면 정류장 옆으로, 그래도 자리가 없으면 그리지 않아요 (아래 안내에 글로 있음)
    const w = 78 * u, h = 17 * u, dots = [now, [x, y]].filter(Boolean).map(p => [p[0] - 21 * u, p[1] - 21 * u, 42 * u, 42 * u]);
    const free = (X, Y, g) => { const l = g > 0 ? X - h : X - w, t = Y - h; return l > vx + 6 * u && l + w + h < vx + vw - side && t > top && !boxes.concat(dots).some(([p, q, r, z]) => l < p + r && l + w + h > p && t < q + z && t + 2 * h > q); };
    const at = [[cw[0], cw[1], 1], [cw[0], cw[1], -1], [x + 44 * u, y, 1], [x - 44 * u, y, -1]].find(p => (p[0] === cw[0] || Math.hypot(cw[0] - x, cw[1] - y) < 70 * u) && free(...p));
    if (at) o.unshift(`<g transform="translate(${at[0]} ${at[1]}) scale(${u})" data-k="cw"><rect x="-15" y="-15" width="30" height="30" rx="9" fill="#2F7DD1" stroke="#fff" stroke-width="3"/><path d="M-7.5-6v12M-2.5-6v12M2.5-6v12M7.5-6v12" stroke="#fff" stroke-width="2.6"/><text x="${at[2] * 21}" y="5" text-anchor="${at[2] > 0 ? 'start' : 'end'}" font-size="13" font-weight="800" fill="#1B5FA8" stroke="#fff" stroke-width="4" paint-order="stroke">횡단보도</text></g>`);
  }
  return `<g pointer-events="none">${o.join('')}</g>`;
}
function changeInfo() {
  const c = chgStop(), i = CENTRAL.indexOf(c), id = sideOf(c.n), x = crossNear(c.axis), nav = (k, l, ic) => `<button data-act="chgsel" data-n="${CENTRAL[i + k]?.n || ''}" ${CENTRAL[i + k] ? '' : 'disabled'} aria-label="${l}">${ico(ic)}</button>`;
  return [`<div class="ch1"><div><b class="lead2">${esc(stopName(id) || shortNear(c.near))}</b>${c.n === S.stop ? '<span class="tag y">내 정류장</span>' : ''}</div><span class="stp">${nav(-1, '앞 정류장', 'chevron-left')}<small>${i + 1} / ${CENTRAL.length}</small>${nav(1, '다음 정류장', 'chevron-right')}</span></div>
    ${beforeAfter(c, id)}`,
  `${sideSeg(c.n)}<div class="shotw">${shotBox(id)}<span class="tag y">지금 타는 곳</span></div>
    ${kv([['건너는 곳', x ? `가까운 횡단보도 ${far(x.m)}` : '확인 중'], ['신호등', x ? (x.signal ? '있어요' : '기록 없음') : '확인 중']])}
    ${c.n === S.stop ? '' : `<button class="btn s" data-act="mystop" data-n="${c.n}">내 정류장에 담기</button>`}
    <p class="cap">그림은 이해를 돕는 예시라 실제 길과 달라요. ${CROSS_NOTE} 지금 횡단보도는 2021년 자료예요.</p>`];
}

// ---------- 스크롤해서 보일 때 막대가 차올라요 ----------
const BARS = '.sbar5,.sbar';
const seenBars = main => [...main.querySelectorAll(BARS)].map(e => e.classList.contains('in'));
const barIO = 'IntersectionObserver' in window ? new IntersectionObserver(l => l.forEach(x => { if (x.isIntersecting) { x.target.classList.add('in'); barIO.unobserve(x.target); } }), { threshold: .6, rootMargin: '0px 0px -90px' }) : null;
function watchBars(main, was) { main.querySelectorAll(BARS).forEach((e, i) => { if (was[i] || !barIO) e.classList.add('in', 'now'); else barIO.observe(e); }); }

// ---------- 목소리 고르기: 기기에 있는 무료 한국어 목소리 ----------
const koVoices = () => 'speechSynthesis' in window ? speechSynthesis.getVoices().filter(v => /^ko/i.test(v.lang)).sort((a, b) => voiceRank(b) - voiceRank(a)) : [];
const voiceLabel = v => v.name.replace(/^Microsoft\s*/, '').replace(/\s*-\s*Korean.*$/, '').replace(/\s*(Multilingual|Online|\(Natural\))/g, '').trim() || v.name;
function voiceCard() {
  const l = koVoices(), cur = l.find(v => v.name === S.voice) || l[0];
  return `<section class="card"><h2 class="h2">목소리</h2>${l.length ? `<p class="sub">누르면 바로 들어 볼 수 있어요.</p><div class="list">${l.map(v => `<button class="li" data-act="voicepick" data-v="${esc(v.name)}" aria-pressed="${v === cur}"><span class="ii${v === cur ? ' y' : ' gy'}">${ico(v === cur ? 'check' : 'volume')}</span><span class="grow"><b>${esc(voiceLabel(v))}</b><small>${/natural/i.test(v.name) ? '사람처럼 자연스러운 목소리' : /google/i.test(v.name) ? '구글 목소리' : '기기 기본 목소리'}</small></span></button>`).join('')}</div>${l.some(v => /natural/i.test(v.name)) ? '' : '<p class="cap">엣지 브라우저로 열면 더 자연스러운 무료 목소리를 고를 수 있어요.</p>'}` : '<p class="sub">이 기기에는 한국어 목소리가 없어요.</p>'}</section>`;
}
if ('speechSynthesis' in window) speechSynthesis.addEventListener?.('voiceschanged', () => { if (location.hash === '#agent') render(true); });

document.addEventListener('input', e => { if (e.target.dataset.act === 'find') { finding = e.target.value; $('#found').innerHTML = findList(finding); } });
document.addEventListener('click', e => {
  const t = e.target.closest('[data-act]'), a = t?.dataset.act;
  if (a === 'busopen') busSheet(t.dataset.std);
  if (a === 'stopopen') stopSheet(t.dataset.name);
  if (a === 'pickstop') { closeSheet(); if (!favAdd(+t.dataset.n)) return; finding = ''; render(true); lookArrivals(S.stop); toast(`${S.stop}번을 내 정류장에 담았어요`); }
  if (a === 'tripto2') { closeSheet(); T.from = ''; T.to = t.dataset.q; location.hash = '#trip'; setTimeout(runTrip); }
  if (a === 'chgsel' && t.dataset.n) { chgN = +t.dataset.n; MV = null; render(true); }
  if (a === 'voicepick') { S.voice = t.dataset.v; save(); render(true); speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance('안녕하세요, 브루미예요. 오늘은 110번 버스를 타세요.'); u.lang = 'ko-KR'; u.rate = .95; setVoice(u); speechSynthesis.speak(u); }
});
document.addEventListener('click', e => { if (e.target.closest('[data-act=gochange]')) { location.hash = '#mystop'; setTimeout(() => $('#change')?.scrollIntoView({ behavior: calm.matches ? 'auto' : 'smooth', block: 'start' }), 420); } });

// 느낌표를 누르면 바로 옆에 작은 설명이 떠요. 다시 누르거나 다른 곳을 누르면 닫혀요
{
  let on = null;
  const shut = () => { document.querySelector('.estp')?.remove(); on?.setAttribute('aria-expanded', 'false'); on = null; };
  document.addEventListener('click', e => {
    const b = e.target.closest('.est'), same = b && b === on; if (!b && e.target.closest('.estp')) return; if (on) shut(); if (!b) return;
    e.preventDefault(); e.stopPropagation(); if (same) return;
    const [t, d] = EST[b.dataset.est], r = b.getBoundingClientRect(), app = document.querySelector('.app').getBoundingClientRect(), p = document.createElement('div');
    p.className = 'estp'; p.setAttribute('role', 'status'); p.innerHTML = `<b>${t}</b><p>${d}</p>`; document.body.append(p); on = b; b.setAttribute('aria-expanded', 'true');
    const w = p.offsetWidth, h = p.offsetHeight, x = r.left + r.width / 2, left = Math.max(app.left + 12, Math.min(app.right - 12 - w, x - w / 2)), up = r.top - h - 12 > 8;
    p.classList.toggle('dn', !up); p.style.left = left + 'px'; p.style.top = (up ? r.top - h - 8 : r.bottom + 8) + 'px'; p.style.setProperty('--x', Math.max(18, Math.min(w - 18, x - left)) + 'px');
  }, true);
  addEventListener('scroll', shut, { passive: true, capture: true }); addEventListener('hashchange', shut); addEventListener('keydown', e => { if (e.key === 'Escape') shut(); });
}
