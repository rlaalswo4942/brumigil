// 브루미길 가입·로그인 시연. 서버 없이 이 기기에 가입한 계정으로만 로그인돼요 (카카오·네이버·구글 연동 없음)
// 간편 로그인 버튼은 각 회사 가이드를 따랐어요: 카카오 #FEE500·검정 심볼·레이블 85%·모서리 12px,
// 구글 흰 바탕·#747775 1px 테두리·#1F1F1F 글자·4색 G, 네이버 #03C75A·흰 N. 실제 연동 때 각 회사 공식 버튼 이미지로 바꿔요.
const LOGO = {
  kakao: '<svg viewBox="0 0 24 24" style="width:calc(22*var(--u));height:calc(22*var(--u))" aria-hidden="true"><path fill="#000" d="M12 3.2C6.6 3.2 2.3 6.6 2.3 10.8c0 2.7 1.8 5.1 4.5 6.4l-1 3.6c-.1.3.3.6.6.4l4.3-2.8c.4 0 .9.1 1.3.1 5.4 0 9.7-3.4 9.7-7.7S17.4 3.2 12 3.2z"/></svg>',
  google: '<svg viewBox="0 0 48 48" style="width:calc(20*var(--u));height:calc(20*var(--u))" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.6 5.4 2.6 13.2l7.9 6.2C12.4 13.7 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M46.1 24.6c0-1.6-.1-3.1-.4-4.6H24v9h12.4c-.5 2.9-2.2 5.3-4.6 6.9l7.4 5.8c4.3-4 6.9-9.9 6.9-17.1z"/><path fill="#FBBC05" d="M10.5 28.6c-.5-1.4-.8-3-.8-4.6s.3-3.2.8-4.6l-7.9-6.2C.9 16.5 0 20.1 0 24s.9 7.5 2.6 10.8l7.9-6.2z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.4-5.8c-2.1 1.4-4.8 2.3-8.5 2.3-6.3 0-11.6-4.2-13.5-10l-7.9 6.2C6.6 42.6 14.6 48 24 48z"/></svg>',
  naver: '<svg viewBox="0 0 24 24" style="width:calc(18*var(--u));height:calc(18*var(--u))" aria-hidden="true"><path fill="#fff" d="M15.6 12.8 8.1 2H2v20h6.4V11.2L15.9 22H22V2h-6.4z"/></svg>'};
const SOCIAL = [['kakao', '카카오 로그인'], ['naver', '네이버 로그인'], ['google', 'Google로 로그인']];
let joinData = { id: '', name: '' }, agree = { all: false, terms: false, privacy: false, loc: false, push: false };
// 시연용 계정: 이 기기에만 저장하고, 비밀번호는 그대로 두지 않고 해시만 남겨요
S.accts ||= []; if (S.user && !S.accts.some(a => a.id ? a.id === S.user.id : a.via === S.user.via)) { S.user = null; save(); }
const VIA = { kakao: '카카오', naver: '네이버', google: 'Google' };
const acctOf = id => S.accts.find(a => a.id && a.id === String(id).toLowerCase());
const pwHash = async (pw, salt) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(salt + pw)))].map(b => b.toString(16).padStart(2, '0')).join('');
const signIn = a => { S.user = { name: a.name, ...(a.id ? { id: a.id } : { via: a.via }) }; save(); };
const toStep = (to, page) => { setTimeout(() => location.replace(to)); return pages[page](); }; // 앞 단계를 건너뛰고 들어오면 돌려보내요
const field = (id, label, type = 'text', ph = '', extra = '') => `<label class="fl" for="${id}">${label}</label><div class="fwrap"><input class="field" id="${id}" type="${type}" placeholder="${ph}" ${extra}>${type === 'password' ? `<button type="button" class="eye" data-act="pwshow" data-for="${id}" aria-label="비밀번호 보기">${ico('eye', 's')}</button>` : ''}</div>`;
const stepBar = n => `<div class="jstep" aria-label="가입 ${n}/3단계">${[1, 2, 3].map(i => `<i class="${i <= n ? 'on' : ''}"></i>`).join('')}<span>${n} / 3</span></div>`;
const demoNote = '<p class="cap demo">시연판이라 이 기기에만 저장돼요</p>';

