// 공지의 순서, 고정, 조회수. 담당자가 쓴 공지는 슈퍼베이스(notices 표)에서 받아 원래 공지 뒤에 붙여요. 표가 아직 없으면 content/notices.json만 보여요
import { C, setEdit } from './store.js';
import { config, client, session, must } from './db.js';
let rows = null; // 표를 읽었으면 Map(id → { post, pinned, views }), 못 읽었으면 null
const text = (v, n) => typeof v === 'string' ? v.trim().slice(0, n) : '';
const post = (id, p) => ({ id, live: true, kind: text(p.kind, 12) || '공지', date: /^\d{4}-\d\d-\d\d$/.test(p.date) ? p.date : '', icon: 'speakerphone', img: '', art: 'hello', photo: Object.hasOwn(C.notices.photos, p.photo) ? p.photo : '', title: text(p.title, 60), body: text(p.body, 300), full: (Array.isArray(p.full) ? p.full : []).slice(0, 12).map(x => text(x, 600)).filter(Boolean), src: C.notices.staff, url: '' });
function sync() { const l = C.notices.list; for (let i = l.length; i--;) if (l[i].live && !rows?.get(l[i].id)?.post) l.splice(i, 1); rows?.forEach((r, id) => { if (r.post && !l.some(n => n.id === id)) l.push(post(id, r.post)); }); return l; }
export const pinned = id => !!rows?.get(id)?.pinned || C.notices.pins.includes(id), views = id => rows?.get(id)?.views || 0;
// i는 C.notices.list에서의 자리예요. 화면에서 글을 고칠 때 이 자리로 찾아요
export const order = (by = 'new') => sync().map((n, i) => ({ n, i, pin: pinned(n.id) })).sort((a, b) => b.pin - a.pin || (by === 'hot' ? views(b.n.id) - views(a.n.id) : by === 'old' ? a.n.date.localeCompare(b.n.date) : 0) || b.n.date.localeCompare(a.n.date) || !!b.n.live - !!a.n.live || a.i - b.i);
export const hasViews = () => !!rows && [...rows.values()].some(r => r.views > 0);
const call = async (path, body) => { const { url, key } = await config(); if (!url || !key) throw new Error('연결 전'); const r = await fetch(`${url}/rest/v1/${path}`, { method: body ? 'POST' : 'GET', headers: { apikey: key, ...(body && { 'Content-Type': 'application/json' }) }, body: body && JSON.stringify(body), signal: AbortSignal.timeout(5000) }); if (!r.ok) throw new Error('공지 표 ' + r.status); return body ? null : r.json(); };
let ready; export const loadNotices = () => ready = read();
async function read() { try { const l = await call('notices?select=id,post,pinned,views'); rows = new Map(l.map(r => [r.id, r])); return l.length > 0; } catch (e) { console.info('담당자 공지 없이 보여 줘요: ' + e.message); return false; } }
export function seen(id) { const k = 'brumigil.seen.' + id; try { if (!rows || localStorage.getItem(k)) return; localStorage.setItem(k, '1'); } catch { return; } call('rpc/notice_seen', { p_id: id }).catch(e => console.info('조회수를 못 셈: ' + e.message)); }
// 담당자로 들어와 있고 표가 있으면 모두에게, 아니면 이 기기에만 저장해요
export async function boss() { await ready; if (!rows) return null; const sb = await client('staff'); return sb && await session(sb) ? sb : null; }
export async function write(n, pin) { const sb = await boss(); if (sb) { must(await sb.rpc('notice_save', { p_id: n.id, p_post: n, p_pin: pin })); await loadNotices(); return true; } const base = sync().filter(x => !x.live); setEdit('notices.list', [{ ...post(n.id, n), live: undefined }, ...base].map(x => JSON.parse(JSON.stringify(x)))); if (pin) setEdit('notices.pins', [...C.notices.pins, n.id]); return false; }
export async function pin(id, on) { const sb = await boss(); if (sb) { must(await sb.rpc('notice_pin', { p_id: id, p_pin: on })); await loadNotices(); if (on || !C.notices.pins.includes(id)) return true; } setEdit('notices.pins', on ? [...C.notices.pins, id] : C.notices.pins.filter(x => x !== id)); return !!sb; }
export async function drop(n) { if (n.live) { const sb = await boss(); if (!sb) throw new Error('담당자로 들어온 뒤에 지울 수 있어요'); must(await sb.rpc('notice_drop', { p_id: n.id })); await loadNotices(); return; } setEdit('notices.list', sync().filter(x => !x.live && x.id !== n.id)); }
