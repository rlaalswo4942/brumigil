// 긴 제보 글을 짧게. AI가 있으면 AI가, 없으면 글에서 중요한 문장만 골라요 (AI가 아니에요)
export const MIN = 30;
const EMPTY = /^(안녕|수고|감사|고맙|부탁\s?드|잘 부탁|죄송)/, KEY = /막|위험|공사|차도|인도|정류장|횡단보도|표지|안내|신호|턱|파인|깨|넘어|미끄|어두|소음|먼지|없|안 보|고장|휠체어|유모차|어르신|아이|옮|버스/;
const cut = (s, n) => s.length <= n ? s : s.slice(0, n - 1).replace(/\s+\S*$/, '') + '…';
export function pickOut(text) {
  const all = String(text).split(/(?<=[.!?。])\s+|\n+/).map(s => s.trim()).filter(s => s.length > 3 && !EMPTY.test(s)); if (!all.length) return cut(String(text).trim(), 90);
  const best = all.map((s, i) => [i, (s.match(new RegExp(KEY, 'g')) || []).length + (/세요|바랍니다|해 줘/.test(s) ? 1.5 : 0) - s.length / 200]).sort((a, b) => b[1] - a[1]).slice(0, 2).map(x => x[0]).sort((a, b) => a - b);
  return cut(best.map(i => all[i]).join(' '), 120);
}
// AI가 쓴 요약에 원래 글에 없는 숫자가 있거나, 더 길거나, 우리말이 아니면 버려요
export function safeBrief(out, text) {
  const s = String(out || '').replace(/<think>[\s\S]*?<\/think>/g, '').replace(/\*\*|^\s*(요약\s*:|[-•"“])\s*|["”]\s*$/g, '').replace(/\s+/g, ' ').trim(), num = /\d+(?:\.\d+)?/g, had = new Set(String(text).match(num) || []);
  return s.length < 5 || s.length >= String(text).length || !/[가-힣]/.test(s) || /[\u3040-\u30ff\u4e00-\u9fff]/.test(s) || !(s.match(num) || []).every(n => had.has(n)) ? '' : s;
}
