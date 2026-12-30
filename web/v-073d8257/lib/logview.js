// 오류 기록 창과 "문제가 생겼어요" 알림
import { $, dialog, copy, toast, on, esc, icon } from './ui.js';
import { C, editCount } from './store.js';
const text = () => window.BrumiLog.text({ 버전: C.site?.version || '모름', '고친 곳': `${editCount()}개` });
export async function openLog() {
  const d = dialog('오류 기록', `<p>아래 단추로 복사해서 개발자에게 붙여 넣어 주세요. 질문과 제보 글, 내 위치는 들어 있지 않아요.</p><div class="row"><button class="btn" data-act="log-copy">${icon('copy', 20)}오류 기록 복사</button><button class="btn soft" data-act="log-clear">기록 비우기</button></div><pre id="logtext" tabindex="0">불러오는 중</pre>`, 'wide');
  $('#logtext', d).textContent = await text();
}
on('log-copy', async () => toast(await copy(await text()) ? '복사했어요. 붙여 넣기만 하면 돼요' : '복사가 막혔어요. 글을 끌어서 복사해 주세요'));
on('log-clear', async () => { window.BrumiLog.clear(); $('#logtext').textContent = await text(); });
let shown = false;
export function watchLog() { window.BrumiLog.on(() => { if (shown) return; shown = true; const b = document.createElement('div'); b.className = 'warn'; b.innerHTML = `${icon('alert-triangle', 20)}<span>${esc('화면 일부에 문제가 생겼어요')}</span><button class="btn soft" data-act="log">기록 보기</button><button class="x" data-act="warn-off" aria-label="닫기">${icon('x', 20)}</button>`; document.body.append(b); }); }
on('warn-off', b => { b.closest('.warn').remove(); shown = false; });
