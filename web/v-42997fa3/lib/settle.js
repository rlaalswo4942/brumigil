// 굴리다 멈춘 자리가 칸의 시작과 가까우면, 그 칸이 머리글 바로 아래에 딱 맞게 멈춰요 (BRT 알아보기)
// 가던 방향으로만 조금 더 가요. 뒤로 끌어당기지 않아서 어디서든 그냥 지나갈 수 있어요
// 마우스나 키로 굴렸을 때만 움직이고, 휴대폰, 낮은 창, '동작 줄이기'에서는 켜지 않아요
const fits = matchMedia('(min-width:1000px) and (min-height:540px) and (hover:hover) and (pointer:fine) and (prefers-reduced-motion:no-preference)');
const KEYS = ['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', ' '], NEAR = .6, WAIT = 110;
// 지금 자리에서 얼마나 더 가야 하는지. tops: 머리글 아래에서 각 칸까지 남은 거리, dir: 내려가면 1, 올라가면 -1
export const left = (tops, dir, room) => tops.filter(d => d * dir > 2 && d * dir < room * NEAR).sort((a, b) => a * dir - b * dir)[0] ?? 0;
export function settle(names) {
  let y = scrollY, dir = 0, mine = false, timer = 0;
  const off = new AbortController(), o = { passive: true, signal: off.signal }, stop = () => clearTimeout(timer);
  const go = () => {
    if (!mine || !fits.matches || document.querySelector('dialog[open]')) return; mine = false;
    const head = document.getElementById('top').offsetHeight, tops = names.map(n => document.getElementById('b-' + n)).filter(Boolean).map(e => e.getBoundingClientRect().top - head), d = left(tops, dir, innerHeight - head);
    if (d) scrollBy({ top: d, behavior: 'smooth' });
  };
  addEventListener('wheel', e => { stop(); mine = !e.ctrlKey; }, o);
  addEventListener('keydown', e => { stop(); mine = KEYS.includes(e.key); }, o);
  addEventListener('pointerdown', () => { stop(); mine = false; }, o);
  addEventListener('scroll', () => { const now = scrollY; if (now !== y) dir = Math.sign(now - y); y = now; stop(); timer = setTimeout(go, WAIT); }, o);
  return () => { stop(); off.abort(); };
}
