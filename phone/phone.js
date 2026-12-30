// 가상 휴대폰. 화면 틀, 아래 단추, 알림을 맡고, 앱에는 안드로이드 앱(MainActivity.java)과 똑같은 기능(BrumiNative)을 내줘요
// 그래서 폰에 까는 앱 파일을 고치지 않고 그대로 넣을 수 있어요
(() => {
  const $ = id => document.getElementById(id), SCREEN = $('screen'), APP = $('app'), SIZE = { w: 416, h: 867, bar: 26.3 };
  const BARE = matchMedia('(max-width:500px),(max-height:500px) and (pointer:coarse)'); // 진짜 휴대폰
  let start = '', frame = null, ears = null, mouth = new Map();

  // ---------- 크기와 시계 ----------
  function fit() {
    const k = BARE.matches ? 1 : Math.max(.5, Math.min((innerHeight - 40) / SIZE.h, (document.documentElement.clientWidth - 48) / SIZE.w, 1.3));
    $('body').style.transform = BARE.matches ? 'none' : `scale(${k})`; $('fit').style.width = BARE.matches ? 'auto' : SIZE.w * k + 'px'; $('fit').style.height = BARE.matches ? 'auto' : SIZE.h * k + 'px';
  }
  function clock() {
    const d = new Date(), t = `${d.getHours() % 12 || 12}:${String(d.getMinutes()).padStart(2, '0')}`;
    document.querySelectorAll('[data-clock]').forEach(e => { e.textContent = t; }); document.querySelector('[data-day]').textContent = d.toLocaleDateString('ko-KR', { month: 'long', day: 'numeric', weekday: 'long' });
  }

  // ---------- 홈, 최근, 뒤로 ----------
  const at = () => SCREEN.dataset.at;
  function show(to) { if (at() === 'app' && to !== 'app') quiet(); SCREEN.dataset.at = to; shade(false); sheet(); }
  function open(hash = '') {
    if (!start) return;
    if (!frame) {
      frame = document.createElement('iframe'); frame.title = '전주버스ON 앱'; frame.allow = 'microphone; geolocation; camera; autoplay; fullscreen'; frame.src = start + hash;
      SCREEN.classList.add('wait'); frame.onload = () => SCREEN.classList.remove('wait'); APP.append(frame); APP.classList.add('on');
    } else if (hash) { const l = frame.contentWindow.location; if (l.pathname === new URL(start, location).pathname) l.hash = hash; else l.href = new URL(start + hash, location).href; }
    show('app'); frame.focus();
  }
  function close() { quiet(); frame?.remove(); frame = null; APP.classList.remove('on'); show('home'); }
  function back() {
    if (!$('sheet').hidden) return sheet(); if (!$('shade').hidden) return shade(false); if (at() !== 'app') return home();
    // 앱 안에서 앞 화면이 있을 때만 뒤로 가요. 모르는 브라우저에서는 이 사이트 밖으로 나가 버리지 않게 홈으로 가요
    const n = frame.contentWindow.navigation; if (n?.canGoBack) n.back(); else home();
  }
  function home() { if (!BARE.matches) show('home'); } // 진짜 휴대폰에서는 폰 홈 화면을 안 그려서, 앱을 닫으면 빈 화면만 남아요
  // 앱이 뒤로 가면 듣기와 읽기를 멈춰요 (MainActivity의 onStop)
  function quiet() { ears?.stop(true, 'aborted'); try { frame?.contentWindow.speechSynthesis?.cancel(); } catch {} mouth.clear(); }

  // ---------- 알림 ----------
  const notes = new Map(); let headT = 0, toastT = 0;
  function card(id, n) {
    const c = document.createElement('div'), b = document.createElement('button'), s = document.createElement('small'), t = document.createElement('b'), p = document.createElement('span');
    c.className = 'card'; b.type = 'button'; s.textContent = '전주버스ON'; t.textContent = n.t; p.textContent = n.b; b.append(s, t, p); b.onclick = () => { if (!n.stay) drop(id); $('heads').replaceChildren(); open(n.hash); }; c.append(b);
    if (n.off) { const o = document.createElement('button'); o.type = 'button'; o.className = 'off'; o.textContent = '안내 끄기'; o.onclick = () => { $('heads').replaceChildren(); n.off(); }; c.append(o); }
    return c;
  }
  function paint() { $('dot').toggleAttribute('hidden', !notes.size); $('shade').replaceChildren(...[...notes].reverse().map(([id, n]) => card(id, n))); if (!notes.size) { const p = document.createElement('p'); p.textContent = '새 알림이 없어요'; $('shade').append(p); } }
  function drop(id) { notes.delete(id); paint(); }
  function notify(id, n) { notes.delete(id); notes.set(id, n); paint(); if (n.stay) return; $('heads').replaceChildren(card(id, n)); $('heads').dataset.id = id; clearTimeout(headT); headT = setTimeout(() => $('heads').replaceChildren(), 8000); }
  function shade(on) { $('shade').hidden = !on; $('status').classList.toggle('up', on); $('status').setAttribute('aria-expanded', on); if (on) $('heads').replaceChildren(); }
  function toast(t) { $('toast').textContent = t; $('toast').classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => $('toast').classList.remove('on'), 3000); }
  function sheet(t, b, img) { const s = $('sheet'), was = !s.hidden; s.hidden = !t; if (!t) { if (was && at() === 'app') frame?.focus(); return; } $('sheet-t').textContent = t; $('sheet-b').textContent = b; for (const k of ['sheet-i', 'sheet-a']) $(k).hidden = !img; if (img) { $('sheet-i').src = img; $('sheet-a').href = img; } $('sheet-x').focus(); }

  // ---------- 승차 알림 (RideService.java와 같은 순서) ----------
  // 언제 알릴지는 앱의 ride.js가 정하고(보이지 않는 ride.html), 여기서는 시계, 위치, 알림만 맡아요
  let ride = null;
  function rideStart(tell) {
    if (ride) return; const f = document.createElement('iframe'); f.hidden = true; f.src = new URL('ride.html', new URL(start.replace(/app\/brumigil\/.*$/, ''), location)).href;
    const me = ride = { f, gps: 'off', at: null, line: '', born: Date.now() }; document.body.append(f);
    (function beat() {
      if (ride !== me) return; let o = null; try { const R = f.contentWindow.BrumiRide; o = R && R.tick(me.at); } catch (e) { console.warn('승차 알림', e); }
      if (!o) { if (Date.now() - me.born > 60000) { notify('bye', { t: '안내를 이어 가지 못해 껐어요', b: '앱을 열어 버스를 다시 골라 주세요.', hash: '#alerts' }); return rideEnd(); } me.t = setTimeout(beat, 1000); return; }
      me.born = Date.now(); for (const m of o.say) notify(m.k === 'end' ? 'bye' : 'say', { t: m.t, b: m.b, hash: '#alerts', off: m.k === 'end' ? null : rideOff });
      if (o.end) return rideEnd();
      if (o.line !== me.line) { me.line = o.line; notify('line', { t: o.title || '전주버스ON 승차 알림', b: o.line, hash: '#alerts', stay: true, off: rideOff }); }
      if (o.gps !== me.gps) { me.gps = o.gps; navigator.geolocation?.clearWatch(me.w); me.w = o.gps === 'off' ? undefined : navigator.geolocation?.watchPosition(p => { me.at = { lat: p.coords.latitude, lng: p.coords.longitude, acc: p.coords.accuracy, v: p.coords.speed || 0, t: p.timestamp }; }, e => { if (e.code === 1) tell('ride', 'noplace'); }, { enableHighAccuracy: true, maximumAge: 5000 }); }
      me.t = setTimeout(beat, o.gps === 'fast' ? 5000 : 15000);
    })();
  }
  function rideEnd() { if (!ride) return; clearTimeout(ride.t); if (ride.w !== undefined) navigator.geolocation.clearWatch(ride.w); ride.f.remove(); ride = null; if ($('heads').dataset.id === 'say') $('heads').replaceChildren(); notes.delete('line'); notes.delete('say'); paint(); }
  function rideOff() { try { ride?.f.contentWindow.BrumiRide?.stop(); } catch {} rideEnd(); }

  // ---------- 앱에 내주는 기능: MainActivity.java의 Bridge와 이름이 같아요 ----------
  // native.js가 앱 화면마다 불러요. 듣기와 읽기는 그 화면(w)의 브라우저 기능을 써요
  function native(w) {
    const SR = w.SpeechRecognition || w.webkitSpeechRecognition, syn = w.speechSynthesis, Utter = w.SpeechSynthesisUtterance;
    const tell = (k, v) => { try { w.__brumi?.(k, v); } catch (e) { console.warn(e); } };
    return {
      inset: () => BARE.matches ? 0 : SIZE.bar,
      listen(lang, max) {
        if (!SR) return void setTimeout(() => tell('error', 'service-not-allowed')); ears?.stop(true); syn?.cancel();
        const r = new SR(); let over = false; const end = (k, v) => { if (over) return; over = true; if (ears === me) ears = null; tell(k, v); };
        const me = ears = { r, stop(drop, why) { if (!drop) return r.stop(); if (why) end('error', why); over = true; if (ears === me) ears = null; r.abort(); } };
        r.lang = lang; r.interimResults = true; r.maxAlternatives = max; r.onstart = () => { if (!over) tell('start', 0); };
        r.onresult = e => { const l = [...e.results], done = l.at(-1).isFinal, t = done && l.length === 1 ? [...l[0]].map(x => x.transcript) : [l.map(x => x[0].transcript).join('')]; if (!over && t[0]) done ? end('final', t) : tell('partial', t); };
        r.onerror = e => end('error', e.error); r.onend = () => end('error', 'no-speech');
        try { r.start(); } catch { end('error', 'aborted'); }
      },
      stopListen(drop) { ears?.stop(drop); },
      speak(id, text, rate) {
        if (!syn) return void setTimeout(() => tell('said', id)); const u = new Utter(text); u.lang = 'ko-KR'; u.rate = rate; u.voice = syn.getVoices().find(v => /^ko/i.test(v.lang)) || null;
        mouth.set(id, u); u.onend = u.onerror = e => { mouth.delete(id); if (!/^(canceled|interrupted)$/.test(e.error)) tell('said', id); }; // 끊은 말은 다 읽었다고 알리지 않아요(폰 앱과 같아요)
        syn.speak(u); // mouth에 담아 두지 않으면 크롬이 말하는 중에 지워 끝난 줄 몰라요
      },
      hush() { syn?.cancel(); mouth.clear(); },
      share(png, title) { sheet(title || '그림 보내기', '휴대폰에서는 여기서 카카오톡이나 문자로 보내요.', 'data:image/png;base64,' + png); },
      rideStart: () => rideStart(tell), rideStop: rideEnd, rideOff: () => false,
    };
  }
  const call = n => sheet(n, '휴대폰에서는 전화가 걸려요. 여기는 체험 화면이라 걸지 않아요.');
  window.phone = { native, call, toast, notify, back };

  // ---------- 단추 ----------
  $('icon').onclick = () => open(); $('gohome').onclick = () => show('home'); $('back').onclick = back; $('recent').onclick = () => show(at() === 'recent' ? frame ? 'app' : 'home' : 'recent');
  $('close').onclick = close; APP.onclick = () => { if (at() === 'recent') show('app'); }; $('status').onclick = () => shade($('shade').hidden); $('sheet-x').onclick = () => sheet();
  $('reset').onclick = () => { Object.keys(sessionStorage).filter(k => /^(brumigil|brumigil-ride|brumigo\..+)$/.test(k)).forEach(k => sessionStorage.removeItem(k)); location.reload(); }; // 앱이 적어 둔 것만 지워요. 같은 탭에서 연 담당자 사이트의 로그인(brumigil.sb.staff)은 남겨요
  addEventListener('keydown', e => { if (e.key === 'Escape') back(); }); addEventListener('resize', fit); BARE.addEventListener('change', () => { fit(); if (BARE.matches) open(); });
  fit(); clock(); setInterval(clock, 1000); paint();
  fetch('app.json', { cache: 'no-cache' }).then(r => r.json()).then(j => { start = j.start; if (BARE.matches) open(); }).catch(() => toast('앱을 불러오지 못했어요. 새로 고침해 주세요.'));
})();
