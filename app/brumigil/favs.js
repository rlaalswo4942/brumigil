// 정류장 화면: 별표로 내 정류장을 5곳까지 담고 옆으로 넘겨 봐요. S.favs는 담은 곳, S.stop은 지금 보고 있는 곳이에요
const FAV_MAX = 5;
const isFav = n => S.favs.includes(n);
const starBtn = (n, wide) => { const on = isFav(n); return `<button class="${wide ? `btn mt star ${on ? 's' : 'p'}` : 'star'}" data-act="fav" data-n="${n}" aria-pressed="${on}"${wide ? '' : ` aria-label="${n}번 내 정류장"`}>${ico('star')}${wide ? (on ? '내 정류장이에요' : '내 정류장에 담기') : ''}</button>`; };
// 담고 그곳을 보여 줘요. 꽉 찼으면 false
function favAdd(n) {
  if (!isFav(n)) { if (S.favs.length >= FAV_MAX) { toast(`내 정류장은 ${FAV_MAX}곳까지예요. 하나를 빼고 담아 주세요`); return false; } S.favs.push(n); }
  S.stop = n; save(); return true;
}
function favToggle(n) {
  if (!isFav(n)) { const was = S.stop; if (!favAdd(n)) return; if (location.hash === '#stops') { S.stop = was; save(); } toast(`${n}번을 내 정류장에 담았어요 (${S.favs.length}/${FAV_MAX})`); return render(true); }
  if (S.favs.length === 1) return toast('내 정류장은 한 곳은 있어야 해요. 다른 곳을 먼저 담아 주세요');
  const i = S.favs.indexOf(n); S.favs.splice(i, 1); if (S.stop === n) S.stop = S.favs[Math.min(i, S.favs.length - 1)];
  save(); toast(`${n}번을 내 정류장에서 뺐어요`); render(true); if (location.hash === '#mystop') lookArrivals(S.stop);
}
const favSlide = (n, bare) => {
  const c = stopBy(n), id = D && sideOf(n), p = id && shotOf(id);
  return `<div class="fv" data-n="${n}" role="group" aria-label="${n}번 ${esc(shortNear(c.near))}"><div class="shotw">${shotBox(id)}<span class="tag y">지금 타는 곳</span>${starBtn(n)}${p ? `<span class="cr">${p.near ? '맞은편 정류장 · ' : ''}2025.12 촬영</span>` : ''}</div>
    <p class="big mt">${esc(id ? stopName(id) : shortNear(c.near))}</p>${bare ? '' : `<p class="sub">개통 뒤 ${n}번 중앙정류장 · ${esc(c.gu)} ${esc(c.dong)}</p>`}</div>`;
};
function favBox(c, j) {
  const i = S.favs.indexOf(c.n), more = S.favs.length < FAV_MAX, last = S.favs.length - (more ? 0 : 1);
  return `<section class="card favc" aria-label="내 정류장, 옆으로 넘겨 보세요">
    <div class="fvw"><div class="favs" tabindex="0">${S.favs.map(favSlide).join('')}${more ? `<a class="fv add" href="#stops"><span>${ico('plus', 'l')}</span><b>정류장 더하기</b><small>별표를 누르면 담겨요 · ${S.favs.length} / ${FAV_MAX}곳</small></a>` : ''}</div>
      <button class="fva l" data-act="favgo" data-d="-1" aria-label="앞 정류장"${i ? '' : ' hidden'}>${ico('chevron-left')}</button><button class="fva r" data-act="favgo" data-d="1" aria-label="다음 정류장"${i < last ? '' : ' hidden'}>${ico('chevron-right')}</button></div>
    <div class="fvd" aria-hidden="true">${S.favs.map(n => `<i class="${n === c.n ? 'on' : ''}"></i>`).join('')}${more ? '<i class="pl"></i>' : ''}</div>
    ${sideSeg(c.n)}
    ${j ? `<div class="warn mt">${ico('barrier-block', 's')}근처 공사: ${esc(j[2])}</div>` : ''}
  </section>`;
}
// 다시 그린 뒤 보던 자리로 맞추고, 넘기기를 멈추면 그 정류장으로 바꿔요
let favLook = 0;
function favPlace(main) {
  const b = main.querySelector('.favs'); if (!b) return;
  const w = () => b.clientWidth || 1; b.scrollLeft = S.favs.indexOf(S.stop) * w(); let t = 0;
  b.addEventListener('scroll', () => { clearTimeout(t); t = setTimeout(() => {
    if (!b.isConnected) return; const k = Math.round(b.scrollLeft / w()), n = S.favs[k];
    const [l, r] = b.parentNode.querySelectorAll('.fva'); l.hidden = k === 0; r.hidden = k >= b.children.length - 1;
    b.parentNode.parentNode.querySelectorAll('.fvd i').forEach((d, x) => d.classList.toggle('on', x === k));
    if (n == null || n === S.stop) return;
    S.stop = n; save(); render(true); clearTimeout(favLook); favLook = setTimeout(() => { if (location.hash === '#mystop') lookArrivals(S.stop); }, 900); // 휙휙 넘길 때는 묻지 않아요
  }, 130); }, { passive: true });
}
addEventListener('resize', () => { const b = document.querySelector('.favs'); if (b) b.scrollLeft = S.favs.indexOf(S.stop) * b.clientWidth; });
document.addEventListener('click', e => {
  const t = e.target.closest('[data-act]'), a = t?.dataset.act;
  if (a === 'fav') { e.preventDefault(); favToggle(+t.dataset.n); }
  if (a === 'favgo') { const b = document.querySelector('.favs'); b.scrollTo({ left: (Math.round(b.scrollLeft / b.clientWidth) + +t.dataset.d) * b.clientWidth, behavior: calm.matches ? 'auto' : 'smooth' }); }
});
