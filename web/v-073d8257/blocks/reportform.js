import { T, I, $, api, esc, icon, toast, short, dialog } from '../lib/ui.js';
import { C, S } from '../lib/store.js';
import { client, join, must, why } from '../lib/db.js';
import { stopSide } from '../lib/road.js';
import { mini, mark, zoomTo, zoomAll, follow, zoomMe } from './mapmain.js';
import { picker, sendPhotos } from '../lib/photo.js';
import { pickOut, MIN } from '../lib/brief.js';
// 순서대로: 어떤 불편 → 어디 → 내용. 사진과 요약 단추는 글 쓰는 칸 안에 있어요
export default { html: () => `<div class="wrap head"><h1>${T('report.title')}</h1><p class="lead">${T('report.lead')}</p></div>
  <form class="wrap rfw" id="rf"><div class="offbar" role="status" hidden>${icon('clock', 24)}<p><b>${T('report.offTitle')}</b><span>${T('report.off')}</span></p><a class="btn soft" href="tel:${esc(C.report.offTel.replace(/\D/g, ''))}">${icon('phone', 20)}${T('report.offTel')}</a></div><div class="card"><fieldset><legend>${T('report.what')}</legend><div class="kinds">${C.report.kinds.map((k, i) => `<label><input type="radio" name="kind" value="${esc(k.id)}" required><span>${I(`report.kinds.${i}.icon`)}${T(`report.kinds.${i}.text`)}</span></label>`).join('')}</div></fieldset>
    <label>${T('report.where')}<select name="stop" required><option value="" ${S.stop ? '' : 'selected'} disabled>${esc(C.report.whereEmpty)}</option>${C.stops.central.map(c => `<option value="${+c.n}" ${c.n === S.stop ? 'selected' : ''}>${+c.n}번 ${esc(short(c.near))}${esc(stopSide(c) && ` (${stopSide(c)})`)} 근처</option>`).join('')}</select></label>
    <div class="here"><button type="button" class="btn soft sm">${icon('current-location', 18)}${T('report.here.on')}</button><small role="status"></small></div>
    <div class="mapbox"><div id="map" aria-label="정류장 고르는 작은 지도"></div><button type="button" class="btn soft rm-all" hidden>${T('report.mapAll')}</button></div></div>
  <div class="card"><label for="rtext" class="cnt-l">${T('report.text')}<small id="rcnt" aria-hidden="true"></small></label><div class="cmp"><textarea id="rtext" name="text" rows="5" maxlength="500" aria-describedby="rcnt" required placeholder="${esc(C.report.ph)}"></textarea><div class="brief" role="status" hidden></div>
      <div class="ph"><ul></ul><label class="btn soft sm"><input class="sr" type="file" accept="image/*" multiple>${icon('camera', 18)}${T('report.photoBtn')}</label><button type="button" class="btn soft sm to-short" hidden></button></div></div>
    <p class="dim">${T('report.privacy')}</p><button class="btn send">${icon('send', 20)}${T('report.send')}</button></div></form>`,
  mount(el) { const f = $('#rf', el), ph = picker($('.ph', f)), b = $('.send', f), off = $('.offbar', f), stopped = () => { off.hidden = false; b.disabled = true; };
    client('me').then(sb => sb || stopped()).catch(e => console.warn('채팅 준비: ' + e.message));
    f.onsubmit = async e => { e.preventDefault(); const d = new FormData(f), text = d.get('text').trim(); if (!text) return toast('내용을 적어 주세요'); b.disabled = true;
      try { const sb = await client('me'); if (!sb) return stopped(); await join(sb); const r = must(await sb.rpc('open_room', { p_kind: d.get('kind'), p_stop: +d.get('stop'), p_text: text })); const pics = ph.list(); if (pics.length) toast(C.report.photoSending); const bad = pics.length ? await sendPhotos(sb, r.id, pics) : 0; ta.value = ''; count(); ph.clear(); box.hidden = true; toast(bad ? C.report.photoFail : C.report.sent); document.dispatchEvent(new CustomEvent('mine', { detail: r.id })); } catch (x) { toast(why(x)); }
      b.disabled = false; };
    // 지금 몇 자인지 (100/500) 모양으로 보여 줘요. 글을 코드로 바꾼 뒤에도 count()를 불러요
    const num = $('#rcnt', f), count = () => { const n = ta.value.length, max = ta.maxLength; num.textContent = `(${n}/${max})`; num.classList.toggle('full', n >= max); };
    // 요약: AI가 이어져 있으면 AI가, 아니면 글에서 중요한 문장만 골라요. 바꿀지는 쓴 사람이 정해요
    const ta = f.elements.text, box = $('.brief', f), sh = $('.to-short', f); let ai = false, was = ''; ta.oninput = count; count();
    const face = busy => { sh.innerHTML = icon('sparkles', 18) + T(busy ? 'report.brief.wait' : ai ? 'report.brief.ai' : 'report.brief.pick'); sh.disabled = busy; };
    api('health', null, { ms: 4000 }).then(h => { ai = !!h.ai; }).catch(() => {}).finally(() => { face(false); sh.hidden = false; });
    const show = (head, say, acts) => { box.innerHTML = `<b>${T('report.brief.' + head)}</b>${say ? `<p>${esc(say)}</p>` : ''}<div>${acts.map(([k, w]) => `<button type="button" data-b="${k}">${T('report.brief.' + w)}</button>`).join('')}</div>`; box.hidden = false; };
    sh.onclick = async () => { const t = ta.value.trim(); if (t.length < MIN) { ta.focus(); return toast(C.report.brief.more); } face(true); let s = '', by = 'byPick';
      if (ai) try { s = (await api('brief', { text: t }, { ms: 22000 })).brief; if (s) by = 'byAi'; } catch (e) { console.warn('AI 요약 못 함: ' + e.message); }
      s ||= pickOut(t); face(false); if (ta.value.trim() !== t) return; if (s === t) return toast(C.report.brief.already); box.dataset.s = s; show(by, s, [['use', 'use'], ['no', 'keep']]); };
    box.onclick = e => { const k = e.target.closest('button')?.dataset.b; if (!k) return; if (k === 'use') { was = ta.value; ta.value = box.dataset.s; count(); show('done', '', [['back', 'back']]); } else { if (k === 'back') { ta.value = was; count(); } box.hidden = true; ta.focus(); } };
    const sel = f.elements.stop, all = $('.rm-all', el), near = n => { mark(n); all.hidden = !zoomTo(n); }; sel.onchange = () => { own = true; near(+sel.value); }; all.onclick = () => { zoomAll(); all.hidden = true; }; const off2 = mini(el, n => { own = true; sel.value = n; near(n); toast(`${n}번 근처 선택`); }); 
    // 내 위치: 가까운 정류장을 골라 줘요. 직접 고르거나 글을 쓰기 시작하면 정류장은 더 바꾸지 않고 점만 움직여요
    const H = C.report.here, hb = $('.here button', f), say = $('.here small', f); let own = false, stop = null, last = 0; ta.addEventListener('input', () => { if (last) own = true; });
    const face2 = on => { hb.innerHTML = icon('current-location', 18) + T('report.here.' + (on ? 'off' : 'on')); }, quit = (t = '') => { stop?.(); stop = null; face2(false); say.textContent = t; };
    const start = () => { own = false; last = 0; face2(true); say.textContent = H.wait;
      stop = follow((c, m, err) => { if (m > 5000) { say.textContent = H.far; return; } if (!own && c.n !== last) { last = c.n; own = !!ta.value; sel.value = c.n; mark(c.n); if (zoomMe(c.n)) all.hidden = false; }
        const t = `가장 가까운 곳: ${c.n}번 (직선 약 ${Math.max(1, Math.round(m / 10)) * 10}m)` + (err > 500 ? `. ${H.rough}` : ''); if (say.textContent !== t) say.textContent = t; }, code => quit(code === 1 ? H.no : H.fail), () => { say.textContent = H.lost; }); };
    hb.onclick = () => { if (stop) return quit(); const d = dialog(C.map.consent.title, `<ul>${H.body.map((_, i) => `<li>${T('report.here.body.' + i)}</li>`).join('')}</ul><div class="row"><button class="btn yes">${T('map.consent.yes')}</button><button class="btn soft" data-act="dlg-close">${T('map.consent.no')}</button></div>`); $('.yes', d).onclick = () => { d.close(); if (f.isConnected && !stop) start(); }; };
    return () => { stop?.(); ph.clear(); off2(); }; } };
