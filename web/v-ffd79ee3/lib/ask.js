// 자료에서 답 찾기. 서버(node)와 화면(브라우저)이 같이 써요. AI가 없어도 여기까지는 늘 같은 답이 나와요.
const strip = s => s.replace(/^기린대로[\s.]*/, '');
export const shortName = s => strip(s).split('.')[0].trim();
const sameNo = (no, said) => no === said || no.split('-')[0] === said; // '3번'이라고 하면 3-1번과 3-2번도
const grams = s => { const t = s.replace(/[^가-힣a-z0-9]/gi, ''), g = new Set(); for (let i = 0; i < t.length - 1; i++) g.add(t.slice(i, i + 2)); return g; };

export function normalize(q, map) {
  let s = q.trim();
  for (const [k, v] of Object.entries(map)) if (k.includes(' ')) s = s.replaceAll(k, v);
  return s.split(/\s+/).map(t => { const core = t.replace(/[?!.,~]+$/, ''), tail = t.slice(core.length); for (const [k, v] of Object.entries(map)) { if (k.includes(' ')) continue; if (core === k) return v + tail; if (k.length > 2 && core.endsWith(k)) return core.slice(0, -k.length) + v + tail; } return t; }).filter(Boolean).join(' ');
}

// 웹사이트 글(content/*.json)도 답할 수 있게 자료로 바꿔요
export function contentDocs(c) {
  const d = (id, topic, text) => ({ id: 'web-' + id, text, meta: { type: 'web', topic } }), out = [];
  out.push(d('open', 'open', `${c.work.openTitle}예요. ${c.work.openNote}`));
  out.push(d('work', 'work', `기린대로 공정률은 구간마다 달라요. ${c.work.sections.map(s => `${s.name} ${s.pct}%`).join(', ')}.`));
  c.work.sections.forEach((s, i) => out.push(d('sec' + i, 'work', `${s.name} 구간은 ${s.pct}% 됐어요. 지금 공사: ${s.now.join(', ')}.`)));
  out.push(d('jam', 'work', `지금 막히는 곳: ${c.work.jam.map(j => j.name).join(', ')}.`));
  out.push(d('tree', 'tree', `${c.trees.total} (모두 ${c.trees.totalNum}). ${c.trees.center.map(t => `${t.range}: ${t.trees} → ${t.to}`).join('. ')}.`));
  out.push(d('treeroad', 'tree', `길가 나무: ${c.trees.road.map(t => `${t.name} ${t.num}`).join(', ')}. ${c.trees.roadText}`));
  out.push(d('why', 'why', `BRT를 만드는 이유: ${c.brt.why.map(w => `${w.name} ${w.num}`).join(', ')}. ${c.brt.about.slice(1, 3).join(' ')}`));
  (c.faq?.list || []).forEach(f => out.push(d('q-' + f.id, 'faq', `${f.big}. ${f.lines.map(l => l.join(': ')).join('. ')} (${f.src})`)));
  c.brt.compare.forEach(([k, a, b, x, y], i) => out.push(d('cmp' + i, 'compare', `${k}: 지금 ${a}${x ? ` (${x})` : ''}, 개통 뒤 ${b}${y ? ` (${y})` : ''}.`)));
  return out;
}

