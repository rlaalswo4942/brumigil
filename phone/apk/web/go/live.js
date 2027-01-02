// 실시간 도착: 타는 정류장 번호만 우리 서버(슈퍼베이스)에 보내고, 버스가 몇 초 뒤에 오는지 받아요. 서버 쪽은 web/supabase/arrivals.sql
(function (root) {
  // 앱에서도 이 파일을 불러 쓰니, live.json은 이 파일 옆에서 찾아요
  var L = null, seen = {}, me = typeof document !== 'undefined' && document.currentScript, base = me ? me.src.replace(/[^\/]*$/, '') : '';
  function wait(p, ms) { return new Promise(function (ok, no) { setTimeout(function () { no(new Error('늦음')); }, ms); p.then(ok, no); }); }
  function load(ver) { return L || (L = fetch(base + 'live.json' + (ver ? '?' + ver : '')).then(function (r) { if (!r.ok) throw new Error('live.json ' + r.status); return r.json(); }).then(null, function (e) { L = null; throw e; })); }
  // 버스가 다니지 않는 새벽(1시 30분~5시 30분). 차고지에 세워 둔 버스를 전주시 자료가 '1분 뒤 도착'으로 계속 보내서, 이때는 묻지 않아요(2027-01-02 확인). 시간표로는 밤 12시 10분쯤 모두 끝나고 5시 50분에 첫차가 떠나요
  function quiet(d) { var m = d.getHours() * 60 + d.getMinutes(); return m >= 90 && m < 330; }
  // stop: bus.json의 정류장 차례 → {route: 노선 차례에 맞는 번호, list: [[노선 방향 번호, 남은 초, 남은 정류장 수]], at: 받은 때}
  function ask(stop, ver) {
    var c = seen[stop]; if (c && Date.now() - c.at < 30000) return Promise.resolve(c);
    return wait(load(ver).then(function (j) {
      if (quiet(new Date())) return (seen[stop] = { route: j.routes, list: [], at: Date.now() });
      return fetch(j.url + '/rest/v1/rpc/arrivals', { method: 'POST', headers: { apikey: j.key, 'Content-Type': 'application/json' }, body: JSON.stringify({ p_stop: j.stops[stop] }) }).then(function (r) { if (!r.ok) throw new Error('서버 ' + r.status); return r.json(); })
        .then(function (d) { if (!d || !d.list) throw new Error(d && d.error || '빈 답'); return (seen[stop] = { route: j.routes, list: d.list, at: Date.now() - d.age * 1000 }); });
    }), 8000);
  }
  // 걸어가서 탈 수 있는 첫 버스(hit)와, 그 전에 지나가 버리는 버스(early). left는 지금부터 남은 초
  function pick(d, route, walk, now) {
    var l = d.list.filter(function (x) { return x[0] === d.route[route]; }).map(function (x) { return { left: x[1] - (now - d.at) / 1000, stops: x[2] }; }).filter(function (x) { return x.left > -20; }).sort(function (a, b) { return a.left - b.left; }), need = walk * 60;
    return { hit: l.filter(function (x) { return x.left >= need; })[0] || null, early: l.filter(function (x) { return x.left < need; })[0] || null };
  }
  // 정류장에 오는 버스 표: 실시간이 있으면 실시간으로, 없는 노선은 아직 떠나지 않은 버스를 시간표로. board는 BrumiGo.board의 답
  function mix(D, board, d, now, min) {
    var got = {}, l = []; if (!d) return board.filter(function (x) { return x.at != null; }).map(function (x) { return { no: x.no, to: x.to, left: Math.floor(x.at - min), live: false }; });
    d.list.forEach(function (x) { var i = d.route.indexOf(x[0]), r = D.routes[i], s = x[1] - (now - d.at) / 1000, k; if (!r || s < -20) return; k = r[0] + '|' + r[1]; if (got[k] && got[k].left <= s / 60) return; if (!got[k]) l.push(got[k] = { no: r[0], to: r[1], live: true }); got[k].left = Math.max(0, Math.floor(s / 60)); got[k].stops = x[2]; });
    board.forEach(function (x) { if (!got[x.no + '|' + x.to] && x.late != null) l.push({ no: x.no, to: x.to, left: Math.floor(x.late - min), live: false }); });
    return l.sort(function (a, b) { return a.left - b.left; });
  }
  root.BrumiLive = { ask: ask, quiet: quiet, pick: pick, mix: mix };
})(typeof window === 'undefined' ? globalThis : window);
