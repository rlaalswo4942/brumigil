import { T } from '../lib/ui.js';
import { how, phone } from '../lib/install.js';
// 휴대폰마다 설치하는 법. 지금 쓰는 휴대폰을 먼저 보여 줘요
export default { html: () => `<div class="wrap"><h2>${T('site.install.howTitle')}</h2><div class="ga-2">${(phone === 'ios' ? ['ios', 'android'] : ['android', 'ios']).map(k => `<div class="card"><h3>${T('site.install.names.' + k)}</h3>${how(k)}</div>`).join('')}</div></div>` };
