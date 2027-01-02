// 기사와 정류장 사진. 공지에 photo가 있으면 누구나 써도 되는 사진(img/, 출처는 notices.json의 photos)을 먼저 써요. 없으면 정류장 사진, 그것도 없거나 공개 허락 전이면 spare 사진, 다 없으면 색 바탕에 브루미 그림을 보여 줘요
import { T, esc, icon } from './ui.js';
import { C } from './store.js';
import { hasPhoto } from './stopcard.js';
const ART = { stop: 'still-stop', read: 'still-read', hello: 'brumi-wave', walk: 'brumi-smile' };
const out = (url, text) => /^https:\/\//.test(url) ? `<a href="${esc(url)}" target="_blank" rel="noopener">${esc(text)}<span class="sr">(새 창)</span></a>` : esc(text);
export const free = (n, i, cap = false) => { const k = n.photo || (!hasPhoto(n.img) && n.spare), p = C.notices.photos?.[k]; return p && `<figure class="pic"><img src="img/${esc(k)}.webp" alt="" style="object-position:${esc(p.at)}" ${i ? 'loading="lazy"' : ''}>${cap ? `<figcaption>${T('notices.photoNote')}${p.note ? ' · ' + esc(p.note) : ''} · ${out(p.page, p.by)} · ${out(p.licUrl, p.lic)}</figcaption>` : ''}</figure>`; };
export const pic = (n, i, cap = false) => { const f = free(n, i, cap); if (f) return f; const ph = hasPhoto(n.img); return `<figure class="pic ${ph ? '' : 'art k-' + esc(n.art)}"><img src="${ph ? `../app/photos/stops/${esc(n.img)}.jpg` : `img/${ART[n.art] || ART.hello}.webp`}" alt="" ${i ? 'loading="lazy"' : ''}>${ph && cap ? `<figcaption>${T('notices.photo')}</figcaption>` : ''}</figure>`; };
export const day = d => String(d).replaceAll('-', '.');
// 고정 표시, 분류, 날짜는 늘 이 순서로 나란히
export const meta = (n, i, pin = false) => `<span class="kdl">${pin ? `<i class="pinned">${icon('pin', 16)}<span class="sr">${esc(C.notices.pin)}</span></i>` : ''}<span class="tag">${T(`notices.list.${i}.kind`)}</span><small>${esc(day(n.date))}</small></span>`;
export const news = (n, i, h = 'h3', pin = false) => `<a class="nw" href="#news-${esc(n.id)}">${pic(n, i)}<div>${meta(n, i, pin)}<${h}>${T(`notices.list.${i}.title`)}</${h}><p>${T(`notices.list.${i}.body`)}</p></div></a>`;
