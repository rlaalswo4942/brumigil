// 앱 화면마다 맨 먼저 켜지는 파일(install.mjs가 넣어요). 브라우저를 폰 앱처럼 바꿔 줘요. 다음에 android/shell.js가 이어 받아요
(function () {
  var P; try { P = parent !== window && parent.phone; } catch (e) {} if (!P) return;
  var css = document.createElement('link'); css.rel = 'stylesheet'; css.href = document.currentScript.src.replace(/native\.js.*/, 'native.css'); document.head.appendChild(css);
  // 적어 둔 것은 이 탭에만 남겨요. 다음 사람은 처음부터 시작하고, 같은 주소의 진짜 사이트와도 안 섞여요
  Object.defineProperty(window, 'localStorage', { value: sessionStorage, configurable: true });
  Object.defineProperty(window, 'Notification', { value: undefined, configurable: true }); // 앱 안 브라우저에는 없어요
  window.BrumiNative = P.native(window);

  // ---------- 전화와 바깥 주소 (MainActivity의 shouldOverrideUrlLoading) ----------
  var root = location.href.split('/apk/')[0] + '/apk/', SITE = 'https://rlaalswo4942.github.io/brumigil/web/';
  addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href]'), u = a && a.href; if (!u || e.defaultPrevented || a.hasAttribute('download') || /^(blob|data|javascript):/.test(u)) return;
    if (/^tel:/.test(u)) { e.preventDefault(); return P.call(decodeURIComponent(u.slice(4))); }
    var inside = u.indexOf(root) === 0 ? u.slice(root.length).replace(/[?#].*/, '') : null;
    if (inside === '') { e.preventDefault(); location.href = root + 'app/brumigil/'; return; }
    if (inside === 'web/') u = SITE; else if (inside !== null || u.split('#')[0] === location.href.split('#')[0]) return;
    e.preventDefault(); window.open(u, '_blank', 'noopener'); P.toast('새 창에서 열었어요');
  });
  addEventListener('keydown', function (e) { if (e.key === 'Escape' && !e.defaultPrevented) P.back(); });

  // ---------- 마우스로 끌어 올리고 내리기 ----------
  // 옆으로 넘기는 것과 지도는 앱이 마우스도 알아들어서 위아래만 맡아요. 앱이 손짓을 직접 받는 곳(touch-action)은 건드리지 않아요
  var d = null, roll = 0;
  function box(el) {
    for (; el && el !== document.documentElement && el !== document.body; el = el.parentElement) { var s = getComputedStyle(el); if (/none|pan-x/.test(s.touchAction)) return null; if (/auto|scroll/.test(s.overflowY) && el.scrollHeight > el.clientHeight + 1) return el; }
    return document.scrollingElement;
  }
  addEventListener('pointerdown', function (e) { cancelAnimationFrame(roll); d = null; if (e.pointerType !== 'mouse' || e.button || e.target.closest('input,textarea,select')) return; var b = box(e.target); if (b) d = { b: b, x: e.clientX, y: e.clientY, last: e.clientY, t: e.timeStamp, v: 0, on: false }; }, true);
  addEventListener('pointermove', function (e) {
    if (!d) return; if (!(e.buttons & 1)) return up();
    if (!d.on) { var dx = Math.abs(e.clientX - d.x), dy = Math.abs(e.clientY - d.y); if (dx < 8 && dy < 8) return; if (dx > dy) { d = null; return; } d.on = true; d.last = e.clientY; try { document.documentElement.setPointerCapture(e.pointerId); } catch (x) {} }
    var m = d.last - e.clientY, dt = Math.max(1, e.timeStamp - d.t); d.b.scrollBy({ top: m, behavior: 'instant' }); d.v = d.v * .6 + m / dt * .4; d.last = e.clientY; d.t = e.timeStamp;
  }, true);
  function up(e) {
    var g = d; d = null; if (!g || !g.on) return;
    addEventListener('click', stop, true); setTimeout(function () { removeEventListener('click', stop, true); }, 0); // 끌고 놓은 것은 누른 것이 아니에요
    if (e && e.timeStamp - g.t > 80) return; var v = g.v * 16, y = g.b.scrollTop; (function go() { if (Math.abs(v) < .4) return; y += v; v *= .95; g.b.scrollTo({ top: y, behavior: 'instant' }); roll = requestAnimationFrame(go); })();
  }
  function stop(e) { e.preventDefault(); e.stopPropagation(); }
  addEventListener('pointerup', up, true); addEventListener('pointercancel', function () { d = null; }, true); addEventListener('dragstart', function (e) { e.preventDefault(); });
})();
