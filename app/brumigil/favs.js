// 정류장 화면: 별표로 내 정류장을 5곳까지 담고 옆으로 넘겨 봐요. S.favs는 담은 곳, S.stop은 지금 보고 있는 곳이에요
const FAV_MAX = 5;
const isFav = n => S.own && S.favs.includes(n);
const starBtn = (n, wide) => { const on = isFav(n); return `<button class="${wide ? `btn mt star ${on ? 's' : 'p'}` : 'star'}" data-act="fav" data-n="${n}" aria-pressed="${on}"${wide ? '' : ` aria-label="${n}번 내 정류장"`}>${ico('star')}${wide ? '' : `<em class="stl">${on ? '담음' : '담기'}</em>`}${wide ? (on ? '내 정류장이에요' : '내 정류장에 담기') : ''}</button>`; };
// 담고 그곳을 보여 줘요. 꽉 찼으면 false
function favAdd(n) {
  if (!S.own) { S.own = true; S.favs = []; } // 처음 정할 때는 보기로 보여 주던 19번을 비워요
  if (!isFav(n)) { if (favCount() >= FAV_MAX) { toast(`내 정류장은 ${FAV_MAX}곳까지예요. 하나를 빼고 담아 주세요`); return false; } S.favs.push(n); }
  S.stop = n; S.cityOn = ''; save(); return true;
}
function favToggle(n) {
  if (!isFav(n)) { const was = S.own ? S.stop : n, wasC = S.cityOn; if (!favAdd(n)) return; if (location.hash === '#stops') { S.stop = was; S.cityOn = wasC; save(); } toast(`${n}번을 내 정류장에 담았어요 (${favCount()}/${FAV_MAX})`); return render(true); }
  if (S.favs.length === 1 && S.cities.length) { S.own = false; S.cityOn ||= cityKey(S.cities[0]); save(); toast(`${n}번을 내 정류장에서 뺐어요`); render(true); return lookMine(); }
  if (S.favs.length === 1) return toast('내 정류장은 한 곳은 있어야 해요. 다른 곳을 먼저 담아 주세요');
  const i = S.favs.indexOf(n); S.favs.splice(i, 1); if (S.stop === n) S.stop = S.favs[Math.min(i, S.favs.length - 1)];
  save(); toast(`${n}번을 내 정류장에서 뺐어요`); render(true); if (location.hash === '#mystop') lookMine();
}
const favSlide = (n, bare) => {
  const c = stopBy(n), id = D && sideOf(n), p = id && shotOf(id);
  return `<div class="fv" data-n="${n}" role="group" aria-label="${n}번 ${esc(shortNear(c.near))}"><div class="shotw">${shotBox(id)}<span class="tag y">지금 타는 곳</span>${starBtn(n)}${p?.near && !noShot.has(p.src) ? `<span class="cr">맞은편 정류장 사진</span>` : ''}</div>
    ${bare ? '' : '<div class="fvn">'}<p class="big mt">${esc(id ? stopName(id) : shortNear(c.near))}</p>${bare ? '' : `<p class="sub">개통하면 ${n}번 정류장</p></div>`}</div>`;
};
// 담아 둔 정류장 이름을 위에 나란히 두고, 누르면 그 정류장을 보여 줘요. 이름이 같으면 번호도 붙여요
const favLabel = n => { const id = D && sideOf(n); return id ? stopName(id) : shortNear(stopBy(n).near).split(' · ')[0]; };
function favTabs() {
  const l = S.own || !S.cities.length ? S.favs.map(n => [n, favLabel(n)]) : [], more = favCount() < FAV_MAX;
  return `<div class="chips ftabs" role="group" aria-label="내 정류장">${l.map(([n, t]) => `<button class="ftab" data-act="favpick" data-n="${n}" aria-pressed="${n === S.stop && !cityMine()}">${S.own ? ico('star', 's') : ''}${l.filter(x => x[1] === t).length > 1 ? n + '번 ' : ''}${esc(t)}</button>`).join('')}${S.cities.map(c => `<button class="ftab" data-act="citypick" data-k="${esc(cityKey(c))}" aria-pressed="${c === cityMine()}">${ico('star', 's')}${esc(cityFavName(c))}</button>`).join('')}${more ? `<a class="ftab add" href="#stops">${ico('plus', 's')}${favOwn() ? '더하기' : '내 정류장 정하기'}</a>` : ''}</div>`;
}
function favBox(c, body) {
  return `${favTabs()}<section class="card favc" aria-label="${esc(favLabel(c.n))}">
    <div class="favs"${S.favs.length > 1 ? ' tabindex="0"' : ''}>${S.favs.map(n => favSlide(n)).join('')}</div>
    ${body}
  </section>`;
}
// 다시 그린 뒤 보던 자리로 맞추고, 넘기기를 멈추면 그 정류장으로 바꿔요
let favAt = null; // 마지막으로 맞춰 둔 정류장
// 미는 도중에 화면을 새로 그려도 보던 정류장이 남게, 그리기 직전에 지금 자리를 읽어 둬요 (다른 곳에서 정류장을 바꿨으면 그쪽을 따라요)
function favKeep(main) { const b = main.querySelector('.favs'); if (!b?.clientWidth || S.stop !== favAt) return; const n = +b.children[Math.round(b.scrollLeft / b.clientWidth)]?.dataset.n; if (S.favs.includes(n) && n !== S.stop) { S.stop = n; save(); } }
let favLook = 0, favMove = 0; // favMove: 마지막으로 옆으로 밀린 때
function favShow(n) { S.stop = n; S.cityOn = ''; save(); render(true); clearTimeout(favLook); favLook = setTimeout(() => { if (location.hash === '#mystop') lookArrivals(S.stop); }, 900); } // 휙휙 넘길 때는 묻지 않아요
function favPlace(main) {
  const on = main.querySelector('.ftab[aria-pressed=true]'), row = on?.parentNode; if (row) row.scrollLeft = on.offsetLeft - row.offsetLeft - (row.clientWidth - on.offsetWidth) / 2; // 고른 이름이 보이게
  const b = main.querySelector('.favs'); if (!b) return;
  favAt = S.stop;
  const w = () => b.clientWidth || 1; b.scrollLeft = S.favs.indexOf(S.stop) * w(); let t = 0;
  b.addEventListener('scroll', () => { favMove = Date.now(); clearTimeout(t); t = setTimeout(() => {
    if (!b.isConnected) return; const k = Math.round(b.scrollLeft / w()), n = S.favs[k];
    if (n == null || n === S.stop) return;
    favShow(n);
  }, 130); }, { passive: true });
}
addEventListener('resize', () => { const b = document.querySelector('.favs'); if (b) b.scrollLeft = S.favs.indexOf(S.stop) * b.clientWidth; });
document.addEventListener('click', e => {
  const t = e.target.closest('[data-act]'), a = t?.dataset.act;
  if (a === 'fav') { e.preventDefault(); favToggle(+t.dataset.n); }
  if (a === 'favpick' && (+t.dataset.n !== S.stop || cityMine())) favShow(+t.dataset.n);
});

