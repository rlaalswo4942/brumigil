// 전주시 기린대로 BRT 누리집 내용을 챗봇 답으로 (자료는 data.js, 2026-12-29에 누리집과 대조)
// 나무 이사 · 공사 진행도 · 이용 방법 · BRT 알아보기. 해당 없으면 null을 돌려줘요.
Object.assign(AC, { tree: ['tree', '나무 이사', 'g'], prog: ['traffic-cone', '공사 진행도', 'o'], about: ['info-circle', 'BRT 알아보기', 'g'] });
const siteSrc = (page, note = '') => ({ src: `전주시 BRT 누리집 '${page}' · ${checked} 확인${note}` });
const link = (href, i, t) => /^http/.test(href) ? `<a href="${href}" target="_blank" rel="noopener">${ico(i, 's')}${t}<span class="sr">(새 창)</span></a>` : `<a href="${href}">${ico(i, 's')}${t}</a>`;
const secOf = q => { const p = findPlace(q); if (!p) return -1; const m = stopBy(p.n).axis; return SEC_RANGE.findIndex(([a, b]) => m >= a && m <= b); };

function treeAnswer(q) {
  const acts = link('#trees', 'tree', '나무 이사 정보') + link(PAGES_SRC.street, 'map-pin', '누리집 지도') + A_SAY, T = TREES_ROAD;
  if (/베|잘라|잘렸|죽|버렸|버리|없앴|몇 ?(그루|주)|얼마나/.test(q)) return bot(card('tree', `<p>길가 나무 <em>2,109그루</em>는 그대로 두고, 건강하게 자라지 못하던 <b>151그루</b>는 정리했어요.</p>`, { ...siteSrc('가로·중앙 녹지 이식 안내'), more: grp('길가 나무', T.map(([k, n, d]) => [{ '그대로 둔 나무': '그대로 둠', '옮겨 심는 나무': '옮겨 심음', '잠시 옮겨 둔 나무': '잠시 옮김', '정리한 나무': '정리함' }[k] || k, `${n}<br><small class="sub">${d}</small>`])) + grp('길 가운데 나무', [['옮긴 나무', '252그루를 공원과 녹지로 옮겨요']]) }), acts);
  if (/어떻게 옮|안전|살아|관리|가지치기|누가/.test(q)) return bot(card('tree', `<p>나무가 다치지 않게 이렇게 옮겨요.</p>${steps(TREE_CARE.slice(0, 3).map(t => [t, '']))}`, { ...siteSrc('중앙 녹지 이식 안내'), more: grp('누가 하나요', [['공사 중', '버스정책과'], ['공사 뒤', '자원순환과 (길가 나무)'], ['함께 정함', TREE_GROUP.host + ' 등']]) }), acts);
  if (/새로 심|다시 심|심을|무슨 나무|어떤 나무/.test(q)) return bot(card('tree', `<p>새로 심는 나무는 <em>이팝나무, 느티나무, 은행나무</em>가 알맞다고 정했어요.</p>`, { ...siteSrc('가로 녹지 이식 안내'), more: grp('길 가운데 녹지', [['폭 1.5m 이상', '큰 나무를 심어요'], ['더 좁으면', '작은 나무를 심어요']]) }), acts);
  return bot(card('tree', `<p>길 가운데 나무 <em>252그루</em>는 <b>효자공원, 에코시티 공원, 아중호수길</b> 등으로 이사해요.</p>`, { ...siteSrc('중앙·가로 녹지 이식 안내'), more: grp('길 가운데 나무', TREES_CENTER.map(([, r, n, to]) => [r, `${to}<br><small class="sub">${n}</small>`])) + grp('길가 나무', [['옮긴 나무', '삼천동 리싸이클링센터 쪽'], ['그대로', '2,109그루']]) }), acts);
}
function progressAnswer(q) {
  const i = secOf(q), list = i >= 0 ? [WORK_SEC[i]] : WORK_SEC, now = WORK.findIndex(w => w[3] === 'now');
  const lead = i >= 0 ? `<p><b>${esc(WORK_SEC[i].n)}</b> 구간은 <em>${WORK_SEC[i].pct}%</em> 됐어요.</p>` : `<p><b>${esc(WORK_SEC.reduce((a, b) => a.pct > b.pct ? a : b).n)}</b>가 <em>${Math.max(...WORK_SEC.map(w => w.pct))}%</em>로 가장 많이 됐어요.</p>`;
  return bot(card('prog', `${lead}<div class="segs">${list.map(w => `<div><span class="grow">${esc(w.n)}</span><span class="sbar"><i style="width:${w.pct}%"></i></span><b>${w.pct}%</b></div>`).join('')}</div>`, { ...siteSrc('구간별 실시간 공사 현황', ' · 개통 목표는 12.8 전주시 발표'), more: grp('지금 공사', list.flatMap(w => w.now).map(t => `<p>${esc(t)}</p>`).join('')) + grp('공사 일정', [['지금 단계', `${esc(WORK[now][1])} (${WORK[now][0]})`], ['다음', '2027년 2월 임시 개통 목표, 5월까지 마무리']]) }), link('#map', 'map', '지도에서 보기') + link(SRC.jbrt, 'external-link', '누리집 열기') + A_SAY);
}
function useAnswer(q) {
  const who = /승용차|자동차|좌회전|운전/.test(q) ? (/버스 ?(운전|기사)/.test(q) ? 1 : 2) : 0, yt = k => `https://www.youtube.com/watch?v=${YT[k][0]}`;
  if (who) return bot(card('walk', `<p><b>${YT[who][1]}</b> 영상으로 볼 수 있어요.</p>`, { ...siteSrc('BRT 이용방법 영상시청'), more: who === 2 ? grp('승용차 길은 이렇게 바뀌어요', [['유턴', '62곳 → 37곳으로 줄어요'], ['우회전 전용', '18곳 → 43곳으로 늘어요'], ['신호', '버스만 보는 신호등이 따로 생겨요']]) : '' }), link(yt(who), 'player-play', '영상 보기') + A_SAY);
  return bot(card('walk', `<p><b>${RIDE_NOW}</b></p><p>개통하면 <em>횡단보도로</em> 건너가 길 가운데 정류장에서 타요.</p>`, { more: grp('개통하면 이렇게 타요', steps(RIDE)), src: `영상: 전주시 BRT 누리집 · ${checked} 확인 · 순서는 전주버스ON이 쉽게 풀어 썼어요` }), link(yt(0), 'player-play', '타는 법 영상') + A_SHARE(S.stop, 'walk') + A_SAY);
}
function aboutAnswer(q) {
  const acts = link('#brt', 'info-circle', 'BRT 알아보기') + A_SAY, src = siteSrc('기린대로 BRT 알아보기');
  if (/조감도|완성|어떤 모습/.test(q)) return bot(card('about', `<p>가련광장과 운동장 네거리의 완성 모습을 누리집에서 볼 수 있어요.</p>`, siteSrc('조감도 보러가기')), link(PAGES_SRC.views, 'photo', '조감도 보기') + A_SAY);
  if (/왜|필요|배경|이유/.test(q)) return bot(card('about', `<p>버스가 막히지 않고 제시간에 다니게 하려고 해요.</p>`, { ...src, more: grp('이런 까닭이에요', WHY.map(([v, k]) => [v, k])) }), acts);
  const row = COMPARE.find(([k]) => q.includes(k));
  return bot(card('about', row ? `<p><b>${row[0]}</b>은(는) 이렇게 바뀌어요.</p>${kv([['지금', row[1]], ['개통 뒤', row[2]]])}`.replace('은(는)', /[가-힣]/.test(row[0]) && (row[0].charCodeAt(row[0].length - 1) - 44032) % 28 ? '은' : '는') : `<p>버스 정류장이 길 가운데로 옮겨요.</p>`, row ? src : { ...src, more: grp('지금과 개통 뒤', COMPARE.map(([k, a, b]) => [k, a === b ? `${a} 그대로` : `${a} → ${b}`])) }), acts);
}
function crossAnswer() {
  const c = stopBy(baseN()), x = D && !(HERE && HERE.n == null) && crossNear(c.axis); // 기린대로 밖에 계시면 가까운 횡단보도는 말하지 않아요
  return bot(card('about', `<p>기린대로 횡단보도는 58곳에서 <em>77곳</em>으로 늘어요.</p>`, { ...siteSrc('기린대로 BRT 알아보기', ' · 가까운 횡단보도는 2021년 자료'), more: grp('횡단보도', [['없어지는 곳', '위치가 나온 발표 자료를 아직 못 찾았어요'], ...(x ? [['가까운 곳', `${HERE ? '가까운' : '내'} 정류장(${c.n}번)에서 ${far(x.m)}${x.signal ? ' · 신호등 있음' : ''}`]] : [])]) }), link('#mystop', 'bus-stop', '내 정류장 바뀌는 점') + A_SAY);
}
function askSite(q) {
  if (/횡단보도/.test(q) && /없어|사라|폐지|새로|생기|생겨/.test(q)) return crossAnswer();
  if (/제보|신고|쓰러|부서|부러|고장|헷갈/.test(q)) return null;
  if (/나무(?!철길)|가로수|녹지|소나무|느티/.test(q)) return treeAnswer(q);
  if (/사용법|이용 ?(법|방법)|타는 ?(법|방법)|영상|처음 타|좌회전|운전(자|하는) ?(은|는|편)|(운전|승용차).*(방법|어떻게)/.test(q) && !/할머니|딸|아들|엄마|아빠|보내/.test(q)) return useAnswer(q);
  if (/진행|진척|공정|몇 ?(퍼센트|프로|%)|(공사|얼마나|어디까지).*(됐|되었|했|왔)|공사 ?(일정|단계|기간)|언제 시작/.test(q)) return progressAnswer(q);
  if (/조감도|왜 (해|하|공사|만드|바꾸)|배경|(BRT|비알티|브알티).*(이유|필요)/i.test(q) || (/몇 ?(개|곳)|개수|늘어|줄어|개통.*(바뀌|달라)|뭐가 (바뀌|달라)/.test(q) && (COMPARE.some(([k]) => q.includes(k)) || /BRT|개통|뭐가/.test(q)))) return aboutAnswer(q);
  return null;
}

// 소리로 읽을 때: 기기에 있는 무료 한국어 목소리 가운데 자연스러운 것부터 골라요 (엣지 Natural > 구글 > 나머지)
const voiceRank = v => (/natural/i.test(v.name) ? 4 : 0) + (/google/i.test(v.name) ? 2 : 0) + (/online|premium|enhanced|yuna/i.test(v.name) ? 1 : 0);
const pickVoice = list => [...list].filter(v => /^ko/i.test(v.lang)).sort((a, b) => voiceRank(b) - voiceRank(a))[0] || null;
const setVoice = u => { const l = speechSynthesis.getVoices(), v = l.find(x => x.name === S.voice) || pickVoice(l); if (v) u.voice = v; };
if ('speechSynthesis' in window) speechSynthesis.getVoices(); // 첫 부름에서는 목록이 비어 있을 수 있어 미리 불러 둬요
