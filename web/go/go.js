// 말로 길 찾기 화면. 오래된 폰에서도 돌도록 새 문법과 바깥 파일을 쓰지 않아요
(function () {
  var X = window.GO_TEXT, G = window.BrumiGo, V = window.BrumiVoice, R = window.BrumiLive, D = null, ver = (document.currentScript.src.split('?')[1] || '');
  var S = { from: null, to: null, asking: 'to', pick: 0, view: 'all', res: null, listening: false, pos: null }, talk = '', run = 0, sound = true;
  try { sound = localStorage.getItem('brumigo.sound') !== 'off'; } catch (e) {}
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function fill(t, v) { return t.replace(/\{(\w+)\}/g, function (_, k) { return v[k]; }); }
  function stopName(i) { return D.stops[i][0].split('.')[0].replace(/^기린대로\s?(?=[가-힣]{2})/, ''); }
  function offName(i) { return S.to && D.stops[i][0].split('.').indexOf(S.to.name) >= 0 ? S.to.name : stopName(i); }
  function log(m) { try { BrumiLog.add('주의', m); } catch (e) {} } // 말한 글과 위치는 적지 않아요
  function speak(t) { talk = t; if (sound) V.say(t); }
  function tell(t, loud) { $('msg').textContent = t; if (loud) speak(t); }

  // 버스 자료는 화면이 뜬 뒤에 받아요 (압축하면 80KB쯤)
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
        if (S.asking === 'from') { p = G.placeIn(D, l[i]); if (p) { if (which(p.name)) return; S.from = named(p); return go(me); } }
        else { t = G.trip(D, l[i]); if (t.to) { if (which(t.to.name)) return; S.to = named(t.to); S.from = named(t.from); return go(me); } }
      }
      near = []; for (i = 0; i < l.length; i++) G.similar(D, l[i]).forEach(function (n) { if (near.indexOf(n) < 0) near.push(n); });
      if (near.length) { $('quickname').textContent = X.maybe; $('quick').innerHTML = buttons(near.slice(0, 3)); tell(fill(X.heard, { q: l[0] })); speak(X.maybe + ' ' + near.slice(0, 3).join(', ')); }
      else { log('장소를 못 알아들음'); tell(X.noPlace, true); }
    }).catch(function (e) { if (me !== run) return; log('버스 자료를 못 받음: ' + e.message); tell(X.noData, true); });
  }

  function named(p) { return p && { name: p.name.replace(/(\d+번)$/, ' $1'), ids: p.ids }; } // '신덕마을33번' → '신덕마을 33번'
  function which(n) { // 이름이 같은 마을이 여러 곳이면 버스 번호로 물어봐요
    var l = D.ask[n]; if (!l) return false; $('quickname').textContent = X.which; $('quick').innerHTML = buttons(l); tell(fill(X.heard, { q: n })); speak(X.which + ' ' + l.join(', ')); return true;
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
      S.pos = { m: Math.round(c.accuracy / 10) * 10, at: [c.latitude, c.longitude] }; result(n.list, ends, Math.min.apply(null, S.to.ids.map(function (i) { return G.dist(c.latitude, c.longitude, D.stops[i][1], D.stops[i][2]); })));
    }, function (e) { if (me !== run) return; log('위치를 못 찾음: ' + e.code); home('from', e.code === 1 ? X.posDenied : X.posFail, true); });
  }

  function result(starts, ends, away) {
    S.ends = ends; V.hush(); document.body.className = 'done'; $('msg').textContent = ''; S.view = 'all';
    if (S.from) away = Math.min.apply(null, starts.filter(function (s) { return S.to.ids.indexOf(s.id) >= 0; }).map(function (s) { return s.walk * 50 / 1.3; }).concat(1e9)); else if (away == null) away = 1e9;
    var foot = Math.max(1, Math.ceil(away * 1.3 / 50)); // 걸어서 10분 안이면 버스를 권하지 않아요
    if (foot <= 10) { S.res = null; var w = fill(X.walkOnly, { n: foot }); $('out').innerHTML = card('<h2>' + esc(S.to.name) + '</h2><p class="big">' + w + '</p><p>' + X.walkOnlySub + '</p>') + mapCard() + foots(); speak(S.to.name + '. ' + w + ' ' + X.walkOnlySub); map(); return top(); }
    S.res = G.find(D, starts, ends, new Date()); S.pick = 0;
    if (!S.res.list.length) { var n = fill(X.noWay, { name: S.to.name }); $('out').innerHTML = card('<h2>' + esc(n) + '</h2><p>' + X.noWaySub + '</p><a class="btn" href="tel:' + X.tel + '">' + X.call + '</a>') + foots(); speak(n + ' ' + X.noWaySub); return top(); }
    draw(); top();
  }
  function top() { window.scrollTo(0, 0); $('out').focus(); }
  function card(h) { return '<section class="card">' + h + '</section>'; }
  // 지도: 글이 먼저 나온 뒤에 받아서 그려요
  function mapData() { var o = S.res && S.res.list[S.pick]; return { D: D, legs: o ? o.legs : null, to: S.to.ids[0], me: S.pos && !S.from ? S.pos.at : null, view: S.view, X: X, ver: ver }; }
  function mapCard() {
    var M = window.BrumiMap.marks(mapData()), v = [['all', X.mapAll]].concat(M.map(function (m, i) { return [i, m.n]; }));
    return card('<h3>' + X.mapTitle + '</h3><div class="views">' + v.map(function (x) { return '<button type="button" data-view="' + x[0] + '">' + x[1] + '</button>'; }).join('') + '</div><div id="map"></div><p class="sub" id="mapname"></p>' + mapLink());
  }
  function map() {
    var t = mapData(), box = $('map'), M = window.BrumiMap.marks(t), i, l = document.querySelectorAll('[data-view]'), leg = t.legs || [], at = S.view === 'all' ? (leg.length ? leg[0].on : t.to) : S.view < leg.length ? leg[S.view].on : leg.length ? leg[leg.length - 1].off : t.to; if (!box) return;
    for (i = 0; i < l.length; i++) l[i].setAttribute('aria-pressed', l[i].getAttribute('data-view') === String(S.view));
    $('mapname').textContent = (S.view === 'all' ? '' : M[S.view].n + ': ' + stopName(at) + '. ') + (t.me && (S.view === 'all' || S.view === 0) ? X.mapFoot + ' ' : '') + X.mapBy;
    $('kakaomap').href = 'https://map.kakao.com/link/map/' + encodeURIComponent(stopName(at)) + ',' + D.stops[at][1] + ',' + D.stops[at][2];
    if (!box.firstChild) box.textContent = X.mapWait; var me = map.run = (map.run || 0) + 1;
    window.BrumiMap.draw(t).then(function (h) { if (me === map.run && $('map') === box) box.innerHTML = h; }, function (e) { log('지도를 못 받음: ' + e.message); if (me === map.run && $('map') === box) box.textContent = X.mapFail; });
  }
  function mapLink() { return '<a class="btn soft wide" id="kakaomap" target="_blank" rel="noopener">' + X.kakaoMap + '</a>'; }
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
    return (S.res.tomorrow ? X.tomorrow + ' ' : '') + S.to.name + (o.straight ? ', ' + X.direct + '. ' : ', ' + X.change + '. ') + (o.said ? o.said + ' ' : '') + steps(o).map(function (s) { return s[0] + (s[1] ? ', ' + s[1].split(' · ')[0] : ''); }).join('. ') + '.';
  }
  function draw() {
    var r = S.res, o = r.list[S.pick];
    $('out').innerHTML = card('<h2>' + (S.from ? esc(S.from.name) + ' → ' : '') + esc(S.to.name) + '</h2>' + (S.from ? '' : '<p class="sub">' + X.fromHere + '</p>') + (r.tomorrow ? '<p class="warn">' + X.tomorrow + '</p>' : '') + '<div id="live" class="live" hidden></div><div id="plan">' + planCard(o) + '</div><div class="row"><button type="button" class="btn" id="again">' + X.again + '</button></div>') + mapCard()
      + r.list.map(function (x, i) { return i === S.pick ? '' : '<button type="button" class="card other" data-pick="' + i + '"><small>' + X.other + '</small><span class="tags">' + tags(x) + '</span><b>' + x.legs.map(function (l) { return l.r.no + '번'; }).join(' → ') + ' · ' + fill(r.tomorrow ? X.totalNext : X.total, { n: x.min }) + '</b></button>'; }).join('')
      + '<p class="more" id="more"></p>' + foots();
    more(r.more.map(function (x) { return [x.legs[0].r.no, G.clock(x.legs[0].at)]; })); map(); live(o, true);
  }
  function more(l) { // [[번호, 언제]]: 같이 탈 수 있는 다른 버스
    var no = S.res.list[S.pick].legs[0].r.no, seen = [no], t = l.filter(function (x) { return seen.indexOf(x[0]) < 0 && seen.push(x[0]); }).slice(0, 3).map(function (x) { return x[0] + '번 ' + x[1]; }); $('more').textContent = t.length ? X.others + ': ' + t.join(', ') : ''; $('more').hidden = !t.length;
  }
  function planCard(o) { return '<p class="tags">' + tags(o) + '</p><p class="big">' + fill(S.res.tomorrow ? X.totalNext : X.total, { n: o.min }) + '</p><p class="sub">' + (o.real ? X.guessLive : X.guess) + '</p><ol>' + steps(o).map(function (s, i) { return step(i + 1, s[0], s[1]); }).join('') + '</ol>'; }
  // 실시간: 글과 시간표를 먼저 보여 주고, 답이 오면 바꿔요. 소리는 3초까지 기다렸다가 읽고, 그 뒤에 답이 오면 바뀐 버스를 다시 말해요
  function live(o, loud) {
    var me = live.run = (live.run || 0) + 1, a = o.legs[0], box = $('live'), spoken = !loud, on = function () { return me === live.run && $('live') === box; };
    function mins(x) { return Math.max(1, Math.floor(x.left / 60)); }
    function say(late) { if (!on()) return; talk = sound2(o); if (!spoken) { spoken = true; speak(talk); } else if (late && loud && sound) V.say(X.liveLate + ' ' + o.said); }
    if (S.res.tomorrow || o.wait > 90) return say();
    talk = sound2(o); box.hidden = false; if (!box.firstChild) box.innerHTML = '<p>' + X.liveWait + '</p>'; setTimeout(function () { say(); }, 3000);
    R.ask(a.on, ver).then(function (d) {
      if (!on()) return; var t = new Date(), now = t.getHours() * 60 + t.getMinutes(), was = a.r.id, two = o.legs.length > 1, foot = o.walk > 1 ? o.walk : 0, c, h, e, no, big, sub = [], ok;
      // 이 정류장에서 갈 수 있는 버스를 모두 견줘요: 진짜로 오고 있는 버스(hits)와 아직 떠날 때가 안 된 버스(plan)
      var all = G.rides(D, a.on, two ? [{ id: a.off, walk: 0 }] : S.ends, t), hits, plan;
      all.forEach(function (x) { var p = R.pick(d, x.r.id, foot, t.getTime()); x.hit = p.hit; x.early = p.early; x.at = x.hit ? now + Math.max(0, Math.floor(x.hit.left / 60)) : G.due(x, now, foot); x.get = x.at == null ? 1e9 : x.at + x.ride + x.last; });
      all.sort(function (x, y) { return x.get - y.get; }); hits = all.filter(function (x) { return x.hit; }); plan = all.filter(function (x) { return !x.hit; })[0];
      c = hits[0]; hits.forEach(function (x) { if (x.get <= hits[0].get + 3 && x.last < c.last) c = x; }); // 3분 차이면 덜 걷는 쪽
      if (plan && (!c || plan.get + 15 < c.get)) c = plan; // 시간표의 버스는 훨씬 빠를 때만 골라요
      h = c.hit; e = c.early; no = { no: c.r.no }; ok = G.shift(o, now, c, c.at); o.real = !!(h && ok);
      big = !h ? fill(X.liveNone, no) : h.left < 60 ? fill(X.liveSoon, no) : fill(X.liveIn, { no: c.r.no, n: mins(h) });
      if (e) sub.push(fill(X.liveEarly, { n: mins(e) })); if (!h && ok) sub.push(fill(X.liveNext, { time: G.clock(o.legs[0].at) })); if (!ok) sub.push(X.liveNoSwap);
      o.said = big + '. ' + sub.join(' '); sub.push(fill(h && h.stops ? X.liveSub : X.liveSub0, { k: h && h.stops, time: G.clock(now) }));
      S.res.list.forEach(function (x) { x.fast = x.get === Math.min.apply(null, S.res.list.map(function (y) { return y.get; })); });
      box.innerHTML = '<p><em>' + X.live + '</em><b>' + esc(big) + '</b></p>' + sub.map(function (s) { return '<p>' + esc(s) + '</p>'; }).join('') + '<button type="button" id="liveagain">' + X.liveAgain + '</button>'; $('plan').innerHTML = planCard(o); live.at = Date.now();
      if (!two) more(hits.filter(function (x) { return x !== c && x.get < c.get + 15; }).map(function (x) { return [x.r.no, x.hit.left < 60 ? X.soon : fill(X.after, { n: mins(x.hit) })]; }));
      if (o.legs[0].r.id !== was) map(); say(true);
    }).then(null, function (e) { log('실시간을 못 받음: ' + e.message); if (!on()) return; o.real = false; o.said = ''; box.innerHTML = '<p>' + X.liveFail + '</p><button type="button" id="liveagain">' + X.liveAgain + '</button>'; $('plan').innerHTML = planCard(o); live.at = Date.now(); say(); });
  }
  function foots() { return '<button type="button" class="btn wide" id="retry">' + X.retry + '</button><p class="more">' + X.note + (S.pos && !S.from && S.pos.m >= 50 ? ' ' + fill(X.off100, { n: S.pos.m }) : '') + '</p>'; }

  function soundLabel() { $('sound').textContent = sound ? X.soundOn : X.soundOff; $('sound').setAttribute('aria-pressed', sound); }
  function start(text) { V.stop(); mic(false); if (String(text).trim()) hear([String(text).trim().slice(0, 100)]); }
  document.addEventListener('click', function (e) {
    var b = e.target; while (b && b !== document && b.tagName !== 'BUTTON') b = b.parentNode; if (!b || b === document) return;
    if (b.id === 'mic') return listen();
    if (b.id === 'again') return V.say(talk);
    if (b.id === 'liveagain') { b.textContent = X.liveWait; return live(S.res.list[S.pick], true); }
    if (b.id === 'retry' || b.id === 'back') { run++; V.hush(); S.to = S.from = S.pos = null; home('to'); window.scrollTo(0, 0); return $('mic').focus(); }
    if (b.id === 'sound') { sound = !sound; try { localStorage.setItem('brumigo.sound', sound ? 'on' : 'off'); } catch (x) {} soundLabel(); return sound ? V.say(talk || X.soundOn) : V.hush(); }
    if (b.id === 'log' && window.BrumiLog) return BrumiLog.text().then(function (t) { return navigator.clipboard.writeText(t); }).then(function () { b.textContent = X.logDone; }, function () {});
    if (b.getAttribute('data-place')) { V.wake(); return start(b.getAttribute('data-place')); }
    if (b.getAttribute('data-pick')) { S.pick = +b.getAttribute('data-pick'); S.view = 'all'; draw(); top(); }
    if (b.getAttribute('data-view')) { S.view = b.getAttribute('data-view') === 'all' ? 'all' : +b.getAttribute('data-view'); map(); }
  });
  $('form').addEventListener('submit', function (e) { e.preventDefault(); V.wake(); $('q').blur(); start($('q').value); });
  document.addEventListener('visibilitychange', function () { if (!document.hidden && S.res && S.res.list.length && $('live') && Date.now() - live.at > 60000) live(S.res.list[S.pick], false); }); // 폰을 껐다 다시 켜면 새로 봐요
  window.addEventListener('pagehide', function () { V.stop(); V.hush(); });

  ['title', 'find', 'privacy', 'web', 'app', 'log', 'back'].forEach(function (k) { $(k).textContent = X[k]; }); $('q').placeholder = X.input; $('q').setAttribute('aria-label', X.input); $('log').hidden = !window.BrumiLog;
  soundLabel(); mic(false); home('to'); if (!V.can) { document.body.classList.add('type'); tell(X.noMic); }
  if (/KAKAOTALK/i.test(navigator.userAgent)) $('kakao').textContent = X.kakao;
  // 다른 화면에서 go/?q=덕진공원 으로 열면 바로 찾아요
  var q = /[?&]q=([^&]*)/.exec(location.search); if (q) try { start(decodeURIComponent(q[1].replace(/\+/g, ' '))); } catch (e) {}
  else setTimeout(function () { data().catch(function () {}); }, 600);
})();
