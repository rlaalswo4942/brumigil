// 전주시 전체 정류장. 자료와 계산은 '말로 길 찾기'(go/)의 것을 같이 써요. 지도를 열거나 이름을 적을 때만 받아요
export let CITY = null; let ask;
const script = f => new Promise((ok, no) => { const s = document.createElement('script'); s.src = f; s.onload = ok; s.onerror = () => no(new Error('못 받음 ' + f)); document.head.append(s); });
export const loadCity = () => ask ??= Promise.all([fetch('go/bus.json').then(r => { if (!r.ok) throw new Error('go/bus.json ' + r.status); return r.json(); }), script('go/route.js')]).then(([d]) => (CITY = d)).catch(e => { ask = null; console.warn('전체 정류장을 못 받음: ' + e.message); return null; });
export const G = () => globalThis.BrumiGo;
export const cityName = i => CITY.stops[i][0].split('.').map(s => s.trim()).filter(Boolean).join(' · ');
export const cityBuses = (i, date = new Date()) => { const now = date.getHours() * 60 + date.getMinutes(); return G().board(CITY, i, date).map(x => ({ no: x.no, to: x.to, left: x.at == null ? null : Math.floor(x.at - now), at: x.at })); };
