// 말로 길 찾기 화면의 글이에요. 화면에는 짧게, 소리로는 문장으로 알려 줘요. {중괄호} 안은 그대로 두세요
window.GO_TEXT = {
  title: '말로 길 찾기', ask: '어디로 가세요?', askFrom: '어디서 출발하세요?',
  mic: '누르고 말하세요', stop: '듣고 있어요', example: '“덕진공원 가는 길 알려줘”',
  input: '적어서 찾기', find: '찾기', quick: '바로 가기', quickFrom: '자주 찾는 곳', dest: '{name} 가는 길', mine: '내 위치', places: ['덕진공원', '전북대병원', '전주역', '한옥마을', '전주시청', '남부시장'], icons: ['tree', 'hospital', 'train', 'hanok', 'hall', 'market'], redo: '다시 말하기',
  soundOn: '소리 켜짐', soundOff: '소리 꺼짐', soundName: '소리', again: '다시 듣기', retry: '다른 곳 찾기', kakaoMap: '카카오맵', fromName: '{name}에서 출발', guess: '시각은 시간표로 계산한 추정이에요', info: '시각 안내', back: '처음',
  locating: '계신 곳을 찾고 있어요. ‘허용’을 눌러 주세요.', loading: '버스를 찾고 있어요.',
  direct: '갈아타지 않아요', fast: '가장 빨라요', fastLong: '빠른 도착', change: '한 번 갈아타요', tagDirect: '안 갈아타요', tagChange: '환승 1회', total: '약 {n}분', totalNext: '타면 약 {n}분',
  live: '실시간', table: '시간표', no: '{no}번', in: '{n}분 뒤', now: '곧 와요', about: '{time}쯤', stops: '정류장 {k}개 전', checked: '{time} 확인', liveWait: '실시간 확인 중', liveMiss: '실시간엔 아직 없어요', liveSkip: '{n}분 뒤 버스는 걸어가면 놓칠 수 있어요', liveBreak: '갈아탈 버스가 끊길 수 있어요. 전화로 물어보세요.', liveIn: '{no}번 버스가 {n}분 뒤에 와요', liveSoon: '{no}번 버스가 곧 와요', liveEarly: '{n}분 뒤에 오는 버스는 걸어가면 놓칠 수 있어요.', liveNone: '오는 {no}번 버스가 아직 안 보여요.', liveNext: '시간표로는 {time}쯤 와요.', liveNoSwap: '갈아탈 버스가 끊길 수 있어요. 전화로 물어보세요.', liveFail: '지금은 실시간을 볼 수 없어요', liveAgain: '새로 보기', liveLate: '실시간으로 다시 보니,', after: '{n}분 뒤', soon: '곧', guessLive: '내리는 시각은 계산한 추정이에요', to: '{to} 방향', getOn: '{no}번 타기', getSwap: '{no}번 갈아타기', getOff: '내리기', offWait: '{n}분 기다리기', goTo: '{name}까지 걷기', walkFor: '걸어서 {n}분', wait: '여기서 기다리기',
  walk: '{stop} 정류장으로 걸어요', walkMin: '약 {n}분', here: '{stop} 정류장에서 기다려요', ride: '{no}번 버스를 타요', rideSub: '{time}쯤 와요 · {to} 방향', off: '{stop}에서 내려요', offSub: '{time}쯤 도착', rideNext: '{no}번 버스로 갈아타요', last: '{name}까지 걸어요',
  mapTitle: '지도', mapAll: '전체', mapOn: '타는 곳', mapSwap: '갈아타기', mapOff: '내리는 곳', mapTo: '가는 곳', mapMe: '나', mapSee: '{n} 보기', mapAlt: '길 지도', mapWait: '지도를 가져오고 있어요.', mapFail: '지도를 못 가져왔어요.', mapFoot: '점선은 걸어갈 방향', mapBy: '© OpenStreetMap 기여자',
  pick: '어느 길로 갈까요?', only: '가장 빠른 직통만', on: '켜짐', off2: '꺼짐', noDirect: '한 번에 가는 버스가 없어서 갈아타는 길을 보여 드려요.', ways: '다른 길 고르기', board: '{stop}에서 {when}', footMin: '걷기 {n}분', risk: '갈아탈 버스가 끊길 수 있어요',
  found: '{name} 가는 길이 {n}가지 있어요.', nth: ['첫 번째', '두 번째', '세 번째'], pickSay: '가고 싶은 길을 눌러 주세요.', others: '이 버스도 가요', tomorrow: '오늘은 갈 수 있는 버스가 끝났어요. 내일 첫 버스예요.', tomorrowTag: '내일 첫 버스', arrive: '{time} 도착', route: '{a}에서 {b}까지', min: '{n}분', first: '첫차', firstTag: '첫차 {time}', longTag: '{time} 버스', firstSay: '아직 버스가 다니기 전이에요. 첫차를 알려 드려요.',
  note: '전주 시내버스와 마을을 오가는 버스를 시간표로 찾아요.', which: '어느 버스가 가는 곳인가요?', off100: '계신 곳이 {n}m쯤 다를 수 있어요',
  walkOnly: '걸어서 약 {n}분이면 가요.', walkOnlySub: '버스를 타지 않아도 돼요.',
  noPlace: '잘 모르겠어요. 한 번 더 말해 주세요.', noName: '“{name}”, 잘 모르는 곳이에요', fromHere: '{name}에서 출발해요.', maybe: '혹시 이곳인가요?', noWay: '{name} 가는 버스를 자료에서 못 찾았어요.', noWaySub: '전주시 대표 전화 063-222-1000으로 물어보세요.', noData: '버스 자료를 못 가져왔어요. 인터넷을 확인하고 다시 눌러 주세요.', call: '전화로 묻기', tel: '0632221000',
  posDenied: '위치를 볼 수 없어요', posFail: '위치를 못 찾았어요', posRough: '위치가 정확하지 않아요', posFar: '가까운 정류장이 없어요',
  heard: '“{q}”', noSpeech: '잘 못 들었어요. 다시 눌러 주세요.', micDenied: '마이크가 막혀 있어요. 아래 칸에 적어 주세요.', noMic: '여기서는 말하기가 안 돼요. 아래 칸에 적어 주세요.', network: '인터넷이 약해요. 다시 눌러 주세요.',
  kakao: '말하기가 안 되면 메뉴에서 ‘다른 브라우저로 열기’를 눌러 주세요.',
  privacyName: '개인정보와 자료 안내', privacy: '계신 곳은 이 전화기 안에서만 써요. 버스가 언제 오는지 물을 때는 타는 정류장 번호만 보내요. 말소리는 브라우저 회사가 글로 바꿔 줘요.', log: '오류 기록 복사', logDone: '복사했어요', web: '소식 보기', app: '버스 타기 앱'
};