pages.login = () => (joinData.via = '', `<div class="login lgn">
    <div class="hel-t"><a class="back" href="#menu" aria-label="뒤로">${ico('chevron-left', 'l')}</a><a class="hel-s" href="#home">가입 없이 보기</a></div>
    <div class="lgn-a"><i class="spr wave" aria-hidden="true"></i><h1>반가워요!<br>로그인해 주세요</h1><p>내 정류장과 알림을 이 기기에 저장해요</p></div>
    <div class="lgn-b"><div class="social">${SOCIAL.map(([k, t]) => `<button class="sb ${k}" data-act="social" data-k="${k}">${LOGO[k]}<span>${t}</span></button>`).join('')}</div>
      <p class="lgn-l"><a href="#login-id">아이디로 로그인</a><i></i><a href="#join-1">아이디로 가입</a></p>
      <p class="cap demo">시연판이라 이 기기에만 저장돼요</p></div>
  </div>`);

pages['login-id'] = () => `${topBar('아이디로 로그인', '#login')}
  <form class="wrap login jn" data-act="loginid" novalidate>
    ${field('lid', '아이디', 'text', '아이디를 적어 주세요', 'autocomplete="username"')}
    ${field('lpw', '비밀번호', 'password', '비밀번호를 적어 주세요', 'autocomplete="current-password"')}
    <p role="status" class="ferr" id="lerr"></p>
    <button class="btn p mt">로그인</button>
    <p class="lg-links"><a href="#find-id">아이디 찾기</a><i></i><a href="#find-pw">비밀번호 찾기</a><i></i><a href="#join-1">가입하기</a></p>
    ${demoNote}
  </form>`;

pages['join-1'] = () => `${topBar(joinData.via ? `${VIA[joinData.via]}로 가입하기` : '가입하기', '#login')}
  <div class="wrap login jn">${joinData.via ? '' : stepBar(1)}
    <h1 class="lg-h2">약관에 동의해 주세요</h1>
    <button class="agree all" role="checkbox" aria-checked="${agree.all}" data-act="agree" data-k="all"><span class="cb">${ico('check', 's')}</span><b>모두 동의해요</b></button>
    ${[['terms', '이용약관', '필수'], ['privacy', '개인정보 수집·이용', '필수'], ['loc', '위치 정보 이용 (가까운 정류장 찾기)', '선택'], ['push', '버스·공사 알림 받기', '선택']].map(([k, t, r]) => `<button class="agree" role="checkbox" aria-checked="${agree[k]}" data-act="agree" data-k="${k}"><span class="cb">${ico('check', 's')}</span><span class="grow">${t} <em class="${r === '필수' ? 'req' : ''}">${r}</em></span><span class="chev">${ico('chevron-right', 's')}</span></button>`).join('')}
    
    <button class="btn p mt" data-act="jnext" data-to="join-2" ${agree.terms && agree.privacy ? '' : 'disabled'}>다음</button>
  </div>`;

pages['join-2'] = () => !(agree.terms && agree.privacy) ? toStep('#join-1', 'join-1') : `${topBar('가입하기', '#join-1')}
  <form class="wrap login jn" data-act="join2" novalidate>${stepBar(2)}
    <h1 class="lg-h2">아이디와 비밀번호를 정해 주세요</h1>
    <label class="fl" for="jid">아이디</label><div class="fwrap row"><input class="field" id="jid" placeholder="영문·숫자 4자 이상" autocomplete="username" value="${esc(joinData.id)}"><button type="button" class="btn s chk" data-act="idchk">중복 확인</button></div>
    <p class="fhint" id="idhint"></p>
    ${field('jpw', '비밀번호', 'password', '8자 이상', 'autocomplete="new-password" data-act="pwlive"')}
    <ul class="pwrule" id="pwrule"><li data-r="len">${ico('check', 's')}8자 이상</li><li data-r="mix">${ico('check', 's')}영문과 숫자 함께</li></ul>
    ${field('jpw2', '비밀번호 한 번 더', 'password', '같은 비밀번호를 적어 주세요', 'autocomplete="new-password"')}
    <p role="status" class="ferr" id="jerr"></p>
    <button class="btn p mt">다음</button>
  </form>`;

pages['join-3'] = () => !joinData.h ? toStep('#join-1', 'join-1') : `${topBar('가입하기', '#join-2')}
  <form class="wrap login jn" data-act="join3" novalidate>${stepBar(3)}
    <h1 class="lg-h2">어떻게 불러 드릴까요?</h1>
    ${field('jname', '부를 이름', 'text', '예: 김순자', `autocomplete="name" value="${esc(joinData.name)}"`)}
    ${field('jphone', '휴대폰 번호 (비밀번호 찾을 때 써요)', 'tel', '010-0000-0000', 'autocomplete="tel" inputmode="numeric"')}
    <button type="button" class="btn g" data-act="sendcode">${ico('send', 's')}인증번호 받기</button>
    <div id="codebox" hidden>${field('jcode', '인증번호 6자리', 'text', '숫자 6자리', 'inputmode="numeric" maxlength="6" autocomplete="one-time-code"')}<p class="fhint">시연판이라 문자는 안 가요. 아무 숫자나 6자리 넣으세요</p></div>
    <p role="status" class="ferr" id="j3err"></p>
    <button class="btn p mt">가입 마치기</button>
  </form>`;

