// 화면을 그리는 곳. 어떤 조각을 어떤 순서로 보여 줄지는 content/site.json 의 pages 에 있어요
import { load, C, S, saveMe, pageName } from './lib/store.js';
import { $, $$, T, I, esc, icon, on } from './lib/ui.js';
import { openLog, watchLog } from './lib/logview.js';
import { editing, editorBar, startEdit, blockBar } from './lib/editor.js';
import { initChat } from './lib/chat.js';
import { enter } from './lib/motion.js';
import { loadNotices } from './lib/notices.js';
import './lib/install.js'; // 설치 창을 띄울 수 있다는 신호를 놓치지 않게 먼저 켜요
document.getElementById('font').media = 'all'; // 글꼴을 기다리느라 화면이 늦지 않게 나중에 켜요
let clean = [], turn = 0;

export const where = () => { const h = location.hash.slice(1) || 'home', m = h.match(/^(?:stop-(\d+)|news-([a-z0-9]+))$/); return m ? (m[1] ? ['stop', +m[1]] : ['article', m[2]]) : [Object.hasOwn(C.site.pages, h) && h !== 'stop' && h !== 'article' ? h : 'home', null]; };

function frame(page) {
  for (const [k, v] of Object.entries(C.site.theme)) if (/^[a-z-]+$/.test(k)) document.documentElement.style.setProperty('--' + k, v);
  document.documentElement.classList.toggle('big', S.big); document.body.classList.toggle('editing', editing()); document.body.dataset.page = page;
  $('#bar').innerHTML = `<div><p>${T('site.strip.text')}</p><a href="${esc(C.site.link.jbrt)}" target="_blank" rel="noopener">${T('site.strip.link')}${icon('external-link', 14)}<span class="sr">(새 창)</span></a><button data-act="big" aria-pressed="${S.big}">${icon('text-size', 18)}<span>큰 글씨</span></button></div>`;
  $('#top').innerHTML = `<div class="in"><a class="logo" href="#home"><img src="img/brumi-smile.webp" alt="" width="44" height="44"><span><b>${T('site.name')}</b><small>${T('site.sub')}</small></span></a>
    <a class="goapp" href="../?v=app">${icon('device-mobile', 20)}<span class="pc">${T('site.appNav')}</span><span class="ph">${T('site.appShort')}</span></a>
    <button class="btn plain menu" data-act="menu" aria-expanded="false" aria-controls="nav">${icon('menu-2')}<span>메뉴</span></button>
    <nav id="nav" aria-label="주요 메뉴">${C.site.nav.map((n, i) => `<a href="#${esc(n.id)}" ${n.id === page || (n.id === 'news' && page === 'article') ? 'aria-current="page"' : ''}>${T(`site.nav.${i}.text`)}</a>`).join('')}</nav></div>`;
  $('#foot').innerHTML = `<div class="foot"><div class="tools"><a class="btn soft" href="#map">${icon('map', 20)}지도</a><a class="btn soft" href="#stops">${icon('bus-stop', 20)}정류장</a><a class="btn soft" href="../?v=app">${icon('device-mobile', 20)}${T('site.appNav')}</a><div class="adm"><button class="btn soft" data-act="log">${icon('bug', 20)}오류 기록 복사</button></div></div>
    <div><b>${esc(C.site.name)}</b><p>${T('site.footer.about')}</p><p>${T('site.footer.caution')}</p><p class="dim">자료 확인 ${T('site.checked')} · ${esc(C.site.version)}</p></div>
    <div><p>${T('site.footer.phoneLabel')}</p><a class="tel" href="tel:${esc(C.site.footer.phone.replace(/[^\d]/g, ''))}">${icon('phone')}${T('site.footer.phone')}</a></div></div>`;
}

