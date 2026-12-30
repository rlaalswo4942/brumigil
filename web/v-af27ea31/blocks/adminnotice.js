import { T, $, $$, toast, esc, icon } from '../lib/ui.js';
import { C } from '../lib/store.js';
import { why } from '../lib/db.js';
import { day } from '../lib/pic.js';
import { order, boss, write, pin, drop } from '../lib/notices.js';
// 담당자: 공지 쓰기, 상단 고정, 지우기. 담당자로 들어와 있으면 모두에게, 아니면 이 기기에만 보여요
const mine = n => n.live || /^n\d{10,}$/.test(n.id);
const list = () => order().map(({ n, i, pin: p }) => `<li><span class="tag">${esc(n.kind)}</span><small>${esc(day(n.date))}</small><b>${esc(n.title)}</b><span class="row"><button class="btn soft sm" data-pin="${esc(n.id)}" aria-pressed="${p}">${icon('pin', 18)}${T(p ? 'admin.unpin' : 'admin.pin')}</button>${mine(n) ? `<button class="btn plain sm" data-drop="${esc(n.id)}">${T('admin.drop')}</button>` : ''}</span></li>`).join('');
export default {
  html: () => `<div class="wrap"><form class="card" id="nf"><h2>${T('admin.noticeTitle')}</h2><p class="dim nf-where">${T('admin.noticeHelp')}</p><div class="nf-2"><label>분류<select name="kind">${C.admin.kinds.map(k => `<option>${esc(k)}</option>`).join('')}</select></label><label>제목<input name="title" maxlength="60" required placeholder="${esc(C.admin.titlePh)}"></label></div><label>한 줄 내용<textarea name="body" rows="2" maxlength="300" required placeholder="${esc(C.admin.bodyPh)}"></textarea></label><label>자세한 내용 (없어도 돼요)<textarea name="full" rows="4" maxlength="2000" placeholder="${esc(C.admin.fullPh)}"></textarea></label>
    <fieldset><legend>사진</legend><div class="nf-p"><label><input type="radio" name="photo" value="" checked><img src="img/brumi-wave.webp" alt="브루미 그림"></label>${Object.keys(C.notices.photos).map((k, i) => `<label><input type="radio" name="photo" value="${esc(k)}"><img src="img/${esc(k)}.webp" alt="자료 사진 ${i + 1}" loading="lazy"></label>`).join('')}</div></fieldset>
    <label class="nf-c"><input type="checkbox" name="pin">${icon('pin', 20)}${T('admin.pinTop')}</label><button class="btn">${icon('speakerphone', 20)}${T('admin.noticeBtn')}</button></form></div><div class="wrap"><h2>${T('admin.listTitle')}</h2><ul class="nf-l">${list()}</ul></div>`,
  mount(el) {
    const f = $('#nf', el), ul = $('.nf-l', el), where = async () => { try { $('.nf-where', el).textContent = C.admin[await boss() ? 'noticeLive' : 'noticeHelp']; } catch (e) { console.warn(e.message); } }, draw = () => { ul.innerHTML = list(); };
    where().then(() => { if (el.isConnected) draw(); }); document.addEventListener('staff', where);
    f.onsubmit = async e => { e.preventDefault(); const v = k => f.elements[k].value.trim(), b = $('button.btn', f), n = { id: 'n' + Date.now(), date: new Date().toLocaleDateString('sv-SE'), kind: v('kind'), title: v('title'), body: v('body'), full: v('full').split(/\n+/).map(x => x.trim()).filter(Boolean), photo: f.elements.photo.value }; if (!n.title || !n.body) return toast('제목과 내용을 적어 주세요');
      b.disabled = true; try { const all = await write(n, f.elements.pin.checked); f.reset(); draw(); toast(all ? '공지를 올렸어요. 모두에게 보여요' : '공지를 올렸어요. 이 기기에서만 보여요'); } catch (x) { toast(why(x)); } b.disabled = false; };
    ul.onclick = async e => { const b = e.target.closest('[data-pin],[data-drop]'); if (!b) return; const id = b.dataset.pin || b.dataset.drop, key = b.dataset.pin ? 'pin' : 'drop';
      if (key === 'drop' && !b.dataset.sure) { b.dataset.sure = 1; b.textContent = C.admin.dropSure; setTimeout(() => { if (b.isConnected) { delete b.dataset.sure; b.textContent = C.admin.drop; } }, 4000); return; }
      b.disabled = true; try { if (key === 'pin') await pin(id, b.getAttribute('aria-pressed') !== 'true'); else await drop(C.notices.list.find(n => n.id === id)); draw(); (ul.querySelector(`[data-${key}="${id}"]`) || ul.querySelector('button'))?.focus(); } catch (x) { b.disabled = false; toast(why(x)); } };
    return () => document.removeEventListener('staff', where);
  },
};
