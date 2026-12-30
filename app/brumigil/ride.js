// 승차 알림의 판단: 탈 버스가 5분 전, 2분 전일 때와 내릴 정류장 바로 앞에서 알리고, 다 오면 스스로 꺼져요
// 화면과 상관없는 계산이에요. 안드로이드 앱에서는 화면이 꺼져도 도는 서비스(RideService.java)가, 브라우저에서는 열려 있는 화면(ride-ui.js)이 몇 초마다 tick을 불러요
// 위치는 이 기기에서 계산에만 쓰고 저장하거나 보내지 않아요. 밖으로 나가는 것은 실시간 버스를 물을 정류장 번호뿐이에요
(function (root) {
  const MIN = 60000, KEY = 'brumigil-ride', AT = 150; // AT: 이 안(m)이면 정류장에 와 있다고 봐요
  const far = (a, b) => { const r = Math.PI / 180, x = (b[2] - a[2]) * r * Math.cos((a[1] + b[1]) / 2 * r), y = (b[1] - a[1]) * r; return Math.hypot(x, y) * 6371000; };
  const hm = t => { const d = new Date(t), h = d.getHours(); return `${h < 12 ? '오전' : '오후'} ${h % 12 || 12}시${d.getMinutes() ? ` ${d.getMinutes()}분` : ''}`; };
  const mins = ms => Math.max(1, Math.round(ms / MIN));
  // 지금 자리가 몇 번째 정류장 근처인지. 갔던 길로 되돌아오는 버스가 있어서, 비슷하게 가까우면 앞쪽을 골라요. 길에서 멀면 -1
  // lim: 여기까지 걸리는 시간(분)이 이보다 먼 정류장은 아직 못 가요(바로 다음 정류장은 빼고). 돌아 나오는 노선에서 옆길의 뒤쪽 정류장으로 건너뛰지 않게 해요
  function idx(L, p, from, lim) {
    const l = L.stops.slice(from).filter((_, k) => k < 2 || L.mins[from + k] <= lim).map(s => far(p, s)), m = Math.min(...l); return m > 400 ? -1 : from + l.findIndex(x => x <= m + 60);
  }
  // 실시간 답에서 이 버스(rids: 같은 번호로 타는 곳과 내리는 곳을 모두 지나는 노선들)만: [{ eta, stops }]
  const norm = (d, rids) => ({ at: d.at, list: d.list.filter(x => rids.some(r => d.route[r] === x[0])).map(x => ({ eta: d.at + x[1] * 1000, stops: x[2] })).sort((a, b) => a.eta - b.eta) });

  const fresh = (leg, from, ready) => ({ leg, ph: 'wait', from, ready });
  const begin = P => fresh(0, P.from, P.from + P.legs[0].walk * MIN);

  // P: 계획(ride-ui.js의 ridePlan), s: 지금 상태(고쳐 써요), p: 자리 { lat, lng, v(m/s) } 또는 null, live: 정류장 차례 → 실시간 답 또는 null
  // 돌려주는 것: say 알림들, line 알림 줄에 적을 말, ask 실시간을 물을 정류장, gps 자리를 얼마나 자주 볼지, end 끝난 까닭
  function step(P, s, now, p, live) {
    const out = { say: [], line: '', ask: null, gps: 'off', end: '' }; if (now > P.until) { out.end = 'late'; return out; }
    if (p) p = [0, p.lat, p.lng, p.v || 0, p.t || now];
    // 다른 차로 벌써 도착지에 와 있으면 더 알리지 않아요
    if (p && now >= P.from && (s.ph === 'wait' || (!s.mv && now - s.due > 5 * MIN)) && far(p, P.legs[P.legs.length - 1].stops.slice(-1)[0]) < 120 && far(p, P.legs[0].stops[0]) > 200) { out.end = 'arrive'; return out; }
    for (let i = 0; i < 4; i++) { const was = s.ph + s.leg; (s.ph === 'wait' ? wait : ride)(P, P.legs[s.leg], s, now, p, live, out); if (out.end || was === s.ph + s.leg) break; }
    return out;
  }

  function wait(P, L, s, now, p, live, out) {
    const m = p ? far(p, L.stops[0]) : null, here = m != null && m < AT, d = live(L.on), old = !d || now - d.at > 200000, l = old ? [] : L.rids.length ? norm(d, L.rids).list : [];
    if (here) s.near = 1;
    // 정류장에 있다가 버스 빠르기로 길을 따라가고 있으면 이미 탄 것
    if (p && s.near && now >= s.from && m > 300 && p[3] > 4 && idx(L, p, 0, 5) > 0) { s.ph = 'ride'; s.board = now; s.mv = 1; s.i = 0; s.pt = now; return; }
    s.b = s.b || now; const hold = old && now - s.b < 12000; // 켜자마자는 실시간 답을 잠깐 기다려요. 시간표로 먼저 울리면 진짜 5분 전을 놓쳐요
    const ready = here && now >= s.from ? Math.min(s.ready, now) : s.ready, c = l.find(x => x.eta >= ready - 30000);
    const soon = s.eta && s.eta - now < 90000 && (s.live || !c);
    if (soon && !(c && c.eta <= s.eta + 4 * MIN && c.eta > now)) { // 기다리던 버스가 올 때. 실시간에 아직 있으면(늦어짐) 더 기다려요
      if (now >= s.eta) { s.ph = 'ride'; s.board = s.due = s.eta; s.mv = 0; s.i = 0; s.d0 = m; s.end = 0; return; } // 실시간에서 잠깐 사라져도 올 때까지는 기다려요
    } else if (c) { s.eta = c.eta; s.live = 1; s.seen = now; } else {
      const at = L.ats.find(x => x >= ready - MIN); if (at == null) { out.end = 'nobus'; out.say.push({ k: 'end', t: '더 오는 버스가 없어 안내를 껐어요', b: `${L.name}에서 타는 ${L.no}번이 오늘은 끝났어요.` }); return; }
      const keep = s.eta > now && (old || (s.live && now - s.seen < 4 * MIN)); if (!keep) { s.eta = !old && !l.length ? Math.max(at, Math.min(now + L.lead * MIN, at + 20 * MIN)) : at; s.live = 0; } // 실시간에 없으면 아직 첫 정류장을 안 떠난 버스예요. 답이 끊기거나 잠깐 비면 알던 시각을 지키고, 20분까지만 늦춰 잡아요
    }
    const left = s.eta - now, by = s.live ? '' : ' (시간표 추정)', at = s.eta;
    if (left > 7 * MIN) s.s5 = s.s2 = 0; else if (left > 4 * MIN) s.s2 = 0; // 알린 뒤에 버스가 한참 늦어지면 다시 알려요
    const tell = (k, t) => out.say.push({ k, t, b: `${L.name}에서 ${L.no}번을 타세요.${by}` });
    if (left <= 2 * MIN + 15000 && !s.s2 && !hold) { s.s5 = s.s2 = 1; tell('2', `${L.no}번 버스가 ${mins(left)}분 뒤에 와요`); }
    else if (left <= 5 * MIN + 15000 && !s.s5 && !hold) { s.s5 = 1; tell('5', `${L.no}번 버스가 ${mins(left)}분 뒤에 와요`); }
    out.line = `${L.no}번이 ${hm(at)}쯤 ${L.name}에 와요${by}` + (L.walk && !here && left > 5 * MIN && at - L.walk * MIN > now ? ` · ${hm(at - L.walk * MIN)}에 나가세요` : '');
    if (left < 15 * MIN || L.ats.some(x => x >= ready - MIN && x - now < 15 * MIN)) out.ask = [L.on, left < 8 * MIN ? 60000 : 150000];
    out.gps = left < 3 * MIN ? 'fast' : left < 12 * MIN || now >= s.from ? 'slow' : 'off';
  }

  function ride(P, L, s, now, p, live, out) {
    const n = L.stops.length - 1, to = L.stops[n], t = L.mins, nx = P.legs[s.leg + 1]; out.gps = 'fast';
    const get = () => { if (s.off) return; s.off = now; s.tm = p ? 0 : 1; s.dm = null; out.say.push({ k: 'off', t: n === 1 || !p || far(p, to) > Math.min(60, far(p, L.stops[n - 1])) ? `다음 정류장 ${to[0]}에서 내리세요` : `${to[0]}에서 내리세요`, b: nx ? `내려서 ${nx.name}에서 ${nx.no}번으로 갈아타세요.` : P.last ? `내려서 ${P.to}까지 걸어서 ${P.last}분이에요.` : '내릴 준비를 하세요.' }); };
    const done = () => { if (!nx) { out.end = 'arrive'; return; } const leg = s.leg + 1; for (const k in s) delete s[k]; Object.assign(s, fresh(leg, now, now + nx.walk * MIN)); };
    if (p && !s.mv) { // 버스가 올 때가 지났는데 정말 탔는지
      const m = far(p, L.stops[0]), k = idx(L, p, 0, 4 + 2 * (now - s.due) / MIN), went = Math.min(300, far(L.stops[0], L.stops[1]) * .7), hit = live(L.on), c = hit && now - hit.at < 150000 && norm(hit, L.rids).list.find(x => x.eta > now && x.eta < s.due + 5 * MIN);
      const on = k > 0 || (p[3] > 5 && L.stops.some((x, j) => j && far(L.stops[j - 1], x) > 800)); // 정류장 사이가 먼 노선만 빠르기로도 봐요. 시내는 정류장이 촘촘해서, 다음 정류장 쪽으로 가야 탄 것이에요
      if (on && m > went && (s.d0 == null || Math.abs(m - s.d0) > went * .7)) { s.mv = 1; s.pt = now; }
      else if (c && now - s.due < 5 * MIN) { s.ph = 'wait'; s.eta = c.eta; s.live = 1; return; } // 아직 안 왔어요
      else if (now - s.due > (s.live ? 2.5 : 10) * MIN) { const from = now, near = m < AT; s.ph = 'wait'; s.from = from; s.ready = near ? now : now + L.walk * MIN; s.eta = s.live = s.s5 = s.s2 = s.off = 0; return; } // 못 탔으면 다음 버스를 기다려요
      else { if (n === 1) get(); out.line = `${L.no}번이 올 때예요. 타면 ${to[0]}까지 알려 드려요`; out.ask = [L.on, 60000]; return; }
    }
    if (p) {
      const k = idx(L, p, s.i, t[s.i] + 3 + 2 * (now - (s.pt || now)) / MIN), d = far(p, to), gap = far(L.stops[n - 1], to); if (k > s.i || !s.ia) s.ia = now; if (k >= s.i) { s.i = k; s.pt = now; } // ia: 이 정류장에 온 때
      if (s.off && s.tm && n - s.i > 1) s.off = s.tm = 0; // 위치가 끊긴 동안 시간으로 잘못 알렸으면, 진짜 앞 정류장에서 다시 알려요
      if (s.i > 0 && k >= 0) s.board = p[4] - t[s.i] * MIN; // 위치가 끊기면 여기서부터 시간으로 세요
      s.dm = Math.min(s.dm == null ? 1e9 : s.dm, d);
      if (s.off && now - s.off > 8000 && (d <= 60 || (s.dm < 200 && d > s.dm + 100) || now - s.off > (d < 300 ? 7 : 10) * MIN)) return done(); // 내린 뒤 위치가 흐려도 꺼지게
      const e = s.i >= n - 1 ? far(p, L.stops[n - 1]) : 1e9; if (e < 1e9) s.pm = Math.min(s.pm == null ? e : s.pm, e); // e: 앞 정류장까지. 60m 안이거나, 지나쳐서 멀어지고 있을 때 알려요
      if (n === 1 || (s.i === n && d <= 60) || e <= 60 || (e < 1e9 && d < gap && e > s.pm + 30) || (k < 0 && s.i === n - 2 && d < gap * .95 && far(L.stops[n - 2], L.stops[n - 1]) < 100 && now - s.ia > (t[n - 1] - t[n - 2]) * MIN)) get(); // 끝: 차를 돌리는 곳은 길 양쪽 정류장이 붙어 있어 몇 번째인지 못 가려요. 정류장에서 멀리 나와 도착지로 가는 중이고 시간도 됐으면 알려요
      out.line = s.off ? `다음에 내리세요: ${to[0]}` : `${to[0]}까지 ${n - s.i}정거장 남았어요`; return;
    }
    // 위치를 모를 때: 내릴 정류장에 오는 이 버스의 실시간으로, 그것도 없으면 시간표로 셈해요
    const d = live(L.off), plan = s.board + t[n] * MIN, near = s.end && s.end - now < 2 * MIN ? 2 : 8, c = d && !s.off && now - d.at < 150000 && norm(d, L.rids).list.filter(x => Math.abs(x.eta - (s.end || plan)) < near * MIN).sort((a, b) => Math.abs(a.eta - (s.end || plan)) - Math.abs(b.eta - (s.end || plan)))[0];
    if (c) s.end = c.eta; const end = s.end || plan;
    if (n === 1 || (c ? c.stops <= 1 || end - now < 40000 : now >= end - (t[n] - t[n - 1]) * MIN)) get();
    if (now > end + (nx ? 0 : s.pt ? 10 : s.end ? 1 : 3) * MIN && s.off) return done();
    out.ask = [L.off, 60000]; out.line = `${to[0]}에 ${hm(end)}쯤 도착해요 (${s.end ? '실시간' : '시간표 추정'})`;
  }

  // ---------- 계획과 상태는 이 기기에만 남겨요 ----------
  const store = () => root.localStorage, get = () => { try { return JSON.parse(store().getItem(KEY)); } catch { return null; } }, put = x => { try { store().setItem(KEY, JSON.stringify(x)); } catch {} };
  const lives = {}; let wait1 = 0;
  // p: { lat, lng, acc, v, t(잰 때) }. 40초 넘게 지났거나 150m보다 흐린 자리는 안 써요
  function tick(p) {
    const r = get(), now = Date.now(); if (!r || !r.P) return { end: 'off', say: [] };
    const o = step(r.P, r.s, now, p && now - p.t < 40000 && p.acc <= 150 ? p : null, i => lives[i] || null);
    if (o.end) put({ done: now, why: o.end, to: r.P.to }); else { r.line = o.line; put(r); }
    if (o.ask && !wait1 && root.BrumiLive && now - (lives['?' + o.ask[0]] || 0) > o.ask[1] - 3000) { const i = o.ask[0]; wait1 = 1; lives['?' + i] = now; root.BrumiLive.ask(i, '').then(d => { lives[i] = d; }).catch(() => {}).then(() => { wait1 = 0; }); }
    return Object.assign(o, { title: `${r.P.to} 가는 길 안내 중` });
  }
  root.BrumiRide = { KEY, step, begin, far, hm, get, tick, start: P => put({ P, s: begin(P), line: '' }), stop: () => { try { store().removeItem(KEY); } catch {} } };
})(typeof window === 'undefined' ? globalThis : window);
