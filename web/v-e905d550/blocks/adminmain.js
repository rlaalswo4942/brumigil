// 담당자 화면: 들어가기 → 제보, 공지, 앱 오류. 제보와 공지는 담당자(staff)만, 오류는 만든 팀(team)만 보여요. 도구와 나가기는 더보기에 있어요
import { T, $, $$, esc, icon, toast, dialog } from '../lib/ui.js';
import { C } from '../lib/store.js';
import { client, session, must, why } from '../lib/db.js';
import { desk } from '../lib/desk.js';
import { bugs } from '../lib/bugs.js';
import { sweepPhotos } from '../lib/photo.js';
import { day } from '../lib/pic.js';
import { order, boss, write, pin, drop, trash, again, today } from '../lib/notices.js';
const W = () => C.admin.desk, D = 'admin.desk.';
const mine = n => n.live || /^n\d{10,}$/.test(n.id);
const login = m => `<div class="lg"><form class="card"><img src="img/brumi-smile.webp" alt="" width="56" height="56"><h1>${T('admin.loginTitle')}</h1><p class="dim">${T(D + 'loginHelp')}</p><label>${T('admin.email')}<input name="email" type="email" autocomplete="username" required></label><label>${T('admin.password')}<input name="password" type="password" autocomplete="current-password" required></label>${m ? `<p class="err" role="alert">${esc(m)}</p>` : ''}<button class="btn">${T('admin.loginBtn')}</button></form><a href="./">${T(D + 'backSite')}</a></div>`;
const shell = () => `<header class="ad-h"><div><h1><button data-home><img src="img/brumi-smile.webp" alt="" width="32" height="32">${T(D + 'title')}<span class="sr"> 홈으로</span></button></h1><nav class="ad-t" aria-label="담당자 메뉴"><button data-tab="report" aria-current="page">${T(D + 'tabReport')}<b class="ad-n" hidden></b></button><button data-tab="notice">${T(D + 'tabNotice')}</button><button data-tab="bug">${T('admin.bugs.tab')}<b class="ad-n" hidden></b></button></nav><button class="btn plain ad-m" data-more aria-label="${esc(W().more)}">${icon('dots', 22)}<span>${T(D + 'more')}</span></button></div></header>
  <div class="ad-b desk" data-pane="report"></div><div class="ad-b bgs" data-pane="bug" hidden></div>
  <div class="ad-b nt" data-pane="notice" hidden><section class="pn dl"><div class="bk" role="group">${W().lists.map((x, i) => `<button data-bin="${i}" aria-pressed="${!i}">${esc(x)}</button>`).join('')}</div><ul class="nl"></ul><div class="nl-b"><button class="btn" data-write>${icon('pencil', 20)}${T(D + 'write')}</button></div></section>
    <section class="pn rm"><header class="rm-h"><button class="x" data-back aria-label="목록으로">${icon('chevron-left')}</button><div><h2>${T(D + 'write')}</h2></div></header>
      <form id="nf"><div class="nf-s"><div class="nf-2"><label>분류<select name="kind">${C.admin.kinds.map(k => `<option>${esc(k)}</option>`).join('')}</select></label><label>제목<input name="title" maxlength="60" required placeholder="${esc(C.admin.titlePh)}"></label></div>
        <label>한 줄 내용<textarea name="body" rows="2" maxlength="300" required placeholder="${esc(C.admin.bodyPh)}"></textarea></label><label>${T(D + 'fullLabel')}<textarea name="full" rows="4" maxlength="2000" placeholder="${esc(C.admin.fullPh)}"></textarea></label>
        <fieldset><legend>사진</legend><div class="nf-p"><label><input type="radio" name="photo" value="" checked><img src="img/brumi-wave.webp" alt="브루미 그림"></label>${Object.keys(C.notices.photos).map((k, i) => `<label><input type="radio" name="photo" value="${esc(k)}"><img src="img/${esc(k)}.webp" alt="자료 사진 ${i + 1}" loading="lazy"></label>`).join('')}</div></fieldset></div>
        <div class="nf-e"><label class="nf-c"><input type="checkbox" name="pin">${T(D + 'pinTop')}</label><small class="nf-w"></small><button class="btn">${T(D + 'noticeBtn')}</button></div></form></section></div>`;
