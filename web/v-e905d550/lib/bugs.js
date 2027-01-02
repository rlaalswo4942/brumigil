// 앱 오류: 앱에서 보낸 오류를 팀이 보고, 고치면 완료로 바꿔요. 표와 규칙은 supabase/app_bugs.sql. 시민의 제보(lib/desk.js)와 따로예요
import { C } from './store.js'; import { $, $$, esc, dialog, toast } from './ui.js'; import { must, why } from './db.js'; import { ago } from './queue.js';
const when = t => new Date(t).toLocaleString('ko-KR', { month: 'numeric', day: 'numeric', hour: 'numeric', minute: '2-digit' });
// onCount(볼 것 수)
export function bugs(box, sb, onCount) {
  const W = C.admin.bugs, name = (l, k) => l[k] || l.etc; const pics = new Map(); let all = [], tab = 0, dead = false, timer;
  box.innerHTML = `<section class="pn bg"><div class="bk" role="group"></div><div class="bg-l"></div></section>`;
  const bk = $('.bk', box), list = $('.bg-l', box), of = t => all.filter(b => +b.done === t);
  const row = b => `<details class="bg-i" data-id="${b.id}"><summary><b>${esc(b.text || name(W.kinds, b.kind))}</b><time>${esc(ago(b.at))}</time><small>${esc(name(W.pages, b.page))}${b.text ? ` · ${esc(name(W.kinds, b.kind))}` : ''}${b.photos ? ` · ${esc(W.photo)} ${+b.photos}` : ''}</small></summary>
    <dl>${[['at', when(b.at)], ...['phone', 'ver', 'view', 'err'].map(k => [k, b.info?.[k]])].map(([k, v]) => `<div><dt>${esc(W.info[k])}</dt><dd>${esc(v || W.no)}</dd></div>`).join('')}</dl>${b.photos ? `<div class="bg-p">${Array.from({ length: +b.photos }, (_, i) => `<button data-pic="${esc(b.key)}/${i + 1}.jpg" aria-label="${esc(W.photo)} ${i + 1} 크게 보기"><img alt=""></button>`).join('')}</div>` : ''}<button class="btn soft" data-done="${b.id}">${esc(b.done ? W.undo : W.do)}</button></details>`;
  // 사진은 펼쳤을 때만 받아요. 잠긴 보관함이라 팀원만 열려요
  const pic = n => { if (!pics.has(n)) pics.set(n, sb.storage.from('bugs').download(n).then(r => URL.createObjectURL(must(r))).catch(e => { pics.delete(n); throw e; })); return pics.get(n); };
  const fill = d => $$('[data-pic]', d).forEach(b => pic(b.dataset.pic).then(u => { b.firstElementChild.src = u; }).catch(() => { b.textContent = W.noPhoto; b.disabled = true; }));
  const draw = () => {
    const open = $$('[open]', list).map(d => d.dataset.id); onCount(of(0).length);
    bk.innerHTML = W.buckets.map((t, i) => `<button data-b="${i}" aria-pressed="${i === tab}">${esc(t)} <b>${of(i).length}</b></button>`).join('');
    list.innerHTML = of(tab).map(row).join('') || `<p class="di-0">${esc(W.none[tab])}</p>`;
    open.forEach(id => { const d = list.querySelector(`[data-id="${id}"]`); if (d) d.open = true; });
  };
  const load = async () => { const got = must(await sb.from('app_bugs').select().order('id', { ascending: false }).limit(300)); if (!dead && JSON.stringify(got) !== JSON.stringify(all)) { all = got; draw(); } };
  box.onclick = async e => {
    const b = e.target.closest('[data-b],[data-done],[data-pic]'); if (!b) return;
    if (b.dataset.pic) { if (b.firstElementChild?.src) dialog(W.photo, `<img class="ph-big" src="${b.firstElementChild.src}" alt="보낸 사진">`); return; }
    if (b.dataset.b) { tab = +b.dataset.b; draw(); return bk.children[tab].focus(); }
    const x = all.find(y => y.id === +b.dataset.done); b.disabled = true;
    try { must(await sb.rpc('bug_done', { p_id: x.id, p_done: !x.done })); x.done = !x.done; draw(); toast(x.done ? W.did : W.undid); bk.children[tab].focus(); } catch (y) { b.disabled = false; toast(why(y)); }
  };
  list.addEventListener('toggle', e => { if (e.target.open) fill(e.target); }, true);
  const poll = () => { timer = setTimeout(async () => { if (!document.hidden) await load().catch(e => console.warn('오류 목록: ' + e.message)); if (!dead) poll(); }, 60000); };
  // 30일이 지나 떼어 둔 사진은 파일이 남아 있어요. SQL로는 못 지워서 팀이 들어올 때 지워요
  (async () => { const l = must(await sb.rpc('lost_bug_photos')); if (l.length) must(await sb.storage.from('bugs').remove(l)); })().catch(e => console.warn('오래된 오류 사진을 못 지움: ' + e.message));
  draw(); load().catch(e => { list.innerHTML = `<p class="di-0">${esc(why(e))}</p>`; }); poll();
  return { stop: () => { dead = true; clearTimeout(timer); pics.forEach(p => p.then(URL.revokeObjectURL, () => {})); } };
}