pages['join-done'] = () => !S.user ? toStep('#login', 'login') : `${topBar('', '#home')}
  <div class="wrap login done jn">
    <i class="spr wave lg-char" aria-hidden="true"></i>
    <h1 class="lg-h">반가워요, ${esc(S.user?.name || '브루미 친구')}님</h1>
    <p class="sub">${S.user?.via ? `${{ kakao: '카카오', naver: '네이버', google: 'Google' }[S.user.via]}로 가입했어요.` : '가입을 마쳤어요.'} ${favOwn() ? '이제 버스 오는 시각을 바로 볼 수 있어요.' : '자주 타는 정류장을 고르면 홈에서 바로 보여요.'}</p>
    ${favOwn() ? `<a class="card row dstop" href="#mystop"><span class="ii y on">${ico('star')}</span><span class="grow"><b>${esc(cityMine() ? cityFavName(cityMine()) : favLabel(S.stop))}</b><small>내 정류장${favCount() > 1 ? ` ${favCount()}곳` : ''}</small></span>${ico('chevron-right')}</a>` : ''}
    <div class="done-b">${favOwn() ? '<a class="btn p" href="#home">홈으로 가기</a>' : `<a class="btn p" href="#stops">${ico('star', 's')}내 정류장 고르기</a><a class="btn g mt" href="#home">나중에 고르기</a>`}</div>
    <button class="hel-l" data-act="logout">로그아웃</button>
    ${demoNote}
  </div>`;

pages['find-pw'] = () => `${topBar('비밀번호 찾기', '#login-id')}
  <form class="wrap login jn" data-act="findpw" novalidate>
    <h1 class="lg-h2">가입할 때 적은 휴대폰 번호로<br>새 비밀번호를 정해요</h1>
    ${field('fid', '아이디', 'text', '아이디', 'autocomplete="username"')}
    ${field('fphone', '휴대폰 번호', 'tel', '010-0000-0000', 'inputmode="numeric"')}
    <p role="status" class="ferr" id="ferr"></p>
    <button class="btn p mt">인증번호 받기</button>
    <p class="lg-links"><a href="#find-id">아이디가 생각나지 않아요</a></p>
    ${demoNote}
  </form>`;
pages['find-id'] = () => `${topBar('아이디 찾기', '#login-id')}
  <form class="wrap login jn" data-act="findpw" novalidate>
    <h1 class="lg-h2">가입할 때 적은 휴대폰 번호를<br>알려 주세요</h1>
    ${field('fphone', '휴대폰 번호', 'tel', '010-0000-0000', 'inputmode="numeric"')}
    <p role="status" class="ferr" id="ferr"></p>
    <button class="btn p mt">아이디 찾기</button>
    <p class="cap mt">간편 로그인으로 가입하셨다면 그 버튼으로 로그인해 주세요.</p>
  </form>`;
Object.assign(TABS, { login: '#menu', 'login-id': '#menu', 'join-1': '#menu', 'join-2': '#menu', 'join-3': '#menu', 'join-done': '#menu', 'find-pw': '#menu', 'find-id': '#menu' });
Object.assign(TITLES, { login: '로그인', 'login-id': '아이디로 로그인', 'join-1': '가입하기', 'join-2': '가입하기', 'join-3': '가입하기', 'join-done': '가입 완료', 'find-pw': '비밀번호 찾기', 'find-id': '아이디 찾기' });