const list = () => order().map(({ n, pin: p }) => `<li><div><b>${esc(n.title)}</b><small>${esc(n.kind)} · ${esc(day(n.date))}${mine(n) && !n.live ? ' · ' + esc(W().local) : ''}</small></div><button class="ib" data-pin="${esc(n.id)}" aria-pressed="${p}" aria-label="${esc(C.admin[p ? 'unpin' : 'pin'])}" title="${esc(C.admin[p ? 'unpin' : 'pin'])}">${icon('pin', 20)}</button>${mine(n) ? `<button class="ib" data-drop="${esc(n.id)}" aria-label="${esc(C.admin.drop)}" title="${esc(C.admin.drop)}">${icon('trash', 20)}</button>` : ''}</li>`).join('');
const goneList = l => l.map(n => `<li><div><b>${esc(n.title)}</b><p>${esc(n.body)}</p><small>${esc(n.kind)} · ${esc(day(n.date))} ${esc(W().postedAt)} · ${esc(day(new Date(n.gone).toLocaleDateString('sv-SE')))} ${esc(W().goneAt)}</small></div><button class="ib" data-again="${esc(n.id)}">${esc(C.admin.again)}</button></li>`).join('') || `<li class="di-0">${esc(W().goneNone)}</li>`;
export default { html: () => `<div class="ad"></div>`, mount(el) {
  const box = $('.ad', el); let t, g, sb, dead = false;
  // 휴대폰: 대화나 공지 쓰기를 화면 전체로 열어요. 기기의 뒤로 가기로도 닫혀요
  let shut = null; const dive = f => { if (!shut) history.pushState({ ad: 1 }, ''); shut = f; box.classList.add('deep'); }, pop = () => { const f = shut; if (!f) return; shut = null; box.classList.remove('deep'); f(); }; addEventListener('popstate', pop);
  // 아이폰은 자판이 올라와도 화면 높이가 그대로예요. 보이는 높이를 직접 재서 맞춰요 (손가락으로 키워 볼 때와 너무 낮을 때는 그대로)
  const vv = window.visualViewport, fit = () => { const h = vv.height, on = vv.scale < 1.01 && h > 300 && document.documentElement.clientHeight - h > 100; box.style.height = on ? h + 'px' : ''; box.classList.toggle('low', on && h <= 480); if (on) scrollTo(0, 0); }; vv?.addEventListener('resize', fit);
  const gate = m => { if (dead) return; t?.stop(); g?.stop(); t = g = null; shut = null; box.classList.remove('deep'); box.innerHTML = login(m);
    $('form', box).onsubmit = async e => { e.preventDefault(); const f = e.target.elements, b = $('.btn', box); b.disabled = true; try { const { error } = await sb.auth.signInWithPassword({ email: f.email.value.trim(), password: f.password.value }); if (error) return gate(error.code === 'invalid_credentials' ? '이메일이나 비밀번호가 달라요' : why(error)); await enter(); } catch (x) { gate(why(x)); } }; };
  const leave = async () => { t?.stop(); g?.stop(); await sb.auth.signOut({ scope: 'local' }); gate(); };
  const enter = async () => {
    const staff = must(await sb.rpc('is_staff')), team = !!(await sb.rpc('is_team')).data; // app_bugs.sql을 넣기 전에는 오류 칸이 안 보여요
    if (!staff && !team) { await sb.auth.signOut({ scope: 'local' }); return gate('담당자로 등록된 계정이 아니에요'); } if (dead) return;
    box.innerHTML = shell();
    const count = (k, say) => n => { const b = $(`[data-tab=${k}] .ad-n`, box); b.textContent = n; b.hidden = !n; b.setAttribute('aria-label', say(n)); }, off = k => $$(`[data-tab=${k}],[data-pane=${k}]`, box).forEach(x => x.remove());
    if (staff) { t = desk($('.desk', box), sb, count('report', n => `답할 제보 ${n}건`), dive); notice($('.nt', box)); sweepPhotos(sb); } else { off('report'); off('notice'); }
    if (team) g = bugs($('.bgs', box), sb, count('bug', n => `볼 오류 ${n}건`)); else off('bug');
    if (!staff) $('[data-tab=bug]', box).click();
  };
  const notice = nt => { let bin = 0, gone = []; const f = $('#nf', nt), ul = $('.nl', nt), draw = () => { ul.innerHTML = bin ? goneList(gone) : list(); }, shutForm = () => { nt.dataset.view = ''; $('[data-write]', nt).focus(); };
    // 올린 공지와 지운 공지. 지운 공지는 열 때마다 새로 받아요
    const show = async i => { bin = i; $$('[data-bin]', nt).forEach((x, k) => x.setAttribute('aria-pressed', k === i)); if (!i) return draw(); ul.innerHTML = `<li class="di-0">${esc(W().wait)}</li>`; try { gone = await trash(); if (bin) draw(); } catch (x) { if (bin) ul.innerHTML = `<li class="di-0">${esc(why(x))}</li>`; } };
    $$('[data-bin]', nt).forEach(b => { b.onclick = () => show(+b.dataset.bin); });
    draw(); boss().then(b => { if (!nt.isConnected) return; if (!b) $('.nf-w', nt).textContent = W().off; draw(); }).catch(e => console.warn(e.message));
    $('[data-write]', nt).onclick = () => { nt.dataset.view = 'room'; dive(shutForm); $('[data-back]', nt).focus(); }; $('[data-back]', nt).onclick = () => history.back();
    f.onsubmit = async e => { e.preventDefault(); const v = k => f.elements[k].value.trim(), b = $('button.btn', f), n = { id: 'n' + Date.now(), date: today(), kind: v('kind'), title: v('title'), body: v('body'), full: v('full').split(/\n+/).map(x => x.trim()).filter(Boolean), photo: f.elements.photo.value }; if (!n.title || !n.body) return toast('제목과 내용을 적어 주세요');
      b.disabled = true; try { await write(n, f.elements.pin.checked); f.reset(); show(0); ul.scrollTop = 0; if (nt.dataset.view) history.back(); toast('공지를 올렸어요. 모두에게 보여요'); } catch (x) { toast(why(x)); } b.disabled = false; };
    ul.onclick = async e => { const b = e.target.closest('[data-pin],[data-drop],[data-again]'); if (!b) return; const key = ['pin', 'drop', 'again'].find(k => b.dataset[k]), id = b.dataset[key];
      if (key !== 'pin' && !b.dataset.sure) { const was = b.innerHTML; b.dataset.sure = 1; b.textContent = C.admin[key + 'Sure']; setTimeout(() => { if (b.isConnected) { delete b.dataset.sure; b.innerHTML = was; } }, 4000); return; }
      b.disabled = true; try { if (key === 'pin') await pin(id, b.getAttribute('aria-pressed') !== 'true'); else if (key === 'again') { await again(gone.find(n => n.id === id)); gone = gone.filter(n => n.id !== id); toast('공지를 다시 올렸어요. 모두에게 보여요'); } else { await drop(C.notices.list.find(n => n.id === id)); toast('공지를 지웠어요'); } draw(); (ul.querySelector(`[data-${key}="${id}"]`) || ul.querySelector('button') || $('[aria-pressed=true]', nt)).focus(); } catch (x) { b.disabled = false; toast(why(x)); } }; };
  box.onclick = e => { const b = e.target.closest('[data-home],[data-tab],[data-more]'); if (!b) return;
    if ('home' in b.dataset) { $('[data-tab]', box).click(); $('[data-pane]:not([hidden]) [data-b="0"]', box)?.click(); return; } // 홈은 답할 제보예요. 새로 고치지 않아 쓰던 글이 남아요
    if (b.dataset.tab) { if (shut) history.back(); /* 휴대폰을 눕힌 채 옮겨도 화면 전체로 연 칸을 닫아요 */ $$('[data-tab]', box).forEach(x => x === b ? x.setAttribute('aria-current', 'page') : x.removeAttribute('aria-current')); $$('[data-pane]', box).forEach(p => { p.hidden = p.dataset.pane !== b.dataset.tab; }); return; }
    const d = dialog(W().more, `<div class="mr"><a class="btn plain" href="./" target="_blank" rel="noopener">${icon('home', 20)}${T(D + 'backSite')}<span class="sr">(새 창)</span></a><button class="btn plain" data-act="big">${icon('text-size', 20)}${T(D + 'big')}</button><a class="btn plain" href="./?edit" target="_blank" rel="noopener">${icon('pencil', 20)}${T('admin.editBtn')}<span class="sr">(새 창)</span></a><button class="btn plain" data-act="log">${icon('bug', 20)}${T('admin.logBtn')}</button><button class="btn plain" data-out>${icon('lock', 20)}${T('admin.logout')}</button></div>`);
    $('[data-out]', d).onclick = () => { d.close(); leave().catch(x => toast(why(x))); }; $('.mr', d).addEventListener('click', e => { if (e.target.closest('a,[data-act]')) d.close(); }); };
  (async () => { sb = await client('staff'); if (dead) return; if (!sb) { box.innerHTML = `<p class="rm-0">${T('report.offTitle')}</p>`; return; } await session(sb) ? await enter() : gate(); })().catch(x => { const m = why(x); sb ? gate(m) : dead || (box.innerHTML = `<p class="rm-0">${esc(m)}</p>`); });
  return () => { dead = true; t?.stop(); g?.stop(); removeEventListener('popstate', pop); vv?.removeEventListener('resize', fit); }; } };
