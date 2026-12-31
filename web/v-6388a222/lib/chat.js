// 브루미 챗봇. 자료에서 찾은 답을 먼저 보여 주고, 피아가 풀어 쓴 말은 뒤에 붙여요
import { $, on, esc, icon, T, api, toast } from './ui.js';
import { pop } from './motion.js';
import { C, S, loadDocs } from './store.js';
import { makeAsk } from './ask.js';
let log = [], open = false, local, rec, group = 0, noServer = false; // GitHub 호스팅에는 AI 서버가 없어서 한 번 확인한 뒤로는 화면에서 바로 찾아요
const localAsk = async q => { if (!local) { const [docs, a, d] = await Promise.all([loadDocs(), ...['aliases', 'dialect_ko_jeonbuk'].map(f => fetch(`../rag/${f}.json`).then(r => r.json()))]); local = makeAsk({ docs, aliases: a.aliases, dialect: d.map, content: { work: C.work, trees: C.trees, brt: C.brt, stops: C.stops, faq: C.faq } }); } return local(q); };
// 가까운 정류장을 묻는 말에는 지금 계신 곳에서 가까운 정류장으로 답해요 (nearme.js). "경기전 근처 정류장"처럼 모르는 장소나 다른 이야기가 섞이면 아니에요. 앱(app/brumigil/here.js)과 같은 말을 써요
const NEAR_FILL = /에서|어디(에|서|로|야|예요|에요|죠|지|인지|인가요?|일까요?|냐)?|(알려|찾아|가르쳐|보여|말해) ?(줘요?|주세요|줄래요?|봐요?)?|있(는|어요?|나요?|니|을까요?|지)|뭐(야|예요|가)?|몇 ?(군데|개)|타(요|야|면|지|나요|는)?( ?(해요?|돼요?|되나요?|되죠|하나요?|하죠|하지))?|탈까요?|탈 ?수|가야|가면|지금|현재|여기|이곳|위치|계신|제일|가장|(내|제|나|우리)(?! ?(정류장|집))|가까운|가까이|근처|주변|버스|정류장|정거장/g;
const isNear = q => /가까운|가까이|근처|주변|(내|우리) ?정류장|어디.*(타|탈)/.test(q) && /정류장|정거장|타|탈/.test(q) && !q.replace(/(내|우리) ?(정류장|집)/g, '').replace(NEAR_FILL, '').replace(/^[이가은는을를의좀데곳요야지에도로해줘\s?!.,~]*$/, '');
const TRIP = /가는|가려|갈라|갈려|가고 ?싶|가야|어떻게 가|데려다|까지/; // 길을 묻는 말이면 '말로 길 찾기'(go/)로 이어 줘요
const answer = m => (m.r && m.r.kind !== 'when' && m.r.kind !== 'sos' && TRIP.test(m.r.asked ?? m.q) ? `<a class="btn" href="go/?q=${encodeURIComponent(m.r.asked ?? m.q)}">${icon('map-pin', 18)}${T('chat.trip')}</a>` : '') + said(m);
const said = m => { const r = m.r; if (!r) return `<p class="dim">${T('chat.wait')}</p>`; if (r.kind === 'unknown') return `<b>${T('chat.unknown')}</b><p>${T('chat.unknownHelp')}</p>`;
  return `<b>${esc(r.big)}</b>${r.kind === 'sos' ? `<p><a class="btn danger" href="tel:119">${icon('phone', 20)}${T('chat.sosCall')}</a></p>` : ''}${m.say ? `<p>${esc(m.say)}</p>` : ''}<dl>${r.lines.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl>${r.go ? `<a class="btn soft" href="#${esc(r.go)}" data-act="chat-go">${icon('arrow-right', 18)}화면에서 보기</a>` : ''}
    ${r.sources?.length ? `<details><summary>${T('chat.src')} ${r.sources.length}개</summary><ul>${r.sources.slice(0, 4).map(s => `<li>${esc(s.text)}</li>`).join('')}</ul></details>` : ''}<small>${T(m.say ? 'chat.by.pia' : 'chat.by.search')}</small>`; };
