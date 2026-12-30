// 말로 길 찾기의 지도. 바깥 지도 없이 우리 자료로 그림 한 장(SVG)을 그려요. 끌거나 벌리는 기능이 없어서 느린 폰에서도 가벼워요
// 결과 화면의 맨 위에 놓여요. 아래쪽 LOW만큼은 '전체·타는 곳' 단추 자리라서 비워요
// 자료: way.json(버스가 달리는 길), road.json(큰 길과 강), tile/*.json(골목길, 가까이 볼 때만). 글은 text.js에 있어요
(function () {
  var W = 360, H = 250, LOW = 25, KY = 110540, KX = 111320 * Math.cos(35.83 * Math.PI / 180), TILE = [.03, .036], got = {}; // TILE은 server/go-map.mjs와 같아야 해요
  function get(f, ver) { return got[f] || (got[f] = fetch(f + (ver ? '?' + ver : '')).then(function (r) { if (!r.ok) throw new Error(f + ' ' + r.status); return r.json(); }).then(null, function (e) { delete got[f]; throw e; })); }
  function unpack(s) { // server/go-data.mjs의 pack을 거꾸로
    var o = [], i = 0, y = 0, x = 0; function num() { var r = 0, k = 0, b; do { b = s.charCodeAt(i++) - 63; r |= (b & 31) << k; k += 5; } while (b >= 32); return r & 1 ? ~(r >> 1) : r >> 1; }
    while (i < s.length) { y += num(); x += num(); o.push([y / 1e5, x / 1e5]); } return o;
  }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function line(D, way, l) { // 타는 곳부터 내리는 곳까지 버스가 달리는 길. 모양을 모르는 곳은 정류장끼리 곧게 이어요
    var o = [], s = l.r.s, k, p, a, b; for (k = l.i; k < l.j; k++) { a = s[k * 2]; b = s[k * 2 + 2]; p = way[a + '-' + b]; o = o.concat(p ? unpack(p) : [D.stops[a].slice(1), D.stops[b].slice(1)]); } return o;
  }
  // t: { D, legs, me: [위도, 경도] 또는 null, to: 걸어갈 곳(버스를 안 탈 때), view: 'all' 또는 표시 번호, X, ver }
  function marks(t) {
    var X = t.X, D = t.D, l = t.legs || [], o = []; if (!l.length) return [{ p: D.stops[t.to].slice(1), n: X.mapTo, c: 'off' }];
    l.forEach(function (a, i) { o.push({ p: D.stops[a.on].slice(1), n: i ? X.mapSwap : X.mapOn, c: i ? 'swap' : 'on' }); }); o.push({ p: D.stops[l[l.length - 1].off].slice(1), n: X.mapOff, c: 'off' }); return o;
  }
  function draw(t) {
    var M = marks(t), all = t.view === 'all', legs = t.legs || [];
    return Promise.all([get('road.json', t.ver), legs.length ? get('way.json', t.ver) : {}]).then(function (r) {
      var paths = legs.map(function (l) { return line(t.D, r[1], l); }), c, see, ys, xs, half, cells = {}, k;
      if (all) see = [].concat.apply(M.map(function (m) { return m.p; }).concat(t.me ? [t.me] : []), paths);
      else { c = M[t.view].p; see = [c]; if (t.view === 0 && t.me && Math.abs(t.me[0] - c[0]) * KY < 900 && Math.abs(t.me[1] - c[1]) * KX < 900) see.push(t.me); }
      ys = see.map(function (p) { return p[0]; }); xs = see.map(function (p) { return p[1]; });
      var y0 = (Math.min.apply(null, ys) + Math.max.apply(null, ys)) / 2, x0 = (Math.min.apply(null, xs) + Math.max.apply(null, xs)) / 2, hm = (Math.max.apply(null, ys) - Math.min.apply(null, ys)) * KY, wm = (Math.max.apply(null, xs) - Math.min.apply(null, xs)) * KX, z = Math.min((W - 84) / Math.max(wm, 380), (H - 122) / Math.max(hm, 340)); // 1m가 그림에서 몇 칸인지
      half = [H / 2 / z / KY, W / 2 / z / KX]; if (!all) [-1, 1].forEach(function (a) { [-1, 1].forEach(function (b) { cells['tile/' + Math.floor((y0 + a * half[0]) / TILE[0]) + '_' + Math.floor((x0 + b * half[1]) / TILE[1]) + '.json'] = 1; }); });
      return Promise.all(Object.keys(cells).map(function (f) { return get(f, t.ver).then(null, function () { return null; }); })).then(function (tiles) { // 골목길을 못 받아도 큰 길로 그려요
        function P(p) { return [W / 2 + (p[1] - x0) * KX * z, H / 2 - LOW - (p[0] - y0) * KY * z]; }
        function d(pts) { // 화면 밖의 길은 그리지 않아요
          var o = '', a = 1e9, b = -1e9, e = 1e9, f = -1e9, i, q; for (i = 0; i < pts.length; i++) { q = P(pts[i]); a = Math.min(a, q[0]); b = Math.max(b, q[0]); e = Math.min(e, q[1]); f = Math.max(f, q[1]); o += (i ? 'L' : 'M') + q[0].toFixed(1) + ' ' + q[1].toFixed(1); } return b < 0 || a > W || f < 0 || e > H ? '' : o;
        }
        function lay(l, cls) { var s = (l || []).map(function (x) { return d(unpack(x)); }).join(''); return s ? '<path class="' + cls + '" d="' + s + '"/>' : ''; }
        function each(key, cls) { return tiles.map(function (x) { return x ? lay(x[key], cls) : ''; }).join(''); }
        var h = each('park', 'park') + each('water', 'water') + lay(r[0].river, 'river') + each('small', 'small') + (z < .02 ? '' : lay(r[0].mid, all ? 'mid thin' : 'mid')) + lay(r[0].big, all ? 'big thin' : 'big'), used = [], q;
        function free(x, y, w) { return !used.some(function (u) { return Math.abs(u[0] - x) < (u[2] + w) / 2 + 4 && Math.abs(u[1] - y) < 20; }); }
        function word(x, y, s, cls) { return '<text class="halo ' + cls + '" x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '">' + esc(s) + '</text><text class="' + cls + '" x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '">' + esc(s) + '</text>'; }
        paths.forEach(function (p, i) { var s = d(p); if (s) h += '<path class="case" d="' + s + '"/><path class="bus' + i + '" d="' + s + '"/>' + (all ? '' : arrows(p.map(P))); });
        if (t.me && (all || t.view === 0)) { q = P(t.me); k = P(M[0].p); h += '<path class="foot" d="M' + q[0].toFixed(1) + ' ' + q[1].toFixed(1) + 'L' + k[0].toFixed(1) + ' ' + k[1].toFixed(1) + '"/>'; }
        // 표시: 이름표는 서로 겹치지 않게 위나 아래에 놓아요
        var pins = M.map(function (m) { return { q: P(m.p), n: m.n, c: m.c }; }); if (t.me && (all || t.view === 0)) pins.push({ q: P(t.me), n: t.X.mapMe, c: 'me' });
        pins = pins.filter(function (m) { return m.q[0] > -5 && m.q[0] < W + 5 && m.q[1] > -5 && m.q[1] < H + 5; }); pins.forEach(function (m) { used.push([m.q[0], m.q[1], 20]); });
        var tags = ''; pins.forEach(function (m) {
          var w = m.n.length * 14 + 14, x = Math.max(w / 2 + 3, Math.min(W - w / 2 - 3, m.q[0])), l = [m.q[1] - 27, m.q[1] + 27, m.q[1] - 50, m.q[1] + 50].filter(function (y) { return y > 30 && y < H - 60; }), y = l.filter(function (v) { return free(x, v, w); })[0]; if (y == null) { if (m.c === 'me') return; y = l[0]; } used.push([x, y, w]);
          tags += '<g class="tag ' + m.c + '"><rect x="' + (x - w / 2).toFixed(1) + '" y="' + (y - 12).toFixed(1) + '" width="' + w + '" height="24" rx="12"/><text x="' + x.toFixed(1) + '" y="' + (y + 5.5).toFixed(1) + '">' + esc(m.n) + '</text></g>';
        });
        if (!all) tiles.forEach(function (x) { if (x) x.names.slice().sort(function (a, b) { return b[3] - a[3]; }).forEach(function (n) { var q = P([n[1], n[2]]), w = n[0].length * 15; if (q[0] < w / 2 || q[0] > W - w / 2 || q[1] < 24 || q[1] > H - 34 || !free(q[0], q[1], w)) return; used.push([q[0], q[1], w]); h += word(q[0], q[1] + 4, n[0], 'road'); }); });
        pins.forEach(function (m) { h += '<circle class="pin ' + m.c + '" cx="' + m.q[0].toFixed(1) + '" cy="' + m.q[1].toFixed(1) + '" r="' + (m.c === 'me' ? 7 : 9) + '"/>'; });
        return '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(t.X.mapAlt + ': ' + pins.map(function (m) { return m.n; }).join(', ')) + '">' + h + tags + '</svg>';
      });
    });
  }
  function arrows(p) { // 버스가 가는 쪽을 80칸마다 화살표로
    var o = '', left = 45, i, a, b, l, x, y, ux, uy; for (i = 1; i < p.length; i++) { a = p[i - 1]; b = p[i]; l = Math.sqrt((b[0] - a[0]) * (b[0] - a[0]) + (b[1] - a[1]) * (b[1] - a[1])); if (!l) continue; ux = (b[0] - a[0]) / l; uy = (b[1] - a[1]) / l;
      while (left <= l) { x = a[0] + ux * left; y = a[1] + uy * left; if (x > 0 && x < W && y > 0 && y < H) o += 'M' + (x - ux * 2 - uy * 2.2).toFixed(1) + ' ' + (y - uy * 2 + ux * 2.2).toFixed(1) + 'L' + (x + ux * 2).toFixed(1) + ' ' + (y + uy * 2).toFixed(1) + 'L' + (x - ux * 2 + uy * 2.2).toFixed(1) + ' ' + (y - uy * 2 - ux * 2.2).toFixed(1); left += 80; } left -= l; } return o ? '<path class="arrow" d="' + o + '"/>' : '';
  }
  window.BrumiMap = { draw: draw, marks: marks, unpack: unpack };
})();
