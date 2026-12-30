// 앱 설치: 누르면 브라우저의 설치 창이 바로 떠요. 아이폰처럼 창을 못 띄우는 곳에서는 하는 법을 보여 줘요 (앱 이름과 아이콘: app.webmanifest)
import { C } from './store.js';
import { on, esc, icon, dialog, toast } from './ui.js';
let ask = null;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); ask = e; });
addEventListener('appinstalled', () => { ask = null; toast(C.site.install.done); });
const ua = navigator.userAgent;
export const phone = /iPhone|iPad|iPod/.test(ua) || (/Mac/.test(ua) && navigator.maxTouchPoints > 1) ? 'ios' : /Android/.test(ua) ? 'android' : '';
export const qr = () => `<figure class="ga-q"><img src="img/app-qr.svg" alt="앱 설치 화면으로 가는 QR 코드" width="128" height="128"><figcaption>${esc(C.site.install.qr)}</figcaption></figure>`;
export const how = k => `<ol class="ga-h">${C.site.install.how[k].map(([i, t]) => `<li>${icon(i, 24)}<span>${esc(t)}</span></li>`).join('')}</ol>`;
on('install', async () => { if (ask) { const e = ask; ask = null; await e.prompt(); return; } dialog(C.site.install.title, phone ? how(phone) : how('pc') + qr(), 'ga-d'); });
