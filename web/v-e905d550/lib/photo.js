// 제보 사진: 고른 사진을 작게 줄여 새로 그려요. 이때 찍은 자리(GPS)와 시각 같은 숨은 정보가 지워져요
import { $, esc, icon, toast } from './ui.js';
import { must } from './db.js';
export const MAX = 3;
async function shrink(file) {
  const b = await createImageBitmap(file, { imageOrientation: 'from-image' }), k = Math.min(1, 1280 / Math.max(b.width, b.height)), c = Object.assign(document.createElement('canvas'), { width: Math.round(b.width * k), height: Math.round(b.height * k) });
  c.getContext('2d').drawImage(b, 0, 0, c.width, c.height); b.close();
  for (const q of [.82, .6, .4]) { const o = await new Promise(ok => c.toBlob(ok, 'image/jpeg', q)); if (o && o.size < 1e6) return o; } throw new Error('사진이 너무 커요');
}
// 고르기 칸. list()는 보낼 사진, clear()는 비우기
export function picker(box) {
  let got = []; const ul = $('ul', box), input = $('input', box), add = $('label', box);
  const draw = () => { ul.innerHTML = got.map((p, i) => `<li><img src="${p.url}" alt="고른 사진 ${i + 1}"><button type="button" data-i="${i}" aria-label="사진 ${i + 1} 빼기">${icon('x', 16)}</button></li>`).join(''); add.hidden = got.length >= MAX; };
  input.onchange = async () => { const fs = [...input.files]; input.value = ''; if (got.length + fs.length > MAX) toast(`사진은 ${MAX}장까지 넣을 수 있어요`); for (const f of fs.slice(0, MAX - got.length)) try { const blob = await shrink(f); got.push({ blob, url: URL.createObjectURL(blob) }); draw(); } catch (e) { console.warn('사진을 못 엶: ' + e.message); toast('이 사진은 열 수 없어요. 다른 사진을 골라 주세요'); } };
  ul.onclick = e => { const b = e.target.closest('button'); if (!b) return; URL.revokeObjectURL(got.splice(+b.dataset.i, 1)[0].url); draw(); (ul.querySelector('button') || input).focus(); };
  const clear = () => { got.forEach(p => URL.revokeObjectURL(p.url)); got = []; draw(); }; return { list: () => got.map(p => p.blob), clear };
}
// 채팅방에 사진을 올려요. 못 올린 장수를 돌려줘요
export async function sendPhotos(sb, room, blobs) { let bad = 0; for (const b of blobs) try { const name = `${room}/${crypto.randomUUID()}.jpg`; must(await sb.storage.from('reports').upload(name, b, { contentType: 'image/jpeg' })); must(await sb.rpc('say_photo', { p_room: room, p_photo: name })); } catch (e) { bad++; console.warn('사진을 못 보냄: ' + (e?.message || e)); } return bad; }
// 잠긴 보관함의 사진은 볼 수 있는 사람만 내려받아 보여 줘요
export function album(sb) { const have = new Map(), get = n => { if (!have.has(n)) have.set(n, sb.storage.from('reports').download(n).then(r => URL.createObjectURL(must(r))).catch(e => { have.delete(n); throw e; })); return have.get(n); };
  return { html: n => `<button class="ph-m" data-photo="${esc(n)}" aria-label="사진 크게 보기"><img alt="보낸 사진"></button>`, fill: el => el.querySelectorAll('[data-photo]').forEach(b => get(b.dataset.photo).then(u => { b.firstElementChild.src = u; }).catch(() => { b.textContent = '사진을 못 불러왔어요'; b.disabled = true; })), stop: () => have.forEach(p => p.then(URL.revokeObjectURL, () => {})) }; }
// 제보가 지워져 주인 없는 사진을 보관함에서 지워요. SQL로는 못 지워서 담당자가 들어올 때 해요 (규칙은 supabase/retention.sql)
export async function sweepPhotos(sb) { try { const names = must(await sb.rpc('lost_photos')); if (!names.length) return; const gone = must(await sb.storage.from('reports').remove(names)); if (gone.length < names.length) throw new Error(`${names.length}장 중 ${gone.length}장만 지움`); } catch (e) { console.warn('오래된 사진을 못 지움: ' + (e?.message || e)); } }
