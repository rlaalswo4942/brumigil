// 화면 조각을 만들 때 쓰는 작은 도구
import { C, get } from './store.js';
export const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)];
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
// T('home.try.title'): 고칠 수 있는 글. 화면 고치기를 켜면 눌러서 바꿀 수 있어요
export const T = path => `<span data-t="${esc(path)}">${esc(get(path))}</span>`;
export const icon = (name, size = 24) => `<svg class="ic" aria-hidden="true" style="--s:${size}" viewBox="0 0 24 24"><path d="${esc(C.icons?.[name] || C.icons?.['info-circle'] || '')}"/></svg>`;
// I('site.nav.0.icon'): 고칠 수 있는 아이콘
export const I = (path, size) => `<span class="ico" data-i="${esc(path)}">${icon(get(path), size)}</span>`;
export const link = (url, path, cls = 'btn soft') => /^https:\/\//.test(url) ? `<a class="${cls}" href="${esc(url)}" target="_blank" rel="noopener">${T(path)}${icon('external-link', 18)}<span class="sr">(새 창)</span></a>` : '';
// 밖으로 가는 링크 묶음 (전주시, 안전신문고 등)
export const links = (l, path) => `<div class="links">${l.map((x, i) => /^https:\/\//.test(x.url) ? `<a href="${esc(x.url)}" target="_blank" rel="noopener">${I(`${path}.${i}.icon`, 26)}<span><b>${T(`${path}.${i}.title`)}</b><small>${T(`${path}.${i}.text`)}</small></span>${icon('external-link', 18)}<span class="sr">(새 창)</span></a>` : '').join('')}</div>`;
export const short = s => String(s).replace(/^기린대로[\s.]*/, '').split('.')[0].trim();
let tt; export function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('on'), 3200); }
export async function copy(text) { try { await navigator.clipboard.writeText(text); return true; } catch { const a = document.createElement('textarea'); a.value = text; (document.querySelector('dialog[open]') || document.body).append(a); a.select(); let ok = false; try { ok = document.execCommand('copy'); } catch {} a.remove(); return ok; } }
export function save(name, text) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); }
export async function api(path, body, { method = body ? 'POST' : 'GET', headers = {}, ms = 8000 } = {}) { const r = await fetch('../api/' + path, { method, signal: AbortSignal.timeout(ms), headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...headers }, body: body && JSON.stringify(body) }); const j = await r.json().catch(() => ({})); if (!r.ok) throw Object.assign(new Error(j.error || '서버 답이 이상해요'), { code: r.status }); return j; }
// 가운데 뜨는 창. 닫으면 누르던 곳으로 돌아가요
export function dialog(title, html, cls = '') { const d = document.createElement('dialog'); d.className = 'dlg ' + cls; d.setAttribute('aria-label', title); d.innerHTML = `<button class="x" data-act="dlg-close" aria-label="닫기">${icon('x')}</button><h2>${esc(title)}</h2>${html}`; d.addEventListener('close', () => d.remove()); d.addEventListener('click', e => { if (e.target === d) d.close(); }); $('#layer').append(d); d.showModal(); return d; }
// 지금 화면에서 기준 화면의 1칸이 몇 픽셀인지 (styles/base.css의 --u). 지도처럼 CSS로 못 정하는 크기에 곱해요
export const unit = () => parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--u')) || 1;
// 누름 처리: 각 조각이 on('이름', 함수)로 등록해요
const acts = {}; export const on = (name, f) => { acts[name] = f; };
document.addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (b && acts[b.dataset.act]) { if (b.tagName !== 'A') e.preventDefault(); acts[b.dataset.act](b, e); } });
on('dlg-close', b => b.closest('dialog').close());
