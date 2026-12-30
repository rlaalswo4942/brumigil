import { T, $, esc } from '../lib/ui.js';
import { client, session, must, why } from '../lib/db.js';
import { talk } from '../lib/talk.js';
export default { html: () => `<div class="wrap head"><h1>${T('admin.title')}</h1></div><div class="wrap" id="adm"></div>`,
  mount(el) { const box = $('#adm', el); let t, dead = false, sb;
    const login = m => { if (dead) return; box.innerHTML = `<form class="card"><h2>${T('admin.loginTitle')}</h2><p>${T('admin.loginHelp')}</p><label>${T('admin.email')}<input name="email" type="email" autocomplete="username" required></label><label>${T('admin.password')}<input name="password" type="password" autocomplete="current-password" required></label>${m ? `<p class="err" role="alert">${esc(m)}</p>` : ''}<button class="btn">${T('admin.loginBtn')}</button></form>`;
      $('form', box).onsubmit = async e => { e.preventDefault(); const f = e.target.elements, b = $('.btn', box); b.disabled = true; try { const { error } = await sb.auth.signInWithPassword({ email: f.email.value.trim(), password: f.password.value }); if (error) return login(error.code === 'invalid_credentials' ? '이메일이나 비밀번호가 달라요' : why(error)); await enter(); } catch (x) { login(why(x)); } }; };
    const enter = async () => { if (!must(await sb.rpc('is_staff'))) { await sb.auth.signOut({ scope: 'local' }); return login('담당자로 등록된 계정이 아니에요'); } if (dead) return;
      box.innerHTML = `<div class="row between"><h2>${T('admin.reportsTitle')}</h2><button class="btn soft" id="out">${T('admin.logout')}</button></div><div class="tbox"></div>`; t = talk($('.tbox', box), sb, true); document.dispatchEvent(new Event('staff')); $('#out', box).onclick = async () => { t.stop(); await sb.auth.signOut({ scope: 'local' }); login(); document.dispatchEvent(new Event('staff')); }; };
    (async () => { sb = await client('staff'); if (dead) return; if (!sb) { box.innerHTML = `<p class="note">${T('report.offTitle')}</p>`; return; } await session(sb) ? await enter() : login(); })().catch(x => { const m = why(x); sb ? login(m) : dead || (box.innerHTML = `<p class="note">${esc(m)}</p>`); });
    return () => { dead = true; t?.stop(); }; } };