document.addEventListener('click', e => {
  const t = e.target.closest('[data-act]'); if (!t) return;
  const a = t.dataset.act;
  if (a === 'social') { const k = t.dataset.k, old = S.accts.find(x => x.via === k); if (old) { signIn(old); toast(`${VIA[k]}로 로그인했어요 (시연)`); location.hash = '#home'; } else { joinData = { id: '', name: '', via: k }; location.hash = '#join-1'; } }
  if (a === 'logout') { S.user = null; save(); toast('로그아웃했어요'); location.hash = '#login'; }
  if (a === 'pwshow') { const i = $('#' + t.dataset.for); const on = i.type === 'password'; i.type = on ? 'text' : 'password'; t.setAttribute('aria-label', on ? '비밀번호 숨기기' : '비밀번호 보기'); t.classList.toggle('on', on); }
  if (a === 'agree') { const k = t.dataset.k; if (k === 'all') { const v = !agree.all; Object.keys(agree).forEach(x => agree[x] = v); } else { agree[k] = !agree[k]; agree.all = agree.terms && agree.privacy && agree.loc && agree.push; } render(true); }
  if (a === 'jnext' && agree.terms && agree.privacy) { if (joinData.via) { const n = { via: joinData.via, name: VIA[joinData.via] + ' 사용자' }; S.accts.push(n); signIn(n); location.hash = '#join-done'; } else location.hash = '#' + t.dataset.to; }
  if (a === 'idchk') { const v = $('#jid').value.trim(), h = $('#idhint'), ok = /^[a-z0-9]{4,}$/i.test(v), dup = acctOf(v); h.className = 'fhint ' + (ok && !dup ? 'ok' : 'bad'); h.textContent = !ok ? '영문·숫자로 4자 이상 적어 주세요' : dup ? '이미 가입한 아이디예요' : '쓸 수 있는 아이디예요'; }
  if (a === 'sendcode') { const p = $('#jphone').value.replace(/\D/g, ''); if (p.length < 10) { $('#j3err').textContent = '휴대폰 번호를 끝까지 적어 주세요'; return; } $('#j3err').textContent = ''; $('#codebox').hidden = false; joinData.sent = p; t.textContent = '인증번호 다시 받기'; $('#jcode').focus(); }
});
document.addEventListener('input', e => {
  if (e.target.dataset.act !== 'pwlive') return;
  const v = e.target.value;
  document.querySelectorAll('#pwrule li').forEach(li => li.classList.toggle('ok', li.dataset.r === 'len' ? v.length >= 8 : /[a-z]/i.test(v) && /\d/.test(v)));
});
document.addEventListener('submit', async e => {
  const f = e.target, a = f.dataset.act; if (!['loginid', 'join2', 'join3', 'findpw'].includes(a)) return; e.preventDefault();
  if (['loginid', 'join2'].includes(a) && !crypto.subtle) { $(a === 'loginid' ? '#lerr' : '#jerr').textContent = '이 주소에서는 아이디 시연을 할 수 없어요. localhost로 열어 주세요'; return; }
  if (a === 'loginid') { const id = $('#lid').value.trim(), pw = $('#lpw').value, er = $('#lerr'), no = t => { if (er.isConnected) er.innerHTML = t; };
    if (!id || !pw) return no('아이디와 비밀번호를 모두 적어 주세요');
    const u = acctOf(id); if (!u) return no('가입된 아이디가 없어요. <a href="#join-1">가입하기</a>');
    if (await pwHash(pw, u.salt) !== u.h) return no('비밀번호가 달라요. 다시 확인해 주세요');
    signIn(u); toast(`${u.name}님, 반가워요`); location.hash = '#home'; }
  if (a === 'join2') { const id = $('#jid').value.trim(), p = $('#jpw').value, p2 = $('#jpw2').value, er = $('#jerr');
    if (!/^[a-z0-9]{4,}$/i.test(id)) { er.textContent = '아이디는 영문·숫자로 4자 이상 적어 주세요'; return; }
    if (p.length < 8 || !(/[a-z]/i.test(p) && /\d/.test(p))) { er.textContent = '비밀번호는 영문과 숫자를 섞어 8자 이상으로 정해 주세요'; return; }
    if (p !== p2) { er.textContent = '두 비밀번호가 달라요. 한 번 더 확인해 주세요'; return; }
    if (acctOf(id)) { er.textContent = '이미 가입한 아이디예요. 로그인해 주세요'; return; }
    const salt = crypto.randomUUID(), h = await pwHash(p, salt); joinData = { id: id.toLowerCase(), name: '', salt, h }; location.hash = '#join-3'; }
  if (a === 'join3') { const n = $('#jname').value.trim(), p = $('#jphone').value.replace(/\D/g, ''), er = $('#j3err');
    if (!n) { er.textContent = '부를 이름을 적어 주세요'; return; }
    if (!joinData.sent || joinData.sent !== p) { er.textContent = '휴대폰 번호를 적고 인증번호를 받아 주세요'; return; }
    if (!/^\d{6}$/.test($('#jcode').value.trim())) { er.textContent = '인증번호 6자리를 적어 주세요'; return; }
    const u = { id: joinData.id, name: n, salt: joinData.salt, h: joinData.h }; S.accts.push(u); joinData = { id: '', name: '' }; document.querySelector('.toast')?.remove(); signIn(u); location.hash = '#join-done'; }
  if (a === 'findpw') { const p = $('#fphone').value.replace(/\D/g, ''); if (p.length < 10) { $('#ferr').textContent = '휴대폰 번호를 끝까지 적어 주세요'; return; } toast('인증번호를 보냈어요 (시연)'); }
});