// 오래 열어 둔 탭은 그사이 지워진 옛 판의 파일을 찾아요. 새 판이 나와 있으면 한 번만 새로 열어요. 인터넷이 끊긴 때나 그사이 다른 화면으로 간 때(still이 거짓)는 그대로 둬요. 쓰던 글이 지워지니까요
async function fresh(still) {
  const mine = import.meta.url.match(/\/(v-[0-9a-f]{8})\//)?.[1]; if (!mine) return false;
  try { const r = await fetch(location.pathname, { cache: 'no-store', signal: AbortSignal.timeout(5000) }), now = r.ok && (await r.text()).match(/v-[0-9a-f]{8}/)?.[0]; if (!still() || !now || now === mine || sessionStorage.getItem('brumigil.fresh') === now) return false; sessionStorage.setItem('brumigil.fresh', now); console.info(`새 판이 나와 다시 열어요: ${mine} → ${now}`); location.reload(); return true; } catch { return false; }
}
export async function render(keep = false) {
  if (location.hash === '#admin') return location.replace('staff.html'); // 옛 주소로 온 담당자는 담당자 사이트로 보내요
  const my = ++turn, [page, arg] = where(), y = scrollY; clean.forEach(c => c.off()); clean = []; frame(page); editorBar();
  const names = C.site.pages[page], parts = await Promise.all(names.map(async (raw, i) => {
    const hidden = raw.startsWith('-'), name = raw.replace(/^-/, ''); if (hidden && !editing()) return null; if (!/^[a-z]+$/.test(name)) return null;
    try { const b = (await import(`./blocks/${name}.js`)).default; return { name, i, hidden, b, html: hidden ? '' : await b.html(arg) }; } catch (e) { console.error(`${name} 조각을 못 그림: ${e.message}`, e); return { name, i, bad: true, html: `<div class="wrap"><p class="note">이 칸을 불러오지 못했어요. <button class="btn soft" data-act="log">오류 기록 복사</button></p></div>` }; }
  }));
  if (my !== turn || (parts.some(p => p?.bad) && await fresh(() => my === turn)) || my !== turn) return;
  const main = $('#main'); main.innerHTML = parts.filter(Boolean).map(p => `<section class="blk ${p.hidden ? 'off' : ''}" id="b-${p.name}">${blockBar(page, p.name, p.i, p.hidden, names.length)}${p.html}</section>`).join('');
  title(page, arg);
  for (const p of parts) mount(p, arg);
  scrollTo(0, keep ? y : 0); if (!keep) clean.push({ off: enter(main) });
}
const title = (page, arg) => { document.title = (page === 'home' ? '' : (page === 'article' && C.notices.list.find(n => n.id === arg)?.title || pageName(page)) + ' · ') + `${C.site.name} · ${C.site.sub}`; };
function mount(p, arg) { if (p?.b?.mount && !p.hidden) try { const off = p.b.mount($('#b-' + p.name), arg); if (off) clean.push({ name: p.name, off }); } catch (e) { console.error(`${p.name} 조각이 멈춤: ${e.message}`, e); } }
// 담당자 공지를 늦게 받았을 때 공지가 나오는 칸만 다시 그려요. 지도까지 처음부터 다시 그리지 않게요
const NEWS = ['newstop', 'board', 'newslist', 'article'];
async function renewNews() {
  if (editing()) return render(true);
  const my = turn, [page, arg] = where(); if (!['home', 'news', 'article'].includes(page)) return;
  for (const name of NEWS) {
    const el = $('#b-' + name); if (!el) continue;
    try { const b = (await import(`./blocks/${name}.js`)).default, html = await b.html(arg); if (my !== turn) return; clean = clean.filter(c => { if (c.name !== name) return true; c.off(); return false; }); el.innerHTML = html; mount({ name, b }, arg); } catch (e) { console.error(`${name} 조각을 다시 못 그림: ${e.message}`, e); }
  }
  title(page, arg);
}

on('menu', b => { const o = b.getAttribute('aria-expanded') !== 'true'; b.setAttribute('aria-expanded', o); $('#nav').classList.toggle('open', o); });
$('#top').addEventListener('click', e => { const a = e.target.closest('a[href^="#"]'); if (!a || editing() || a.hash.slice(1) !== (location.hash.slice(1) || 'home')) return; e.preventDefault(); $('#nav').classList.remove('open'); $('.menu').setAttribute('aria-expanded', false); scrollTo(0, 0); }); // 보고 있는 화면의 메뉴를 누르면 맨 위로 가요
on('big', () => { S.big = !S.big; saveMe(); document.documentElement.classList.toggle('big', S.big); $('[data-act=big]').setAttribute('aria-pressed', S.big); }); // 다시 그리지 않아요. 쓰던 글이 지워지니까요
on('wipe', () => { localStorage.removeItem('brumigil.edits'); location.reload(); });
on('log', openLog);
$('.skip').addEventListener('click', e => { e.preventDefault(); $('#main').focus(); });
document.addEventListener('rerender', () => render(true));
addEventListener('hashchange', () => { if (C.site) render().then(() => $('#main').focus({ preventScroll: true })); });
history.scrollRestoration = 'manual';
watchLog();
const more = loadNotices(); // 화면을 기다리게 하지 않고, 받은 게 있으면 한 번 더 그려요
load().then(() => render()).then(initChat).then(async () => { if (new URLSearchParams(location.search).has('edit')) startEdit(); /* 담당자 사이트의 '화면 고치기'가 여기로 와요 */ if (await more) await renewNews(); }).catch(e => { console.error('첫 화면을 못 그림: ' + e.message); $('#main').innerHTML = `<div class="wrap"><h1>화면을 불러오지 못했어요</h1><p>인터넷이나 서버를 확인하고 새로 고쳐 주세요.</p><div class="row"><button class="btn" data-act="log">오류 기록 복사</button><button class="btn soft" data-act="wipe">이 기기에서 고친 것 지우기</button></div></div>`; });
