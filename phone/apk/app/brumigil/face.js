// 물어보기의 브루미 얼굴: 맨 끝 답의 이름 옆 동그라미 안에서 생각하고, 답이 나오면 말하고, 다 말하면 눈웃음을 지어요.
// 움직이는 얼굴은 늘 하나뿐이고 지난 답에는 작은 얼굴 그림만 남아요. '동작 줄이기'와 느린 기기에서는 멈춘 얼굴이에요
const faceStill = () => '<span class="av"><img src="brumi-face.webp" alt="" width="120" height="120"></span>';
const FACE = { end: 0, t: 0, was: '' };
let faceAsk = null; // 얼굴 장면을 이은 그림은 이 화면을 처음 열 때 한 번만 받아요. 그 전에는 멈춘 얼굴이 보여요
const faceReady = () => LITE || calm.matches ? null : faceAsk ||= (i => (i.src = 'brumi-faces.webp', i.decode().then(() => document.documentElement.classList.add('fc-ok'), () => { faceAsk = null; })))(new Image());
// 답이 나온 순간: 글 길이에 맞춰 2~5초 말해요
function faceSay(h) { const n = h.replace(/<[^>]+>/g, '').replace(/\s/g, '').length; FACE.end = Date.now() + Math.min(5000, Math.max(2000, n * 32)); }
function faceSee(first) {
  const c = document.querySelector('#chat'); if (!c) return; faceReady(); clearTimeout(FACE.t);
  const me = [...c.querySelectorAll('.me')].at(-1), b = me ? me.nextElementSibling : c.querySelector('.bot'); if (!b?.matches('.bot')) return;
  if (b.querySelector('a[href^="tel:119"]')) { FACE.was = ''; return; } // 위급한 답에서는 웃거나 움직이지 않아요
  const left = FACE.end - Date.now(), was = FACE.was, rd = c.querySelector('.reading'), read = !!rd && (!me || !!(me.compareDocumentPosition(rd) & 4)); // 지난 답을 다시 들을 때는 맨 끝 얼굴이 말하지 않아요
  const on = FACE.was = b.matches('.thinking') ? 'think' : read || left > 0 ? 'talk' : ['talk', 'glad'].includes(was) ? 'glad' : 'rest';
  b.classList.add('live'); const av = b.querySelector('.av');
  let f = av.querySelector('.fc'); if (!f) { av.insertAdjacentHTML('beforeend', '<i class="fc" aria-hidden="true"></i>'); f = av.lastElementChild; }
  f.className = `fc ${on}`;
  if ((first || on === 'think' && was !== 'think') && !calm.matches && !LITE) [...av.children].forEach(e => e.animate([{ transform: 'translateY(70%)' }, { transform: 'none' }], { duration: 460, easing: 'cubic-bezier(.2,.8,.2,1)' })); // 동그라미 아래에서 올라와요. 넘쳐 올라가면 몸 아래가 잘려 보여서 딱 멈춰요
  if (on === 'talk' && !read) FACE.t = setTimeout(faceSee, left + 30);
  if (on === 'glad') FACE.t = setTimeout(() => { FACE.was = 'rest'; faceSee(); }, 2200);
}
