// 앱 오류 보내기: 앱을 만든 사람에게 가요. 길이나 정류장의 불편(제보, #report)과는 다른 것이에요
//   보내는 것은 화면에 보이는 그대로예요: 고른 것, 적은 글, 사진, 이상했던 화면, 휴대폰 정보(끌 수 있어요)
//   위치, 내 정류장, AI에게 물어본 말, 이름은 담지 않아요. 서버가 받았다고 답했을 때만 "보냈어요"라고 해요
ICONS.bug ??= '<path d="M9 9v-1a3 3 0 0 1 6 0v1"/><path d="M8 9h8a6 6 0 0 1 1 3v3a5 5 0 0 1 -10 0v-3a6 6 0 0 1 1 -3"/><path d="M3 13l4 0"/><path d="M17 13l4 0"/><path d="M12 20l0 -6"/><path d="M4 19l3.35 -2"/><path d="M20 19l-3.35 -2"/><path d="M4 7l3.75 2.4"/><path d="M20 7l-3.75 2.4"/>';
const APP_VER = '0.8'; // 오류가 어느 판에서 났는지 알려면 CHANGELOG에 app-v0.N을 더할 때 같이 올려요
const BUG_KINDS = [['time', '시각이 틀려요', '예) 102번이 10분 뒤라고 했는데 안 왔어요'], ['blank', '화면이 안 떠요', '예) 지도가 하얗게만 나와요'], ['tap', '눌러도 안 돼요', '예) 별표를 눌러도 안 담겨요'], ['look', '글씨가 깨져요', '예) 정류장 이름이 잘려요'], ['info', '안내가 틀려요', '예) 정류장 위치가 달라요'], ['etc', '그 밖에', '무엇이 이상했는지 적어 주세요']];
const BUG_PAGES = [['home', '홈'], ['mystop', '정류장'], ['trip', '길 찾기'], ['map', '지도'], ['ask', 'AI 물어보기'], ['alerts', '알림'], ['notice', '공지사항'], ['first', '타는 법'], ['brt', 'BRT 알아보기'], ['trees', '나무 이사'], ['family', '공유하기'], ['menu', '메뉴'], ['etc', '다른 화면']];
Object.assign(TABS, { bug: '#menu' }); Object.assign(TITLES, { bug: '앱 오류 보내기' });

// 마지막으로 난 오류 한 줄만 기억해요(저장하지 않아요). 주소는 파일 이름만 남겨요
let bugErr = '';
const bugCut = s => String(s || '').replace(/https?:\/\/[^\s)]*\/([^/\s)?]*)(\?[^\s):]*)?/g, '$1').slice(0, 160);
addEventListener('error', e => { if (e.message) bugErr = bugCut(`${e.message} (${e.filename || ''}:${e.lineno || 0})`); });
addEventListener('unhandledrejection', e => { bugErr = bugCut(e.reason?.message || e.reason); });

let bug = null, bugPhone = '', bugOpen = null; // bugOpen: 서버가 오류를 받고 있나요 (null은 아직 모름)
const bugNew = () => ({ kind: '', page: bugFrom(), text: '', info: true, pics: [], state: '', say: '' });
// 메뉴로 오기 바로 전에 보던 화면
function bugFrom() {
  const h = [...trail].reverse().filter(Boolean).map(x => x[0].slice(1)).find(x => !/^(menu|bug)$/.test(x)) || 'home', p = { stops: 'mystop', stop: 'mystop', work: 'map' }[h.split('-')[0]] || h.split('-')[0];
  return BUG_PAGES.some(x => x[0] === p) ? p : 'etc';
}
// 휴대폰 이름과 운영체제. 크롬은 이름을 숨기고(K) 따로 물어야 알려 줘요
async function bugWho() {
  const u = navigator.userAgent, a = u.match(/Android ([\d.]+)(?:; ([^;)]+))?/), i = u.match(/(iPhone|iPad).*? OS (\d+)_(\d+)/); let name = a ? (a[2] || '').replace(/ Build\/.*/, '') : '', ver = a?.[1];
  if (a && (!name || name === 'K')) { const d = await navigator.userAgentData?.getHighEntropyValues?.(['model', 'platformVersion']).catch(() => null); name = d?.model || ''; ver = parseInt(d?.platformVersion) || ver; }
  const os = a ? `안드로이드 ${ver}` : i ? `iOS ${i[2]}.${i[3]}` : /Windows/.test(u) ? '윈도우' : /Mac OS/.test(u) ? '맥' : '다른 기기';
  const by = window.BrumiNative ? '' : (u.match(/SamsungBrowser\/\d+/) || u.match(/Edg\/\d+/) || u.match(/CriOS\/\d+/) || u.match(/Chrome\/\d+/) || u.match(/Version\/\d+(?=.*Safari)/) || [''])[0].replace('SamsungBrowser/', '삼성 인터넷 ').replace('Edg/', '엣지 ').replace(/(CriOS|Chrome)\//, '크롬 ').replace('Version/', '사파리 ');
  return [name || (i ? i[1] : ''), os, by].filter(Boolean).join(' · ');
}
const bugInfo = () => [['phone', '휴대폰', bugPhone || '확인하는 중'], ['ver', '앱', `${APP_VER}${window.BrumiNative ? '' : ' (웹으로 봄)'}`], ['view', '화면', `${innerWidth}x${innerHeight}, 글자 ${sizeName(sizeShown())}`], ['err', '오류 기록', bugErr || '없음']];