// "병무청 말고 시청 가는 버스" → 뺀다고 한 말을 지우고 나머지로 답해요. { q: 남은 말, not: 뺀 말 }, 그런 말이 아니면 null
// 앱(app/agent.js)도 똑같은 글을 써요. 한쪽을 고치면 다른 쪽도 고쳐 주세요 (다르면 시험이 떨어져요)
const notThis = q => {
  const m = /^(.*\S)\s*(말고|말구|아니라|아니고|빼고|됐고)(?![도는])요?[\s,.]*(.*)$/.exec(q); if (!m || (m[2] === '됐고' && !/[은는]$/.test(m[1])) || /갈아타|환승|알림|알람|안내/.test(m[1]) || /^(반대|맞은|건너|옆)/.test(m[3])) return null; // '갈아타지 말고'는 곳이 아니라 조건이고, '시청 맞은편 말고 반대쪽'은 여전히 시청 이야기예요
  if (!/[가-힣a-z0-9]/i.test(m[3])) { // "한옥마을 가는 버스, 시청 말고"처럼 뒤에서 뺄 때
    const l = /^(.*\S)\s*[,.?!]\s*([^,.?!]+)$/.exec(m[1]) || (!/버스$|거$|것$|건$|길$|데$/.test(m[1]) && /^(.*(?:가|타|버스|와|오).*?)[\s,.?!]+(\S+)$/.exec(m[1])); return l ? { q: l[1], not: l[2] } : { q: '', not: m[1] };
  }
  const h = /^(.*\S)\s+(\d[\d-]* ?번(?: ?버스)?)$/.exec(m[1]) || /^(.*(?:에서|부터|에|쯤|[,.?!]|오늘|내일|모레|요일|주말|아침|점심|저녁|밤|오전|오후|\d:\d\d|(?:\d|[한두세네섯곱덟홉열]) ?시(?: ?반| ?\d+ ?분)?))\s+(\S.*)$/.exec(m[1]); // 버스 번호만 뺄 때와, 출발지와 때는 남겨요
  return { q: ((h ? h[1] + ' ' : '') + m[3]).trim(), not: h ? h[2] : m[1] };
};
// 때를 정한 말. 웹은 버스 시각을 답하지 않으니, 정류장만 알려 주고 끝내지 않고 그렇다고 먼저 말해요
const WHEN = /(^|[\s,.])(오늘 ?(새벽|아침|오전|점심|낮|오후|저녁|밤)|내일|모레|낼 |주말|(이번|다음) ?주|[월화수목금토일]요일)|(^|[\s가-힣])(\d{1,2}|한|두|세|네|다섯|여섯|일곱|여덟|아홉|열|열한|열두) ?시(?![간내외장청])|\d:\d\d|막차|첫차/;
export function makeAsk({ docs, aliases, dialect, content }) {
  const all = [...docs, ...contentDocs(content)].map(d => ({ ...d, g: grams(d.text) }));
  const by = id => all.find(d => d.id === id), stops = all.filter(d => d.meta.type === 'stop'), marks = all.filter(d => d.meta.type === 'landmark'), routes = all.filter(d => d.meta.type === 'route');
  const src = (...ds) => ds.filter(Boolean).map(d => ({ id: d.id, text: d.text }));
  const web = t => all.filter(d => d.meta.topic === t);
  const names = [...Object.entries(aliases).map(([k, v]) => ({ k, stops: v.stops, guess: v.confirm })),
    ...stops.flatMap(d => [...new Set(d.meta.name.split('.').flatMap(n => [n, strip(n)]).map(n => n.trim()))].filter(n => n.length > 1).map(k => ({ k, stops: [d.meta.name] }))),
    ...marks.filter(d => d.meta.name.length > 2).map(d => ({ k: d.meta.name, stops: [d.meta.stop], mark: d }))].sort((a, b) => b.k.length - a.k.length);

  function places(q) { // 질문 속 장소를 앞에 나온 순서로. 긴 이름이 먼저
    const used = [], hit = [];
    for (const n of names) { const i = q.indexOf(n.k); if (i < 0 || used.some(([a, b]) => i < b && i + n.k.length > a)) continue; used.push([i, i + n.k.length]); hit.push({ ...n, i }); }
    return hit.sort((a, b) => a.i - b.i);
  }
  const make = (kind, big, lines, sources, more = {}) => ({ kind, big, lines, sources, central: [], stop: null, mode: 'search', text: [big, ...lines.map(l => l.join(': '))].join('\n'), ...more });

  function placeAnswer(ps, q, noBus) {
    const p = ps[0], ds = p.stops.map(n => stops.find(s => s.meta.name === n)).filter(Boolean).sort((a, b) => a.meta.cdist - b.meta.cdist);
    if (!ds.length) return null;
    const d = ds[0], m = d.meta, label = p.mark ? p.k : p.k.length > 1 ? p.k : shortName(m.name);
    const ns = [...new Set(ds.filter(x => !x.meta.near_only).map(x => x.meta.central))].sort((a, b) => a - b), cs = ns.length ? ns : [m.central];
    const act = /내려|내리/.test(q) ? '내려요' : '타요';
    const lines = [['지금은', `아직 길가 정류장에서 ${act}`], ['2월부터', `${shortName(m.name)} 정류장이 길 가운데로 옮겨요 (위치는 추정)`]];
    const to = ps.slice(1).find(x => !x.stops.some(s => p.stops.includes(s)));
    if (to) { const set = x => new Set(x.stops.flatMap(n => (stops.find(s => s.meta.name === n)?.meta.routes || '').split(/[,;]\s*/)).filter(Boolean)), a = set(p), b = set(to), both = [...a].filter(x => b.has(x) && !sameNo(x, noBus)); lines.push([`${to.k}까지`, both.length ? `${both.slice(0, 6).map(x => x + '번').join(', ')}이 두 곳을 모두 지나요` : '한 번에 가는 버스를 자료에서 못 찾았어요']); }
    else if (m.routes) lines.push(['버스', m.routes.split(/[,;]\s*/).filter(x => !sameNo(x, noBus)).slice(0, 6).map(x => x + '번').join(', ')]);
    lines.push(['건너는 길', m.cross]);
    if (/휠체어|유모차|장애|전동/.test(q)) lines.push(['휠체어', '턱을 낮춘 횡단보도로 건너고, 저상버스인지 확인하고 타요']);
    if (/고령|어르신|힘들|무서|위험|할머니|할아버지/.test(q)) lines.push(['천천히', '신호등 있는 횡단보도로 건너고, 길 가운데 섬에서 쉬었다 가도 돼요']);
    if (p.guess) lines.push(['확인 필요', `'${p.k}'은 이 정류장을 말하는 것 같아요. 다르면 다시 물어봐 주세요`]);
    const far = m.near_only && !ns.length, big = far ? `${label} 쪽은 길 가운데 ${cs[0]}번 정류장이 가장 가까워요 (약 ${m.cdist}m)` : `2월부터 ${label} 쪽은 길 가운데 ${cs.length > 1 ? cs[0] + '~' + cs.at(-1) : cs[0]}번 정류장에서 ${act}`;
    return make('place', big, lines, src(p.mark, d, by('central-' + cs[0])), { central: cs, stop: m.ids.split(';')[0], go: 'stop-' + cs[0] });
  }

  const sosRe = new RegExp(content.faq?.list.find(x => x.id === 'sos')?.re?.join('|') || '(?!)'); // 앱의 SOS_SHAPE와 같은 목록
  return function ask(raw) {
    const said = normalize(String(raw).slice(0, 200), dialect), cut = notThis(said);
    const r = answer(cut ? cut.q : said, said, /\d[\d-]*(?= ?번)/.exec(cut?.not || '')?.[0]); if (cut) r.asked = cut.q; // asked: '말고' 앞을 뺀 말. 길 찾기로 넘길 때 써요
    if (!['place', 'route'].includes(r.kind) || !WHEN.test(cut ? cut.q : said)) return r;
    const big = '그때 오는 버스는 이 웹에서 알려 드리지 않아요', lines = [['대신', '앱의 AI 물어보기에 같은 말로 물어봐 주세요'], ...(r.kind === 'route' ? [['지금은', '아직 길가 정류장에서 타요']] : r.lines.slice(0, 1)), ['개통하면', r.big], ...r.lines.slice(r.kind === 'route' ? 0 : 1)];
    return { ...r, kind: 'when', big, lines, text: [big, ...lines.map(l => l.join(': '))].join('\n') };
  };
  function answer(q, said, noBus) { // noBus: '337번 말고'의 337
    const ps = places(q), faq = (id, big, go) => { const d = by('faq-' + id); return make(id.startsWith('scope') ? 'scope' : id, big, [...(['cross', 'access', 'safe', 'change'].includes(id) ? [['지금은', '아직 길가 정류장에서 타요. 길 가운데는 2월부터예요']] : []), ['알려 드려요', d.text.replace(/^[^:]{1,20}: /, '')]], src(d), { go }); };
    // 다친 사람이 늘 먼저예요. '표지판이 쓰러' 같은 물건 말만 지우고 다시 찾아요
    const sos = content.faq?.list.find(x => x.id === 'sos'), hurt = sos?.not.reduce((s, w) => s.replaceAll(w, ' '), said); // 위급한 말은 '말고' 앞도 다 봐요
    if (sos && (sosRe.test(hurt) || sos.any.some(w => hurt.includes(w)))) return make('sos', sos.big, sos.lines, src(by('web-q-sos')));
    if (/택시/.test(q)) return faq('scope-taxi', '택시는 안내하지 않아요');
    if (/지하철|전철/.test(q)) return faq('scope-subway', '전주에는 지하철이 없어요');
    // 장소·버스 번호·휠체어를 물으면 그 답이 먼저예요. soft 는 그런 말이 없을 때만 써요
    const exact = ps.length || /\d\s*번|휠체어|유모차|장애|전동/.test(q), f = content.faq?.list.find(x => x !== sos && !(x.soft && exact) && x.any.some(w => q.includes(w)) && !x.not.some(w => q.includes(w))); // 글은 content/faq.json
    if (f) return make('faq', f.big, f.lines, src(by('web-q-' + f.id)), f.go ? { go: f.go } : {});
    if (/나무(?!철길)|가로수|소나무|느티/.test(q)) return make('tree', `길 가운데 나무 ${content.trees.totalNum}는 공원으로 이사했어요`, content.trees.center.map(t => [t.range, t.to]), src(...web('tree')), { go: 'trees' });
    if (/개통|언제 (열|시작|바뀌)|언제부터|며칠/.test(q) && !/개통(하면|되면|한|된|하고)/.test(q)) return make('open', content.work.openTitle + '예요', [['날짜', content.work.openNote]], src(...web('open')), { go: 'work' });
    if (/공사|막히|막혀|막힌|우회|공정|혼잡|정체|퍼센트|진행/.test(q)) {
      const at = ps[0] && stops.find(s => ps[0].stops.includes(s.meta.name)), ax = at && content.stops.central.find(c => c.n === at.meta.central)?.axis, s = ax != null && content.work.sections.find(x => ax >= x.from && ax < x.to);
      return s ? make('work', `${s.name} 구간은 ${s.pct}% 됐어요`, s.now.map(t => ['지금', t]), src(by('web-sec' + content.work.sections.indexOf(s))), { go: 'work' })
        : make('work', `지금 ${content.work.jam.length}곳이 공사로 막혀요`, [['막히는 곳', content.work.jam.map(j => j.name).join(', ')], ...content.work.sections.map(x => [x.name, x.pct + '% 됐어요'])], src(by('web-jam'), by('web-work')), { go: 'work' });
    }
    const cn = q.match(/(?<![\d-])(\d{1,2})\s*번\s*(중앙\s*)?정류장/), cd = cn && by('central-' + cn[1]);
    const cm = cd && stops.find(s => s.meta.name === cd.meta.name)?.meta;
    if (cd) return make('place', `${cn[1]}번 정류장은 2월부터 ${shortName(cd.meta.name)} 앞 길 가운데에 생겨요`, [['지금은', '아직 길가 정류장에서 타요'], ['위치', '위치도에서 추정했어요'], ...(cm?.routes ? [['버스', cm.routes.split(/[,;]\s*/).slice(0, 6).map(x => x + '번').join(', ')]] : []), ...(cm?.cross ? [['건너는 길', cm.cross]] : [])], src(cd), { central: [+cn[1]], go: 'stop-' + cn[1] });
    const rn = q.match(/(\d{1,4}(?:-\d)?)\s*번/), rs = rn ? routes.filter(d => sameNo(d.meta.no, rn[1])) : [];
    if (rs.length) return make('route', `${rn[1]}번은 2월부터 길 가운데 정류장에서 타요`, rs.slice(0, 2).map(d => [(d.meta.no === rn[1] ? '' : d.meta.no + '번 ') + d.meta.to + ' 방향', `${[...new Set(d.meta.centrals.split(','))].join(', ')}번 정류장`]), src(...rs.slice(0, 2)), { go: 'stops' });
    if (rn) return make('unknown', '', [], []);
    if (ps.length) { const a = placeAnswer(ps, q, noBus); if (a) return a; }
    if (/횡단보도.*(몇|늘|개수)|유턴|좌회전|우회전|교차로/.test(q)) { const ds = web('compare').filter(d => q.includes(d.text.split(':')[0])); if (ds.length) return make('compare', '이렇게 바뀌어요', ds.map(d => d.text.split(/: (.*)/).slice(0, 2)), src(...ds), { go: 'brt' }); }
    if (/왜|이유|필요/.test(q)) return make('why', '버스가 막히지 않고 제시간에 다니게 하려고 해요', content.brt.why.map(w => [w.name, w.num]), src(...web('why')), { go: 'brt' });
    if (/휠체어|유모차|장애|전동/.test(q)) return faq('access', '2월부터는 턱을 낮춘 횡단보도로 건너 저상버스를 타요', 'brt');
    if (/위험|무서|어려|힘들|고령|어르신|안전(?!신문고)/.test(q)) return faq('safe', '신호등 있는 횡단보도로 천천히 건너요', 'brt');
    if (/없어졌|바뀌|바뀐|바꼈|안 ?서|원래|예전|옮/.test(q)) return faq('change', '기린대로 정류장은 2월부터 길 가운데로 옮겨요', 'stops');
    if (/건너|횡단|중앙정류장|가운데/.test(q)) return faq('cross', '2월부터는 횡단보도로 길 가운데 섬까지 가서 타요', 'brt');
    if (/기린대로.*버스|버스.*기린대로/.test(q)) return faq('change', '기린대로 버스는 2월부터 길 가운데 정류장에서 타요', 'stops');
    if (/BRT|비알티/i.test(q)) return faq('brt', '버스만 다니는 길을 가운데에 만드는 일이에요', 'brt');
    return make('unknown', '', [], []); // 모르면 지어내지 않아요
  }
}

