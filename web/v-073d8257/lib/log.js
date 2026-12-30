// 오류 기록: 다른 파일보다 먼저 켜져서 문제를 모아 둬요. 질문·제보 글, 위치, 담당자 번호는 적지 않아요. 오래된 폰의 문제도 적어야 해서 새 문법(?. .at 등)을 쓰지 않아요.
{
  const KEY = 'brumigil.log', MAX = 120; let list = [];
  try { list = JSON.parse(localStorage.getItem(KEY)) || []; } catch {}
  const cut = v => String(v).replace(/https?:\/\/[^\s)]*?([^/\s)?]+)(\?[^\s)]*)?(?=[\s):]|$)/g, '$1').slice(0, 400), subs = [], where = e => ((e && e.stack || '').split('\n')[1] || '').trim();
  const add = (kind, msg) => { const last = list[list.length - 1], m = cut(msg); if (last && last.k === kind && last.m === m) last.n = (last.n || 1) + 1; else list.push({ t: new Date().toLocaleString('sv-SE'), k: kind, m, p: location.hash || '#home' }); list = list.slice(-MAX); try { localStorage.setItem(KEY, JSON.stringify(list)); } catch {} if (kind === '오류') subs.forEach(f => f()); };
  addEventListener('error', e => { const el = e.target; if (el && el !== window && (el.src || el.href)) { const u = el.src || el.href; /tile\./.test(u) ? add('주의', '지도 그림을 못 받음') : add(/leaflet|pretendard|ytimg|supabase-js/.test(u) ? '주의' : '오류', `파일을 못 받음: ${u.slice(-80)}`); } else add('오류', `${e.message} (${e.filename || ''}:${e.lineno}) ${where(e.error)}`); }, true);
  addEventListener('unhandledrejection', e => add('오류', `처리 못 한 문제: ${(e.reason && e.reason.message) || e.reason} ${where(e.reason)}`));
  for (const k of ['error', 'warn']) { const o = console[k]; console[k] = (...a) => { add(k === 'error' ? '오류' : '주의', a.map(x => (x && x.message) || (typeof x === 'object' ? JSON.stringify(x) : x)).join(' ')); o.apply(console, a); }; }
  addEventListener('hashchange', () => add('이동', location.hash || '#home'));
  document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-act]'); if (b) add('누름', b.dataset.act); }, true);
  window.BrumiLog = {
    add, list: () => list.slice(), on: f => subs.push(f), clear() { list = []; localStorage.removeItem(KEY); },
    async text(extra = {}) { let h = '연결 안 됨'; try { const r = await fetch(location.pathname.replace(/web\/.*$/, 'api/health')), j = r.ok && await r.json(); h = !j ? '없음 (화면만 있는 호스팅)' : `켜짐 · AI ${j.ai ? j.model : '꺼짐'} · 서버 오류 ${j.errors}번`; } catch {}
      return ['[브루미길 오류 기록]', `시각: ${new Date().toLocaleString('sv-SE')}`, `주소: ${location.pathname}${location.hash}`, `화면: ${innerWidth}x${innerHeight} (배율 ${devicePixelRatio})`, `브라우저: ${navigator.userAgent}`, `서버: ${h}`, ...Object.entries(extra).map(([k, v]) => `${k}: ${v}`), '', ...(list.length ? list.map(l => `${l.t} [${l.k}]${l.n ? ` ${l.n}번` : ''} ${l.p} ${l.m}`) : ['기록이 없어요'])].join('\n'); },
  };
}
