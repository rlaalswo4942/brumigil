// 화면을 그리는 곳. 어떤 조각을 어떤 순서로 보여 줄지는 content/site.json 의 pages 에 있어요
import { load, C, S, saveMe } from './lib/store.js';
import { $, $$, T, I, esc, icon, on } from './lib/ui.js';
import { openLog, watchLog } from './lib/logview.js';
import { editing, editorBar, startEdit, blockBar } from './lib/editor.js';
import { initChat } from './lib/chat.js';
let clean = [], turn = 0;

export const where = () => { const h = location.hash.slice(1) || 'home', m = h.match(/^stop-(\d+)$/); return m ? ['stop', +m[1]] : [Object.hasOwn(C.site.pages, h) && h !== 'stop' ? h : 'home', null]; };

function frame(page) {
  for (const [k, v] of Object.entries(C.site.theme)) if (/^[a-z-]+$/.test(k)) document.documentElement.style.setProperty('--' + k, v);
  document.documentElement.classList.toggle('big', S.big); document.body.classList.toggle('editing', editing()); document.body.dataset.page = page;
  $('#top').innerHTML = `<a class="logo" href="#home"><img src="img/brumi-smile.webp" alt="" width="44" height="44"><span><b>${T('site.name')}</b><small>${T('site.sub')}</small></span></a>
    <button class="btn plain menu" data-act="menu" aria-expanded="false" aria-controls="nav">${icon('menu-2')}<span>메뉴</span></button>
    <nav id="nav" aria-label="주요 메뉴">${C.site.nav.map((n, i) => `<a href="#${esc(n.id)}" ${n.id === page || (n.id === 'stops' && page === 'stop') ? 'aria-current="page"' : ''}>${I(`site.nav.${i}.icon`, 20)}${T(`site.nav.${i}.text`)}</a>`).join('')}
    <button class="btn plain" data-act="big" aria-pressed="${S.big}">${icon('text-size', 20)}큰 글씨</button></nav>`;
  $('#foot').innerHTML = `<div class="foot"><div><b>${esc(C.site.name)}</b><p>${T('site.footer.about')}</p><p>${T('site.footer.caution')}</p><p class="dim">자료 확인 ${T('site.checked')} · ${esc(C.site.version)}</p></div>
    <div><p>${T('site.footer.phoneLabel')}</p><a class="tel" href="tel:${esc(C.site.footer.phone.replace(/[^\d]/g, ''))}">${icon('phone')}${T('site.footer.phone')}</a></div>
    <div class="tools"><button class="btn soft" data-act="log">${icon('bug', 20)}오류 기록 복사</button><button class="btn soft" data-act="edit">${icon('pencil', 20)}화면 고치기</button><a class="btn soft" href="#admin">${icon('lock', 20)}담당자 화면</a><a class="btn soft" href="../?v=app">${icon('device-mobile', 20)}앱 화면으로 보기</a></div></div>`;
}

export async function render(keep = false) {
  const my = ++turn, [page, arg] = where(), y = scrollY; clean.forEach(f => f()); clean = []; frame(page); editorBar();
  const names = C.site.pages[page], parts = await Promise.all(names.map(async (raw, i) => {
    const hidden = raw.startsWith('-'), name = raw.replace(/^-/, ''); if (hidden && !editing()) return null; if (!/^[a-z]+$/.test(name)) return null;
    try { const b = (await import(`./blocks/${name}.js`)).default; return { name, i, hidden, b, html: hidden ? '' : await b.html(arg) }; } catch (e) { console.error(`${name} 조각을 못 그림: ${e.message}`, e); return { name, i, html: `<div class="wrap"><p class="note">이 칸을 불러오지 못했어요. <button class="btn soft" data-act="log">오류 기록 복사</button></p></div>` }; }
  }));
  if (my !== turn) return;
  const main = $('#main'); main.innerHTML = parts.filter(Boolean).map(p => `<section class="blk ${p.hidden ? 'off' : ''}" id="b-${p.name}">${blockBar(page, p.name, p.i, p.hidden, names.length)}${p.html}</section>`).join('');
  document.title = (page === 'home' ? '' : (C.site.nav.find(n => n.id === (page === 'stop' ? 'stops' : page))?.text || C.admin.title) + ' · ') + `${C.site.name} · ${C.site.sub}`;
  for (const p of parts) if (p?.b?.mount && !p.hidden) try { const off = p.b.mount($('#b-' + p.name), arg); if (off) clean.push(off); } catch (e) { console.error(`${p.name} 조각이 멈춤: ${e.message}`, e); }
  scrollTo(0, keep ? y : 0);
}

on('menu', b => { const o = b.getAttribute('aria-expanded') !== 'true'; b.setAttribute('aria-expanded', o); $('#nav').classList.toggle('open', o); });
on('big', () => { S.big = !S.big; saveMe(); document.documentElement.classList.toggle('big', S.big); $('[data-act=big]').setAttribute('aria-pressed', S.big); }); // 다시 그리지 않아요. 쓰던 글이 지워지니까요
on('wipe', () => { localStorage.removeItem('brumigil.edits'); location.reload(); });
on('log', openLog); on('edit', startEdit);
$('.skip').addEventListener('click', e => { e.preventDefault(); $('#main').focus(); });
document.addEventListener('rerender', () => render(true));
addEventListener('hashchange', () => { render().then(() => $('#main').focus({ preventScroll: true })); });
history.scrollRestoration = 'manual';
watchLog();
load().then(() => render()).then(initChat).catch(e => { console.error('첫 화면을 못 그림: ' + e.message); $('#main').innerHTML = `<div class="wrap"><h1>화면을 불러오지 못했어요</h1><p>인터넷이나 서버를 확인하고 새로 고쳐 주세요.</p><div class="row"><button class="btn" data-act="log">오류 기록 복사</button><button class="btn soft" data-act="wipe">이 기기에서 고친 것 지우기</button></div></div>`; });
