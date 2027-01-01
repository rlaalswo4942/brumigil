// 공지의 순서, 고정, 조회수. 담당자가 쓴 공지는 슈퍼베이스(notices 표)에서 받아 원래 공지 뒤에 붙여요. 표가 아직 없으면 content/notices.json만 보여요
import { C, setEdit, origin } from './store.js';
import { config, client, session, must } from './db.js';
let rows = null; // 표를 읽었으면 Map(id → { post, pinned, views }), 못 읽었으면 null
const text = (v, n) => typeof v === 'string' ? v.trim().slice(0, n) : '';
const post = (id, p) => ({ id, live: true, kind: text(p.kind, 12) || '공지', date: /^\d{4}-\d\d-\d\d$/.test(p.date) ? p.date : '', icon: 'speakerphone', img: '', art: 'hello', photo: Object.hasOwn(C.notices.photos, p.photo) ? p.photo : '', title: text(p.title, 60), body: text(p.body, 300), full: (Array.isArray(p.full) ? p.full : []).slice(0, 12).map(x => text(x, 600)).filter(Boolean), src: C.notices.staff, url: '' });
function sync() { const l = C.notices.list; for (let i = l.length; i--;) if (l[i].live && !rows?.get(l[i].id)?.post) l.splice(i, 1); rows?.forEach((r, id) => { if (!r.post) return; const i = l.findIndex(n => n.id === id); if (i < 0) l.push(post(id, r.post)); else if (l[i].live) l[i] = post(id, r.post); }); return l; }
export const pinned = id => !!rows?.get(id)?.pinned || C.notices.pins.includes(id), views = id => rows?.get(id)?.views || 0;
// i는 C.notices.list에서의 자리예요. 화면에서 글을 고칠 때 이 자리로 찾아요
export const order = (by = 'new') => sync().map((n, i) => ({ n, i, pin: pinned(n.id) })).sort((a, b) => b.pin - a.pin || (by === 'hot' ? views(b.n.id) - views(a.n.id) : by === 'old' ? a.n.date.localeCompare(b.n.date) : 0) || b.n.date.localeCompare(a.n.date) || !!b.n.live - !!a.n.live || a.i - b.i);
export const hasViews = () => !!rows && [...rows.values()].some(r => r.views > 0);
const call = async (path, body) => { const { url, key } = await config(); if (!url || !key) throw new Error('연결 전'); const r = await fetch(`${url}/rest/v1/${path}`, { method: body ? 'POST' : 'GET', headers: { apikey: key, ...(body && { 'Content-Type': 'application/json' }) }, body: body && JSON.stringify(body), signal: AbortSignal.timeout(5000) }); if (!r.ok) throw new Error('공지 표 ' + r.status); return body ? null : r.json(); };
let ready; export const loadNotices = () => ready = read();
async function read() { try { const l = await call('notices?select=id,post,pinned,views'); rows = new Map(l.map(r => [r.id, r])); return l.length > 0; } catch (e) { console.info('담당자 공지 없이 보여 줘요: ' + e.message); return false; } }
export function seen(id) { const k = 'brumigil.seen.' + id; try { if (!rows || localStorage.getItem(k)) return; localStorage.setItem(k, '1'); } catch { return; } call('rpc/notice_seen', { p_id: id }).catch(e => console.info('조회수를 못 셈: ' + e.message)); }
// 공지는 담당자 사이트에서만 써요. 연결이 안 되면 이 기기에만 몰래 저장하지 않고 못 올렸다고 알려요
export async function boss() { await ready; if (!rows) await loadNotices(); if (!rows) return null; const sb = await client('staff'); return sb && await session(sb) ? sb : null; }
const staffOnly = async () => { const sb = await boss(); if (!sb) throw new Error('연결이 끊겼거나 로그인이 끝났어요. 새로 고친 뒤 다시 해 주세요'); return sb; };
// 서버가 받은 일은 화면에도 바로 적어 둬요. 바로 뒤에 목록을 못 받아도 옛 목록을 보고 또 올리지 않게요
const note = (id, x) => { rows.set(id, { id, post: null, pinned: null, views: 0, ...rows.get(id), ...x }); return loadNotices(); };
export async function write(n, pin) { must(await (await staffOnly()).rpc('notice_save', { p_id: n.id, p_post: n, p_pin: pin })); await note(n.id, { post: n, pinned: pin }); }
export async function pin(id, on) { const pins = C.notices.pins, local = !on && pins.includes(id); if (!on && origin('notices.pins')?.includes(id)) throw new Error('저장소에서 고정한 공지라 여기서는 풀 수 없어요'); must(await (await staffOnly()).rpc('notice_pin', { p_id: id, p_pin: on })); const kept = !local || setEdit('notices.pins', pins.filter(x => x !== id)); await note(id, { pinned: on }); if (!kept) throw new Error('고정은 풀었지만 이 기기에 저장할 자리가 없어요. 새로 고치면 다시 고정돼 보일 수 있어요'); }
// 지운 공지는 담당자만 서버에서 받아요. 다시 올리면 오늘 날짜로 모두에게 보여요
// 서버에 지운 때를 적는 칸(gone)이 없으면 지운 공지가 아주 없어져요. 그때는 지우지 않고 할 일을 알려요
const kept = r => { if (r.error?.code === '42703') throw new Error('지운 공지를 남겨 둘 자리가 아직 없어요. 슈퍼베이스에서 새 notices.sql을 먼저 실행해 주세요'); return must(r); };
export async function trash() { return kept(await (await staffOnly()).from('notices').select('id,post,gone').not('gone', 'is', null).order('gone', { ascending: false }).limit(200)).filter(r => r.post).map(r => ({ ...post(r.id, r.post), raw: r.post, gone: r.gone })); }
export const again = n => write({ ...n.raw, id: n.id, date: today() }, false);
export const today = () => new Date().toLocaleDateString('sv-SE');
export async function drop(n) { if (n.live) { const sb = await staffOnly(); kept(await sb.from('notices').select('gone').limit(1)); must(await sb.rpc('notice_drop', { p_id: n.id })); rows.delete(n.id); await loadNotices(); return; } setEdit('notices.list', sync().filter(x => !x.live && x.id !== n.id)); }
