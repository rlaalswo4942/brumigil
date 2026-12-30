// 듣기와 읽어 주기. 소리를 글로 바꾸는 일은 브라우저가 해서, 느린 폰에서도 무겁지 않아요. 다른 화면에서도 이 파일만 불러 쓸 수 있어요
//  BrumiVoice.listen({ start, partial, done(말 목록), fail(까닭) }) → 까닭: none(못 쓰는 곳) denied(막힘) quiet(못 들음) network
(function () {
  var R = window.SpeechRecognition || window.webkitSpeechRecognition, rec = null, dead = false;
  function stop() { if (rec) try { rec.abort(); } catch (e) {} rec = null; }
  function listen(on) {
    if (!R || dead) return on.fail('none');
    stop(); if (window.speechSynthesis) speechSynthesis.cancel(); // 읽는 소리를 다시 듣지 않게
    var me, over = false, begun = false, t; function end(f, v) { if (over) return; over = true; clearTimeout(t); if (rec === me) rec = null; f(v); }
    try { me = rec = new R(); } catch (e) { return on.fail('none'); }
    me.lang = 'ko-KR'; me.interimResults = true; me.maxAlternatives = 5; me.continuous = false;
    me.onstart = function () { begun = true; clearTimeout(t); t = setTimeout(function () { try { me.abort(); } catch (e) {} end(on.fail, 'quiet'); }, 15000); if (on.start) on.start(); };
    me.onresult = function (e) { var r = e.results[e.results.length - 1], l = [], i; for (i = 0; i < r.length; i++) l.push(r[i].transcript); if (r.isFinal) end(on.done, l); else if (on.partial) on.partial(l[0]); };
    me.onerror = function (e) { var k = e.error; if (k === 'aborted' && over) return; if (k === 'service-not-allowed' || k === 'language-not-supported' || k === 'audio-capture') { dead = true; end(on.fail, 'none'); } else end(on.fail, k === 'not-allowed' ? 'denied' : k === 'network' ? 'network' : 'quiet'); };
    me.onend = function () { end(on.fail, 'quiet'); };
    // 앱 안의 브라우저는 단추가 있어도 아무 일도 안 일어날 수 있어요. 허락 창을 읽을 시간은 넉넉히 줘요
    t = setTimeout(function () { if (!begun) { try { me.abort(); } catch (e) {} dead = true; end(on.fail, 'none'); } }, 12000);
    try { me.start(); } catch (e) { end(on.fail, 'none'); }
  }
  function say(text) {
    if (!window.speechSynthesis || !window.SpeechSynthesisUtterance) return false;
    speechSynthesis.cancel(); var v = speechSynthesis.getVoices().filter(function (x) { return /^ko/i.test(x.lang); })[0];
    text.split(/(?:[.?!])\s+/).forEach(function (s) { if (!s) return; var u = new SpeechSynthesisUtterance(s); u.lang = 'ko-KR'; u.rate = .9; if (v) u.voice = v; speechSynthesis.speak(u); });
    return true;
  }
  function hush() { if (window.speechSynthesis) speechSynthesis.cancel(); }
  // 아이폰은 손으로 누른 순간에 한 번 소리를 켜 둬야 나중에 읽어 줘요
  function wake() { if (window.speechSynthesis && window.SpeechSynthesisUtterance) { var u = new SpeechSynthesisUtterance(' '); u.volume = 0; speechSynthesis.speak(u); } }
  if (window.speechSynthesis) speechSynthesis.getVoices();
  window.BrumiVoice = { can: !!R, listen: listen, stop: stop, say: say, hush: hush, wake: wake };
})();
