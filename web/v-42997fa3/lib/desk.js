// 담당자 제보 처리: 왼쪽은 답할 순서대로 놓은 목록, 오른쪽은 대화. 시민 채팅(lib/talk.js)과 같은 표를 써요
import { C } from './store.js'; import { $, esc, icon, short, toast, dialog } from './ui.js'; import { must, why } from './db.js'; import { album } from './photo.js'; import { line, ago } from './queue.js';
const kind = r => C.report.kinds.find(k => k.id === r.kind) || C.report.kinds.at(-1), name = r => kind(r).text.replace(' 관련', '');
const place = r => { const s = C.stops.central.find(c => c.n === r.stop); return `${r.stop}번 ${s ? short(s.near) : ''}`; };
const when = t => new Date(t).toLocaleString('ko-KR', { month: 'numeric', day: 'numeric', hour: 'numeric', minute: '2-digit' });
const wide = () => innerWidth > 860;
// onCount(답할 것 수), dive(닫는 일): 휴대폰에서 대화를 화면 전체로 열어요. 닫을 때는 뒤로 가기와 같이 history.back()을 써요
export function desk(box, sb, onCount, dive) {
  const X = C.report.talk, W = C.admin.desk, rooms = new Map(), first = new Map(), drafts = new Map(), pics = album(sb); let msgs = [], open = null, tab = 0, live = false, dead = false, timer;
  box.innerHTML = `<section class="pn dl" aria-label="${esc(W.tabReport)}"><div class="bk" role="group"></div><div class="di-l"></div></section><section class="pn rm" aria-label="${esc(X.log)}"><p class="rm-0">${esc(W.pick)}</p></section><p class="conn" role="status"></p>`;
  const list = $('.di-l', box), bk = $('.bk', box), room = $('.rm', box), conn = $('.conn', box), of = b => line([...rooms.values()], b);
  const row = r => `<button class="di" data-room="${esc(r.id)}" aria-current="${r.id === open}"><span><b>${esc(first.get(r.id) || kind(r).text)}</b><time>${esc(ago(r.last))}</time></span><small>${r.kind === 'safe' ? `<i>${esc(name(r))}</i>` : esc(name(r))}<span>${esc(place(r))}</span></small></button>`;
  const drawList = () => {
    const at = document.activeElement?.closest?.('.di')?.dataset.room, n = [0, 1, 2].map(b => of(b).length); onCount(n[0]);
    bk.innerHTML = W.buckets.map((t, i) => `<button data-b="${i}" aria-pressed="${i === tab}">${esc(t)} <b>${n[i]}</b></button>`).join('');
    list.innerHTML = of(tab).map(row).join('') || `<p class="di-0">${esc(W.none[tab])}</p>`;
    if (at) list.querySelector(`[data-room="${CSS.escape(at)}"]`)?.focus();
  };
  const drawHead = () => { const r = rooms.get(open), h = $('.rm-h', room); if (!r || !h) return; const html = `<button class="x" data-back aria-label="목록으로">${icon('chevron-left')}</button><div><h2>${esc(place(r))}</h2><small>${esc(name(r))} · ${esc(when(r.at))}</small></div><div class="seg" role="group" aria-label="처리 상태">${C.report.states.map((t, i) => `<button data-state="${i}" aria-pressed="${i === r.state}">${esc(t)}</button>`).join('')}</div>`; if (h.was !== html) { h.innerHTML = html; h.was = html; } };
  const drawLog = () => { const l = $('.tlog', room); if (!l) return; const low = l.scrollHeight - l.scrollTop - l.clientHeight < 80; l.innerHTML = msgs.map(m => `<div class="msg ${m.staff ? 'me' : ''}"><span class="sr">${esc(m.staff ? X.staff : X.citizen)}: </span>${m.photo ? pics.html(m.photo) : `<p>${esc(m.text)}</p>`}<small>${esc(when(m.at))}</small></div>`).join(''); pics.fill(l); if (low) l.scrollTop = l.scrollHeight; l.onscroll?.(); };
  const add = (...m) => { const have = new Set(msgs.map(x => x.id)), now = m.filter(x => x.room === open && !have.has(x.id)); if (now.length) { msgs = [...msgs, ...now].sort((a, b) => a.id - b.id); drawLog(); } };
  const loadMsgs = async () => { if (open) add(...must(await sb.from('messages').select().eq('room', open).order('id', { ascending: false }).limit(500))); };
  // 목록의 제목은 시민이 처음 쓴 글이에요. 아직 모르는 방만 받아요
  const loadFirst = async () => { const ids = [...rooms.keys()].filter(id => !first.has(id)); for (let i = 0; i < ids.length; i += 50) must(await sb.from('messages').select('id,room,text,staff').in('room', ids.slice(i, i + 50)).eq('staff', false).order('id').limit(1000)).forEach(m => first.has(m.room) || first.set(m.room, m.text)); };
  const load = async () => { const got = must(await sb.from('rooms').select().order('last', { ascending: false }).limit(300)); if (dead) return; rooms.clear(); got.forEach(r => rooms.set(r.id, r)); await loadFirst(); if (dead) return; if (!open && wide() && of(0)[0]) return show(of(0)[0].id); drawList(); drawHead(); await loadMsgs(); };
  const put = r => { rooms.set(r.id, r); if (!first.has(r.id)) loadFirst().then(drawList).catch(oops); drawList(); if (r.id === open) drawHead(); };
  function shut() { box.dataset.view = ''; list.querySelector(`[data-room="${CSS.escape(open || '')}"]`)?.focus(); }
  function show(id, go) {
    if (open) drafts.set(open, $('textarea', room)?.value || ''); open = id; msgs = []; drawList();
    room.innerHTML = `<header class="rm-h"></header><div class="tlog" aria-live="polite" tabindex="0" aria-label="${esc(X.log)}"></div><form><textarea rows="1" maxlength="500" required aria-label="${esc(W.ph)}" placeholder="${esc(W.ph)}"></textarea><button class="btn">${icon('send', 20)}${esc(X.send)}</button></form>`; drawHead();
    // 휴대폰 자판이 올라와 대화 칸이 줄거나 늘어도, 보고 있던 맨 아래 글이 그대로 보이게 붙잡아요
    const l = $('.tlog', room); let gap = 0; l.onscroll = () => { gap = l.scrollHeight - l.scrollTop - l.clientHeight; }; new ResizeObserver(() => { l.scrollTop = l.scrollHeight - l.clientHeight - gap; }).observe(l);
    const f = $('form', room), t = $('textarea', f), b = $('.btn', f), fit = () => { t.style.height = 'auto'; t.style.height = Math.min(t.scrollHeight + 3, 140) + 'px'; }; t.value = drafts.get(id) || ''; t.oninput = fit; if (t.value) fit();
    t.onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); f.requestSubmit(); } };
    f.onsubmit = async e => { e.preventDefault(); const text = t.value.trim(); if (!text || b.disabled) return; b.disabled = true; try { const m = must(await sb.rpc('say', { p_room: id, p_text: text })); t.value = ''; t.style.height = ''; add(m); $('.tlog', room).scrollTop = 1e9; toast(W.sent); } catch (x) { toast(why(x)); } b.disabled = false; };
    if (go) { if (wide()) t.focus({ preventScroll: true }); else { box.dataset.view = 'room'; dive(shut); $('[data-back]', room).focus(); } }
    return loadMsgs();
  }
  const oops = e => { if (!dead) conn.textContent = why(e); };
  box.onclick = async e => {
    const b = e.target.closest('[data-room],[data-b],[data-state],[data-photo],[data-back]'); if (!b) return;
    if ('back' in b.dataset) return history.back();
    if (b.dataset.photo) return dialog(X.photo, `<img class="ph-big" src="${b.firstElementChild.src}" alt="보낸 사진">`);
    if (b.dataset.room) return show(b.dataset.room, true).catch(oops);
    if (b.dataset.b) { tab = +b.dataset.b; drawList(); list.scrollTop = 0; return bk.children[tab].focus(); }
    const s = +b.dataset.state; b.disabled = true; try { put(must(await sb.rpc('set_state', { p_room: open, p_state: s }))); toast(X.saved); room.querySelector(`[data-state="${s}"]`)?.focus(); } catch (x) { b.disabled = false; toast(why(x)); }
  };
  const ch = sb.channel('desk-' + Date.now()).on('postgres_changes', { event: '*', schema: 'public', table: 'rooms' }, p => { if (dead) return; if (p.eventType === 'DELETE') { rooms.delete(p.old.id); if (open === p.old.id) { open = null; msgs = []; room.innerHTML = `<p class="rm-0">${esc(W.pick)}</p>`; if (box.dataset.view) history.back(); } drawList(); } else put(p.new); })
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages' }, p => { if (!dead) add(p.new); })
    .subscribe(s => { if (dead) return; live = s === 'SUBSCRIBED'; conn.textContent = live ? '' : W.lost; if (live) load().catch(oops); });
  const poll = () => { timer = setTimeout(async () => { if (!document.hidden) await load().catch(oops); if (!dead) poll(); }, live ? 30000 : 5000); };
  load().catch(oops); poll();
  return { stop: () => { dead = true; clearTimeout(timer); pics.stop(); sb.removeChannel(ch); } };
}
