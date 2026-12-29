// 실시간 도착: 타는 정류장 번호만 우리 서버(슈퍼베이스)에 보내고, 버스가 몇 초 뒤에 오는지 받아요. 서버 쪽은 web/supabase/arrivals.sql
(function (root) {
  var L = null, seen = {};
  function wait(p, ms) { return new Promise(function (ok, no) { setTimeout(function () { no(new Error('늦음')); }, ms); p.then(ok, no); }); }
  function load(ver) { return L || (L = fetch('live.json' + (ver ? '?' + ver : '')).then(function (r) { if (!r.ok) throw new Error('live.json ' + r.status); return r.json(); }).then(null, function (e) { L = null; throw e; })); }
  // stop: bus.json의 정류장 차례 → {route: 노선 차례에 맞는 번호, list: [[노선 방향 번호, 남은 초, 남은 정류장 수]], at: 받은 때}
  function ask(stop, ver) {
    var c = seen[stop]; if (c && Date.now() - c.at < 30000) return Promise.resolve(c);
    return wait(load(ver).then(function (j) {
      return fetch(j.url + '/rest/v1/rpc/arrivals', { method: 'POST', headers: { apikey: j.key, 'Content-Type': 'application/json' }, body: JSON.stringify({ p_stop: j.stops[stop] }) }).then(function (r) { if (!r.ok) throw new Error('서버 ' + r.status); return r.json(); })
        .then(function (d) { if (!d || !d.list) throw new Error(d && d.error || '빈 답'); return (seen[stop] = { route: j.routes, list: d.list, at: Date.now() - d.age * 1000 }); });
    }), 8000);
  }
  // 걸어가서 탈 수 있는 첫 버스(hit)와, 그 전에 지나가 버리는 버스(early). left는 지금부터 남은 초
  function pick(d, route, walk, now) {
    var l = d.list.filter(function (x) { return x[0] === d.route[route]; }).map(function (x) { return { left: x[1] - (now - d.at) / 1000, stops: x[2] }; }).filter(function (x) { return x.left > -20; }).sort(function (a, b) { return a.left - b.left; }), need = walk * 60;
    return { hit: l.filter(function (x) { return x.left >= need; })[0] || null, early: l.filter(function (x) { return x.left < need; })[0] || null };
  }
  root.BrumiLive = { ask: ask, pick: pick };
})(typeof window === 'undefined' ? globalThis : window);
