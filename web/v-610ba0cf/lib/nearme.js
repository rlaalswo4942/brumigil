// 웹 챗봇: "가까운 정류장 어디예요?", "버스 어디서 타요?"에는 지금 계신 곳에서 가장 가까운 정류장으로 답해요
// 위치는 이 질문을 할 때만 묻고, 이 기기에서 계산에만 써요. 저장하거나 보내지 않아요
import { C, loadGeo } from './store.js';
import { G, loadCity, cityName, cityBuses } from './city.js';
import { dist, stopSpot, build } from './road.js';
const say = (big, lines = [], go = '') => ({ kind: 'near', big, lines, go, sources: [] }), m10 = m => `약 ${m < 1000 ? Math.round(m / 10) * 10 + 'm' : (m / 1000).toFixed(1) + 'km'}`;
const no = big => say(big, [['이렇게 물어보세요', '"시청 앞 버스 어디서 타요?"처럼 정류장이나 건물 이름을 말해 주세요']]);
const spot = () => new Promise(ok => { if (!navigator.geolocation) return ok(null); setTimeout(() => ok(null), 25000); navigator.geolocation.getCurrentPosition(p => ok(p.coords), () => ok(null), { enableHighAccuracy: true, timeout: 8000, maximumAge: 60000 }); });
export async function nearMe() {
  const [p, all] = await Promise.all([spot(), loadCity(), loadGeo().then(build)]);
  if (!p) return no('지금 계신 곳을 볼 수 없어요'); if (p.accuracy > 500) return no('위치가 정확하지 않아 가까운 정류장을 못 찾았어요'); if (!all) return no('정류장 자료를 못 받았어요');
  const l = G().close(all, p.latitude, p.longitude, 3).filter(x => x.m <= 2000); if (!l.length) return no('2km 안에 전주 정류장이 없어요');
  const at = [p.latitude, p.longitude], [m, c] = C.stops.central.map(c => [dist(at, stopSpot(c)), c]).sort((a, b) => a[0] - b[0])[0], name = cityName(l[0].id), nos = [...new Set(cityBuses(l[0].id).map(b => b.no))].slice(0, 6), end = (name.charCodeAt(name.length - 1) - 0xAC00) % 28 ? '이에요' : '예요';
  return say(`지금 계신 곳에서 가장 가까운 정류장은 ${name}${end}`, [['거리', `직선 ${m10(l[0].m)}`], ...(nos.length ? [['오늘 오는 버스', nos.join(' · ') + '번']] : []), ...(l[1] ? [['그다음 가까운 곳', l.slice(1).map(x => `${cityName(x.id)} ${m10(x.m)}`).join(', ')]] : []), ...(m <= 500 ? [['2월부터', `길 가운데 ${c.n}번 정류장이 가장 가까워요 (${m10(m)}, 위치는 추정)`]] : [])], m <= 500 ? `stop-${c.n}` : '');
}