// 내 위치로 찾기: 눌렀을 때만 위치를 묻고, 위치는 이 기기에서 계산에만 써요 (보내거나 저장하지 않음)
const NEAR_MAX = 2000; // 이보다 멀면 담지 않고 알려만 줘요 (m)
let nearBusy = false;
const nearBtn = short => `<button class="near${short ? ' msn' : ''}" data-act="nearme"${short ? ' aria-label="내 위치로 가까운 정류장 찾기"' : ''}${nearBusy ? ' disabled' : ''}>${ico('current-location')}<span>${short ? (nearBusy ? '찾는 중' : '내 주변') : nearBusy ? '가까운 정류장을 찾고 있어요' : '내 위치로 가까운 정류장 찾기'}</span></button>`;
const farM = (a, b, c, d) => { const r = Math.PI / 180, x = (d - b) * r * Math.cos((a + c) / 2 * r), y = (c - a) * r; return Math.hypot(x, y) * 6371000; };
const mText = m => m < 1000 ? `${Math.max(10, Math.round(m / 10) * 10)}m` : `${(m / 1000).toFixed(1)}km`;
function nearestStop(lat, lng) {
  let best = null;
  for (const c of CENTRAL) for (const id of roadside(c.n)) { const p = D.stops[id], m = farM(lat, lng, p[1], p[2]); if (!best || m < best.m) best = { n: c.n, id, m }; }
  return best;
}
// 지금 계신 곳에서 정말 가까운 순서로 세 곳. n: 기린대로의 중앙정류장 번호, i: 기린대로 밖 정류장의 차례
function nearPick(lat, lng) {
  const l = CITY ? cityNear(lat, lng).map(x => { const b = citySkip.has(x.i) && nearestStop(x.lat, x.lng); return b && b.m < 60 ? { n: stopName(b.id), m: x.m, c: b.n } : { n: x.n, m: x.m, i: x.i }; })
    : CENTRAL.map(c => roadside(c.n).reduce((b, id) => { const p = D.stops[id], m = farM(lat, lng, p[1], p[2]); return !b || m < b.m ? { n: stopName(id), m, c: c.n } : b; }, null)).filter(Boolean).sort((a, b) => a.m - b.m);
  return l.filter((x, k) => l.findIndex(y => y.n === x.n) === k).slice(0, 3);
}
let nearCo = null;
const nearHad = i => S.cities.find(c => c.n === CITY.stops[i][0] && farM(c.lat, c.lng, CITY.stops[i][1], CITY.stops[i][2]) < 60); // 벌써 담은 곳인지. 길 건너편이 아주 가까우면 같은 곳으로 봐요
// 묻지 않고 담지 않아요. 가까운 곳을 보여 드리고 고르시게 해요
function nearAsks(l, co) {
  nearCo = co; const has = x => x.c ? isFav(x.c) : !!nearHad(x.i);
  sheet('내 주변 정류장', `<p class="sub">가까운 순서예요. 담을 정류장을 눌러 주세요.</p>${l.map(x => li2(`data-act="nearadd" data-n="${x.c || ''}" data-i="${x.i ?? ''}"`, ico('star'), esc(x.n), `약 ${mText(x.m)}${has(x) ? ' · 이미 담았어요' : ''}`, has(x) ? 'y' : 'gy')).join('')}${helloOn || !CITY ? '' : `<button class="btn s mt" data-act="nearmap">${ico('map', 's')}지도에서 보기</button>`}`);
}
document.addEventListener('click', e => {
  const t = e.target.closest('[data-act=nearadd],[data-act=nearmap]'); if (!t) return; closeSheet(); if (t.dataset.act === 'nearmap') return nearAt(nearCo);
  const n = +t.dataset.n, i = +t.dataset.i; if (!n) { const c = nearHad(i); if (!c) return cityToggle(i); S.cityOn = cityKey(c); save(); render(true); lookMine(); return toast(`${cityName(i)} 정류장은 이미 담았어요`); }
  const had = isFav(n); if (!favAdd(n)) return; render(true); toast(`${favLabel(n)} 정류장${had ? '은 이미 담았어요' : `을 내 정류장에 담았어요 (${favCount()}/${FAV_MAX})`}`); if (location.hash === '#mystop') lookArrivals(S.stop);
});
function nearMe() {
  if (nearBusy) return;
  if (!navigator.geolocation) return toast('이 기기에서는 위치를 쓸 수 없어요. 이름으로 찾아 주세요');
  const page = location.hash, end = t => { nearBusy = false; toast(t); if (location.hash === page) render(true); };
  nearBusy = true; render(true);
  const city = cityWait(6000);
  navigator.geolocation.getCurrentPosition(async p => {
    await city; const { latitude: lat, longitude: lng, accuracy } = p.coords, l = nearPick(lat, lng); if (!l.length) return end('정류장 자료를 아직 못 불러왔어요');
    if (l[0].m > NEAR_MAX) return end(`가까운 정류장이 없어요. ${l[0].n}까지 약 ${mText(l[0].m)}예요`);
    if (accuracy > 500) return end('위치가 정확하지 않아요. 밖에서 다시 하거나 이름으로 찾아 주세요');
    nearBusy = false; if (location.hash !== page) return; render(true); nearAsks(l.filter(x => x.m <= NEAR_MAX), p.coords);
  }, e => end(e.code === 1 ? '위치 권한이 꺼져 있어요. 브라우저 설정에서 켜거나 이름으로 찾아 주세요' : '위치를 못 찾았어요. 잠시 뒤 다시 하거나 이름으로 찾아 주세요'), { enableHighAccuracy: true, timeout: 10000, maximumAge: 10000 });
}
document.addEventListener('click', e => { if (e.target.closest('[data-act=nearme]')) nearMe(); });