const qs = () => C.chat.groups[group].ask.map((q, i) => `<button class="chip" data-act="quick" data-q="${esc(q)}">${T(`chat.groups.${group}.ask.${i}`)}</button>`).join('');
function draw() {
  const el = $('#chat'), box = $('.cform input', el), draft = box?.value || '', typing = draft && box === document.activeElement, at = typing && [box.selectionStart, box.selectionEnd]; el.className = open ? 'open' : ''; // 답을 기다리며 쓰던 글은 지우지 않아요
  if (!open) { el.innerHTML = `<button class="brumi" data-act="chat" aria-label="${esc(C.chat.bubble)}, ${esc(C.chat.open)}"><span class="bub"><b>${esc(C.chat.bubble)}</b><small>${esc(C.chat.bubbleTo)}</small></span><img src="img/brumi-wave.webp" alt="" width="84" height="80"></button>`; return; }
  el.innerHTML = `<div class="chatbox" role="dialog" aria-label="${esc(C.chat.name)}"><div class="chead"><img src="img/brumi-smile.webp" alt="" width="40" height="40"><b>${T('chat.name')}</b><button class="x" data-act="chat" aria-label="닫기">${icon('x')}</button></div>
    <div class="clog" aria-live="polite"><div class="msg">${T('chat.hello')}</div>${log.map(m => `<div class="msg me">${esc(m.q)}</div><div class="msg">${answer(m)}</div>`).join('')}
    <div class="qfloat" aria-live="off"><div class="qtabs" role="group" aria-label="질문 종류">${C.chat.groups.map((g, i) => `<button data-act="qgroup" data-n="${i}" aria-pressed="${i === group}">${T(`chat.groups.${i}.name`)}</button>`).join('')}</div><div class="quick">${qs()}</div></div></div>
    <form class="cform"><button type="button" class="btn soft mic" data-act="mic" aria-label="말로 묻기" title="말한 소리는 브라우저 회사의 받아쓰기를 거쳐요">${icon('microphone')}</button><input aria-label="질문" maxlength="200" autocomplete="off" placeholder="${esc(C.chat.placeholder)}"><button class="btn" aria-label="보내기">${icon('send')}</button></form></div>`;
  $('form', el).onsubmit = e => { e.preventDefault(); const i = $('input', el), q = i.value; i.value = ''; ask(q); };
  if (draft) { const i = $('.cform input', el); i.value = draft; if (typing) { i.focus({ preventScroll: true }); i.setSelectionRange(...at); } }
  // 마우스 바퀴로도 옆으로 넘겨요. 끝에 닿으면 대화가 움직여요
  $('.qfloat', el).onwheel = e => { const r = e.target.closest('.qtabs,.quick'); if (!r || e.ctrlKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return; const was = r.scrollLeft; r.scrollLeft += e.deltaY; if (r.scrollLeft !== was) e.preventDefault(); };
  const l = $('.clog', el), last = l.querySelectorAll('.msg.me'); if (last.length) l.scrollTop = last[last.length - 1].offsetTop - 8;
}
export async function ask(q) {
  q = q.trim(); if (!q) return; const m = { q }; log = [...log.slice(-19), m]; open = true; draw(); let server = true;
  try { if (noServer) throw new Error('서버 없음'); m.r = await api('ask', { q }, { ms: 5000 }); } catch (e) { server = false; noServer ||= e.code === 404 || e.code === 405; console.warn('AI 서버 대신 화면에서 찾음: ' + e.message); try { m.r = await localAsk(q); } catch (x) { console.error('답을 못 찾음: ' + x.message); m.r = { kind: 'unknown', lines: [] }; } }
  if (m.r.kind === 'unknown' && isNear(q)) { server = false; m.r = await import('./nearme.js').then(x => x.nearMe()).catch(x => { console.error('가까운 정류장을 못 찾음: ' + x.message); return m.r; }); }
  draw(); if (innerWidth > 720) $('#chat input')?.focus(); else if (document.activeElement === document.body) $('#chat .quick .chip')?.focus({ preventScroll: true }); // 휴대폰은 글자판이 튀어나오지 않게 질문 단추로 돌아가요
  if (server && m.r.kind !== 'unknown') api('say', { q }, { ms: 22000 }).then(s => { if (s.say) { m.say = s.say; const el = open && document.querySelectorAll('.clog .msg:not(.me)')[log.indexOf(m) + 1]; if (el && log.includes(m)) { const was = $('details', el)?.open; el.innerHTML = answer(m); if (was) $('details', el).open = true; } } }).catch(e => console.warn('피아 말 못 받음: ' + e.message));
}
export function initChat() { draw(); document.addEventListener('rerender', draw);
  // 휴대폰에서 아래로 읽는 동안에는 단추를 숨겨 글을 가리지 않아요 (chat.css의 .reading). 말풍선은 처음 한 번만 보여 줘요 (.met)
  let y = scrollY; addEventListener('scroll', () => { const now = Math.max(0, scrollY), end = now + innerHeight >= document.documentElement.scrollHeight - 80; if (Math.abs(now - y) < 8 && !end) return; document.body.classList.toggle('reading', now > y && now > 80 && !end); if (now > 80) document.body.classList.add('met'); y = now; }, { passive: true }); }
on('chat', () => { open = !open; draw(); pop(open ? $('.chatbox') : $('.brumi'), '100% 100%'); (open ? $('#chat input') : $('.brumi')).focus(); }); on('quick', b => ask(b.dataset.q)); on('qgroup', b => { group = +b.dataset.n; document.querySelectorAll('.qtabs button').forEach(x => x.setAttribute('aria-pressed', x === b)); const q = $('.quick'); q.innerHTML = qs(); q.scrollLeft = q.scrollTop = 0; }); on('chat-go', () => { if (innerWidth <= 720) { open = false; draw(); } }); on('ask-stop', b => ask(b.dataset.q));
on('mic', b => { const R = window.SpeechRecognition || window.webkitSpeechRecognition; if (!R) return toast(C.chat.noVoice); if (rec) return rec.stop(); rec = new R(); rec.lang = 'ko-KR'; b.classList.add('on'); toast(C.chat.listening); rec.onresult = e => ask(e.results[0][0].transcript); rec.onerror = e => toast(e.error === 'not-allowed' ? '마이크를 허락해 주세요' : '잘 못 들었어요. 다시 해 주세요'); rec.onend = () => { rec = null; $('#chat .mic')?.classList.remove('on'); }; rec.start(); });
