// 말로 길 찾기 화면. 오래된 폰에서도 돌도록 새 문법과 바깥 파일을 쓰지 않아요
(function () {
  var X = window.GO_TEXT, G = window.BrumiGo, V = window.BrumiVoice, D = null, ver = (document.currentScript.src.split('?')[1] || '');
  var S = { from: null, to: null, asking: 'to', pick: 0, res: null, listening: false, pos: null }, talk = '', run = 0, sound = true;
  try { sound = localStorage.getItem('brumigo.sound') !== 'off'; } catch (e) {}
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function fill(t, v) { return t.replace(/\{(\w+)\}/g, function (_, k) { return v[k]; }); }
  function stopName(i) { return D.stops[i][0].split('.')[0].replace(/^기린대로\s?(?=[가-힣]{2})/, ''); }
  function offName(i) { return S.to && D.stops[i][0].split('.').indexOf(S.to.name) >= 0 ? S.to.name : stopName(i); }
  function log(m) { try { BrumiLog.add('주의', m); } catch (e) {} } // 말한 글과 위치는 적지 않아요
  function speak(t) { talk = t; if (sound) V.say(t); }
  function tell(t, loud) { $('msg').textContent = t; if (loud) speak(t); }

  // 버스 자료는 화면이 뜬 뒤에 받아요 (압축하면 40KB쯤)
  var getting = null;
  function data() { if (D) return Promise.resolve(D); return getting || (getting = fetch('bus.json' + (ver ? '?' + ver : '')).then(function (r) { if (!r.ok) throw new Error('bus.json ' + r.status); return r.json(); }).then(function (j) { return (D = j); }, function (e) { getting = null; throw e; })); }

  function buttons(l) { return l.map(function (n) { return '<button type="button" data-place="' + esc(n) + '">' + esc(n) + '</button>'; }).join(''); }
  function home(kind, msg, loud) { // kind: 'to' 가는 곳 묻기, 'from' 떠나는 곳 묻기
    S.asking = kind; S.res = null; document.body.className = ''; $('out').innerHTML = ''; $('q').value = '';
    $('ask').textContent = kind === 'to' ? X.ask : X.askFrom; $('hint').textContent = kind === 'to' ? X.example : X.exampleFrom;
    $('quickname').textContent = X.quick; $('quick').innerHTML = buttons(X.places.filter(function (n) { return !S.to || kind === 'to' || n !== S.to.name; })); $('back').hidden = kind === 'to'; tell(msg || '', loud);
  }
  function mic(on) { S.listening = on; $('mic').className = on ? 'on' : ''; $('mic').setAttribute('aria-pressed', on); $('mictext').textContent = on ? X.stop : X.mic; }
  function noMic(why) { tell(why === 'denied' ? X.micDenied : X.noMic, true); document.body.classList.add('type'); log('음성인식 안 됨: ' + why); }
  function listen() {
    if (S.listening) { V.stop(); mic(false); return tell(''); }
    V.wake(); data().catch(function () {}); tell(''); mic(true);
    V.listen({
      partial: function (t) { $('msg').textContent = fill(X.heard, { q: t }); },
      done: function (l) { mic(false); hear(l); },
      fail: function (why) { if (!S.listening) return; mic(false); if (why === 'none' || why === 'denied') noMic(why); else tell(why === 'network' ? X.network : X.noSpeech, true); }
    });
  }

  // 들은 말(여러 후보)에서 장소를 찾아요
  function hear(l) {
    var me = ++run; $('q').value = l[0]; $('msg').textContent = X.loading;
    data().then(function () {
      if (me !== run) return; var t, p, i, near;
      for (i = 0; i < l.length; i++) {
        if (S.asking === 'from') { p = G.placeIn(D, l[i]); if (p) { S.from = p; return go(me); } }
        else { t = G.trip(D, l[i]); if (t.to) { S.to = t.to; S.from = t.from; return go(me); } }
      }
      near = []; for (i = 0; i < l.length; i++) G.similar(D, l[i]).forEach(function (n) { if (near.indexOf(n) < 0) near.push(n); });
      if (near.length) { $('quickname').textContent = X.maybe; $('quick').innerHTML = buttons(near.slice(0, 3)); tell(fill(X.heard, { q: l[0] })); speak(X.maybe + ' ' + near.slice(0, 3).join(', ')); }
      else { log('장소를 못 알아들음'); tell(X.noPlace, true); }
    }).catch(function (e) { if (me !== run) return; log('버스 자료를 못 받음: ' + e.message); tell(X.noData, true); });
  }

  // 빠르고 가벼운 방법으로 먼저 찾고, 너무 흐리면 한 번만 더 자세히 찾아요
  function where() {
    return new Promise(function (ok, no) {
      if (!navigator.geolocation) return no({ code: 2 });
      var get = function (fine, f, bad) { navigator.geolocation.getCurrentPosition(function (p) { f(p.coords); }, bad, { enableHighAccuracy: fine, timeout: fine ? 12000 : 8000, maximumAge: 60000 }); };
      get(false, function (a) { if (a.accuracy <= 150) return ok(a); get(true, function (b) { ok(b.accuracy < a.accuracy ? b : a); }, function () { ok(a); }); }, function (e) { if (e.code === 1) no(e); else get(true, ok, no); });
    });
  }
  function go(me) {
    var ends = G.around(D, S.to.ids);
    if (S.from) return result(G.around(D, S.from.ids), ends);
    tell(X.locating, true);
    where().then(function (c) {
      if (me !== run) return; if (c.accuracy > 500) { log('위치가 흐림'); return home('from', X.posRough, true); }
      var n = G.near(D, c.latitude, c.longitude); if (!n.list.length) return home('from', X.posFar, true);
      S.pos = { m: Math.round(c.accuracy / 10) * 10 }; result(n.list, ends, Math.min.apply(null, S.to.ids.map(function (i) { return G.dist(c.latitude, c.longitude, D.stops[i][1], D.stops[i][2]); })));
    }, function (e) { if (me !== run) return; log('위치를 못 찾음: ' + e.code); home('from', e.code === 1 ? X.posDenied : X.posFail, true); });
  }

  function result(starts, ends, away) {
    V.hush(); document.body.className = 'done'; $('msg').textContent = '';
    if (S.from) away = Math.min.apply(null, starts.filter(function (s) { return S.to.ids.indexOf(s.id) >= 0; }).map(function (s) { return s.walk * 50 / 1.3; }).concat(1e9)); else if (away == null) away = 1e9;
    var foot = Math.max(1, Math.ceil(away * 1.3 / 50)); // 걸어서 10분 안이면 버스를 권하지 않아요
    if (foot <= 10) { S.res = null; var w = fill(X.walkOnly, { n: foot }); $('out').innerHTML = card('<h2>' + esc(S.to.name) + '</h2><p class="big">' + w + '</p><p>' + X.walkOnlySub + '</p>' + mapLink(S.to.ids[0])) + foots(); speak(S.to.name + '. ' + w + ' ' + X.walkOnlySub); return top(); }
    S.res = G.find(D, starts, ends, new Date()); S.pick = 0;
    if (!S.res.list.length) { var n = fill(X.noWay, { name: S.to.name }); $('out').innerHTML = card('<h2>' + esc(n) + '</h2><p>' + X.noWaySub + '</p><a class="btn" href="tel:' + X.tel + '">' + X.call + '</a>') + foots(); speak(n + ' ' + X.noWaySub); return top(); }
    draw(); top();
  }
  function top() { window.scrollTo(0, 0); $('out').focus(); }
  function card(h) { return '<section class="card">' + h + '</section>'; }
  function mapLink(i, t) { var s = D.stops[i]; return '<a class="btn soft" target="_blank" rel="noopener" href="https://map.kakao.com/link/map/' + encodeURIComponent(stopName(i)) + ',' + s[1] + ',' + s[2] + '">' + (t || X.map) + '</a>'; }
  function step(n, a, b) { return '<li><i>' + n + '</i><div><b>' + esc(a) + '</b>' + (b ? '<span>' + esc(b) + '</span>' : '') + '</div></li>'; }
  function tags(o) { return (o.straight ? '<em>' + X.direct + '</em>' : '<em class="alt">' + X.change + '</em>') + (o.fast ? '<em>' + X.fast + '</em>' : ''); }
  function steps(o) {
    var l = [], a = o.legs[0], b = o.legs[1], last = o.legs[o.legs.length - 1];
    l.push(o.walk > 1 ? [fill(X.walk, { stop: stopName(a.on) }), fill(X.walkMin, { n: o.walk })] : [fill(X.here, { stop: stopName(a.on) }), '']);
    l.push([fill(X.ride, { no: a.r.no }), fill(X.rideSub, { time: G.clock(a.at), to: a.r.to })]);
    if (b) { l.push([fill(X.off, { stop: stopName(a.off) }), fill(X.offSub, { time: G.clock(a.get) })]); l.push([fill(X.rideNext, { no: b.r.no }), fill(X.rideSub, { time: G.clock(b.at), to: b.r.to })]); }
    l.push([fill(X.off, { stop: offName(last.off) }), fill(X.offSub, { time: G.clock(last.get) })]);
    if (o.last > 1) l.push([fill(X.last, { name: S.to.name }), fill(X.walkMin, { n: o.last })]);
    return l;
  }
  function sound2(o) { // 소리로는 꼭 필요한 것만 짧게
    return (S.res.tomorrow ? X.tomorrow + ' ' : '') + S.to.name + (o.straight ? ', ' + X.direct + '. ' : ', ' + X.change + '. ') + steps(o).map(function (s) { return s[0] + (s[1] ? ', ' + s[1].split(' · ')[0] : ''); }).join('. ') + '.';
  }
  function draw() {
    var r = S.res, o = r.list[S.pick], more = r.more.map(function (x) { return x.legs[0].r.no + '번 ' + G.clock(x.legs[0].at); });
    $('out').innerHTML = card('<h2>' + (S.from ? esc(S.from.name) + ' → ' : '') + esc(S.to.name) + '</h2>' + (S.from ? '' : '<p class="sub">' + X.fromHere + '</p>') + (r.tomorrow ? '<p class="warn">' + X.tomorrow + '</p>' : '') + '<p class="tags">' + tags(o) + '</p><p class="big">' + fill(r.tomorrow ? X.totalNext : X.total, { n: o.min }) + '</p><p class="sub">' + X.guess + '</p><ol>' + steps(o).map(function (s, i) { return step(i + 1, s[0], s[1]); }).join('') + '</ol><div class="row"><button type="button" class="btn" id="again">' + X.again + '</button>' + mapLink(o.legs[0].on, o.straight ? X.map : X.mapFirst) + '</div>')
      + r.list.map(function (x, i) { return i === S.pick ? '' : '<button type="button" class="card other" data-pick="' + i + '"><small>' + X.other + '</small><span class="tags">' + tags(x) + '</span><b>' + x.legs.map(function (l) { return l.r.no + '번'; }).join(' → ') + ' · ' + fill(r.tomorrow ? X.totalNext : X.total, { n: x.min }) + '</b></button>'; }).join('')
      + (more.length ? '<p class="more">' + X.others + ': ' + esc(more.join(', ')) + '</p>' : '') + foots();
    speak(sound2(o));
  }
  function foots() { return '<button type="button" class="btn wide" id="retry">' + X.retry + '</button><p class="more">' + X.note + (S.pos && !S.from && S.pos.m >= 50 ? ' ' + fill(X.off100, { n: S.pos.m }) : '') + '</p>'; }

  function soundLabel() { $('sound').textContent = sound ? X.soundOn : X.soundOff; $('sound').setAttribute('aria-pressed', sound); }
  function start(text) { V.stop(); mic(false); if (String(text).trim()) hear([String(text).trim().slice(0, 100)]); }
  document.addEventListener('click', function (e) {
    var b = e.target; while (b && b !== document && b.tagName !== 'BUTTON') b = b.parentNode; if (!b || b === document) return;
    if (b.id === 'mic') return listen();
    if (b.id === 'again') return V.say(talk);
    if (b.id === 'retry' || b.id === 'back') { run++; V.hush(); S.to = S.from = S.pos = null; home('to'); window.scrollTo(0, 0); return $('mic').focus(); }
    if (b.id === 'sound') { sound = !sound; try { localStorage.setItem('brumigo.sound', sound ? 'on' : 'off'); } catch (x) {} soundLabel(); return sound ? V.say(talk || X.soundOn) : V.hush(); }
    if (b.id === 'log' && window.BrumiLog) return BrumiLog.text().then(function (t) { return navigator.clipboard.writeText(t); }).then(function () { b.textContent = X.logDone; }, function () {});
    if (b.getAttribute('data-place')) { V.wake(); return start(b.getAttribute('data-place')); }
    if (b.getAttribute('data-pick')) { S.pick = +b.getAttribute('data-pick'); draw(); top(); }
  });
  $('form').addEventListener('submit', function (e) { e.preventDefault(); V.wake(); $('q').blur(); start($('q').value); });
  window.addEventListener('pagehide', function () { V.stop(); V.hush(); });

  ['title', 'find', 'privacy', 'web', 'app', 'log', 'back'].forEach(function (k) { $(k).textContent = X[k]; }); $('q').placeholder = X.input; $('q').setAttribute('aria-label', X.input); $('log').hidden = !window.BrumiLog;
  soundLabel(); mic(false); home('to'); if (!V.can) { document.body.classList.add('type'); tell(X.noMic); }
  if (/KAKAOTALK/i.test(navigator.userAgent)) $('kakao').textContent = X.kakao;
  // 다른 화면에서 go/?q=덕진공원 으로 열면 바로 찾아요
  var q = /[?&]q=([^&]*)/.exec(location.search); if (q) try { start(decodeURIComponent(q[1].replace(/\+/g, ' '))); } catch (e) {}
  else setTimeout(function () { data().catch(function () {}); }, 600);
})();
