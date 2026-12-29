// 기린대로 모양 계산: 호남제일문에서 몇 m인지(axis) ↔ 지도 위 자리
import { D, C } from './store.js';
const K = 111320, cos = Math.cos(35.84 * Math.PI / 180);
export const dist = (a, b) => Math.hypot((a[0] - b[0]) * K, (a[1] - b[1]) * K * cos);
let line, pts;
export function build() {
  if (pts) return;
  const fine = D.b.layers.girin.map(f => { const o = []; for (let i = 0; i < f.length; i += 2) { const p = [f[i], f[i + 1]], q = o.at(-1); if (q) { const n = Math.floor(dist(q, p) / 30); for (let k = 1; k <= n; k++) o.push([q[0] + (p[0] - q[0]) * k / (n + 1), q[1] + (p[1] - q[1]) * k / (n + 1)]); } o.push(p); } return o; }), all = fine.flat();
  const A = D.d.axis.filter(a => all.some(p => dist(p, [a[1], a[2]]) < 90)); line = []; // 옆길에 있는 정류장(종합경기장 등)은 길 모양 계산에서 빼요
  // 길 양쪽 정류장을 가까운 것끼리 묶어 가운데 선을 만들어요
  for (let i = 0; i < A.length;) { let j = i; while (j < A.length && A[j][0] - A[i][0] < 160) j++; const g = A.slice(i, j), m = k => g.reduce((s, x) => s + x[k], 0) / g.length; line.push([m(0), m(1), m(2)]); i = j; }
  const at = p => { let best = [1e9, 0]; for (let i = 1; i < line.length; i++) { const a = line[i - 1], b = line[i], dx = (b[1] - a[1]) * K, dy = (b[2] - a[2]) * K * cos, px = (p[0] - a[1]) * K, py = (p[1] - a[2]) * K * cos, t = Math.max(0, Math.min(1, (px * dx + py * dy) / (dx * dx + dy * dy))), d = Math.hypot(px - t * dx, py - t * dy); if (d < best[0]) best = [d, a[0] + t * (b[0] - a[0])]; } return best; };
  pts = fine.map(o => o.map(p => [...p, ...at(p)])).filter(o => Math.abs(o.at(-1)[3] - o[0][3]) > .5 * dist(o[0], o.at(-1))); // 옆으로 꺾인 토막은 빼요
}
export const road = (from = -1e9, to = 1e9) => pts.flatMap(l => { const out = []; let cur = []; for (const p of l) { if (p[2] < 110 && p[3] >= from && p[3] <= to) cur.push([p[0], p[1]]); else { if (cur.length > 1) out.push(cur); cur = []; } } if (cur.length > 1) out.push(cur); return out; });
export function spot(m) { let best = null; for (const l of pts) for (const p of l) { const d = Math.abs(p[3] - m) + p[2] / 4; if (!best || d < best[0]) best = [d, p[0], p[1]]; } const near = pts.flat().filter(p => Math.abs(p[3] - m) < 25 && p[2] < 120); return near.length ? [near.reduce((s, p) => s + p[0], 0) / near.length, near.reduce((s, p) => s + p[1], 0) / near.length] : [best[1], best[2]]; }
export const stopSpot = c => Array.isArray(c.pos) ? c.pos : spot(c.axis);
// 중앙정류장에 짝이 되는 지금 길가 정류장 (사진 있는 것 먼저)
export const sideStops = c => D.d.axis.filter(a => Math.abs(a[0] - c.axis) <= 400).sort((a, b) => (b[3] === c.near) - (a[3] === c.near) || Math.abs(a[0] - c.axis) - Math.abs(b[0] - c.axis));
export const buses = c => (D.stop[c.near]?.routes || '').split(/[,;]\s*/).filter(Boolean);
export const pct = () => { const s = C.work.sections, t = s.reduce((a, x) => a + x.len, 0); return Math.round(s.reduce((a, x) => a + x.pct * x.len, 0) / t); };
// 공정률에 따라 색과 말을 골라요. 기준은 content/work.json 의 levels
export const level = p => C.work.levels.find(l => p < l.upto) || C.work.levels.at(-1);
// 이름이 같은 정류장은 길을 따라 놓인 순서로 구분해요 (번호가 커질수록 한옥마을 쪽)
export const stopName = c => String(c.near).replace(/^기린대로[\s.]*/, '').split('.').join(' · ');
export const stopSide = c => { const g = C.stops.central.filter(x => x.near === c.near), i = g.indexOf(c); return g.length < 2 ? '' : i === 0 ? '호남제일문 쪽' : i === g.length - 1 ? '한옥마을 쪽' : '가운데'; };
export const stopArea = c => stopSide(c) ? `${stopSide(c)} · ${c.dong}` : `${c.gu} ${c.dong}`;
export const dday = () => { const [y, m, d] = C.work.openDate.split('-').map(Number), n = new Date(); return Math.max(0, Math.round((new Date(y, m - 1, d) - new Date(n.getFullYear(), n.getMonth(), n.getDate())) / 864e5)); };
