// 말로 길 찾기의 계산: 말에서 가는 곳 찾기, 가까운 정류장, 갈아타지 않는 길과 가장 빠른 길. 화면과 상관없는 순수한 계산이에요
// 오래된 폰에서도 돌도록 새 문법(?. ?? 등)을 쓰지 않아요. 시각은 시간표와 거리로만 계산하고 지어내지 않아요
(function (root) {
  // 버스는 한 정류장에 1.2분, 정류장 사이가 멀면 시속 40km로 셈해요. 전주시 도착 예정 345건(2026-12-29 저녁 9시)과 견줘 정한 값이라 낮에는 더 걸릴 수 있어요. 앱의 기린대로 화면도 이 셈을 써요(data/scripts/build_app_data.mjs가 data-lite.json에 담아요). 바꾸면 그 스크립트를 다시 돌려 주세요
  var HOP = 1.2, FAST = 40, WALK = 50, BEND = 1.3; // 어르신 걸음(1분에 50m), 길이 굽은 만큼
  var NEAR = 800, FAR = 2000, SWAP = 4, SLOWER = 15; // 걸어갈 거리 m, 이보다 멀면 안내하지 않음, 갈아탈 때 여유(분), 직통이 이만큼 늦어도 직통 먼저(분)
  // 앱의 live.js에 있는 쉬는 날과 같아요
  var HOLI = '2026-12-25 2027-01-01 2027-02-06 2027-02-07 2027-02-08 2027-02-09 2027-03-01 2027-05-01 2027-05-03 2027-05-05 2027-05-13 2027-06-06 2027-07-17 2027-07-19 2027-08-15 2027-08-16 2027-09-14 2027-09-15 2027-09-16 2027-10-03 2027-10-04 2027-10-09 2027-10-11 2027-12-25 2027-12-27';
  function dist(a, b, c, d) { var r = Math.PI / 180, x = (d - b) * r * Math.cos((a + c) / 2 * r), y = (c - a) * r; return Math.sqrt(x * x + y * y) * 6371000; }
  function walk(m) { return Math.ceil(m * BEND / WALK); }
  function toMin(t) { var p = t.split(':'); return +p[0] * 60 + +p[1]; }
  function two(n) { return (n < 10 ? '0' : '') + n; }
  function dayType(d) { var k = d.getFullYear() + '-' + two(d.getMonth() + 1) + '-' + two(d.getDate()); return d.getDay() === 0 || HOLI.indexOf(k) >= 0 ? 'holi' : d.getDay() === 6 ? 'sat' : 'wd'; }
  function clock(m) { m = Math.floor(m) % 1440; var h = Math.floor(m / 60), n = m % 60; return (h < 12 ? '오전 ' : '오후 ') + (h % 12 || 12) + '시' + (n ? ' ' + n + '분' : ''); }
  function squash(s) { return String(s).normalize('NFC').toLowerCase().replace(/[^가-힣a-z0-9]/g, ''); }

  // ---------- 말에서 장소 찾기 ----------
  function placeIn(D, text) { // 말 속에 든 가장 긴 이름. 길이가 같으면 뒤에 나온 것. 두 글자 이름은 낱말의 첫머리에 있을 때만
    var t = squash(text), low = String(text).normalize('NFC').toLowerCase(), best = null, n, i;
    for (n in D.names) { i = t.lastIndexOf(n); if (i >= 0 && n.length === 2 && !new RegExp('(^|[^가-힣a-z0-9])' + n).test(low)) continue; if (i >= 0 && (!best || n.length > best.name.length || (n.length === best.name.length && i > best.i))) best = { name: n, ids: D.names[n], i: i }; }
    return best;
  }
  // "시청에서 덕진공원 가는 길" → 떠나는 곳과 가는 곳. 떠나는 곳을 말하지 않으면 from은 null
  // 한쪽 이름을 모르면 miss에 그 말을 담아요. 모르는 채로 길을 알려 주면 반대로 가거나 엉뚱한 곳에서 떠나게 돼요
  var HERE = /^.$|^(여기|거기|저기|어디|지금|현재|있는|우리|버스|정류장|정거장|회사|학교|숙소|호텔|중간|아무)|(곳|데|집|위치|자리)$/, SIDE = /(앞|옆|뒤|쪽|근처|맞은편|건너편)$/,
    STAY = /^(내려|내리|내릴|하차|도착|만나|만날|모이|모여|기다|약속|볼일|놀|볼|먹)/, // "시청에서 내려줘"의 시청은 가는 곳이에요
    FILL = /^(타|탈|갈아|환승|출발|걸어|얼마|몇|언제|어디|어떻게|버스|정류|택시|지하철|제일|가장|빨리|빠른|가까|뭐|무슨|어느|좀|가는|가려|가고|가자|가야|가기|가줘|갈|길|알려|찾아|싶|있)|(줘|세요|어요|아요|해요|니다|까|래)$/;
  function other(s) { var l = s.split(/\s+/), i, w; for (i = 0; i < l.length; i++) { w = l[i].replace(/(까지|으?로|에|이요|[?.!,])+$/, ''); if (STAY.test(w)) return ''; if (w.length > 1 && !FILL.test(w)) return w; } return ''; } // 가는 곳으로 말한 낱말
  function spot(s) { var l = s.trim().split(/\s+/), w = ''; while (l.length && !w) w = l.pop().replace(SIDE, ''); return HERE.test(w) ? '' : w; } // 떠나는 곳으로 말한 낱말. "서울역 앞"은 서울역
  function trip(D, text) {
    var s = String(text), k = s.indexOf('에서'), h = k > 0 ? s.slice(0, k) : '', r = h && s.slice(k + 2), a = h ? placeIn(D, h) : null, b = h ? placeIn(D, r) : null, w;
    if (a && b) return { from: a, to: b };
    if (a && squash(h).replace(SIDE, '').slice(-a.name.length) === a.name && (w = other(r))) return { from: a, to: null, miss: w };
    if (b && (w = spot(h))) return { from: null, to: b, miss: w };
    return { from: null, to: placeIn(D, s) };
  }
  function jamo(s) { var o = [], i, c; for (i = 0; i < s.length; i++) { c = s.charCodeAt(i) - 44032; if (c < 0 || c > 11171) o.push(s[i]); else { o.push('a' + Math.floor(c / 588), 'b' + Math.floor(c % 588 / 28)); if (c % 28) o.push('c' + c % 28); } } return o; }
  function edits(a, b) { var p = [], i, j, q, d; for (j = 0; j <= b.length; j++) p[j] = j; for (i = 1; i <= a.length; i++) { d = p[0]; p[0] = i; for (j = 1; j <= b.length; j++) { q = p[j]; p[j] = Math.min(p[j] + 1, p[j - 1] + 1, d + (a[i - 1] === b[j - 1] ? 0 : 1)); d = q; } } return p[b.length]; }
  // 잘못 들은 말과 비슷한 이름 세 개까지. 맞는지는 사람에게 물어봐요
  function similar(D, text) {
    var t = squash(String(text).replace(/\s*(까지|가는|가려|갈라|갈려|가고|가자|가야|갈래|어떻게|어디|버스|데려|좀|알려)[\s\S]*$/, '')), q, l = [], n, m, w; if (t.length < 2) return []; q = jamo(t);
    for (n in D.names) { m = jamo(n); if (n.indexOf(t) === 0) w = 1; else if (Math.abs(m.length - q.length) > 4) continue; else w = 1 - edits(q, m) / Math.max(q.length, m.length); if (w >= .7) l.push([w, n]); }
    return l.sort(function (a, b) { return b[0] - a[0] || a[1].length - b[1].length; }).slice(0, 3).map(function (x) { return x[1]; });
  }

  // ---------- 가까운 정류장 ----------
  function near(D, lat, lng) {
    var l = D.stops.map(function (s, i) { return { id: i, m: dist(lat, lng, s[1], s[2]) }; }).sort(function (a, b) { return a.m - b.m; });
    var c = l.filter(function (x) { return x.m <= NEAR; }).slice(0, 24); if (!c.length && l[0].m <= FAR) c = l.slice(0, 2);
    return { list: c.map(function (x) { return { id: x.id, walk: walk(x.m) }; }), first: l[0] };
  }
  function around(D, ids) { // 이름으로 고른 곳: 그 정류장과 걸어서 갈 만한 옆 정류장(350m)
    var out = ids.map(function (i) { return { id: i, walk: 0 }; });
    D.stops.forEach(function (s, i) { if (ids.indexOf(i) >= 0) return; var m = Math.min.apply(null, ids.map(function (k) { return dist(s[1], s[2], D.stops[k][1], D.stops[k][2]); })); if (m <= 350) out.push({ id: i, walk: walk(m) }); });
    return out;
  }

  // 이름이 다른 가까운 정류장 n곳. 버스가 끝나서 내리기만 하는 쪽은 빼요
  function close(D, lat, lng, n) {
    var seen = {}, go = {}, l; D.routes.forEach(function (r) { for (var i = 0; i < r[5].length - 2; i += 2) go[r[5][i]] = true; });
    l = D.stops.map(function (s, i) { return { id: i, name: s[0], m: dist(lat, lng, s[1], s[2]) }; }).filter(function (x) { return go[x.id]; }).sort(function (a, b) { return a.m - b.m; });
    return l.filter(function (x) { return !seen[x.name] && (seen[x.name] = true); }).slice(0, n);
  }
  // 이름에 말이 든 정류장 n곳. 앞에서부터 맞는 것, 짧은 것 먼저. 이름이 같아도 1km 넘게 떨어져 있으면 따로 보여 줘요
  function seek(D, text, n) {
    var q = squash(text), l = [], o = []; if (q.length < 2) return o;
    D.stops.forEach(function (s, i) { var k = squash(s[0]).indexOf(q); if (k >= 0) l.push({ id: i, name: s[0], k: k ? 1 : 0 }); });
    l.sort(function (a, b) { return a.k - b.k || a.name.length - b.name.length || a.id - b.id; });
    l.forEach(function (x) { var p = D.stops[x.id]; if (o.length < n && !o.some(function (y) { var q = D.stops[y.id]; return y.name === x.name && dist(p[1], p[2], q[1], q[2]) < 1000; })) o.push(x); });
    return o;
  }
  // 길 건너편처럼 이름이 같은 가까운 정류장들
  function mates(D, id) { var p = D.stops[id], l = []; D.stops.forEach(function (s, i) { if (i !== id && s[0] === p[0] && dist(p[1], p[2], s[1], s[2]) < 500) l.push(i); }); return l; }

  // ---------- 길 찾기 ----------
  function far(D) { // 자료의 '앞 정류장에서 온 거리(10m)'를 '처음부터 걸리는 시간(분)'으로 한 번만 바꿔요
    if (D.ready) return; D.routes.forEach(function (r) { for (var i = 1, m = 0; i < r[5].length; i += 2) r[5][i] = m = Math.round((m + (i > 1 ? Math.max(HOP, r[5][i] / 100 / FAST * 60) : 0)) * 1000) / 1000; }); D.ready = true;
  }
  function ready(D, type) { // 요일에 맞는 시각만 남긴 노선
    far(D);
    return D.routes.map(function (r, x) { var off = type === 'wd' ? '' : ' ' + r[type === 'sat' ? 2 : 3].trim().split(/\s+/).map(function (t) { return t.length === 4 ? '0' + t : t; }).join(' ') + ' '; return { id: x, no: r[0], to: r[1], s: r[5], n: r[5].length / 2, deps: r[4].split(' ').filter(function (t) { return t && off.indexOf(' ' + t + ' ') < 0; }).map(toMin).sort(function (a, b) { return a - b; }) }; });
  }
  function next(r, i, from) { var o = r.s[i * 2 + 1], k; for (k = 0; k < r.deps.length; k++) if (r.deps[k] + o >= from) return r.deps[k] + o; return null; }
  function better(a, b) { return !b || a.get < b.get - .5 || (Math.abs(a.get - b.get) <= .5 && a.foot < b.foot); }
  function plan(D, starts, ends, now, type, skip) { // skip(번호): 빼 달라고 한 버스인지. 없으면 모두 봐요
    var R = ready(D, type).filter(function (r) { return !skip || !skip(r.no); }), endAt = {}, reach = {}, same = {}, direct = [], swap = null, pairs = {};
    ends.forEach(function (e) { endAt[e.id] = e.walk; });
    R.forEach(function (r) { // 한 번에 가는 길: 노선마다 가장 일찍 닿는 것 하나
      var best = null;
      starts.forEach(function (st) { if (endAt[st.id] === 0) return; for (var i = 0; i < r.n; i++) { if (r.s[i * 2] !== st.id) continue; var at = next(r, i, now + st.walk); if (at == null) continue;
        for (var j = i + 1; j < r.n; j++) { var id = r.s[j * 2], get = at + r.s[j * 2 + 1] - r.s[i * 2 + 1], a = { r: r, on: st.id, walk: st.walk, at: at, off: id, get: get, i: i, j: j };
          if (!reach[id] || get < reach[id].get) reach[id] = a;
          if (endAt[id] != null) { var o = { legs: [a], walk: st.walk, last: endAt[id], get: get + endAt[id], foot: st.walk + endAt[id] }; if (better(o, best)) best = o; } } } });
      if (best) direct.push(best);
    });
    D.stops.forEach(function (s, i) { (same[s[0]] = same[s[0]] || []).push(i); });
    R.forEach(function (r) { // 한 번 갈아타는 길: 같은 정류장이나 이름이 같은 건너편에서
      var ends2 = []; for (var j = 0; j < r.n; j++) if (endAt[r.s[j * 2]] != null) ends2.push(j); if (!ends2.length) return;
      for (var k = 0; k < ends2[ends2.length - 1]; k++) { var id = r.s[k * 2];
        same[D.stops[id][0]].forEach(function (from) { var a = reach[from]; if (!a || a.r.no === r.no) return; var hop = from === id ? 0 : walk(dist(D.stops[from][1], D.stops[from][2], D.stops[id][1], D.stops[id][2])) + 1; if (hop > 6) return;
          var at = next(r, k, a.get + hop + SWAP); if (at == null) return;
          ends2.forEach(function (j) { if (j <= k) return; var e = r.s[j * 2], get = at + r.s[j * 2 + 1] - r.s[k * 2 + 1], o = { legs: [a, { r: r, on: id, walk: hop, at: at, off: e, get: get, i: k, j: j }], walk: a.walk, last: endAt[e], get: get + endAt[e], foot: a.walk + hop + endAt[e] }; var no = a.r.no + '>' + r.no; if (better(o, swap)) swap = o; if (better(o, pairs[no])) pairs[no] = o; }); }); }
    });
    // 도착이 3분 넘게 빠르지 않으면 덜 걷는 길이 먼저예요
    direct.sort(function (a, b) { return a.get - b.get; }); var d = direct[0] || null; direct.forEach(function (x) { if (x.get <= direct[0].get + 3 && x.foot < d.foot) d = x; });
    return { direct: d, swap: swap, more: direct.filter(function (x) { return x !== d && x.legs[0].r.no !== d.legs[0].r.no; }).slice(0, 2), all: direct, swaps: Object.keys(pairs).map(function (k) { return pairs[k]; }).sort(function (a, b) { return a.get - b.get || a.foot - b.foot; }) };
  }
  // 걸리는 시간. 버스가 한 시간 넘게 남았으면(long) 기다리는 시간은 빼고 나서서 도착할 때까지만 세요. 전주 버스는 모두 5시 뒤에 나서니 그 전이면 첫차(first)예요
  function span(o, now, tomorrow) {
    var a = o.legs[0]; o.long = !tomorrow && a.at - now >= 60; o.first = o.long && now < 300;
    o.min = Math.max(1, Math.round(o.get - (tomorrow || o.long ? a.at - a.walk : now)));
  }
  // 지금(없으면 내일 첫차) 갈 수 있는 길. 앞의 것이 추천이에요
  function find(D, starts, ends, date, skip) {
    var p = soon(D, starts, ends, date, skip), l = [];
    if (p.direct) l.push(p.direct);
    if (p.swap && (!p.direct || p.swap.get + 3 < p.direct.get)) { if (p.direct && p.swap.get + SLOWER < p.direct.get) l.unshift(p.swap); else l.push(p.swap); }
    return { list: label(l, p), more: p.more, tomorrow: p.tomorrow };
  }
  // 사람이 고를 길 다섯 개까지: 번호가 다른 직통 셋, 첫 버스가 다른 환승 둘(직통이 없으면 넷). 앞의 것이 추천이고 나머지는 일찍 닿는 순서예요
  function choices(D, starts, ends, date) {
    var p = soon(D, starts, ends, date), seen = {}, first = {}, d = p.direct, l = [];
    if (d) l = [d].concat(p.all).filter(function (x) { var n = x.legs[0].r.no; return x.get <= d.get + 60 && !seen[n] && (seen[n] = true); }).slice(0, 3);
    // 직통이 더 빨리 닿는 버스를 끼워 갈아타는 길, 직통보다 10분 넘게 늦는 환승은 고를 까닭이 없어서 빼요
    p.swaps.filter(function (s) { return !d || (s.get <= p.all[0].get + 10 && !p.all.some(function (x) { return x.get <= s.get && s.legs.some(function (g) { return g.r.no === x.legs[0].r.no; }); })); })
      .filter(function (s) { var n = s.legs[0].r.no; return !first[n] && (first[n] = true); }).slice(0, d ? 2 : 4).forEach(function (s) { l.push(s); });
    return { list: order(label(l, p)), tomorrow: p.tomorrow };
  }
  // 추천을 맨 앞에, 나머지는 일찍 닿는 순서로. 갈아탈 버스를 놓치는 길(risk)은 맨 뒤예요. 추천은 직통이고(3분 차이면 덜 걷는 쪽), 환승이 15분 넘게 빠를 때만 환승이에요
  function order(l) {
    l = l.slice().sort(function (a, b) { return !!a.risk - !!b.risk || a.get - b.get; }); var d = l.filter(function (x) { return x.straight; }), best = d[0]; d.forEach(function (x) { if (x.get <= d[0].get + 3 && x.foot < best.foot) best = x; });
    if (!best || l[0].get + SLOWER < best.get) best = l[0]; return l.length ? [best].concat(l.filter(function (x) { return x !== best; })) : l;
  }
  // 가장 일찍 닿는 직통의 자리(없으면 -1). 같은 번호가 3분 안에 닿으면 같은 버스로 보고, 덜 걷는 정류장에서 타요(119번처럼 한 번호가 여러 노선일 수 있어 번호로 견줘요)
  function straight(l) {
    var k = -1, m; function foot(x) { return x.walk + x.last; }
    l.forEach(function (x, i) { if (x.straight && (k < 0 || x.get < l[k].get)) k = i; }); m = l[k];
    l.forEach(function (x, i) { if (x.straight && x.legs[0].r.no === m.legs[0].r.no && x.get <= m.get + 3 && foot(x) < foot(l[k])) k = i; }); return k;
  }
  function soon(D, starts, ends, date, skip) { // 오늘 갈 수 있는 길이 없으면 내일 첫차로
    var now = date.getHours() * 60 + date.getMinutes(), p = plan(D, starts, ends, now, dayType(date), skip); p.tomorrow = false;
    if (!p.direct && !p.swap) { var t = new Date(date.getTime()); t.setDate(t.getDate() + 1); p = plan(D, starts, ends, 0, dayType(t), skip); p.tomorrow = true; }
    p.now = now; return p;
  }
  function label(l, p) { var min = Math.min.apply(null, l.map(function (x) { return x.get; })); l.forEach(function (x) { x.straight = x.legs.length === 1; x.fast = x.get === min; span(x, p.now, p.tomorrow); x.wait = p.tomorrow ? null : Math.floor(x.legs[0].at - p.now); }); return l; }
  // 정류장에 오는 버스: 번호와 방향마다 하나씩, 빠른 순서로. at은 다음 버스(오늘 끝났으면 null), late는 아직 첫 정류장을 떠나지 않은 버스가 오는 시각
  function board(D, id, date) {
    var now = date.getHours() * 60 + date.getMinutes(), by = {}, k;
    ready(D, dayType(date)).forEach(function (r) { for (var i = 0; i < r.n - 1; i++) { if (r.s[i * 2] !== id) continue; var x = { id: r.id, no: r.no, to: r.to, at: next(r, i, now), late: due({ r: r, i: i }, now, 0) }, o = by[k = r.no + '|' + r.to]; if (!o) { by[k] = x; continue; }
      ['at', 'late'].forEach(function (f) { if (x[f] != null && (o[f] == null || x[f] < o[f])) o[f] = x[f]; }); } });
    return Object.keys(by).map(function (q) { return by[q]; }).sort(function (a, b) { return (a.at == null ? 9999 : a.at) - (b.at == null ? 9999 : b.at); });
  }
  // 그날 이 정류장을 지나는 버스 전부 (여기서 끝나는 버스는 빼요)
  function passes(D, id, date) { var l = []; ready(D, dayType(date)).forEach(function (r) { for (var i = 0; i < r.n - 1; i++) if (r.s[i * 2] === id) r.deps.forEach(function (d) { l.push({ i: r.id, no: r.no, to: r.to, at: d + r.s[i * 2 + 1] }); }); }); return l; }
  // on 정류장에서 ends로 한 번에 가는 노선들. ride는 타고 있는 시간, last는 내려서 걷는 시간(분)
  function rides(D, on, ends, date) {
    var endAt = {}, l = []; ends.forEach(function (e) { endAt[e.id] = e.walk; });
    ready(D, dayType(date)).forEach(function (r) { var c = null, i, j, x; for (i = 0; i < r.n; i++) if (r.s[i * 2] === on) for (j = i + 1; j < r.n; j++) if (endAt[r.s[j * 2]] != null) { x = { r: r, i: i, j: j, off: r.s[j * 2], ride: r.s[j * 2 + 1] - r.s[i * 2 + 1], last: endAt[r.s[j * 2]] }; if (!c || x.ride + x.last < c.ride + c.last) c = x; } if (c) l.push(c); });
    return l;
  }
  // 아직 첫 정류장을 떠날 때가 안 된 버스가 오는 시각. 이미 떠났어야 하는 버스는 실시간에 보일 테니 여기서 빼요
  function due(c, now, walk) { return next(c.r, c.i, now + Math.max(walk, c.r.s[c.i * 2 + 1])); }
  // 첫 버스를 노선 c와 오는 시각 at으로 바꾸고 뒤의 시각도 옮겨요. 이어서 탈 버스가 없으면 false
  function shift(o, now, c, at) {
    var a = o.legs[0], b = o.legs[1], t; if (at == null) return false;
    if (b) { t = next(b.r, b.i, at + c.ride + b.walk + SWAP); if (t == null) return false; b.get += t - b.at; b.at = t; } else o.last = c.last;
    o.legs[0] = { r: c.r, on: a.on, walk: a.walk, at: at, off: c.off, get: at + c.ride, i: c.i, j: c.j }; o.get = (b || o.legs[0]).get + o.last; span(o, now, false); return true;
  }
  root.BrumiGo = { close: close, seek: seek, mates: mates, board: board, passes: passes, rides: rides, due: due, shift: shift, find: find, choices: choices, order: order, straight: straight, plan: plan, trip: trip, placeIn: placeIn, similar: similar, near: near, around: around, clock: clock, dayType: dayType, dist: dist };
})(typeof window === 'undefined' ? globalThis : window);
