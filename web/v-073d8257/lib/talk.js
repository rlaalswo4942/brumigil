// 민원 채팅. 시민 화면과 담당자 화면이 같이 써요 (staff가 true면 담당자)
import { C } from './store.js'; import { $, esc, icon, short, toast } from './ui.js'; import { must, why } from './db.js'; import { album } from './photo.js'; import { dialog } from './ui.js';
const kind = r => C.report.kinds.find(k => k.id === r.kind) || C.report.kinds.at(-1), when = t => new Date(t).toLocaleString('ko-KR', { month: 'numeric', day: 'numeric', hour: 'numeric', minute: '2-digit' });
const place = r => { const s = C.stops.central.find(c => c.n === r.stop); return `${r.stop}번 ${s ? short(s.near) : ''} 근처`; }, state = r => `<span class="tag s${+r.state}">${esc(C.report.states[r.state] || '')}</span>`;
export function talk(box, sb, staff) {
  const X = C.report.talk, rooms = new Map(), pics = album(sb); const drafts = new Map(); let msgs = [], open = null, only = false, live = false, dead = false, timer;
  box.innerHTML = `<p class="conn dim" role="status"></p><div class="talk"><div class="tlist"></div><div class="troom"></div></div>`;
  const list = $('.tlist', box), room = $('.troom', box), conn = $('.conn', box), sorted = () => [...rooms.values()].sort((a, b) => b.last.localeCompare(a.last));
  const drawList = () => {
    const all = sorted(), wait = all.filter(r => r.waiting && r.state < 2), at = document.activeElement?.closest?.('.tlist [data-room]')?.dataset.room;
    list.innerHTML = (staff ? `<div class="seg"><button data-only="" aria-pressed="${!only}">${esc(X.all)} ${all.length}</button><button data-only="1" aria-pressed="${only}">${esc(X.waiting)} ${wait.length}</button></div>` : '') + ((only ? wait : all).map(r => `<button class="ritem" data-room="${esc(r.id)}" aria-current="${r.id === open}">${icon(kind(r).icon)}<span><b>${esc(kind(r).text)}</b><small>${esc(place(r))} · ${esc(when(r.last))}</small></span>${staff ? (r.waiting && r.state < 2 ? `<span class="tag wait">${esc(X.waiting)}</span>` : state(r)) : state(r)}</button>`).join('') || `<p class="dim">${esc(staff ? C.admin.empty : C.report.mineEmpty)}</p>`);
    if (at) list.querySelector(`[data-room="${CSS.escape(at)}"]`)?.focus();
  };
  const drawHead = () => { const r = rooms.get(open), h = $('.thead', room); if (!r || !h) return; h.innerHTML = `<h3>${esc(kind(r).text)}</h3><small>${esc(place(r))} · ${esc(when(r.at))}</small>${staff ? `<div class="seg">${C.report.states.map((t, i) => `<button data-state="${i}" aria-pressed="${i === r.state}">${esc(t)}</button>`).join('')}</div>` : state(r)}`; };
  const drawLog = () => { const l = $('.tlog', room); if (!l) return; const low = l.scrollHeight - l.scrollTop - l.clientHeight < 80; l.innerHTML = msgs.map(m => `<div class="msg ${m.staff === staff ? 'me' : ''}"><span class="sr">${esc(m.staff ? X.staff : X.citizen)}: </span>${m.photo ? pics.html(m.photo) : `<p>${esc(m.text)}</p>`}<small>${m.staff && !staff ? esc(X.staff) + ' · ' : ''}${esc(when(m.at))}</small></div>`).join(''); pics.fill(l); if (low) l.scrollTop = l.scrollHeight; };
  const add = (...m) => { const have = new Set(msgs.map(x => x.id)), now = m.filter(x => x.room === open && !have.has(x.id)); if (now.length) { msgs = [...msgs, ...now].sort((a, b) => a.id - b.id); drawLog(); } };
  const loadMsgs = async () => { if (!open) return; add(...must(await sb.from('messages').select().eq('room', open).order('id', { ascending: false }).limit(500))); };
  const load = async () => { const had = [...rooms.keys()], got = must(await sb.from('rooms').select().order('last', { ascending: false }).limit(300)); if (dead) return; had.filter(id => !got.some(r => r.id === id)).forEach(id => rooms.delete(id)); got.forEach(r => rooms.set(r.id, r)); if (!staff && !open && got[0]) return show(got[0].id); drawList(); drawHead(); await loadMsgs(); };
  const put = r => { rooms.set(r.id, r); drawList(); if (r.id === open) drawHead(); };
  function show(id, focus) {
    if (open) drafts.set(open, $('textarea', room)?.value || ''); open = id; msgs = []; drawList();
    room.innerHTML = `<div class="thead"></div><div class="tlog" aria-live="polite" tabindex="0" aria-label="${esc(X.log)}"></div><form><textarea rows="2" maxlength="500" required aria-label="${esc(X.ph)}" placeholder="${esc(X.ph)}"></textarea><button class="btn">${icon('send', 20)}${esc(X.send)}</button></form>`; drawHead();
    const f = $('form', room), t = $('textarea', f), b = $('.btn', f); t.value = drafts.get(id) || '';
    t.onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); f.requestSubmit(); } };
    f.onsubmit = async e => { e.preventDefault(); const text = t.value.trim(); if (!text || b.disabled) return; b.disabled = true; try { const m = must(await sb.rpc('say', { p_room: id, p_text: text })); t.value = ''; add(m); $('.tlog', room).scrollTop = 1e9; } catch (x) { toast(why(x)); } b.disabled = false; };
    if (focus) { t.focus({ preventScroll: true }); if (innerWidth <= 860) room.scrollIntoView({ block: 'start' }); }
    return loadMsgs();
  }
  const oops = e => { if (!dead) conn.textContent = why(e); };
  box.onclick = async e => {
    const b = e.target.closest('[data-room],[data-only],[data-state],[data-photo]'); if (!b) return;
    if (b.dataset.photo) return dialog(X.photo, `<img class="ph-big" src="${b.firstElementChild.src}" alt="보낸 사진">`);
    if (b.dataset.room === open) return $('textarea', room).focus();
    if (b.dataset.room) return show(b.dataset.room, true).catch(oops);
    if (b.dataset.only != null) { only = !!b.dataset.only; drawList(); return list.querySelector(`[data-only="${b.dataset.only}"]`).focus(); }
    b.disabled = true; try { put(must(await sb.rpc('set_state', { p_room: open, p_state: +b.dataset.state }))); toast(X.saved); } catch (x) { b.disabled = false; toast(why(x)); }
  };
  // 새 글은 바로 받아요. 끊기면 5초마다, 이어져 있어도 30초마다 직접 확인해서 놓친 글을 가져와요
  const ch = sb.channel('talk-' + (staff ? 'staff' : 'me') + Date.now()).on('postgres_changes', { event: '*', schema: 'public', table: 'rooms' }, p => { if (dead) return; if (p.eventType === 'DELETE') { rooms.delete(p.old.id); if (open === p.old.id) { open = null; msgs = []; room.innerHTML = ''; } drawList(); } else put(p.new); })
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages' }, p => { if (!dead) add(p.new); })
    .subscribe(s => { if (dead) return; live = s === 'SUBSCRIBED'; conn.textContent = live ? X.live : X.lost; if (live) load().catch(oops); });
  const poll = () => { timer = setTimeout(async () => { if (!document.hidden) await load().catch(oops); if (!dead) poll(); }, live ? 30000 : 5000); };
  conn.textContent = X.connecting; load().catch(oops); poll();
  return { open: async id => { await load().catch(oops); await show(id).catch(oops); }, stop: () => { dead = true; clearTimeout(timer); pics.stop(); sb.removeChannel(ch); } };
}
