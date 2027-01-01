// 말로 길 찾기 화면. 오래된 폰에서도 돌도록 새 문법과 바깥 파일을 쓰지 않아요
(function () {
  var X = window.GO_TEXT, G = window.BrumiGo, V = window.BrumiVoice, R = window.BrumiLive, D = null, ver = (document.currentScript.src.split('?')[1] || '');
  var S = { from: null, to: null, asking: 'to', pick: 0, view: 'all', res: null, only: false, deep: false, listening: false, pos: null }, talk = '', run = 0, sound = true;
  try { sound = localStorage.getItem('brumigo.sound') !== 'off'; S.only = localStorage.getItem('brumigo.direct') === 'on'; } catch (e) {}
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function fill(t, v) { return t.replace(/\{(\w+)\}/g, function (_, k) { return v[k]; }); }
  function stopName(i) { return D.stops[i][0].split('.')[0].replace(/^기린대로\s?(?=[가-힣]{2})/, ''); }
  function offName(i) { return S.to && D.stops[i][0].split('.').indexOf(S.to.name) >= 0 ? S.to.name : stopName(i); }
  // 그림: 글 대신 한눈에 알아보게 (선 그림)
  var P = {
    tree: 'M12 21v-9M8 16a4 4 0 0 1-1-7.9 5 5 0 0 1 10 0A4 4 0 0 1 16 16z', hospital: 'M5 21V6a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v15M3 21h18M12 7.5v6M9 10.5h6M10 21v-3.5h4V21', train: 'M7 4h10a2 2 0 0 1 2 2v8a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3V6a2 2 0 0 1 2-2zM5 11h14M8 21l1.5-4M16 21l-1.5-4M9 14h.01M15 14h.01',
    hanok: 'M3 10.5c3.5 0 6.5-2 9-5.5 2.5 3.5 5.5 5.5 9 5.5M5.5 10.5V20h13v-9.5M10 20v-5.5h4V20', hall: 'M4 21h16M6 21V10h12v11M12 10V4h4.5v3H12M9.5 14h.01M14.5 14h.01M9.5 17.5h.01M14.5 17.5h.01', market: 'M4 9l1.5-5h13L20 9M4 9a2.7 2.7 0 0 0 5.3 0 2.7 2.7 0 0 0 5.4 0A2.7 2.7 0 0 0 20 9M5.5 12.5V20h13v-7.5',
    bus: 'M6 4h12a2 2 0 0 1 2 2v11H4V6a2 2 0 0 1 2-2zM4 11h16M7.5 17v2.5M16.5 17v2.5M7.5 14h.01M16.5 14h.01', walk: 'M13.5 3.5a1.2 1.2 0 1 0 .01 0M8.5 21l3-6M16 21l-1.5-5.5-3.5-3 1-5-3.5 2L7.5 13M12 7.5l2.5 3.5 3 1', pin: 'M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11zM12 12a2 2 0 1 0 0-4 2 2 0 0 0 0 4z',
    on: 'M5 9.5v5h3.5L13 18V6L8.5 9.5zM16.5 9.5a4 4 0 0 1 0 5M19 7a8 8 0 0 1 0 10', off: 'M5 9.5v5h3.5L13 18V6L8.5 9.5zM17 10l4 4M21 10l-4 4', again: 'M19.5 12a7.5 7.5 0 1 1-2.2-5.3M19.5 3.5V8H15', next: 'M9 5l7 7-7 7', info: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 11v5M12 7.8v.1'
  };
  function icon(n) { return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + P[n] + '"/></svg>'; }
  function hm(m) { m = Math.floor(m) % 1440; var h = Math.floor(m / 60), n = m % 60; return (h < 12 ? '오전 ' : '오후 ') + (h % 12 || 12) + ':' + (n < 10 ? '0' : '') + n; } // 화면용 짧은 시각
  function log(m) { try { BrumiLog.add('주의', m); } catch (e) {} } // 말한 글과 위치는 적지 않아요
  function speak(t) { talk = t; if (sound) V.say(t); }
  function tell(t, loud) { $('msg').textContent = t; if (loud) speak(t); }

  // 버스 자료는 화면이 뜬 뒤에 받아요 (압축하면 80KB쯤)
  var getting = null;
  function data() { if (D) return Promise.resolve(D); return getting || (getting = fetch('bus.json' + (ver ? '?' + ver : '')).then(function (r) { if (!r.ok) throw new Error('bus.json ' + r.status); return r.json(); }).then(function (j) { return (D = j); }, function (e) { getting = null; throw e; })); }

  function buttons(l) { return l.map(function (n) { var i = X.places.indexOf(n); return '<button type="button" data-place="' + esc(n) + '">' + icon(i < 0 ? 'pin' : X.icons[i]) + '<span>' + esc(n) + '</span></button>'; }).join(''); }
  function choose(title, l) { document.body.className = 'choose'; $('back').hidden = false; $('quickname').textContent = title; $('quick').innerHTML = buttons(l) + '<button type="button" id="redo">' + icon('again') + '<span>' + X.redo + '</span></button>'; } // 여러 곳 가운데 고르기
  function home(kind, msg, loud) { // kind: 'to' 가는 곳 묻기, 'from' 떠나는 곳 묻기
    $('title').textContent = X.title; $('title').removeAttribute('aria-label'); $('backtext').textContent = X.back;
    var from = kind === 'from'; S.asking = kind; S.res = S.keep = null; if (S.deep) { S.deep = false; history.back(); } document.body.className = from ? 'start' : ''; $('out').innerHTML = ''; $('q').value = '';
    $('ask').textContent = from ? X.askFrom : X.ask; $('hint').textContent = from ? '' : X.example; $('dest').textContent = from ? fill(X.dest, { name: S.to.name }) : ''; $('why').textContent = from ? msg : ''; // 왜 묻는지는 질문 바로 밑에
    $('quickname').textContent = from ? X.quickFrom : X.quick; $('quick').innerHTML = (from ? '<button type="button" id="here">' + icon('pin') + '<span>' + X.mine + '</span></button>' : '') + buttons(from ? X.places.filter(function (n) { return n !== S.to.name; }).slice(0, 5) : X.places); $('back').hidden = !from; tell(from ? '' : msg || ''); if (loud) speak(msg + '. ' + $('ask').textContent);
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
      if (me !== run) return; var t, p, i, near, lost;
      for (i = 0; i < l.length; i++) {
        if (S.asking === 'from') { p = G.placeIn(D, l[i]); if (p) { if (which(p.name)) return; S.from = named(p); return go(me); } }
        else { t = G.trip(D, l[i]); if (t.miss) { lost = lost || t; continue; } if (t.to && (t.from || !lost)) { if (which(t.to.name)) return; S.to = named(t.to); S.from = named(t.from) || S.keep; return go(me); } }
      }
      if (lost) return unsure(lost);
      near = []; for (i = 0; i < l.length; i++) G.similar(D, l[i]).forEach(function (n) { n = label(n); if (near.indexOf(n) < 0) near.push(n); });
      if (near.length) { choose(X.maybe, near.slice(0, 3)); tell(fill(X.heard, { q: l[0] })); speak(X.maybe + ' ' + near.slice(0, 3).join(', ')); }
      else { log('장소를 못 알아들음'); tell(X.noPlace, true); }
    }).catch(function (e) { if (me !== run) return; log('버스 자료를 못 받음: ' + e.message); tell(X.noData, true); });
  }

  // 떠나는 곳이나 가는 곳 한쪽을 모를 때: 아는 쪽은 기억하고 모르는 쪽만 다시 물어요
  function unsure(t) {
    var msg = fill(X.noName, { name: t.miss }), l = G.similar(D, t.miss).map(label); log('장소 하나를 못 알아들음');
    if (t.to) { S.to = named(t.to); S.from = null; home('from', msg, true); }
    else { msg = fill(X.fromHere, { name: label(t.from.name) }) + ' ' + msg; home('to', msg, true); S.keep = named(t.from); }
    if (l.length) { choose(X.maybe, l); tell(msg); speak(msg + '. ' + X.maybe + ' ' + l.join(', ')); }
  }
  function label(n) { var k, i; for (k in D.ask) for (i = 0; i < D.ask[k].length; i++) if (D.ask[k][i].replace(/[ -]/g, '') === n) return D.ask[k][i]; return n; } // '신덕마을631번' → '신덕마을 63-1번'
  function named(p) { return p && { name: label(p.name), ids: p.ids }; }
  function which(n) { // 이름이 같은 마을이 여러 곳이면 버스 번호로 물어봐요
    var l = D.ask[n]; if (!l) return false; choose(X.which, l); tell(fill(X.heard, { q: n })); speak(X.which + ' ' + l.join(', ')); return true;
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
    var ends = G.around(D, S.to.ids); if (document.body.className === 'choose') document.body.className = 'wait';
    if (S.from) return result(G.around(D, S.from.ids), ends);
    tell(X.locating, true);
    where().then(function (c) {
      if (me !== run) return; if (c.accuracy > 500) { log('위치가 흐림'); return home('from', X.posRough, true); }
      var n = G.near(D, c.latitude, c.longitude); if (!n.list.length) return home('from', X.posFar, true);
      S.pos = { m: Math.round(c.accuracy / 10) * 10, at: [c.latitude, c.longitude] }; result(n.list, ends, Math.min.apply(null, S.to.ids.map(function (i) { return G.dist(c.latitude, c.longitude, D.stops[i][1], D.stops[i][2]); })));
    }, function (e) { if (me !== run) return; log('위치를 못 찾음: ' + e.code); home('from', e.code === 1 ? X.posDenied : X.posFail, true); });
  }

  function result(starts, ends, away) {
    S.starts = starts; S.ends = ends; V.hush(); document.body.className = 'done'; $('back').hidden = false; $('msg').textContent = ''; S.view = 'all';
    if (S.from) away = Math.min.apply(null, starts.filter(function (s) { return S.to.ids.indexOf(s.id) >= 0; }).map(function (s) { return s.walk * 50 / 1.3; }).concat(1e9)); else if (away == null) away = 1e9;
    var foot = Math.max(1, Math.ceil(away * 1.3 / 50)); // 걸어서 10분 안이면 버스를 권하지 않아요
    if (foot <= 10) { S.res = null; var w = fill(X.walkOnly, { n: foot }); $('out').className = 'm'; $('out').innerHTML = card(ends() + '<p class="ln">' + icon('walk') + '<strong>' + fill(X.walkFor, { n: foot }) + '</strong></p>' + acts()) + mapCard() + foots(); speak(S.to.name + '. ' + w + ' ' + X.walkOnlySub); map(); return top(); }
    S.res = G.choices(D, starts, ends, new Date()); S.info = false;
    if (!S.res.list.length) { var n = fill(X.noWay, { name: S.to.name }); $('out').className = ''; $('out').innerHTML = card('<h2>' + esc(n) + '</h2><p>' + X.noWaySub + '</p><a class="btn" href="tel:' + X.tel + '">' + X.call + '</a>') + foots(); speak(n + ' ' + X.noWaySub); return top(); }
    document.body.className = 'wait'; $('out').innerHTML = ''; tell(X.loading); ways(true, true);
  }
  // 실시간까지 견줘서 순서를 정한 뒤에 보여 줘요(길어도 3초). 먼저 보여 주고 바꾸면 누르려는 줄이 움직여요. first는 새로 찾았을 때: 직통만 보기를 켰으면 고르지 않고 바로 안내해요
  function ways(first, loud) {
    var me = run; fresh(function () {
      if (me !== run || !S.res) return; S.res.list = G.order(S.res.list); document.body.className = 'done'; $('msg').textContent = '';
      if (first && S.res.list.length === 1 && !(S.only && quick() < 0)) { S.pick = 0; draw(); return top(); }
      if (first && S.only && quick() >= 0) return open(quick()); var f = document.activeElement, sw = f && f.id === 'only'; list(loud); if (first) top(); else if (sw) $('only').focus();
    });
  }
  // ---------- 길 고르기 ----------
  function quick() { return G.straight(S.res.list); }
  function shown() { var k = quick(); return S.only && k >= 0 ? [k] : S.res.list.map(function (_, i) { return i; }); }
  function open(i) { fresh.run = (fresh.run || 0) + 1; S.pick = i; S.view = 'all'; S.info = false; if (!S.deep) { S.deep = true; history.pushState({ way: 1 }, ''); } draw(); top(); }
  function choice(i) {
    var o = S.res.list[i], a = o.legs[0], l = [fill(X.board, { stop: stopName(a.on), when: o.eta || fill(X.about, { time: hm(a.at) }) })]; if (o.walk > 1) l.push(fill(X.footMin, { n: o.walk })); if (o.risk) l.push(X.risk);
    return '<span>' + o.legs.map(function (g, n) { return '<b class="no b' + n + '">' + esc(fill(X.no, { no: g.r.no })) + '</b>'; }).join(icon('next')) + '<span class="tags">' + tags(o) + '</span><span class="tags">' + (o.eta ? '<em class="on">' + X.live + '</em> ' : '') + esc(l.join(' · ')) + '</span></span><strong>' + total(o) + '<small>' + fill(X.arrive, { time: short(o.get) }) + '</small></strong>' + icon('next');
  }
  function list(loud) {
    var l = shown(), none = S.only && quick() < 0; S.pick = null; S.deep = false; document.body.className = 'done'; $('backtext').textContent = X.back; $('out').className = '';
    $('out').innerHTML = card(ends() + '<h2>' + X.pick + '</h2><button type="button" id="only" role="switch" aria-checked="' + S.only + '"><span>' + X.only + '</span><small>' + (S.only ? X.on : X.off2) + '</small><i></i></button>' + (none || S.res.tomorrow ? '<p class="warn">' + [none ? X.noDirect : '', S.res.tomorrow ? X.tomorrow : ''].filter(Boolean).join(' ') + '</p>' : ''))
      + '<div id="ways">' + l.map(function (i) { return '<button type="button" class="other" data-pick="' + i + '">' + choice(i) + '</button>'; }).join('') + '</div><div class="acts pad">' + hear2() + '</div>' + foots();
    talk = words(l); if (loud) speak(talk);
  }
  function words(l) {
    return (S.res.tomorrow ? X.tomorrow + ' ' : S.only && quick() < 0 ? X.noDirect + ' ' : '') + fill(X.found, { name: S.to.name, n: l.length }) + ' ' + l.slice(0, 3).map(function (i, n) { var o = S.res.list[i]; return (l.length > 1 ? X.nth[n] + ', ' : '') + o.legs.map(function (g) { return fill(X.no, { no: g.r.no }); }).join(', ') + ', ' + (o.straight ? X.direct : X.change) + ', ' + total(o) + '.'; }).join(' ') + ' ' + X.pickSay;
  }
  // 길마다 실시간을 물어 시각을 바꾸고, 다 오거나 3초가 지나면 done을 한 번 불러요.
  function fresh(done) {
    var me = fresh.run = (fresh.run || 0) + 1, by = {}, l = S.res.list, left, end = function () { if (me === fresh.run && done) { var f = done; done = null; f(); } };
    if (!S.res.tomorrow) l.forEach(function (o) { var s = o.legs[0].on; if (o.wait <= 90 && (!S.only || o.straight || quick() < 0)) (by[s] = by[s] || []).push(o); });
    var stops = Object.keys(by); left = stops.length; if (!left) return end(); setTimeout(end, 3000);
    stops.forEach(function (s) { R.ask(+s, ver).then(function (d) { if (!done || me !== fresh.run) return; var t = new Date(); by[s].forEach(function (o) { check(o, d, t); }); fastest(); }).then(null, function (e) { log('실시간을 못 받음: ' + e.message); }).then(function () { if (!--left) end(); }); });
  }
  function fastest() { var m = Math.min.apply(null, S.res.list.map(function (x) { return x.risk ? 1e9 : x.get; })); S.res.list.forEach(function (x) { x.fast = !x.risk && x.get === m; }); } // 갈아탈 버스를 놓치는 길은 빠른 길로 치지 않아요
  function mins(x) { return Math.max(1, Math.floor(x.left / 60)); }
  // 실시간 답으로 고른 버스의 시각을 바꿔요. 사람이 고른 번호는 바꾸지 않고, 직통만 보기를 켰을 때만 이 정류장에서 가장 빨리 닿는 직통으로 바꿔요
  function check(o, d, t) {
    var now = t.getHours() * 60 + t.getMinutes(), a = o.legs[0], two = o.legs.length > 1, foot = o.walk > 1 ? o.walk : 0, mine, hits, plan, c, ok;
    // 이 정류장에서 갈 수 있는 버스를 모두 견줘요: 진짜로 오고 있는 버스(hits)와 아직 떠날 때가 안 된 버스(plan)
    var all = G.rides(D, a.on, two ? [{ id: a.off, walk: 0 }] : S.ends, t);
    all.forEach(function (x) { var p = R.pick(d, x.r.id, foot, t.getTime()); x.hit = p.hit; x.early = p.early; x.at = x.hit ? now + Math.max(0, Math.floor(x.hit.left / 60)) : G.due(x, now, foot); x.get = x.at == null ? 1e9 : x.at + x.ride + x.last; });
    all.sort(function (x, y) { return x.get - y.get; }); mine = S.only && !two ? all : all.filter(function (x) { return x.r.no === a.r.no; });
    hits = mine.filter(function (x) { return x.hit; }); plan = mine.filter(function (x) { return !x.hit; })[0];
    c = hits[0]; if (!S.only) hits.forEach(function (x) { if (x.get <= hits[0].get + 3 && x.last < c.last) c = x; }); // 3분 차이면 덜 걷는 쪽. 직통만 보기는 가장 빠른 것 그대로
    if (plan && (!c || plan.get + 15 < c.get)) c = plan; // 시간표의 버스는 훨씬 빠를 때만 골라요
    ok = G.shift(o, now, c, c.at); o.real = !!(c.hit && ok); o.risk = two && !ok; o.eta = !o.real ? '' : c.hit.left < 60 ? X.now : fill(X.in, { n: mins(c.hit) });
    return { c: c, ok: ok, now: now, others: all.filter(function (x) { return x.hit && x.r.no !== c.r.no && x.get < c.get + 15; }) };
  }
  function top() { $('out').focus(); window.scrollTo(0, 0); }
  function card(h) { return '<section class="card">' + h + '</section>'; }
  // 지도: 글이 먼저 나온 뒤에 받아서 그려요
  function mapData() { var o = S.res && S.res.list[S.pick]; return { D: D, legs: o ? o.legs : null, to: S.to.ids[0], me: S.pos && !S.from ? S.pos.at : null, view: S.view, X: X, ver: ver }; }
  function mapCard() {
    return '<section class="mapcard" aria-label="' + X.mapTitle + '"><div id="map"></div><small>' + X.mapBy + '</small><p id="mapname"></p><button type="button" id="see"></button></section>';
  }
  function map() {
    var t = mapData(), box = $('map'), M = window.BrumiMap.marks(t), next = S.view === 'all' ? 0 : S.view + 1 < M.length ? S.view + 1 : 'all', leg = t.legs || [], at = S.view === 'all' ? (leg.length ? leg[0].on : t.to) : S.view < leg.length ? leg[S.view].on : leg.length ? leg[leg.length - 1].off : t.to; if (!box) return;
    $('see').setAttribute('data-view', next); $('see').innerHTML = icon('pin') + '<span>' + fill(X.mapSee, { n: next === 'all' ? X.mapAll : M[next].n }) + '</span>';
    $('mapname').textContent = [S.view === 'all' ? '' : stopName(at), t.me && (S.view === 'all' || S.view === 0) ? X.mapFoot : ''].filter(Boolean).join(' · ');
    $('kakaomap').href = 'https://map.kakao.com/link/map/' + encodeURIComponent(stopName(at)) + ',' + D.stops[at][1] + ',' + D.stops[at][2];
    if (!box.firstChild) box.textContent = X.mapWait; var me = map.run = (map.run || 0) + 1;
    window.BrumiMap.draw(t).then(function (h) { if (me === map.run && $('map') === box) box.innerHTML = h; }, function (e) { log('지도를 못 받음: ' + e.message); if (me === map.run && $('map') === box) box.textContent = X.mapFail; });
  }
  function acts() { return '<div class="acts">' + hear2() + '<a id="kakaomap" target="_blank" rel="noopener">' + icon('pin') + X.kakaoMap + '</a></div>'; }
  // steps의 한 줄: [소리 문장, 소리 덧말]. 화면의 순서 그림은 way가 따로 그려요
  // 결과 화면은 구글맵·카카오맵처럼: 위에 지도, 아래는 흰 판 하나. 몇 번이 언제 → 모두 몇 분 → 정류장 순서. 칸 속에 칸을 넣지 않고 얇은 선으로만 나눠요
  function ends() { $('title').innerHTML = '<span>' + esc(S.from ? S.from.name : X.mine) + '</span>' + icon('next') + '<b>' + esc(S.to.name) + '</b>'; $('title').setAttribute('aria-label', fill(X.route, { a: S.from ? S.from.name : X.mine, b: S.to.name })); return ''; } // 어디서 어디로 가는지는 맨 윗줄에 한 번만
  function short(m) { return hm(m).replace(/^\S+ /, ''); } // 큰 글씨에서 오전·오후를 알려 줬으니 아래에서는 시각만
  function row(c, title, sub, time) { return '<li class="' + c + '"><i>' + (c === 'w' ? icon('walk') : '') + '</i><time>' + time + '</time>' + (title ? '<b>' + esc(title) + '</b>' : '') + (sub ? '<span>' + sub + '</span>' : '') + '</li>'; }
  function way(o) {
    var h = o.walk > 1 ? row('w', fill(X.goTo, { name: stopName(o.legs[0].on) }), '', fill(X.min, { n: o.walk })) : '';
    o.legs.forEach(function (g, i) {
      var b = o.legs[i + 1], p = o.legs[i - 1], same = p && stopName(p.off) === stopName(g.on), left = b ? Math.round(b.at - g.get) : 0; // 같은 정류장에서 갈아타면 이름은 한 번만 적어요
      h += row('on b' + i, same ? '' : stopName(g.on), '<em class="no b' + i + '">' + esc(g.r.no) + '</em>' + esc(fill(X.to, { to: g.r.to })), short(g.at))
        + row('off b' + i, b ? stopName(g.off) : offName(g.off), b && left > 0 && stopName(b.on) === stopName(g.off) ? fill(X.offWait, { n: left }) : '', short(g.get));
    });
    return '<ol>' + h + (o.last > 1 ? row('w', fill(X.goTo, { name: S.to.name }), '', fill(X.min, { n: o.last })) : '') + '</ol>';
  }
  function hear2() { return '<button type="button" id="again">' + icon('on') + '<span>' + X.again + '</span></button>'; }
  function total(o) { return fill(S.res.tomorrow || o.long ? X.totalNext : X.total, { n: o.min }); }
  function tags(o) { var l = []; if (o.fast) l.push('<em>' + (S.res.tomorrow || o.long ? X.fastLong : X.fast) + '</em>'); l.push(o.straight ? '<em>' + X.tagDirect + '</em>' : X.tagChange); return l.join(' · '); }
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
    return (S.res.tomorrow ? X.tomorrow + ' ' : o.first ? X.firstSay + ' ' : '') + S.to.name + (o.straight ? ', ' + X.direct + '. ' : ', ' + X.change + '. ') + (o.said ? o.said + ' ' : '') + steps(o).map(function (s) { return s[0] + (s[1] ? ', ' + s[1].split(' · ')[0] : ''); }).join('. ') + '.';
  }
  function draw() {
    var r = S.res, o = r.list[S.pick]; if (r.list.length > 1) $('backtext').textContent = X.ways;
    $('out').className = 'm'; $('out').innerHTML = card('<div id="plan">' + planCard(o) + '</div>' + acts()) + '<div class="more" id="more"></div>' + mapCard()
      + (r.list.length > 1 ? '<button type="button" class="btn wide" id="tolist">' + X.ways + '</button>' : '') + foots();
    more([]); map(); live(o, true);
  }
  function more(l) { // [[번호, 언제]]: 같이 탈 수 있는 다른 버스
    var no = S.res.list[S.pick].legs[0].r.no, seen = [no], t = l.filter(function (x) { return seen.indexOf(x[0]) < 0 && seen.push(x[0]); }).slice(0, 3).map(function (x) { return '<span><b>' + esc(x[0]) + '번</b>' + esc(x[1]) + '</span>'; }); $('more').innerHTML = t.length ? '<h3>' + X.others + '</h3><p>' + t.join('') + '</p>' : ''; $('more').hidden = !t.length;
  }
  function planCard(o) { // 추정이라는 설명은 ⓘ를 누르면 보여요
    return ends() + '<p class="tags">' + tags(o) + '</p><div id="live" class="live">' + (o.box || bus(o, '')) + '</div>' + way(o) + '<p class="sum"><b>' + total(o) + '</b><span>' + fill(X.arrive, { time: short(o.get) }) + '</span><button type="button" id="info" aria-label="' + X.info + '" aria-expanded="' + !!S.info + '" aria-controls="note">' + icon('info') + '</button></p><p id="note"' + (S.info ? '' : ' hidden') + '>' + (o.real ? X.guessLive : X.guess) + '</p>';
  }
  // 타는 버스 한 칸: 몇 번이 언제 오는지만 크게. v = {label, big, sub, warn, again}
  function bus(o, v) {
    v = v || { sub: '' }; var tag = v.label || (S.res.tomorrow ? X.tomorrowTag : o.first ? X.first : X.table);
    return '<div class="ln"><b class="no b0">' + esc(fill(X.no, { no: o.legs[0].r.no })) + '</b><strong>' + esc(v.big || fill(X.about, { time: hm(o.legs[0].at) })) + '</strong>' + (v.again ? '<button type="button" id="liveagain" aria-label="' + X.liveAgain + (v.again === true ? '' : ', ' + esc(v.again)) + '">' + icon('again') + '</button>' : '') + '</div>'
      + '<p class="lt"><em' + (v.label ? ' class="on"' : '') + '>' + tag + '</em>' + (v.sub ? ' · ' + esc(v.sub) : '') + '</p>' + (v.warn || []).map(function (s) { return '<p class="warn">' + esc(s) + '</p>'; }).join('');
  }
  // 실시간: 글과 시간표를 먼저 보여 주고, 답이 오면 바꿔요. 소리는 3초까지 기다렸다가 읽고, 그 뒤에 답이 오면 바뀐 버스를 다시 말해요
  function live(o, loud) {
    var me = live.run = (live.run || 0) + 1, a = o.legs[0], spoken = !loud, box = $('out').firstChild, on = function () { return me === live.run && $('out').firstChild === box; };
    function say(late) { if (!on()) return; talk = sound2(o); if (!spoken) { spoken = true; speak(talk); } else if (late && loud && sound) V.say(X.liveLate + ' ' + o.said); }
    if (S.res.tomorrow || o.wait > 90) return say();
    talk = sound2(o); if (!o.box) $('live').innerHTML = bus(o, { sub: X.liveWait }); setTimeout(function () { say(); }, 3000);
    R.ask(a.on, ver).then(function (d) {
      if (!on()) return; var was = a.r.id, two = o.legs.length > 1, k = check(o, d, new Date()), c = k.c, h = c.hit, e = c.early, no = { no: c.r.no }, now = k.now, ok = k.ok, big, sub = [], warn = [];
      big = !h ? fill(X.liveNone, no) : h.left < 60 ? fill(X.liveSoon, no) : fill(X.liveIn, { no: c.r.no, n: mins(h) });
      if (e) { sub.push(fill(X.liveEarly, { n: mins(e) })); warn.push(fill(X.liveSkip, { n: mins(e) })); } if (!h && ok) sub.push(fill(X.liveNext, { time: G.clock(o.legs[0].at) })); if (!ok) { sub.push(X.liveNoSwap); warn.push(X.liveBreak); }
      o.said = big.replace(/\.$/, '') + '. ' + sub.join(' ');
      fastest();
      o.box = bus({ first: o.first, legs: [{ r: c.r, at: c.at == null ? o.legs[0].at : c.at }] }, h ? { label: X.live, big: h.left < 60 ? X.now : fill(X.in, { n: mins(h) }), sub: h.stops ? fill(X.stops, { k: h.stops }) : '', warn: warn, again: fill(X.checked, { time: hm(now) }) } : { warn: warn, again: fill(X.checked, { time: hm(now) }) });
      $('plan').innerHTML = planCard(o); live.at = Date.now();
      if (!two && !S.only) more(k.others.map(function (x) { return [x.r.no, x.hit.left < 60 ? X.soon : fill(X.after, { n: mins(x.hit) })]; }));
      if (o.legs[0].r.id !== was) map(); say(true);
    }).then(null, function (e) { log('실시간을 못 받음: ' + e.message); if (!on()) return; o.real = false; o.said = ''; o.box = bus(o, { sub: X.liveFail, again: true }); $('plan').innerHTML = planCard(o); live.at = Date.now(); say(); });
  }
  function foots() { return '<button type="button" class="btn wide" id="retry">' + X.retry + '</button>' + (S.pos && !S.from && S.pos.m >= 50 ? '<p class="guess">' + fill(X.off100, { n: S.pos.m }) + '</p>' : ''); }

  function soundLabel() { $('sound').innerHTML = icon(sound ? 'on' : 'off') + '<span>' + X.soundName + '</span>'; $('sound').setAttribute('aria-label', X.soundName); $('sound').setAttribute('aria-pressed', sound); }
  function start(text) { V.stop(); mic(false); if (String(text).trim()) hear([String(text).trim().slice(0, 100)]); }
  document.addEventListener('click', function (e) {
    var b = e.target; while (b && b !== document && b.tagName !== 'BUTTON') b = b.parentNode; if (!b || b === document) return;
    if (b.id === 'mic') return listen();
    if (b.id === 'again') return V.say(talk);
    if (b.id === 'info') { S.info = !S.info; b.setAttribute('aria-expanded', S.info); $('note').hidden = !S.info; return; } // 추정이라는 설명은 눌렀을 때만
    if (b.id === 'liveagain') { $('live').querySelector('.lt').textContent = X.liveWait; return live(S.res.list[S.pick], true); }
    if (b.id === 'here') { V.stop(); mic(false); V.wake(); S.from = null; return go(++run); } // 위치를 허용한 뒤 다시 찾기
    if (b.id === 'redo') { var keep = S.keep; run++; V.hush(); home(S.asking, keep ? fill(X.fromHere, { name: keep.name }) : ''); S.keep = keep; return $('mic').focus(); }
    if (b.id === 'tolist' || (b.id === 'back' && S.deep)) { V.hush(); return S.deep ? history.back() : (list(), top()); }
    if (b.id === 'only') { S.only = !S.only; try { localStorage.setItem('brumigo.direct', S.only ? 'on' : 'off'); } catch (x) {} V.hush(); S.res = G.choices(D, S.starts, S.ends, new Date()); b.setAttribute('aria-checked', S.only); $('ways').innerHTML = '<p class="guess">' + X.loading + '</p>'; return ways(false, true); } // 옛 줄을 누르면 다른 버스가 열려서 비워 둬요
    if (b.id === 'retry' || b.id === 'back') { run++; V.hush(); S.to = S.from = S.pos = null; home('to'); window.scrollTo(0, 0); return $('mic').focus(); }
    if (b.id === 'sound') { sound = !sound; try { localStorage.setItem('brumigo.sound', sound ? 'on' : 'off'); } catch (x) {} soundLabel(); return sound ? V.say(talk || X.soundOn) : V.hush(); }
    if (b.id === 'log' && window.BrumiLog) return BrumiLog.text().then(function (t) { return navigator.clipboard.writeText(t); }).then(function () { b.textContent = X.logDone; }, function () {});
    if (b.getAttribute('data-place')) { V.wake(); return start(b.getAttribute('data-place')); }
    if (b.getAttribute('data-pick')) { V.wake(); return open(+b.getAttribute('data-pick')); }
    if (b.getAttribute('data-view')) { S.view = b.getAttribute('data-view') === 'all' ? 'all' : +b.getAttribute('data-view'); map(); }
  });
  $('form').addEventListener('submit', function (e) { e.preventDefault(); V.wake(); $('q').blur(); start($('q').value); });
  document.addEventListener('visibilitychange', function () { if (!document.hidden && S.res && S.res.list.length && $('live') && Date.now() - live.at > 60000) live(S.res.list[S.pick], false); else if (!document.hidden && S.res && $('ways')) ways(); }); // 폰을 껐다 다시 켜면 새로 봐요
  window.addEventListener('popstate', function () { if (!S.deep || !S.res) return; V.hush(); live.run = (live.run || 0) + 1; list(); top(); }); // 폰의 뒤로 가기: 고른 길 → 길 고르기
  window.addEventListener('pagehide', function () { V.stop(); V.hush(); });

  ['title', 'find', 'web', 'app', 'log'].forEach(function (k) { $(k).textContent = X[k]; }); $('backtext').textContent = X.back; $('privacyname').textContent = X.privacyName; $('privacy').textContent = X.privacy + ' ' + X.note; $('q').placeholder = X.input; $('q').setAttribute('aria-label', X.input); $('log').hidden = !window.BrumiLog;
  soundLabel(); mic(false); home('to'); if (!V.can) { document.body.classList.add('type'); tell(X.noMic); }
  if (/KAKAOTALK/i.test(navigator.userAgent)) $('kakao').textContent = X.kakao;
  // 다른 화면에서 go/?q=덕진공원 으로 열면 바로 찾아요
  var q = /[?&]q=([^&]*)/.exec(location.search); if (q) try { start(decodeURIComponent(q[1].replace(/\+/g, ' '))); } catch (e) {}
  else setTimeout(function () { data().catch(function () {}); }, 600);
})();