// AI가 풀어 쓴 말 검사: 자료에 없는 숫자나 한글 아닌 글자가 있으면 쓰지 않아요
export function safeSay(say, r, q) {
  const s = String(say || '').replace(/<think>[\s\S]*?<\/think>/g, '').replace(/\*\*|^["“]|["”]$/g, '').trim();
  if (s.length < 8 || s.length > 260 || /[\u3040-\u30ff\u4e00-\u9fff]/.test(s)) return '';
  const ok = new Set((r.text + ' ' + r.sources.map(x => x.text).join(' ') + ' ' + q).match(/\d+(?:\.\d+)?/g) || []);
  if (!(s.match(/\d+(?:\.\d+)?/g) || []).every(n => ok.has(n))) return '';
  if (/개통했|개통됐|생겼|옮겼|옮겨졌/.test(s) || s.split(/[.!?]\s*/).some(x => /지금|오늘|이제|현재/.test(x) && /길 가운데|중앙정류장|섬/.test(x) && !/2월부터/.test(x))) return '';
  if (['place', 'route'].includes(r.kind) && (!/2월부터/.test(s) || !/길 가운데/.test(s) || /2월부터[^.]*길가/.test(s))) return ''; // 아직 개통 전인데 벌써 옮긴 것처럼 말하면 버려요
  // 정류장 번호를 버스 번호처럼 말하면("19번 버스") 버스를 잘못 탈 수 있어 버려요
  const bus = new Set(r.lines.filter(([k]) => /버스|까지$/.test(k)).flatMap(([, v]) => v.match(/\d+(?:-\d)?(?=번)/g) || []));
  if (r.kind === 'route') for (const n of q.match(/\d+(?:-\d)?(?=\s*번)/g) || []) bus.add(n);
  for (const m of s.matchAll(/(\d+(?:-\d)?)\s*번(.{0,14})/g)) if (!bus.has(m[1]) && !/^[^버]*정류장/.test(m[2])) return '';
  return s;
}