pages.bug = () => {
  bug ??= bugNew(); const b = bug, k = BUG_KINDS.find(x => x[0] === b.kind);
  if (!bugPhone) bugWho().then(t => { bugPhone = t; const el = $('[data-bi=phone]'); if (el) el.textContent = t; });
  if (bugOpen !== true) BugNet.open().then(o => { if (o === bugOpen) return; bugOpen = o; if (location.hash === '#bug' && bug?.state === '') bugDraw(); });
  if (b.state === 'sent') return `${topBar('앱 오류 보내기', '#menu')}<div class="wrap"><section class="card bugok">${ico('circle-check', 'l')}<h2 tabindex="-1">보냈어요</h2><p>${b.say || '알려 주셔서 고마워요.'}</p><a class="btn s" href="#${b.page === 'etc' ? 'home' : b.page}">보던 화면으로</a></section></div>`;
  return `${topBar('앱 오류 보내기', '#menu')}
  <div class="wrap">
    <form class="card bugf" data-bug="form">
      <h2 id="bug-k">무엇이 이상했나요?</h2>
      <div class="bugk" role="group" aria-labelledby="bug-k">${BUG_KINDS.map(([v, t]) => `<button type="button" data-bug="kind" data-v="${v}" aria-pressed="${v === b.kind}">${t}</button>`).join('')}</div>
      <label class="bugr"><span>어느 화면이었나요?</span><span class="bugp"><select data-bug="page">${BUG_PAGES.map(([v, t]) => `<option value="${v}"${v === b.page ? ' selected' : ''}>${t}</option>`).join('')}</select>${ico('chevron-right', 's')}</span></label>
      <label class="bugt"><span>자세히 적기<small>안 적어도 돼요</small></span><textarea rows="3" maxlength="300" data-bug="text" placeholder="${(k || BUG_KINDS[0])[2]}">${esc(b.text)}</textarea></label>
      <div class="bugc">${b.pics.map((x, i) => `<span><img src="${x.url}" alt="넣은 사진 ${i + 1}"><button type="button" data-bug="drop" data-v="${i}" aria-label="사진 ${i + 1} 빼기">${ico('x', 's')}</button></span>`).join('')}${b.pics.length < BUG_MAX ? `<label>${ico('photo')}사진<input type="file" accept="image/*" multiple data-bug="pic" aria-label="사진 넣기, ${BUG_MAX}장까지"></label>` : ''}<small>이름, 얼굴, 전화번호는 가려 주세요</small></div>
      <button type="button" class="bugr" role="switch" aria-checked="${b.info}" data-bug="info"><span>휴대폰 정보 같이 보내기</span><span class="sw"></span></button>
      <dl class="bugi"${b.info ? '' : ' hidden'}>${bugInfo().map(([id, t, v]) => `<div><dt>${t}</dt><dd data-bi="${id}">${esc(v)}</dd></div>`).join('')}</dl>
      <p class="bugs${bugOpen === false ? ' off' : ''}" role="status">${bugOpen === false ? '아직 보낼 수 없어요. 받을 준비를 하고 있어요.' : b.say}</p>
      <button class="btn p"${b.state === 'busy' || bugOpen === false ? ' disabled' : ''}>${b.state === 'busy' ? '보내는 중' : '보내기'}</button>
    </form>
    <p class="bugn">길이나 정류장이 불편했다면 <a href="#report">불편한 곳 제보</a>로 알려 주세요.</p>
  </div>`;
};

// 사진: 휴대폰에서 작게 다시 그려요. 이때 찍은 곳과 시각 같은 숨은 정보가 지워져요. 화면 캡처의 작은 글씨가 읽히게 긴 쪽을 1600으로 둬요
const BUG_MAX = 2;
async function bugShrink(f) {
  const b = await createImageBitmap(f, { imageOrientation: 'from-image' }), k = Math.min(1, 1600 / Math.max(b.width, b.height)), c = Object.assign(document.createElement('canvas'), { width: Math.round(b.width * k), height: Math.round(b.height * k) });
  c.getContext('2d').drawImage(b, 0, 0, c.width, c.height); b.close();
  for (const q of [.8, .6, .4]) { const o = await new Promise(ok => c.toBlob(ok, 'image/jpeg', q)); if (o && o.size < 6e5) return o; } throw new Error('너무 큰 사진');
}
async function bugAdd(files) {
  const b = bug; if (b.pics.length + files.length > BUG_MAX) toast(`사진은 ${BUG_MAX}장까지 넣을 수 있어요`);
  for (const f of files.slice(0, BUG_MAX - b.pics.length)) try { const blob = await bugShrink(f); if (b.pics.length < BUG_MAX) b.pics.push({ blob, url: URL.createObjectURL(blob) }); } catch { toast('이 사진은 열 수 없어요. 다른 사진을 골라 주세요'); }
  if (bug === b && location.hash === '#bug') bugDraw();
}
const bugDrop = l => l.forEach(x => URL.revokeObjectURL(x.url));

