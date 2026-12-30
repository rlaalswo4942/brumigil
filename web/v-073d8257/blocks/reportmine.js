import { T, $ } from '../lib/ui.js';
import { client, session, why } from '../lib/db.js';
import { talk } from '../lib/talk.js';
export default { html: () => `<div class="wrap" id="mine"><h2>${T('report.mineTitle')}</h2><div class="tbox"><p class="dim">${T('report.mineEmpty')}</p></div></div>`,
  mount(el) { let t, dead = false; const start = async id => { const sb = await client('me'); if (!sb || !await session(sb) || dead) return; t ??= talk($('.tbox', el), sb, false); if (id) { await t.open(id); $('#mine', el)?.scrollIntoView({ block: 'start' }); } };
    const go = e => start(e?.detail).catch(x => { const m = why(x); if (!t && !dead) $('.tbox', el).innerHTML = `<p class="note">${m}</p>`; }); go(); document.addEventListener('mine', go);
    return () => { dead = true; t?.stop(); document.removeEventListener('mine', go); }; } };
