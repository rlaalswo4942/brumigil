// 담당자 화면에서 제보를 놓는 자리와 순서. 화면 없이 계산만 해서 시험할 수 있어요
// 0 답할 것, 1 확인 중, 2 처리 완료. 모든 제보가 셋 중 한 곳에만 있어요
export const bucket = r => r.state === 2 ? 2 : r.waiting ? 0 : 1;
// 답할 것은 안전 제보 먼저, 그다음 오래 기다린 순서. 나머지는 최근 순서
export const line = (rooms, b) => rooms.filter(r => bucket(r) === b).sort((x, y) => b ? y.last.localeCompare(x.last) : (y.kind === 'safe') - (x.kind === 'safe') || x.last.localeCompare(y.last));
export const ago = (t, now = Date.now()) => { const m = Math.max(1, Math.round((now - new Date(t)) / 6e4)); return m < 60 ? `${m}분 전` : m < 1440 ? `${Math.floor(m / 60)}시간 전` : `${Math.floor(m / 1440)}일 전`; };