// 보내기. 글을 먼저 보내고, 받은 번호표(key)로 사진을 올려요. 못 올린 사진 수를 돌려줘요. 서버가 받았다고 답하지 않으면 모두 실패로 봐요
const BugNet = {
  conf: () => fetch('../../web/go/live.json').then(r => r.json()),
  // 받고 있으면 true, 닫혀 있거나 서버에 아직 없으면(app_bugs.sql을 넣기 전) false, 인터넷이 안 되면 null
  async open() { try { const c = await this.conf(); if (!c.url || !c.key) return false; const r = await fetch(`${c.url}/rest/v1/rpc/bug_open`, { method: 'POST', signal: AbortSignal.timeout?.(8000), headers: { apikey: c.key, 'Content-Type': 'application/json' }, body: '{}' }); return r.ok ? await r.json() === true : r.status === 404 ? false : null; } catch { return null; } },
  async send(body, blobs) {
  const c = await this.conf(); if (!c.url || !c.key) throw new Error('연결 전');
  const post = async (path, data, type = 'application/json') => { const r = await fetch(c.url + path, { method: 'POST', signal: AbortSignal.timeout?.(type === 'image/jpeg' ? 30000 : 10000), headers: { apikey: c.key, 'Content-Type': type }, body: data }), j = await r.json().catch(() => null); if (!r.ok) throw Object.assign(new Error(j?.message || r.status), { ours: /[가-힣]/.test(j?.message || '') }); return j; };
  const key = await post('/rest/v1/rpc/send_bug', JSON.stringify(body)); let bad = 0;
  for (const [i, x] of blobs.entries()) try { await post(`/storage/v1/object/bugs/${key}/${i + 1}.jpg`, x, 'image/jpeg'); } catch (e) { bad++; console.warn('사진을 못 보냄: ' + e.message); }
  if (bad < blobs.length) await post('/rest/v1/rpc/bug_photos', JSON.stringify({ p_key: key })).catch(() => { bad = blobs.length; });
  return bad;
  } };
async function bugSend() {
  const b = bug, text = b.text.trim(); if (b.state === 'busy' || bugOpen === false) return;
  if (!b.kind && !text && !b.pics.length) { b.say = '하나만 골라 주세요.'; return bugDraw(); }
  b.state = 'busy'; b.say = ''; bugDraw();
  try { const bad = await BugNet.send({ p_kind: b.kind || 'etc', p_page: b.page, p_text: text, p_info: b.info ? Object.fromEntries(bugInfo().map(([id, , v]) => [id, v])) : {} }, b.pics.map(x => x.blob)); b.state = 'sent'; b.say = bad ? '글은 잘 갔는데 사진은 못 보냈어요.' : ''; bugDrop(b.pics); b.pics = []; }
  catch (e) { b.state = ''; b.say = e.ours ? esc(e.message) : '못 보냈어요. 인터넷을 확인하고 다시 눌러 주세요. 적은 글은 그대로 있어요.'; }
  if (bug === b && location.hash === '#bug') { bugDraw(); if (b.state === 'sent') { scrollTo(0, 0); $('.bugok h2')?.focus({ preventScroll: true }); } }
}
function bugDraw() { const a = document.activeElement?.dataset, at = a?.bug && `[data-bug=${a.bug}]${a.v ? `[data-v=${a.v}]` : ''}`; render(true); if (at) $(at)?.focus({ preventScroll: true }); }
document.addEventListener('click', e => { const t = e.target.closest('[data-bug]'), d = t?.dataset; if (!t || !bug) return; if (d.bug === 'kind') { bug.kind = bug.kind === d.v ? '' : d.v; bug.say = ''; bugDraw(); } if (d.bug === 'drop') { bugDrop(bug.pics.splice(+d.v, 1)); bugDraw(); } if (d.bug === 'info') { bug.info = !bug.info; bugDraw(); } });
document.addEventListener('input', e => { const k = e.target.dataset?.bug; if (bug && (k === 'text' || k === 'page')) bug[k] = e.target.value; });
document.addEventListener('change', e => { if (bug && e.target.dataset?.bug === 'pic') bugAdd([...e.target.files]); });
document.addEventListener('submit', e => { if (e.target.dataset.bug !== 'form') return; e.preventDefault(); bugSend(); });
addEventListener('hashchange', () => { if (location.hash !== '#bug' && bug?.state === 'sent') bug = null; else if (location.hash === '#bug' && bug && !bug.text && !bug.kind && !bug.pics.length) { bug = null; render(); } }); // 다 보냈으면 새로 시작하고, 쓰던 글은 남겨 둬요
