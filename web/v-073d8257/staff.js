// 담당자 사이트(staff.html). 시민 사이트와 따로 열어요. 화면은 blocks/adminmain.js, 누가 읽고 쓸 수 있는지는 서버(supabase/*.sql)가 정해요
import { load, C, S, saveMe } from './lib/store.js';
import { $, on } from './lib/ui.js';
import { openLog, watchLog } from './lib/logview.js';
import { loadNotices } from './lib/notices.js';
import desk from './blocks/adminmain.js';
if (window.top !== window) throw new Error('담당자 사이트는 다른 사이트 안에서 열 수 없어요');
const html = document.documentElement, big = () => html.classList.toggle('big', S.big);
$('#font').media = 'all'; on('log', openLog); on('big', () => { S.big = !S.big; saveMe(); big(); }); watchLog();
Promise.all([load(), loadNotices()]).then(() => {
  for (const [k, v] of Object.entries(C.site.theme)) if (/^[a-z-]+$/.test(k)) html.style.setProperty('--' + k, v);
  big(); $('#main').innerHTML = desk.html(); desk.mount($('#main'));
}).catch(e => { console.error('담당자 화면을 못 그림: ' + e.message); $('#main').innerHTML = '<div class="wrap"><h1>화면을 불러오지 못했어요</h1><p>인터넷을 확인하고 새로 고쳐 주세요.</p></div>'; });
