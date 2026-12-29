// 기사와 정류장 사진. 사진이 없거나 공개 허락 전이면 색 바탕에 브루미 그림을 보여 줘요
import { T, esc } from './ui.js';
import { hasPhoto } from './stopcard.js';
const ART = { stop: 'still-stop', read: 'still-read', hello: 'brumi-wave', walk: 'brumi-smile' };
export const pic = (n, i, cap = false) => { const ph = hasPhoto(n.img); return `<figure class="pic ${ph ? '' : 'art k-' + esc(n.art)}"><img src="${ph ? `../app/photos/stops/${esc(n.img)}.jpg` : `img/${ART[n.art] || ART.hello}.webp`}" alt="" ${i ? 'loading="lazy"' : ''}>${ph && cap ? `<figcaption>${T('notices.photo')}</figcaption>` : ''}</figure>`; };
export const day = d => String(d).replaceAll('-', '.');
export const news = (n, i, cls = '', h = 'h3') => `<a class="nw ${cls}" href="#news-${esc(n.id)}">${pic(n, i)}<div><span class="kd">${T(`notices.list.${i}.kind`)}</span><${h}>${T(`notices.list.${i}.title`)}</${h}><p>${T(`notices.list.${i}.body`)}</p><small>${esc(day(n.date))}</small></div></a>`;
