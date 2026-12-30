import { T, $, icon } from '../lib/ui.js';
// 첫 화면에서 3D 체험(brt-3d)으로 가는 칸. 단추를 누르면 메뉴를 거치지 않고 바로 시작해요
// 휴대폰은 화면에 보이는 가운데 부분만 담은 그림을 받아요. 움직이는 버스는 커서(490KB), 이 칸이 가까워질 때까지 첫 장면만 보여 줘요
export default {
  html: () => `<div class="wrap"><div class="v360"><picture class="v-bg"><source media="(max-width:860px)" srcset="img/view-360-m.webp" width="800" height="760"><img src="img/view-360.webp" alt="" width="1600" height="760" loading="lazy"></picture><span class="v-bus"><img src="img/still-bus.webp" alt="" width="560" height="389" loading="lazy"></span><div><h2>${T('home.view.title')}</h2><p>${T('home.view.lead')}</p><div class="row"><a class="btn light" href="brt-3d/#look">${icon('view-360', 22)}${T('home.view.look')}</a><a class="btn clear" href="brt-3d/#ride">${icon('bus', 22)}${T('home.view.ride')}</a></div></div></div></div>`,
  mount(el) { if (matchMedia('(prefers-reduced-motion: reduce)').matches) return; const b = $('.v-bus img', el), io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { io.disconnect(); b.src = 'img/move-bus.webp'; } }, { rootMargin: '200px 0px' }); io.observe(b); return () => io.disconnect(); },
};
