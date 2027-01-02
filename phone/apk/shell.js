// 안드로이드 앱에서만 먼저 켜지는 파일. 앱 화면(app/)은 고치지 않고, 앱 안 브라우저에 없는 기능만 이어 줘요
(function () {
  var N = window.BrumiNative; if (!N) return;
  // ---------- 오래된 폰에 없는 기능 채우기 ----------
  if (!Object.groupBy) Object.groupBy = function (l, f) { var o = Object.create(null), i = 0; Array.from(l).forEach(function (x) { var k = f(x, i++); (o[k] = o[k] || []).push(x); }); return o; };
  function put(p, k, f) { if (!p[k]) Object.defineProperty(p, k, { value: f, configurable: true, writable: true }); }
  function at(i) { i = Math.trunc(i) || 0; return this[i < 0 ? this.length + i : i]; } put(Array.prototype, 'at', at); put(String.prototype, 'at', at);
  put(Array.prototype, 'findLastIndex', function (f) { for (var i = this.length - 1; i >= 0; i--) if (f(this[i], i, this)) return i; return -1; });

  // ---------- 듣기: 폰의 음성인식 ----------
  var rec = null;
  function Rec() { this.lang = 'ko-KR'; this.interimResults = false; this.maxAlternatives = 1; this.l = {}; }
  Rec.prototype.addEventListener = function (k, f) { (this.l[k] = this.l[k] || []).push(f); };
  Rec.prototype.fire = function (k, e) { e = e || {}; e.type = k; if (this['on' + k]) this['on' + k](e); (this.l[k] || []).forEach(function (f) { f(e); }); };
  Rec.prototype.start = function () { if (rec) throw new Error('이미 듣고 있어요'); rec = this; N.listen(this.lang, this.maxAlternatives); };
  Rec.prototype.stop = function () { if (rec === this) N.stopListen(false); };
  Rec.prototype.abort = function () { if (rec !== this) return; rec = null; N.stopListen(true); var me = this; setTimeout(function () { me.fire('error', { error: 'aborted' }); me.fire('end'); }, 0); };
  window.SpeechRecognition = window.webkitSpeechRecognition = Rec;

  // ---------- 읽어 주기: 폰의 목소리 ----------
  var said = {}, id = 0, S;
  function Utter(t) { this.text = t || ''; this.lang = 'ko-KR'; this.rate = 1; this.volume = 1; this.voice = null; }
  S = { speaking: false, pending: false, paused: false, getVoices: function () { return [{ name: '휴대폰 목소리', lang: 'ko-KR', default: true, localService: true, voiceURI: 'phone' }]; }, addEventListener: function () {}, removeEventListener: function () {}, pause: function () {}, resume: function () {},
    speak: function (u) { if (!String(u.text).trim() || !u.volume) { if (u.onend) setTimeout(function () { u.onend({}); }, 0); return; } said[++id] = u; S.speaking = true; N.speak(String(id), String(u.text), +u.rate || 1); },
    cancel: function () { var o = said; said = {}; S.speaking = false; N.hush(); Object.keys(o).forEach(function (k) { if (o[k].onerror) o[k].onerror({ error: 'canceled' }); }); } };
  Object.defineProperty(window, 'speechSynthesis', { value: S, configurable: true }); window.SpeechSynthesisUtterance = Utter;

  // 폰에서 오는 소식
  window.__brumi = function (k, v) {
    if (k === 'inset') return inset(v);
    if (k === 'ride') return dispatchEvent(new CustomEvent('brumiride', { detail: v })); // 승차 알림: 앱 화면(ride-ui.js)이 들어요
    var u = said[v], r = rec;
    if (k === 'said') { delete said[v]; S.speaking = Object.keys(said).length > 0; if (u && u.onend) u.onend({}); return; }
    if (!r) return;
    if (k === 'start') r.fire('start');
    if ((k === 'partial' && r.interimResults) || k === 'final') { var l = v.map(function (t) { return { transcript: t, confidence: 1 }; }); l.isFinal = k === 'final'; r.fire('result', { results: [l], resultIndex: 0 }); }
    if (k === 'error') r.fire('error', { error: v });
    if (k === 'final' || k === 'error') { if (rec === r) rec = null; r.fire('end'); }
  };

  // ---------- 그림 공유하기 ----------
  navigator.canShare = function (d) { return !!(d && d.files && d.files.length === 1 && d.files[0].type === 'image/png'); };
  navigator.share = function (d) { return new Promise(function (ok, no) { if (!navigator.canShare(d)) return no(new Error('그림 한 장만 보낼 수 있어요')); var f = new FileReader(); f.onload = function () { N.share(String(f.result).split(',')[1], d.title || ''); ok(); }; f.onerror = no; f.readAsDataURL(d.files[0]); }); };

  // ---------- 폰 맨 위(시계가 있는 줄) 뒤까지 화면 넓히기 ----------
  // 그 줄의 높이를 --bar로 받아요. 그림과 지도는 줄 뒤까지 올리고, 글자와 단추는 줄 바로 아래에서 시작해요
  function inset(px) { document.documentElement.style.setProperty('--bar', (+px || 0) + 'px'); }
  if (N.inset) inset(N.inset());
  document.addEventListener('DOMContentLoaded', function () {
    var css, b = document.createElement('div'); b.id = 'shell-bar';
    css = '#shell-bar{position:fixed;top:0;left:0;right:0;height:var(--bar,0px);z-index:40;background:#f1f5f3;opacity:0;transition:opacity .2s;pointer-events:none}#shell-bar.on{opacity:1}' +
      (('/' + location.pathname.split('/apk/')[1]).indexOf('/app/brumigil/') ? 'body{padding-top:var(--bar,0px)}' :
        '.app{padding-top:var(--bar,0px)}.app .hero,.app .mapp,.app .hel{margin-top:calc(0px - var(--bar,0px))}.app .hero .bar{padding-top:calc(var(--bar,0px) + 4px)}' +
        '.app .mapp{height:calc(100vh - var(--tab));height:calc(100dvh - var(--tab))}.app .mapp .mtop{top:calc(var(--bar,0px) + 4px)}.app .mapp .mz{margin-top:var(--bar,0px)}' +
        '.app .hel{padding-top:calc(var(--bar,0px) + 4px)}body:has(.login) .toast{top:calc(var(--bar,0px) + 76px)}');
    // '말로 길 찾기'는 보안 규칙이 <style>을 막아서 이 방법으로 넣어요. 오래된 폰은 이게 없어 전처럼 넣어요
    try { var c = new CSSStyleSheet(); c.replaceSync(css); document.adoptedStyleSheets = [c]; } catch (e) { var s = document.createElement('style'); s.textContent = css; document.head.appendChild(s); }
    document.body.appendChild(b);
    // 내려 읽을 때는 글자가 시계와 겹치지 않게 줄에 바탕을 깔아요
    function scrolled() { b.className = scrollY > 8 ? 'on' : ''; } scrolled(); addEventListener('scroll', scrolled, { passive: true });
  });

  // ---------- 앱 첫 화면의 '말로 길 찾기' 단추 ----------
  if (('/' + location.pathname.split('/apk/')[1]).indexOf('/app/brumigil/') !== 0) return;
  document.addEventListener('DOMContentLoaded', function () {
    var a = document.createElement('a'), c = document.createElement('style'); a.id = 'shell-voice'; a.href = '../../web/go/';
    a.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5a3 3 0 0 1 6 0v5a3 3 0 0 1-6 0zM5 10a7 7 0 0 0 14 0M8 21h8M12 17v4"/></svg>말로 길 찾기';
    // 브루미와 내 정류장 카드 사이에 카드와 같은 너비로 크게 둬요. 크기는 앱과 같은 단위(--u, --z)라 글자 크기 단추를 따라가요. 카드가 풍경에서 내려오니 카드 윗줄은 흰색이어야 배경과 나뉘어요
    c.textContent = '#shell-voice{position:relative;z-index:4;display:flex;align-items:center;justify-content:center;gap:calc(10*var(--u));min-height:calc(64*var(--u));margin:calc(-30*var(--u)) calc(16*var(--u)) calc(12*var(--u));border-radius:calc(20*var(--u));background:var(--brand);color:#fff;font-size:calc(20*var(--u)*var(--z));font-weight:700;letter-spacing:-.02em;text-decoration:none}html.large #shell-voice{font-size:calc(22*var(--u)*var(--z))}#shell-voice svg{flex:none;width:calc(30*var(--u));height:calc(30*var(--u));fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}' +
      '#shell-voice+.next{margin-top:0}#shell-voice+.next .hd{background:#fff}#shell-voice+.ridec{margin:0 calc(16*var(--u));padding:calc(18*var(--u))}.home1{padding-bottom:calc(14*var(--u))}' +
      // 단추만큼의 자리는 풍경에서 덜어요. 532와 551은 단추, 카드, 말풍선, 위 단추가 차지하는 높이라, 남은 높이에 맞춰 브루미가 작아지고 말풍선이 위 단추에 닿지 않아요
      'html .home1>.hero{--hw:max(calc(150*var(--u)),min(66vw,calc(284*var(--u)),calc((100vh - var(--tab) - var(--bar,0px) - 532*var(--u))*1.37)));flex-basis:calc(var(--hw)*.73 + 209*var(--u) + var(--bar,0px))}html.large .home1>.hero{--hw:max(calc(150*var(--u)),min(62vw,calc(262*var(--u)),calc((100vh - var(--tab) - var(--bar,0px) - 551*var(--u))*1.37)))}' +
      '.home1>.hero.hi:not(.tucked) .bub{padding-top:calc(8*var(--u));padding-bottom:calc(8*var(--u))}html.large .home1>.hero.hi:not(.tucked) .bub b{font-size:calc(17*var(--u)*var(--z))}';
    document.head.appendChild(c);
    // 앱이 화면을 다시 그릴 때마다 첫 화면의 브루미 그림 바로 아래에 넣어요
    function show() { var h = location.hash.slice(1), top = (!h || h === 'home') && document.querySelector('main .home1>.hero'); if (top && top.nextSibling !== a) top.parentNode.insertBefore(a, top.nextSibling); else if (!top && a.parentNode) a.parentNode.removeChild(a); }
    show(); addEventListener('hashchange', show); new MutationObserver(show).observe(document.body, { childList: true, subtree: true });
  });
})();
