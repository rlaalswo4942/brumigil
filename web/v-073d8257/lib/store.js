// 글(content/*.json) + 화면에서 고친 내용(edits)을 합쳐서 하나로 줘요
const FILES = ['site', 'map', 'home', 'work', 'stops', 'brt', 'trees', 'notices', 'chat', 'faq', 'report', 'admin', 'icons'];
const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };
export const C = {}, D = {};
export const pageName = p => C.site.nav.find(n => n.id === p)?.text || C.site.titles[p] || p;
let base = {}, shared = {}, edits = read('brumigil.edits', {});
export const S = Object.assign({ stop: null, big: false, side: true, seen: [] }, read('brumigil.me', {}));
export const saveMe = () => write('brumigil.me', S);

const json = async f => { const r = await fetch(f); if (!r.ok) throw new Error(`${f} ${r.status}`); return r.json(); };
const bad = k => k === '__proto__' || k === 'constructor' || k === 'prototype';
export const get = path => path.split('.').reduce((o, k) => o?.[k], C);
function put(o, path, v) { const ks = path.split('.'); if (ks.some(bad)) return; let p = o; for (const k of ks.slice(0, -1)) { p = p?.[k]; if (p == null || typeof p !== 'object') return; } p[ks.at(-1)] = v; }
// 고친 값이 원래 자료와 같은 모양인지. 모양이 다르면 화면이 멈출 수 있어 받지 않아요
const OPT = ['go', 'photo', 'spare', 'nums', 'vs', 'flow', 'pts', 'show']; // 공지마다 있을 수도 없을 수도 있는 칸
const same = (b, v) => b === undefined ? ['string', 'number'].includes(typeof v) : b === null ? v === null || (Array.isArray(v) && v.length === 2 && v.every(Number.isFinite)) : v == null || typeof b !== typeof v || Array.isArray(b) !== Array.isArray(v) ? false : Array.isArray(b) ? v.every(x => same(b[0], x)) : typeof b === 'object' ? Object.keys(v).every(k => !bad(k)) && Object.keys(b).every(k => (OPT.includes(k) && v[k] === undefined) || same(b[k], v[k])) : true;
const fits = (p, v) => { const ks = p.split('.'); return ks.length > 1 && FILES.includes(ks[0]) && !ks.some(bad) && same(ks.reduce((x, k) => x?.[k], base), v); };
const good = o => Object.fromEntries(Object.entries(o && typeof o === 'object' && !Array.isArray(o) ? o : {}).filter(([p, v]) => fits(p, v) || console.warn('모양이 달라 뺀 수정: ' + p)));
function merge() { for (const f of FILES) C[f] = structuredClone(base[f]); for (const src of [shared, edits]) for (const [p, v] of Object.entries(src)) put(C, p, structuredClone(v)); }
export async function load() {
  const got = await Promise.all(FILES.map(f => json(`v-073d8257/content/${f}.json`))); FILES.forEach((f, i) => { base[f] = got[i]; });
  shared = good(await json('v-073d8257/content/edits.json').catch(e => { console.error('v-073d8257/content/edits.json 을 못 읽어 빼고 보여 줘요: ' + e.message); return {}; })); edits = good(edits); const ver = base.site?.version; if (!S.ver || S.ver === ver) S.ver = ver; else if (!keep()) console.warn('저장 공간이 모자라 옛 수정을 그대로 둬요'); else { S.ver = ver; const nav = Object.fromEntries(Object.entries(edits).filter(([p]) => p.startsWith('site.nav.'))); edits = nav; write('brumigil.edits', edits); console.info('판이 바뀌어 메뉴 수정만 남기고 초기화했어요: ' + ver); } saveMe(); merge();
}
// 지도와 정류장 자료. 앱 자료에서 웹이 쓰는 것만 골라 둔 content/geo.json 하나만 받아요 (만들기: node web/server/geo.mjs)
let geo; export const loadGeo = () => geo ??= json('v-073d8257/content/geo.json').then(g => { Object.assign(D, g); D.stop = Object.fromEntries(D.docs.filter(m => m.type === 'stop').map(m => [m.name, m])); return D; }).catch(e => { geo = null; throw e; });
// 브루미가 답을 찾는 자료 전체. 서버 없이 화면에서 답할 때만 받아요
export const loadDocs = async () => { const r = await fetch('../rag/kb/docs.jsonl'); if (!r.ok) throw new Error('docs ' + r.status); return (await r.text()).trim().split('\n').map(l => JSON.parse(l)); };

// 고치기 전 모습을 20개까지 남겨 하나씩 되돌려요
const HIST = 'brumigil.hist', keep = () => write(HIST, [...read(HIST, []), edits].slice(-20));
export const setEdit = (path, v) => { keep(); edits = { ...edits }; delete edits[path]; edits[path] = v; /* 맨 뒤로 보내 나중에 고친 것이 이기게 */ put(C, path, structuredClone(v)); return write('brumigil.edits', edits); };
export const dropEdits = () => { keep(); edits = {}; write('brumigil.edits', edits); merge(); };
export const undoEdit = () => { const h = read(HIST, []); if (!h.length) return false; edits = good(h.pop()); write(HIST, h); write('brumigil.edits', edits); merge(); return true; };
export const allEdits = () => ({ ...shared, ...edits });
export const origin = path => shared[path] ?? path.split('.').reduce((o, k) => o?.[k], base); // 이 기기에서 고치기 전의 값
export const editCount = () => Object.keys(edits).length;
export function takeEdits(o) { if (!o || typeof o !== 'object' || Array.isArray(o)) throw new Error('수정 파일이 아니에요'); const x = Object.entries(o).find(([p, v]) => !fits(p, v)); if (x) throw new Error(`맞지 않는 항목: ${x[0]}`); keep(); edits = { ...edits, ...o }; write('brumigil.edits', edits); merge(); }
