// 화면 고치기: 글·아이콘을 눌러 바꾸고, 칸 순서·숨기기·색을 바꿔요. 이 기기에만 저장되고, 파일로 받아 content/edits.json 에 넣으면 모두에게 보여요
import { $, $$, on, dialog, icon, esc, toast, copy, save } from './ui.js';
import { C, get, setEdit, undoEdit, dropEdits, allEdits, editCount, takeEdits, pageName } from './store.js';
let onoff = false; export const editing = () => onoff;
const redraw = () => document.dispatchEvent(new Event('rerender'));
const put = (p, v) => { if (!setEdit(p, v)) toast('저장 칸이 꽉 찼어요. 파일로 받아 두세요'); redraw(); };
export const startEdit = () => { onoff = true; $$('dialog').forEach(d => d.close()); redraw(); toast('글이나 아이콘을 눌러 보세요'); };
const LABEL = { brand: '주색', 'brand-soft': '연한 주색', bg: '바탕', card: '카드', ink: '글자', sub: '옅은 글자', line: '선', my: '내 정류장', 'my-soft': '연한 노랑', work: '공사', 'work-soft': '연한 주황', 'work-ink': '공사 글자', road: '길', me: '내 위치', danger: '위험', 'lv-a': '공사 초반', 'lv-b': '한창 공사 중', 'lv-c': '공사 절반 넘음', jam: '막히는 곳' };

export function editorBar() {
  $('.edbar')?.remove(); if (!onoff) return;
  const b = document.createElement('div'); b.className = 'edbar'; b.setAttribute('role', 'toolbar'); b.setAttribute('aria-label', '화면 고치기');
  b.innerHTML = `<b>${icon('pencil', 20)}고치는 중 <span>${editCount()}곳</span></b><select aria-label="고칠 화면">${Object.keys(C.site.pages).filter(p => p !== 'stop' && p !== 'article').map(p => `<option value="${esc(p)}" ${p === document.body.dataset.page ? 'selected' : ''}>${esc(pageName(p))}</option>`).join('')}</select>
    ${[['ed-color', 'palette', '색'], ['ed-undo', 'refresh', '되돌리기'], ['ed-copy', 'copy', '복사'], ['ed-save', 'download', '파일로 받기'], ['ed-load', 'upload', '불러오기'], ['ed-reset', 'x', '모두 처음으로']].map(([a, i, t]) => `<button class="btn soft" data-act="${a}">${icon(i, 18)}${t}</button>`).join('')}<button class="btn" data-act="ed-end">${icon('check', 18)}끝내기</button>`;
  $('select', b).onchange = e => { location.hash = e.target.value; }; document.body.append(b);
}
export const blockBar = (page, name, i, hidden, n) => onoff ? `<div class="blkbar" data-page="${esc(page)}" data-n="${i}"><b>${esc(C.site.blockNames[name] || name)}</b><button class="btn soft" data-act="blk-up" ${i ? '' : 'disabled'} aria-label="${esc(name)} 위로">${icon('arrow-up', 18)}</button><button class="btn soft" data-act="blk-down" ${i < n - 1 ? '' : 'disabled'} aria-label="${esc(name)} 아래로">${icon('arrow-down', 18)}</button><button class="btn soft" data-act="blk-hide">${icon(hidden ? 'eye' : 'eye-off', 18)}${hidden ? '보이기' : '숨기기'}</button></div>` : '';
const move = (b, f) => { const { page, n } = b.closest('.blkbar').dataset, a = [...C.site.pages[page]]; f(a, +n); put('site.pages.' + page, a); };
on('blk-up', b => move(b, (a, i) => { [a[i - 1], a[i]] = [a[i], a[i - 1]]; })); on('blk-down', b => move(b, (a, i) => { [a[i + 1], a[i]] = [a[i], a[i + 1]]; }));
on('blk-hide', b => move(b, (a, i) => { a[i] = a[i].startsWith('-') ? a[i].slice(1) : '-' + a[i]; }));

// 고치는 동안에는 글을 눌러도 링크로 가지 않고 고치는 창이 떠요
document.addEventListener('click', e => {
  if (!onoff || e.target.closest('dialog, .edbar, .blkbar')) return;
  const t = e.target.closest('[data-t]'), i = e.target.closest('[data-i]') || (!t && e.target.closest('a, button')?.querySelector('[data-i]')); if (!t && !i) return;
  e.preventDefault(); e.stopPropagation(); i && !t ? pickIcon(i.dataset.i) : editText(t.dataset.t);
}, true);
function editText(p) {
  const v = get(p), num = typeof v === 'number', d = dialog('글 고치기', `<form><label for="edv">${esc(p)}</label><textarea id="edv" rows="4">${esc(v)}</textarea><div class="row"><button class="btn">저장</button></div></form>`);
  $('textarea', d).select(); $('form', d).onsubmit = e => { e.preventDefault(); const s = $('textarea', d).value.trim(); if (num && !(s && Number.isFinite(+s))) return toast('숫자로 적어 주세요'); d.close(); put(p, num ? +s : s); };
}
function pickIcon(p) { const d = dialog('아이콘 바꾸기', `<div class="icons">${Object.keys(C.icons).map(n => `<button class="${get(p) === n ? 'on' : ''}" data-n="${esc(n)}" aria-label="${esc(n)}" title="${esc(n)}">${icon(n, 28)}</button>`).join('')}</div>`); d.addEventListener('click', e => { const b = e.target.closest('[data-n]'); if (b) { d.close(); put(p, b.dataset.n); } }); }
on('ed-color', () => { const d = dialog('색 바꾸기', `<div class="colors">${Object.entries(LABEL).map(([k, t]) => `<label><input type="color" data-k="${k}" value="${esc(C.site.theme[k])}">${t}</label>`).join('')}</div>`); d.addEventListener('input', e => document.documentElement.style.setProperty('--' + e.target.dataset.k, e.target.value)); d.addEventListener('change', e => put('site.theme.' + e.target.dataset.k, e.target.value)); });
on('ed-undo', () => { toast(undoEdit() ? '하나 되돌렸어요' : '되돌릴 것이 없어요'); redraw(); });
on('ed-reset', () => { const d = dialog('모두 처음으로 돌릴까요?', `<p>이 기기에서 고친 ${editCount()}곳이 사라져요.</p><div class="row"><button class="btn danger">모두 처음으로</button><button class="btn soft" data-act="dlg-close">그만두기</button></div>`); $('.danger', d).onclick = () => { dropEdits(); d.close(); redraw(); }; });
const out = () => JSON.stringify(allEdits(), null, 2);
on('ed-copy', async () => toast(await copy(out()) ? '고친 내용을 복사했어요' : '복사가 막혔어요')); on('ed-save', () => { save('edits.json', out()); toast('web/content/edits.json 에 넣으면 모두에게 보여요'); });
on('ed-load', () => { const f = document.createElement('input'); f.type = 'file'; f.accept = '.json'; f.onchange = async () => { try { takeEdits(JSON.parse(await f.files[0].text())); redraw(); toast('불러왔어요'); } catch (e) { toast('못 불러왔어요. ' + e.message); } }; f.click(); });
on('ed-end', () => { onoff = false; redraw(); toast(editCount() ? '이 기기에 저장돼 있어요' : '고치기를 끝냈어요'); });
