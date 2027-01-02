/* 저상버스: 국내 저상버스의 비례와 배치를 참고하고, BRT 전용 도색(흰색·진초록·민트)을 새로 그렸다.
   그림은 한 장, 모양은 한 덩어리라서 버스가 몇 대든 한 번에 그린다.
   앞범퍼가 z=0, 앞이 +z, 문이 있는 오른쪽이 -x. */
'use strict';
const DOORS = [[-.95, -2.2], [-5.4, -6.9]]; // 앞문, 뒷문
const BX = { L: 11, W: 1.25, FL: .34, UP: .72, WR: .47, AX: [-2.98, -8.45], KN: .01 }; // KN: 문이 열리면 승강장 쪽으로 기우는 만큼. 더 기울이면 경사판이 승강장 밑에 묻힌다
const PEARL = '#e9ece8', JADE = '#0a5540', MINT = '#58c3a0', GOLD = '#ffcf4d', INK = '#12171a';

/* ---------- 바깥 둘레: 앞 가운데에서 뒤 가운데까지 반 바퀴 ---------- */
const BusRim = (() => {
  const p = []; for (let i = 0; i <= 3; i++) { const x = .88 * i / 3; p.push([x, -.07 * (x / .88) ** 2]); }
  for (let i = 1; i <= 7; i++) { const a = Math.PI / 2 * (1 - i / 7); p.push([.88 + .37 * Math.cos(a), -.44 + .37 * Math.sin(a)]); }
  for (const z of [-.95, -2.2, -5.4, -6.9, -10.78]) p.push([1.25, z]);
  for (let i = 1; i <= 5; i++) { const a = -Math.PI / 2 * i / 5; p.push([1.03 + .22 * Math.cos(a), -10.78 + .22 * Math.sin(a)]); } p.push([0, -11]);
  let s = 0; const r = p.map((q, i) => { if (i) s += Math.hypot(q[0] - p[i - 1][0], q[1] - p[i - 1][1]); const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz); return { x: q[0], z: q[1], s, nx: -dz / l, nz: dx / l }; });
  r[0].nx = 0; r[0].nz = 1; const e = r[r.length - 1]; e.nx = 0; e.nz = -1; r.len = s; r.side = r.find(q => q.z === -.95).s - .51; return r;
})();
// 높이마다 [y, 안쪽으로 들어간 만큼, 그림에서의 높이, 기운 정도]
const BusLine = [[.24, .04, .24, -.2], [.34, 0, .34, 0], [1, 0, 1, 0], [2.48, .035, 2.48, .02], [2.84, .055, 2.84, .12], [2.95, .1, 2.959, .5], [3.04, .2, 3.093, .85], [3.1, .42, 3.32, 1.3]];

/* ---------- 그림 한 장 ---------- */
const BAKED = { key: 'vj2t15', at: { wheel: [4, 976, 256, 256], floor: [266, 976, 256, 256], spot: [528, 976, 300, 210], seat: [834, 976, 150, 200], seatY: [990, 976, 150, 200], seatP: [1146, 976, 150, 200], screen: [1302, 976, 420, 150], dash: [4, 1238, 460, 150], map: [470, 1238, 900, 60], ad1: [1376, 1238, 300, 100], ad2: [1682, 1238, 300, 100], reader: [4, 1394, 110, 150], bell: [120, 1394, 60, 60], door: [186, 1394, 200, 120], vent: [392, 1394, 256, 200], ramp: [654, 1394, 160, 120], white: [820, 1394, 24, 24] } };
const BusArt = {
  N: 2048, K: 2046 / BusRim.len, P: {},
  /* 휴대폰에서는 미리 그려 둔 그림(a/lo/bus.avif)을 쓴다. 아래 draw 를 고치면 key 가 달라져 저절로 새로 그린다.
     그림을 다시 만들려면 콘솔에서 busArt.toBlob 으로 저장해 avif 로 바꾸고, 콘솔에 나온 key 와 자리(at)를 BAKED 에 적는다 */
  at: {}, key() { let k = 7; for (const x of this.draw + '' + this.chair) k = k * 31 + x.charCodeAt(0) | 0; return (k >>> 0).toString(36); },
  baked() { const p = LOW && ART.bus; return !!p && p.width === 1024 && this.key() === BAKED.key; },
  place(n, [x, y, w, h]) { const N = this.N; this.at[n] = [x, y, w, h]; this.P[n] = [(x + 1) / N, 1 - (y + h - 1) / N, (x + w - 1) / N, 1 - (y + 1) / N]; },
  build() {
    let c = ART.bus; if (this.baked()) for (const n in BAKED.at) this.place(n, BAKED.at[n]); else { c = half(this.draw(), LOW ? .5 : 1); if (LOW) { window.busArt = keep(c); console.info('버스 그림을 새로 그렸어요. key', this.key(), JSON.stringify(this.at)); } }
    const t = once(tex(c)); t.anisotropy = LOW ? 4 : 8; return t;
  },
  draw() {
    const N = 2048, K = (N - 2) / BusRim.len, TOP = 3.33, H = 482, sz = z => BusRim.side + (-.44 - z);
    const c = canvas(N, N, g => {
      for (const right of [0, 1]) {
        const oy = right * 484, X = s => right ? N - 1 - s * K : 1 + s * K, Y = t => oy + (TOP - t) * K, D = right ? -1 : 1;
        const R = (s0, t0, s1, t1, col) => { g.fillStyle = col; g.fillRect(Math.min(X(s0), X(s1)), Y(t1), Math.abs(s1 - s0) * K, (t1 - t0) * K); };
        const poly = (pts, col) => { g.fillStyle = col; g.beginPath(); pts.forEach((p, i) => { const q = p.map((v, j) => j % 2 ? Y(v) : X(v)); i ? (q.length > 2 ? g.bezierCurveTo(...q) : g.lineTo(...q)) : g.moveTo(...q); }); g.closePath(); g.fill(); };
        const line = (pts, col, w) => { g.strokeStyle = col; g.lineWidth = w * K; g.lineCap = 'round'; g.beginPath(); pts.forEach((p, i) => { const q = p.map((v, j) => j % 2 ? Y(v) : X(v)); i ? (q.length > 2 ? g.bezierCurveTo(...q) : g.lineTo(...q)) : g.moveTo(...q); }); g.stroke(); };
        const rr = (s0, t0, s1, t1, r) => { const x = Math.min(X(s0), X(s1)), y = Y(t1), w = Math.abs(s1 - s0) * K, h = (t1 - t0) * K; r = Math.min(r * K, w / 2, h / 2); g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
        const box = (s0, t0, s1, t1, r, col) => { rr(s0, t0, s1, t1, r); g.fillStyle = col; g.fill(); };
        const hole = (s0, t0, s1, t1, r) => { g.globalCompositeOperation = 'destination-out'; rr(s0, t0, s1, t1, r); g.fillStyle = '#000'; g.fill(); g.globalCompositeOperation = 'source-over'; };
        const text = (t, s, y, h, col, al = 'center', f = '700') => { g.font = `${f} ${h * K}px ${FONT}`; g.textAlign = al; g.textBaseline = 'middle'; g.fillStyle = col; g.fillText(t, X(s), Y(y)); };
        g.save(); g.beginPath(); g.rect(0, oy, N, H); g.clip();
        R(-1, 0, 14, 3.4, PEARL);
        // 진초록 물결: 뒤로 갈수록 차올라 지붕까지 이어진다
        const wave = d => [[sz(-3.0 - d), .2], [sz(-6.4 - d), .3, sz(-8.5 - d), .7, sz(-9.25 - d * .6), 1.75], [sz(-9.6 - d * .5), 2.4, sz(-9.8 - d * .5), 2.9, sz(-9.95 - d * .4), 3.4]], fillW = (d, k) => poly([...wave(d), [14, 3.4], [14, .2]], k);
        fillW(0, MINT); fillW(.26, JADE); line(wave(.34), 'rgba(255,207,77,.95)', .022);
        g.save(); g.beginPath(); wave(.4).forEach((p, i) => { const q = p.map((v, j) => j % 2 ? Y(v) : X(v)); i ? g.bezierCurveTo(...q) : g.moveTo(...q); }); g.lineTo(X(14), Y(3.4)); g.lineTo(X(14), Y(.2)); g.closePath(); g.clip(); g.strokeStyle = 'rgba(255,255,255,.075)'; g.lineWidth = 2.5; for (let y = 0; y < 16; y++) for (let x = 0; x < 60; x++) for (const r of [.2, .13]) { g.beginPath(); g.arc(X(sz(-3) + x * .4 + y % 2 * .2), Y(.1 + y * .2), r * K, Math.PI, 0); g.stroke(); } g.restore(); // 기와 무늬
        { const l = g.createLinearGradient(0, Y(3.33), 0, Y(.24)); l.addColorStop(0, 'rgba(255,255,255,.2)'); l.addColorStop(.2, 'rgba(255,255,255,.04)'); l.addColorStop(.7, 'rgba(0,0,0,0)'); l.addColorStop(1, 'rgba(0,0,0,.14)'); g.fillStyle = l; g.fillRect(0, oy, N, H); }
        // 판 이음매와 볼트
        for (const z of [-3.78, -5.15, -7.55, -9.25, -10.2]) line([[sz(z), .24], [sz(z), .98]], 'rgba(20,24,16,.34)', .012); line([[sz(-.5), .98], [sz(-10.8), .98]], 'rgba(20,24,16,.3)', .014); line([[sz(-.5), .36], [sz(-10.8), .36]], 'rgba(20,24,16,.35)', .012); line([[sz(-.3), 2.62], [sz(-10.8), 2.62]], 'rgba(20,24,16,.2)', .012);
        // 창 띠
        const BK = INK; box(sz(-.2), 1.0, sz(-10.62), 2.5, .16, BK); poly([[sz(.1), 2.45], [sz(.1), 2.86], [sz(-1.6), 2.84, sz(-3.2), 2.72, sz(-4.6), 2.45]], BK);
        const win = right ? [[-.5, -.86], [-2.36, -3.62], [-3.7, -5.26], [-7.04, -8.3], [-8.38, -9.5]] : [[-.62, -2.0], [-2.2, -3.62], [-3.7, -5.2], [-5.28, -6.8], [-6.88, -8.3], [-8.38, -9.5]];
        if (!right) box(sz(-.55), .86, sz(-2.08), 1.4, .14, BK);
        win.forEach(([a, b], i) => { const d = !right && i === 0; hole(sz(a), d ? .94 : 1.09, sz(b), 2.42, .07); if (Math.abs(b - a) > .6 && !d) { R(sz(a), 1.86, sz(b), 1.905, BK); if (i % 2) R(sz((a + b) / 2) - .016, 1.88, sz((a + b) / 2) + .016, 2.44, BK); } });
        for (let i = 0; i < 6; i++) R(sz(-9.85), 1.3 + i * .085, sz(-10.4), 1.345 + i * .085, '#2c3336');
        // 문 자리
        if (right) DOORS.forEach(([a, b]) => { box(sz(a + .07), .27, sz(b - .07), 2.52, .05, BK); hole(sz(a), .24, sz(b), 2.44, .03); });
        // 바퀴 자리
        for (const z of BX.AX) { g.fillStyle = '#15181a'; g.beginPath(); g.arc(X(sz(z)), Y(.47), .64 * K, Math.PI, 0); g.fill(); g.fillRect(X(sz(z)) - .64 * K, Y(.47), 1.28 * K, 60); g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.arc(X(sz(z)), Y(.47), .59 * K, Math.PI, 0); g.fill(); g.fillRect(X(sz(z)) - .59 * K, Y(.47) - 1, 1.18 * K, 60); g.globalCompositeOperation = 'source-over'; }
        // 휠체어 그림과 글씨
        const chair = (s, t, h, bg, fg) => { const x = X(s), y = Y(t), q = h * K; g.fillStyle = bg; g.beginPath(); g.rect(x - q / 2, y - q / 2, q, q); g.fill(); this.chair(g, x, y, q * .82, fg); };
        if (right) { chair(sz(-5.12), .72, .3, '#1d5fb4', '#fff'); text('저상버스', sz(-3.86), .74, .15, JADE, 'right'); text('경사판 있음', sz(-3.86), .56, .08, '#4d5751', 'right', '600'); box(sz(-7.12), 2.12, sz(-8.22), 2.4, .02, '#07090a'); text('기린대로 BRT', sz(-7.67), 2.25, .16, '#8ff0cd'); text('BRT', sz(-10.05), .74, .3, '#fff', 'center', '800'); }
        else { chair(sz(-2.12), .7, .24, '#1d5fb4', '#fff'); text('JEONJU BRT', sz(-3.86), .72, .23, JADE, 'left', '800'); text('낮은 바닥, 누구나 편하게', sz(-3.88), .5, .085, '#4d5751', 'left', '600'); if (ART.brumi && ART.brumi.width > 8) g.drawImage(ART.brumi, X(sz(-6.62)), Y(.93), .5 * K, .5 * K); text('BRT', sz(-10.0), .74, .3, '#fff', 'center', '800'); }
        box(sz(-3.72), .4, sz(-3.8), .44, .01, '#e2701c'); box(sz(-7.6), .4, sz(-7.68), .44, .01, '#e2701c');
        for (let i = 0; i < 5; i++) R(sz(-9.75), .3 + i * .045, sz(-10.4), .32 + i * .045, '#083a2d');
        // 앞면
        const F = (f) => f();
        F(() => {
          poly([[-1, 2.95], [1.0, 2.95], [1.5, 2.95, sz(-.35), 2.7, sz(-.35), 2.3], [sz(-.35), 1.1], [1.5, .82, 1.2, .74, .62, .7], [-1, .7]], BK); hole(-1, 1.05, 1.3, 2.46, .15); R(-.1, 2.5, .92, 2.84, '#050708');
          // 가는 주간등과 렌즈
          line([[.6, .73], [1.1, .77, 1.3, .84, sz(-.42), 1.02]], '#f4fbff', .035); line([[.52, .665], [1.1, .71, 1.34, .78, sz(-.46), .98]], MINT, .018);
          poly([[.72, .5], [.8, .64], [1.28, .7], [1.34, .62], [1.24, .5]], '#1b2226'); for (const [s, t, r] of [[.88, .57, .058], [1.04, .59, .058], [1.2, .605, .05]]) { const x = X(s), y = Y(t), l = g.createRadialGradient(x, y, 0, x, y, r * K); l.addColorStop(0, '#fff'); l.addColorStop(.5, '#d6e3ea'); l.addColorStop(1, '#5a666d'); g.fillStyle = l; g.beginPath(); g.arc(x, y, r * K, 0, 7); g.fill(); }
          poly([[-1, .24], [-1, .38], [.6, .38], [.75, .3], [.75, .24]], '#1b2226'); for (let i = 0; i < 3; i++) R(-1, .27 + i * .035, .62, .285 + i * .035, '#39444a');
        });
        { const cx = right ? N - 1 : 1, mid = (t, y, h, col, w) => { g.font = `700 ${h * K}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = col; g.fillText(t, cx + (w || 0) * K, Y(y)); }; mid('JEONJU BRT', .86, .11, '#e9f7f1'); mid('기린대로', 2.67, .235, '#8ff0cd', .22); mid('B1', 2.67, .27, '#ffcf4d', -.6); g.fillStyle = '#e9b41f'; g.fillRect(cx - .26 * K, Y(.52), .52 * K, .17 * K); g.strokeStyle = '#2b2a20'; g.lineWidth = 2; g.strokeRect(cx - .25 * K, Y(.51), .5 * K, .15 * K); mid('전주 BRT', .437, .1, '#23221a'); }
        // 뒷면
        { const L = BusRim.len, b = v => L - v; box(b(-1), 1.55, b(.98), 2.5, .12, BK); hole(b(-1), 1.64, b(.86), 2.2, .08); box(b(1.08), .62, b(.93), 1.32, .03, '#6a0f0d'); box(b(1.06), .98, b(.95), 1.29, .02, '#d8231c'); box(b(1.06), .82, b(.95), .96, .02, '#e8912c'); box(b(1.06), .65, b(.95), .8, .02, '#e9e9e4'); for (let i = 0; i < 6; i++) R(b(-.1), .86 + i * .08, b(.7), .9 + i * .08, '#083a2d'); R(b(-1), .24, b(1.2), .42, '#1b2226'); const cx = right ? 1 : N - 1, w = (t, y, h, col) => { g.font = `700 ${h * K}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = col; g.fillText(t, cx, Y(y)); }; w('B1 기린대로', 2.35, .17, '#8ff0cd'); w('JEONJU BRT', 1.45, .13, '#fff'); g.fillStyle = '#e9b41f'; g.fillRect(cx - .26 * K, Y(.74), .52 * K, .17 * K); w('전주 BRT', .655, .1, '#23221a'); }
        // 아래쪽 흙먼지
        { g.globalCompositeOperation = 'source-atop'; const l = g.createLinearGradient(0, Y(.75), 0, Y(.24)); l.addColorStop(0, 'rgba(70,62,50,0)'); l.addColorStop(1, 'rgba(70,62,50,.42)'); g.fillStyle = l; g.fillRect(0, Y(.75), N, .55 * K); for (let i = 0; i < 260; i++) { const x = (i * 7919) % N, t = .26 + ((i * 131) % 100) / 100 * .35; g.fillStyle = `rgba(64,56,46,${.05 + (i % 7) * .012})`; g.beginPath(); g.ellipse(x, Y(t), 4 + i % 14, 2 + i % 5, 0, 0, 7); g.fill(); } }
        g.restore();
      }
      /* 작은 그림들 */
      let px = 4, py = 976, rh = 0; const put = (n, w, h, f) => { if (px + w + 6 > N) { px = 4; py += rh + 6; rh = 0; } g.save(); g.translate(px, py); g.beginPath(); g.rect(-2, -2, w + 4, h + 4); g.clip(); f(w, h); g.restore(); this.place(n, [px, py, w, h]); px += w + 6; rh = Math.max(rh, h); };
      const fill = (c, w, h) => { g.fillStyle = c; g.fillRect(-2, -2, w + 4, h + 4); }, tx = (t, x, y, s, c, a = 'center', f = '700') => { g.font = `${f} ${s}px ${FONT}`; g.textAlign = a; g.textBaseline = 'middle'; g.fillStyle = c; g.fillText(t, x, y); };
      put('wheel', 256, 256, (w) => { g.fillStyle = '#17191a'; g.fillRect(0, 0, w, w); const C = 128, d = (r, c) => { g.fillStyle = c; g.beginPath(); g.arc(C, C, r, 0, 7); g.fill(); }; d(126, '#1d1f20'); g.strokeStyle = '#2b2e2f'; g.lineWidth = 2; for (const r of [118, 104, 92]) { g.beginPath(); g.arc(C, C, r, 0, 7); g.stroke(); } d(82, '#0d0e0f'); d(79, '#9da3a5'); d(72, '#7d8486'); d(62, '#aab0b2'); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; g.save(); g.translate(C, C); g.rotate(a); g.fillStyle = '#24282a'; g.beginPath(); g.ellipse(0, -50, 9, 6, 0, 0, 7); g.fill(); g.restore(); } d(36, '#8b9294'); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5; g.fillStyle = '#4b5153'; g.beginPath(); g.arc(C + Math.cos(a) * 29, C + Math.sin(a) * 29, 4.4, 0, 7); g.fill(); } d(18, '#6b7274'); d(12, '#989fa1'); });
put('floor', 256, 256, (w, h) => { fill('#b9b4a9', w, h); for (let i = 0; i < 8; i++) { const v = (i * 48271) % 97 / 97; g.fillStyle = `rgba(${v > .5 ? '255,250,240' : '90,80,66'},${.04 + v * .07})`; g.fillRect(i * 32, 0, 31, h); for (let k = 0; k < 9; k++) { g.fillStyle = `rgba(96,84,68,${.05 + (k * 37 + i * 11) % 10 / 120})`; g.fillRect(i * 32 + (k * 13 + i * 7) % 30, 0, 1 + k % 2, h); } g.fillStyle = 'rgba(70,60,48,.28)'; g.fillRect(i * 32, 0, 1.2, h); g.fillRect(i * 32, (i * 97) % h, 32, 1.2); } });
      put('spot', 300, 210, (w, h) => { fill('#aeb6b4', w, h); g.strokeStyle = '#1d5fb4'; g.lineWidth = 8; g.strokeRect(8, 8, w - 16, h - 16); g.fillStyle = '#1d5fb4'; g.fillRect(w / 2 - 62, h / 2 - 62, 124, 124); g.save(); g.translate(w / 2, h / 2); g.rotate(-Math.PI / 2); this.chair(g, 0, 0, 100, '#fff'); g.restore(); });
const seat = (n, c, icon, label, fg) => put(n, 150, 200, (w, h) => { fill('#4a5558', w, h); g.fillStyle = 'rgba(255,255,255,.045)'; for (let y = 0; y < h; y += 5) g.fillRect(0, y, w, 1.5); for (const x of [38, 112]) { g.fillStyle = 'rgba(0,0,0,.16)'; g.fillRect(x, 0, 2, h); } if (!label) { g.fillStyle = MINT; g.fillRect(0, 26, w, 5); return; } g.fillStyle = c; g.fillRect(0, 0, w, 92); if (icon === 'baby') { g.fillStyle = fg; g.beginPath(); g.arc(w / 2 - 4, 20, 8, 0, 7); g.fill(); g.beginPath(); g.moveTo(w / 2 - 13, 31); g.quadraticCurveTo(w / 2 + 20, 38, w / 2 + 5, 56); g.lineTo(w / 2 - 13, 56); g.fill(); } else this.chair(g, w / 2, 34, 46, fg); tx(label, w / 2, 75, 19, fg); });
      seat('seat'); seat('seatY', '#ffcf4d', 'chair', '교통약자석', '#3a2a05'); seat('seatP', '#f3a3bd', 'baby', '임산부 배려석', '#5a1f35');
      put('screen', 420, 150, (w, h) => { fill('#0c1b2c', w, h); g.fillStyle = '#0a5540'; g.fillRect(0, 0, w, 40); tx('이번 정류장', 14, 21, 22, '#fff', 'left'); tx('기린대로 BRT', w - 14, 21, 20, '#bfe6d3', 'right'); tx('운동장 네거리', w / 2, 78, 44, '#fff'); tx('내리실 문은 오른쪽이에요', w / 2, 124, 22, '#ffcf4d'); });
      put('dash', 460, 150, (w, h) => { fill('#0d1012', w, h); for (const [x, m, l] of [[96, 60, 'km/h'], [364, 60, 'x100 rpm']]) { g.strokeStyle = '#d7dde0'; g.lineWidth = 3; g.beginPath(); g.arc(x, 78, m, 2.4, 7.02); g.stroke(); for (let i = 0; i <= 10; i++) { const a = 2.4 + i * .462; g.beginPath(); g.moveTo(x + Math.cos(a) * (m - 10), 78 + Math.sin(a) * (m - 10)); g.lineTo(x + Math.cos(a) * m, 78 + Math.sin(a) * m); g.stroke(); } g.strokeStyle = '#ff5a3c'; g.lineWidth = 5; g.beginPath(); g.moveTo(x, 78); g.lineTo(x - 34, 100); g.stroke(); tx(l, x, 112, 15, '#aab4b8'); } g.fillStyle = '#12304a'; g.fillRect(178, 24, 104, 96); tx('저상 READY', 230, 48, 16, '#6fe3a0'); tx('문 닫힘', 230, 74, 16, '#dfe9ef'); tx('경사판 정상', 230, 100, 15, '#dfe9ef'); });
      put('map', 900, 60, (w, h) => { fill('#f7f8f5', w, h); g.fillStyle = '#0a5540'; g.fillRect(0, 0, 130, h); tx('BRT', 65, 31, 34, '#fff'); g.strokeStyle = '#0a5540'; g.lineWidth = 6; g.beginPath(); g.moveTo(160, 22); g.lineTo(w - 20, 22); g.stroke(); ['호남제일문', '가련광장', '운동장 네거리', '금암광장', '시청', '한옥마을'].forEach((t, i) => { const x = 190 + i * 128; g.fillStyle = '#fff'; g.beginPath(); g.arc(x, 22, 8, 0, 7); g.fill(); g.lineWidth = 4; g.stroke(); tx(t, x, 46, 17, '#26302c', 'center', '600'); }); });
      put('ad1', 300, 100, (w, h) => { fill('#f7f8f5', w, h); g.fillStyle = '#ffcf4d'; g.fillRect(0, 0, 10, h); tx('교통약자석은 비워 두세요', w / 2, 36, 23, '#191f28'); tx('꼭 필요한 분이 앉아요', w / 2, 70, 18, '#3d4651', 'center', '500'); });
      put('ad2', 300, 100, (w, h) => { fill('#f7f8f5', w, h); g.fillStyle = '#0a5540'; g.fillRect(0, 0, 10, h); tx('버스가 멈추면 일어나세요', w / 2, 36, 23, '#0a5540'); tx('뛰지 않아도 괜찮아요', w / 2, 70, 18, '#3d4651', 'center', '500'); });
      put('reader', 110, 150, (w, h) => { fill('#20272b', w, h); g.fillStyle = '#0a7a5a'; g.fillRect(10, 10, w - 20, 60); tx('교통카드', w / 2, 32, 20, '#fff'); tx('대 주세요', w / 2, 54, 16, '#dbeeff', 'center', '500'); g.strokeStyle = '#7fd6ff'; g.lineWidth = 5; for (const r of [12, 22, 32]) { g.beginPath(); g.arc(w / 2 - 16, 112, r, -.8, .8); g.stroke(); } });
      put('bell', 60, 60, (w, h) => { fill('#c9302f', w, h); g.fillStyle = '#e4e8e6'; g.fillRect(-2, -2, 64, 12); g.fillRect(-2, 50, 64, 14); tx('STOP', 30, 31, 18, '#fff'); });
      put('door', 200, 120, (w, h) => { fill('#fff', w, h); g.fillStyle = '#1d5fb4'; g.fillRect(0, 0, 90, h); this.chair(g, 45, 60, 76, '#fff'); tx('경사판', 145, 42, 26, '#1d5fb4'); tx('자동', 145, 78, 26, '#1d5fb4'); });
      put('vent', 256, 200, (w, h) => { fill('#e4e5e0', w, h); g.fillStyle = '#3c4346'; for (let i = 0; i < 3; i++) for (let k = 0; k < 9; k++) g.fillRect(16 + i * 80, 18 + k * 19, 62, 9); });
      put('ramp', 160, 120, (w, h) => { fill('#9ba1a3', w, h); g.fillStyle = '#b8bdbf'; for (let y = 6; y < h; y += 12) for (let x = 6 + (y / 12 | 0) % 2 * 8; x < w; x += 16) g.fillRect(x, y, 8, 3); g.fillStyle = '#f0b21c'; g.fillRect(0, 0, w, 10); g.fillRect(0, h - 10, w, 10); g.fillRect(0, 0, 10, h); });
      put('white', 24, 24, (w, h) => fill('#fff', w, h));
      this.used = py + rh;
    });
    return c;
  },
  // 휠체어 그림
  chair(g, x, y, h, c) { g.save(); g.translate(x, y); g.scale(h / 100, h / 100); g.strokeStyle = g.fillStyle = c; g.lineWidth = 9; g.lineCap = g.lineJoin = 'round'; g.beginPath(); g.arc(-8, -40, 8, 0, 7); g.fill(); g.beginPath(); g.moveTo(-8, -24); g.lineTo(-4, 6); g.lineTo(20, 6); g.lineTo(30, 34); g.lineTo(38, 32); g.stroke(); g.beginPath(); g.moveTo(-6, -10); g.lineTo(14, -10); g.stroke(); g.lineWidth = 7; g.beginPath(); g.arc(-4, 18, 26, -.1, 4.0); g.stroke(); g.restore(); },
};

/* ---------- 모양을 모으는 통: 문·바퀴·경사판이 스스로 움직이도록 표시를 단다 ---------- */
class BusBatch extends Batch {
  constructor() { super(); this.x = []; this.s = [0, 0, 0, 0]; }
  tag(k = 0, a = 0, b = 0, e = 0) { this.s = [k, a, b, e]; return this; }
  glow(e) { this.s[3] = e; return this; }
  fit(n0, p) { const [u0, v0, u1, v1] = BusArt.P[p || 'white'], a = this.u.a; for (let i = n0; i < this.u.length; i += 2) { if (p) { a[i] = u0 + (u1 - u0) * a[i]; a[i + 1] = v0 + (v1 - v0) * a[i + 1]; } else { a[i] = (u0 + u1) / 2; a[i + 1] = (v0 + v1) / 2; } } while (this.x.length < this.p.length / 3 * 4) this.x.push(...this.s); return this; }
  add(g, c, m, p) { const n = this.u.length; super.add(g, c, m); return this.fit(n, p); }
  box(x0, y0, z0, x1, y1, z1, c, m, p) { BOX4.set(x1 - x0, 0, 0, (x0 + x1) / 2, 0, y1 - y0, 0, (y0 + y1) / 2, 0, 0, z1 - z0, (z0 + z1) / 2, 0, 0, 0, 1); if (m) BOX4.premultiply(m); return this.add(BOX, c, BOX4, p); }
  face(a, b, c, d, n, col, p) { const k = this.u.length; super.quad(a, b, c, d, n, col, [0, 0], [1, 0], [1, 1], [0, 1]); return this.fit(k, p); }
  // 모서리를 깎은 덩어리 (의자 쿠션, 지붕 장치)
  soft(x0, y0, z0, x1, y1, z1, e, c, m, top) { const v = new T.Vector3(), ring = (y, k) => [[x0 + k, y, z0 + k], [x1 - k, y, z0 + k], [x1 - k, y, z1 - k], [x0 + k, y, z1 - k]], W = p => { v.set(...p); if (m) v.applyMatrix4(m); return v.toArray(); }, L = [ring(y0, 0), ring(y1 - e, 0), ring(y1, e)]; for (let l = 0; l < 2; l++) for (let i = 0; i < 4; i++) { const j = (i + 1) % 4, q = [L[l][j], L[l][i], L[l + 1][i], L[l + 1][j]].map(W), a = new T.Vector3(...q[1]).sub(new T.Vector3(...q[0])), b = new T.Vector3(...q[3]).sub(new T.Vector3(...q[0])); a.cross(b).normalize(); this.face(...q, a.toArray(), c); } const t = L[2], q = [t[3], t[2], t[1], t[0]].map(W), a = new T.Vector3(...q[1]).sub(new T.Vector3(...q[0])).cross(new T.Vector3(...q[3]).sub(new T.Vector3(...q[0]))).normalize(); return this.face(...q, a.toArray(), c, top); }
  rod(a, b, r, c, n = 6) { const A = new T.Vector3(...a), B = new T.Vector3(...b), d = B.clone().sub(A), l = d.length(), m = new T.Matrix4().compose(A.add(B).multiplyScalar(.5), new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize()), new T.Vector3(1, 1, 1)); return this.add(new T.CylinderBufferGeometry(r, r, l, n, 1, true), c, m); }
  geometry() { const g = super.geometry(); g.setAttribute('bx', new T.Float32BufferAttribute(this.x, 4)); return g; }
}
const busPos = (q, l) => { const [y, d, , ] = l, lean = Math.max(0, y - 1) * .1 * Math.max(0, q.nz); return [q.x - q.nx * d, y, q.z - q.nz * d - lean]; };
function busSkin(b) {
  const K = BusArt.K, N = 2048, uv = (s, t, r) => [(r ? N - 1 - s * K : 1 + s * K) / N, 1 - (r * 484 + (3.33 - t) * K) / N];
  for (const r of [0, 1]) for (let i = 0; i < BusRim.length - 1; i++) for (let j = 0; j < BusLine.length - 1; j++) {
    const q = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]].map(([a, k]) => { const o = BusRim[a], l = BusLine[k], p = busPos(o, l), c = Math.cos(l[3]), s = Math.sin(l[3]); return { p: r ? [-p[0], p[1], p[2]] : p, n: [(r ? -1 : 1) * o.nx * c, s, o.nz * c], u: uv(o.s, l[2], r) }; });
    b.s[3] = j === 3 && BusRim[i + 1].s < .9 ? 1 : 0; const e = r ? [q[1], q[0], q[3], q[2]] : q;
    for (const k of [0, 1, 2, 0, 2, 3]) { b.p.push(...e[k].p); b.n.push(...e[k].n); b.c.push(1, 1, 1); b.u.push(...e[k].u); b.x.push(...b.s); }
  }
  // 지붕
  b.s[3] = 0; const l = BusLine[7], top = BusRim.map(o => busPos(o, l)); for (const r of [1, -1]) for (let i = 0; i < top.length - 1; i++) { const A = top[i], B = top[i + 1], z = p => [p[0] * r, 3.1, p[2]], q = [z(A), z(B), [0, 3.12, B[2]], [0, 3.12, A[2]]]; if (r < 0) q.reverse(); b.face(...q, [0, 1, 0], B[2] < -9.9 ? JADE : PEARL); }
}
function busWheels(b, n) { for (const z of BX.AX) for (const s of [-1, 1]) { b.tag(2, z); const g = new T.CylinderBufferGeometry(BX.WR, BX.WR, .28, n, 1, true); g.rotateZ(Math.PI / 2); b.add(g, '#1b1d1e', M4(s * 1.06, BX.WR, z)); const d = new T.CircleBufferGeometry(BX.WR, n); d.rotateY(s * Math.PI / 2); b.add(d, '#ffffff', M4(s * 1.2, BX.WR, z), 'wheel'); const e = new T.CircleBufferGeometry(BX.WR, n); e.rotateY(-s * Math.PI / 2); b.add(e, '#1b1d1e', M4(s * .92, BX.WR, z)); } b.tag(); }
function busRoof(b) { b.soft(-.98, 3.06, -8.9, .98, 3.36, -1.2, .14, '#dfe3df'); b.soft(-.7, 3.34, -4.4, .7, 3.4, -2.2, .04, '#3a4549'); b.soft(-.7, 3.34, -8.2, .7, 3.4, -5.6, .04, '#ffffff', null, 'vent'); for (const s of [-1, 1]) b.box(s * .95 - .06, 3.0, -.42, s * .95 + .06, 3.07, -.3, '#f4f8f6'); }

const SEATS = []; // 앉는 자리 [x, 좌석 높이, z]
function busInside(b) {
  const F = BX.FL, U = BX.UP, YE = '#c4cbcd', AC = GOLD, I = .32; b.tag(0, 0, 0, I);
  const flat = (x0, z0, x1, z1, y, c, p) => b.face([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], [0, 1, 0], c, p);
  // 바닥: 앞에서 뒷문까지 턱 없이 평평하다
  for (let z = -.12; z > -7.2; z -= 1.18) for (const x of [-1.21, 0]) { const wh = z < -2.2 && z - 1.18 > -3.9; flat(wh && x < 0 ? -.9 : x, Math.max(-7.2, z - 1.18), wh && x === 0 ? .9 : x + 1.21, z, F, '#ffffff', 'floor'); }
  b.box(-.9, .22, -10.9, .9, F - .01, -.12, '#25292b'); for (const [z1, z0] of [[-.5, -2.34], [-3.62, -7.81], [-9.09, -10.75]]) b.box(-1.2, .25, z0, 1.2, F - .01, z1, '#25292b'); for (const [a, e] of DOORS) { b.box(-1.245, F - .03, e, -1.13, F + .006, a, YE); }
  // 뒤쪽 두 단
  b.box(-.9, F, -10.9, .9, U, -7.55, '#6f767a'); for (const [a, e] of [[-7.55, -7.81], [-9.09, -10.8]]) b.box(-1.2, F, e, 1.2, U, a, '#6f767a'); for (const [x0, z0, x1, z1] of [[-.9, -9.2, .9, -7.55], [-1.2, -10.85, 0, -9.09], [0, -10.85, 1.2, -9.09]]) flat(x0, z0, x1, z1, U + .003, '#ffffff', 'floor'); b.box(-.42, F, -7.55, .42, F + .19, -7.22, '#6f767a'); for (const [z, y] of [[-7.24, F + .19], [-7.57, U]]) b.box(-.42, y - .005, z - .05, .42, y + .008, z, YE);
  // 바퀴 덮개
  for (const s of [-1, 1]) { const w = (x0, y0, z0, x1, y1, z1, c) => b.box(Math.min(s * x0, s * x1), y0, z0, Math.max(s * x0, s * x1), y1, z1, c); for (const [z, y] of [[-2.98, F], [-8.45, U]]) { w(.76, y, z - .64, .9, 1.06, z + .64, '#a9aeac'); w(.76, 1.04, z - .64, 1.215, 1.07, z + .64, '#a9aeac'); w(.76, y, z - .66, 1.21, 1.07, z - .62, '#a9aeac'); w(.76, y, z + .62, 1.21, 1.07, z + .66, '#a9aeac'); w(.9, .25, z - .62, .915, 1.04, z + .62, '#101213'); w(.9, 1.02, z - .62, 1.215, 1.038, z + .62, '#101213'); for (const q of [-.615, .6]) w(.9, .25, z + q, 1.215, 1.03, z + q + .015, '#101213'); } }
  // 벽 아래쪽과 천장
  for (const [s, l] of [[1, [[-.6, -2.34], [-3.62, -7.81], [-9.09, -10.8]]], [-1, [[-2.24, -2.34], [-3.62, -5.36], [-6.96, -7.81], [-9.09, -10.8]]]]) for (const [z1, z0] of l) b.box(Math.min(s * 1.17, s * 1.2), F, z0, Math.max(s * 1.17, s * 1.2), 1.0, z1, '#b9bdb9'); b.box(-1.15, .7, -10.86, 1.15, 1.6, -10.8, '#b9bdb9');
  b.face([-.82, 2.72, -.3], [.82, 2.72, -.3], [.82, 2.72, -10.85], [-.82, 2.72, -10.85], [0, -1, 0], '#e9ebe7');
  for (const s of [-1, 1]) { const q = [[s * 1.19, 2.46, -.7], [s * 1.19, 2.46, -10.8], [s * .82, 2.72, -10.8], [s * .82, 2.72, -.7]]; if (s > 0) q.reverse(); b.face(...q, [-s * .57, -.82, 0], '#dfe2de'); const P = (z, y) => [s * (1.185 - (y - 2.46) * 1.42), y, z]; [['map', -2.5, 3.6], [s > 0 ? 'ad1' : 'ad2', -7.3, .95]].forEach(([n, z, w]) => { const zz = s < 0 ? [z, z - w] : [z - w, z], a = P(zz[0], 2.49), c = P(zz[1], 2.49), d = P(zz[1], 2.655), e = P(zz[0], 2.655); b.face(a, c, d, e, [-s * .57, -.82, 0], '#ffffff', n); }); }
  b.glow(1); for (const x of [-.6, .6]) b.box(x - .045, 2.7, -10.4, x + .045, 2.725, -1.5, '#fffdf6'); b.glow(I);
  b.box(-.22, 2.69, -10.6, .22, 2.725, -2.4, '#dfe3e1'); for (let z = -3; z > -10; z -= 1.7) b.box(-.12, 2.685, z - .5, .12, 2.692, z, '#9aa3a5');
  // 의자
  const slab = (w, h, d, r) => { const s = new T.Shape(), a = w / 2; s.moveTo(-a + r, 0); s.lineTo(a - r, 0); s.quadraticCurveTo(a, 0, a, r); s.lineTo(a, h - r); s.quadraticCurveTo(a, h, a - r, h); s.lineTo(-a + r, h); s.quadraticCurveTo(-a, h, -a, h - r); s.lineTo(-a, r); s.quadraticCurveTo(-a, 0, -a + r, 0); return new T.ExtrudeBufferGeometry(s, { depth: d, curveSegments: LOW ? 1 : 3, bevelEnabled: !LOW, bevelSize: .012, bevelThickness: .012, bevelSegments: 1 }); };
  const back = slab(.4, .66, .035, .09), pad = slab(.4, .4, .05, .07); pad.rotateX(Math.PI / 2);
  const seat = (x, y, z, k = 'seat', fold) => { const SH = '#dfe3e1', CL = '#4a5558'; if (fold) { b.box(x + .03, y + .3, z - .2, x + .09, y + .78, z + .2, CL); b.box(x + .02, y + .72, z - .2, x + .03, y + .745, z + .2, MINT); return; }
    b.add(pad, CL, M4(x, y + .45, z - .2)); b.box(x - .17, y + .365, z - .16, x + .17, y + .395, z + .16, SH); const m = M4(x, y + .43, z - .25); m.multiply(new T.Matrix4().makeRotationX(-.13)); b.add(back, SH, m); const q = 'pq'; b.face(...[[-.18, .05, .05], [.18, .05, .05], [.18, .62, .05], [-.18, .62, .05]].map(p => new T.Vector3(...p).applyMatrix4(m).toArray()), [0, .1, 1], '#ffffff', k);
    if (k !== 'seat') { const t = { seatY: GOLD, seatP: '#f3a3bd' }[k]; b.face(...[[.18, .4, -.014], [-.18, .4, -.014], [-.18, .62, -.014], [.18, .62, -.014]].map(p => new T.Vector3(...p).applyMatrix4(m).toArray()), [0, 0, -1], t); }
    b.rod([x + (x > 0 ? -.2 : .2), y + 1.03, z - .33], [x + (x > 0 ? -.2 : .2), y + .82, z - .3], .013, AC, 5); b.box(x - .04, y, z - .08, x + .04, y + .36, z + .02, '#8b9497'); SEATS.push([x, y + .45, z, k]); };
  seat(.98, .6, -2.95); seat(-.98, .6, -2.95); // 바퀴 덮개 위
  seat(-.96, F, -3.95, 'seatY'); seat(-.96, F, -4.75, 'seatP'); seat(.96, F, -6.55, 'seatY'); seat(.96, F, -7.25, 'seatY');
  for (const z of [-8.15, -8.95, -9.75]) for (const x of [.96, .5, -.5, -.96]) seat(x, U, z); for (const x of [-.94, -.47, 0, .47, .94]) seat(x, U, -10.5);
  // 휠체어 자리: 바닥 표시, 등받이, 접이식 의자, 안전띠, 낮은 벨
  flat(.36, -6.12, 1.16, -4.0, F + .006, '#ffffff', 'spot'); b.box(.74, F, -3.93, 1.16, 1.4, -3.87, '#dfe3e1'); b.add(slab(.36, .6, .04, .06), '#4a5558', M4(.94, .76, -3.86)); for (const z of [-4.55, -5.15]) seat(1.04, F, z, 'seat', 1); b.rod([1.13, 1.05, -4.1], [1.13, 1.05, -6.0], .017, YE); b.box(1.12, .84, -4.95, 1.165, .98, -4.81, '#ffffff', null, 'bell'); b.box(1.14, .55, -5.7, 1.17, .95, -5.64, '#1d5fb4');
  { const a = [1.165, 1.12, -5.9], w = .62; b.face(a, [1.165, 1.12, -5.9 + w], [1.165, 1.42, -5.9 + w], [1.165, 1.42, -5.9], [-1, 0, 0], '#ffffff', 'door'); }
  // 봉과 손잡이
  const pole = (x, z, y0 = F, bell = 1) => { b.rod([x, y0, z], [x, 2.7, z], .018, YE, 7); if (bell) { b.box(x - .035, 1.38, z + .012, x + .035, 1.45, z + .04, '#ffffff', null, 'bell'); } };
  pole(-.72, -2.3); pole(.7, -3.75); pole(-.72, -5.3); pole(-.72, -7.0); pole(.62, -6.2); pole(.3, -7.62, U); pole(-.3, -7.62, U); pole(.28, -9.35, U); pole(-.28, -9.35, U);
  b.rod([-.72, 1.02, -5.3], [-1.15, 1.02, -5.3], .016, YE); b.rod([-.72, 1.02, -7.0], [-1.15, 1.02, -7.0], .016, YE); b.rod([-.72, 1.02, -2.3], [-1.15, 1.02, -2.3], .016, YE); b.box(-1.15, .5, -7.02, -.74, .98, -6.99, '#aeb9bd'); b.box(-1.15, .5, -5.32, -.74, .98, -5.29, '#aeb9bd');
  for (const x of [-.5, .42]) { b.rod([x, 2.36, -2.4], [x, 2.36, -10.2], .016, YE, 6); for (let z = -2.4; z > -10.3; z -= 1.95) b.rod([x, 2.36, z], [x, 2.7, z], .012, YE, 5); for (let z = -2.8; z > -10; z -= LOW ? 1.3 : .66) { b.box(x - .011, 2.12, z - .004, x + .011, 2.36, z + .004, '#5a6669'); const r = new T.TorusBufferGeometry(.056, .0095, LOW ? 4 : 5, LOW ? 9 : 16); b.add(r, MINT, M4(x, 2.06, z)); } }
  // 카드 단말기
  for (const [x, z, ry] of [[-.66, -1.02, -.5], [-.66, -5.36, Math.PI], [-.66, -6.94, 0]]) { b.box(-.055, 0, -.05, .055, .2, .02, '#20272b', M4(x, 1.12, z, ry)); const m = M4(x, 1.12, z, ry); b.face(...[[-.05, .01, .025], [.05, .01, .025], [.05, .19, .025], [-.05, .19, .025]].map(p => new T.Vector3(...p).applyMatrix4(m).toArray()), [Math.sin(ry), 0, Math.cos(ry)], '#ffffff', 'reader'); b.rod([x, F, z], [x, 1.12, z], .016, '#6b7377', 6); }
  // 운전석: 칸막이, 요금함, 계기판, 화면
  b.box(.2, F, -2.12, 1.18, 1.25, -2.08, '#7f888c'); b.box(.2, 1.25, -2.11, 1.18, 1.3, -2.07, '#3a4145'); b.box(.2, F, -2.1, .235, 1.12, -1.22, '#7f888c');
  b.glow(1); b.face([.95, 2.36, -2.16], [.15, 2.36, -2.16], [.15, 2.64, -2.16], [.95, 2.64, -2.16], [0, 0, -1], '#ffffff', 'screen'); b.glow(I); b.box(.13, 2.34, -2.15, .97, 2.66, -2.1, '#15191b');
  b.box(-.42, F, -1.12, -.08, 1.12, -.82, '#59636a'); b.box(-.4, 1.12, -1.1, -.1, 1.17, -.84, '#c8ced1'); b.box(-.3, 1.17, -1.04, -.2, 1.2, -.9, '#1c2124');
  b.glow(.12); { const D = '#1d2225'; b.box(-1.12, F, -.62, 1.16, .92, -.2, D); b.soft(-1.1, .9, -.6, 1.12, 1.0, -.2, .04, D); b.soft(.24, .92, -.72, 1.06, 1.14, -.4, .05, '#23292c'); b.glow(.9); b.face([.88, .99, -.724], [.38, .99, -.724], [.38, 1.125, -.724], [.88, 1.125, -.724].map(v => v), [0, .3, -1], '#ffffff', 'dash'); }
  b.tag(4, 0, 0, .12); { const w = new T.TorusBufferGeometry(.235, .017, 6, 26), m = M4(.63, 1.2, -.9); m.multiply(new T.Matrix4().makeRotationX(-1.12)); b.add(w, '#15181a', m); for (const a of [.2, 2.94, 4.71]) { const q = m.clone().multiply(new T.Matrix4().makeRotationZ(a)); b.box(0, -.02, -.012, .23, .02, .012, '#262c2f', q); } b.add(new T.CylinderBufferGeometry(.055, .06, .05, 12), '#262c2f', m.clone().multiply(new T.Matrix4().makeRotationX(Math.PI / 2))); b.tag(0, 0, 0, .12); b.rod([.63, .7, -.55], [.63, 1.15, -.82], .035, '#1d2225'); }
  b.soft(.4, .62, -1.78, .86, .78, -1.32, .04, '#30373b'); { const m = M4(.63, .76, -1.76); m.multiply(new T.Matrix4().makeRotationX(-.12)); b.soft(-.22, 0, -.1, .22, .78, 0, .04, '#30373b', m); } b.box(.52, F, -1.7, .74, .62, -1.4, '#4a5256'); b.box(1.0, .9, -1.6, 1.16, 1.0, -.9, '#262c2f'); for (let i = 0; i < 5; i++) b.box(1.05, 1.0, -1.5 + i * .11, 1.1, 1.012, -1.44 + i * .11, ['#d8232a', '#e8b321', '#4fb06a', '#dfe4e6', '#dfe4e6'][i]);
  b.box(-1.05, 2.42, -.5, 1.05, 2.5, -.36, '#23292c'); b.tag();
}
function busBits(b) {
  // 와이퍼, 거울, 앞·뒤 등
  const zf = (y, x) => -.07 * (x / .88) ** 2 - Math.max(0, y - 1) * .1 - .02;
  for (const s of [-1, 1]) { b.rod([s * .12, .98, zf(.98, .12) + .05], [s * .55, 1.1, zf(1.1, .55) + .055], .008, '#0c0e0f', 4); b.rod([s * .1, 1.075, zf(1.075, .1) + .05], [s * .98, 1.13, zf(1.13, .98) + .05], .008, '#0c0e0f', 4); }
  for (const s of [-1, 1]) { b.rod([s * 1.1, 2.62, -.28], [s * 1.42, 2.6, .06], .018, '#15181a', 6); b.rod([s * 1.42, 2.6, .06], [s * 1.44, 2.3, .1], .018, '#15181a', 6); b.soft(s * 1.44 - .11, 1.9, .02, s * 1.44 + .11, 2.32, .14, .035, '#15181a'); b.box(s * 1.44 - .09, 1.94, .008, s * 1.44 + .09, 2.27, .02, '#8fa3ad'); }
  b.glow(2); for (const s of [-1, 1]) { b.box(s * .9 - .07, .62, -.1, s * .9 + .07, .74, -.045, '#fffbea'); b.box(s * 1.0 - .055, .98, -11.02, s * 1.0 + .055, 1.28, -10.98, '#d8231c'); } b.tag();
  // 문: 두 짝이 옆으로 비켜 열린다
  for (const [a, e] of DOORS) { const w = (a - e) / 2; for (const h of [0, 1]) { const z1 = a - h * w - .006, z0 = z1 - w + .012; b.tag(1, (h ? -1 : 1) * w * .9); const x = -1.235, D = '#14181a'; b.box(x, .3, z0, x + .045, .44, z1, D); b.box(x, 2.34, z0, x + .045, 2.45, z1, D); b.box(x, .3, z0, x + .045, 2.45, z0 + .055, D); b.box(x, .3, z1 - .055, x + .045, 2.45, z1, D); b.rod([x + .09, .85, h ? z1 - .1 : z0 + .1], [x + .09, 1.55, h ? z1 - .1 : z0 + .1], .014, '#f2b51d', 5); if (e < -4) b.face([x - .003, 1.0, z0 + .07], [x - .003, 1.0, z1 - .07], [x - .003, 1.3, z1 - .07], [x - .003, 1.3, z0 + .07], [-1, 0, 0], '#ffffff', 'door'); } }
  // 휠체어 경사판
  b.tag(3, -1.2, .335); b.box(-1.82, .318, -6.62, -1.2, .338, -5.68, '#8d9395'); b.face([-1.82, .341, -5.68], [-1.2, .341, -5.68], [-1.2, .341, -6.62], [-1.82, .341, -6.62], [0, 1, 0], '#ffffff', 'ramp'); b.tag();
}
function busGlass() {
  const b = new BusBatch(), C = '#8fa9b0'; b.tag();
  for (const r of [0, 1]) for (let i = 0; i < BusRim.length - 1; i++) { const a = BusRim[i], c = BusRim[i + 1]; if (r && DOORS.some(d => a.z <= d[0] + .01 && c.z >= d[1] - .01 && a.x === 1.25)) continue; const P = (o, l) => { const p = busPos({ ...o, x: o.x - o.nx * .025, z: o.z - o.nz * .025 }, l); return r ? [-p[0], p[1], p[2]] : p; }, lo = [.9, 0], hi = [2.5, .035], q = [P(a, lo), P(c, lo), P(c, hi), P(a, hi)], n = [(r ? -1 : 1) * (a.nx + c.nx) / 2, .02, (a.nz + c.nz) / 2]; b.face(...(r ? [q[1], q[0], q[3], q[2]] : q), n, a.nz > .3 ? '#a9bcc0' : C); }
  for (const [a, e] of DOORS) { const w = (a - e) / 2; for (const h of [0, 1]) { const z1 = a - h * w - .05, z0 = z1 - w + .1; b.tag(1, (h ? -1 : 1) * w * .9); b.face([-1.215, .44, z0], [-1.215, .44, z1], [-1.215, 2.34, z1], [-1.215, 2.34, z0], [-1, 0, 0], C); } }
  return b.geometry();
}
/* 휠체어 */
function chairGeo() {
  const b = new BusBatch(), S = '#2a3034', M = '#b9bfc2'; b.tag(0, 0, 0, .15);
  for (const s of [-1, 1]) { const t = new T.TorusBufferGeometry(.285, .02, 6, 20); t.rotateY(Math.PI / 2); b.add(t, '#1b1d1e', M4(s * .29, .305, -.08)); const h = new T.TorusBufferGeometry(.25, .009, 4, 18); h.rotateY(Math.PI / 2); b.add(h, M, M4(s * .325, .305, -.08)); for (let i = 0; i < 6; i++) { const a = i * Math.PI / 6; b.rod([s * .29, .305 + Math.cos(a) * .28, -.08 + Math.sin(a) * .28], [s * .29, .305 - Math.cos(a) * .28, -.08 - Math.sin(a) * .28], .004, M, 3); } const f = new T.TorusBufferGeometry(.07, .022, 5, 10); f.rotateY(Math.PI / 2); b.add(f, '#1b1d1e', M4(s * .22, .09, .34)); b.rod([s * .24, .1, .33], [s * .24, .5, .28], .013, M); b.rod([s * .24, .47, -.26], [s * .24, .47, .3], .013, M); b.rod([s * .24, .3, -.26], [s * .24, .95, -.32], .013, M); b.rod([s * .24, .95, -.32], [s * .24, .95, -.44], .017, S); b.box(s * .24 - .025, .69, -.2, s * .24 + .025, .72, .14, S); b.rod([s * .2, .46, .3], [s * .17, .14, .46], .011, M); b.box(s * .1 - .08, .12, .42, s * .1 + .08, .14, .58, S); }
  b.box(-.23, .46, -.24, .23, .5, .26, '#1b62b8'); b.box(-.23, .5, -.31, .23, .92, -.28, '#1b62b8'); return b.geometry();
}

/* ---------- 버스 무리 ---------- */
const RAMP = { x: -2.95, z: -6.15 }; // 휠체어 이용 승객이 경사판을 기다리는 자리 (버스 안쪽 좌표)
const Bus = {
  list: [], riders: [], skip: null, near: { value: .8 }, lamp: { value: .2 },
  // 재질은 그림보다 먼저 만든다 (city.js 의 citySkins 와 같은 까닭)
  skins() {
    if (this.s) return this.s; const map = SOON, P = Pose.glsl + `attribute vec4 bx;
void busv(inout vec3 p,inout vec3 n){vec4 a=pose(0.),s=pose(1.);
if(bx.x>3.5){float c=cos(1.12),k=sin(1.12),a2=pose(2.).x,d=cos(a2),e=sin(a2);vec3 h=vec3(.63,1.2,-.9);p-=h;p=vec3(p.x,c*p.y-k*p.z,k*p.y+c*p.z);p.xy=vec2(d*p.x-e*p.y,e*p.x+d*p.y);p=vec3(p.x,c*p.y+k*p.z,c*p.z-k*p.y)+h;n=vec3(n.x,c*n.y-k*n.z,k*n.y+c*n.z);n.xy=vec2(d*n.x-e*n.y,e*n.x+d*n.y);n=vec3(n.x,c*n.y+k*n.z,c*n.z-k*n.y);}
else if(bx.x>2.5){float t=(1.-s.z)*3.1,c=cos(t),k=sin(t);p.xy=vec2(c*(p.x-bx.y)+k*(p.y-bx.z),c*(p.y-bx.z)-k*(p.x-bx.y))+bx.yz;p.y+=step(.02,s.z)*0.-(1.-step(.02,s.z))*.012;n.xy=vec2(c*n.x+k*n.y,c*n.y-k*n.x);}
else if(bx.x>1.5){float c=cos(s.w),k=sin(s.w);vec2 q=p.yz-vec2(${BX.WR.toFixed(3)},bx.y);p.yz=vec2(c*q.x-k*q.y,k*q.x+c*q.y)+vec2(${BX.WR.toFixed(3)},bx.y);n.yz=vec2(c*n.y-k*n.z,k*n.y+c*n.z);}
else if(bx.x>.5){p.z+=bx.y*s.x;p.x-=.075*min(1.,s.x*5.);}
if(bx.x<1.5||bx.x>2.5)p.y-=s.y*(1.25-p.x)*${BX.KN.toFixed(3)};
p=turnY(p,a.w)+a.xyz;n=turnY(n,a.w);}
`;
    const fix = (m, k) => { m.onBeforeCompile = s => {
      s.uniforms.tPose = { value: Pose.tex }; s.uniforms.uIn = this.near; s.uniforms.uLamp = this.lamp;
      if (k === 'd') { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + P).replace('#include <begin_vertex>', 'vec3 transformed=position,bn=vec3(0.,1.,0.);busv(transformed,bn);'); return; }
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vEm;\n' + P).replace('#include <beginnormal_vertex>', 'vec3 objectNormal=normal,bp=position;busv(bp,objectNormal);vEm=bx.w;').replace('#include <begin_vertex>', 'vec3 transformed=bp;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vEm;uniform float uIn;uniform float uLamp;');
      if (k !== 'g') s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', k === 'f' ? '#include <map_fragment>\nfloat fw=step(diffuseColor.a,.5);diffuseColor=vec4(mix(diffuseColor.rgb,vec3(.018,.026,.03),fw),1.);' : `#include <map_fragment>\nbool lin=!gl_FrontFacing&&vUv.y>.5274;if(lin){float lt=3.33-mod((1.-vUv.y)*2048.,484.)/${BusArt.K.toFixed(3)};diffuseColor.rgb=lt>1.&&lt<2.86?vec3(.016):vec3(.5,.51,.48);}`)
        .replace('#include <emissivemap_fragment>', `totalEmissiveRadiance+=diffuseColor.rgb*(${k === 'f' ? '' : 'lin?uIn*.2:'}vEm>1.5?uLamp*2.2:vEm>.99?1.:vEm*uIn);${k === 'f' ? 'totalEmissiveRadiance+=fw*vec3(1.,.86,.62)*max(0.,uLamp-.3)*.13;' : ''}`);
    }; m.customProgramCacheKey = () => 'bus' + k; return m; };
    const paint = o => LOW ? new T.MeshLambertMaterial({ vertexColors: true, map, ...o }) : new T.MeshStandardMaterial({ vertexColors: true, map, roughness: .36, metalness: .05, envMapIntensity: .8, ...o });
    const full = fix(paint({ alphaTest: .5, side: T.DoubleSide }), 'n'), lite = fix(paint({}), 'f'), glass = fix(LOW ? new T.MeshPhongMaterial({ vertexColors: true, transparent: true, opacity: .3, shininess: 100, specular: 0xaabbcc, depthWrite: false }) : new T.MeshStandardMaterial({ vertexColors: true, transparent: true, opacity: .34, roughness: .04, metalness: .6, envMapIntensity: 1.1, depthWrite: false }), 'g');
    const dep = fix(new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, map, alphaTest: .5, side: T.DoubleSide }), 'd'), dep2 = fix(new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking }), 'd');
    const s = this.s = { full, lite, glass, dep, dep2 }; ghost(full, { cast: 1, dep }); ghost(lite, { cast: 1, dep: dep2 }); ghost(glass, {}); return s;
  },
  init(scene) {
    const { full, lite, glass, dep, dep2 } = this.skins(); full.map = lite.map = dep.map = BusArt.build();
    const a = new BusBatch(); busSkin(a); a.tag(); busRoof(a); busWheels(a, 22); busInside(a); busBits(a); const f = new BusBatch(); busSkin(f); f.tag(); busRoof(f); busWheels(f, 9);
    this.tris = [a.p.length / 9 | 0, f.p.length / 9 | 0]; this.m = [swarm(weld(a.geometry()), full, dep, 14), swarm(weld(f.geometry()), lite, dep2, 14), swarm(weld(busGlass()), glass, dep2, 14)]; this.m[0].receiveShadow = this.m[1].receiveShadow = true; this.m[2].castShadow = false; this.m[2].renderOrder = 6; this.m[0].renderOrder = FRONT.bus; this.m[1].renderOrder = FRONT.near;
    this.chair = swarm(weld(chairGeo()), full, dep2, 2); this.m.push(this.chair); scene.add(...this.m); this.chairId = Pose.slot();
  },
  // 버스 안에서는 버스가 화면을 거의 다 채운다. 내 눈에서 가까운 면부터 칠하면 뒤에 가려질 면을 덜 칠한다. 밖에서 볼 때는 겉면이 먼저인 처음 차례로 되돌린다
  order(e) {
    if (e === this.eye) return; this.eye = e; const g = this.m[0].geometry, I = g.index, P = g.attributes.position.array, n = I.count / 3; if (!this.ix) { this.ix = I.array.slice(); I.setUsage(T.DynamicDrawUsage); } const X = this.ix;
    if (!e) I.array.set(X); else { const D = new Float32Array(n), O = new Uint16Array(n); for (let i = 0; i < n; i++) { let x = 0, y = 0, z = 0; for (let q = i * 3; q < i * 3 + 3; q++) { const v = X[q] * 3; x += P[v]; y += P[v + 1]; z += P[v + 2]; } D[i] = (x / 3 - e[0]) ** 2 + (y / 3 - e[1]) ** 2 + (z / 3 - e[2]) ** 2; O[i] = i; } O.sort((a, b) => D[a] - D[b] || a - b); for (let i = 0; i < n; i++) for (let q = 0; q < 3; q++) I.array[i * 3 + q] = X[O[i] * 3 + q]; } I.needsUpdate = true;
  },
  make() { const g = new T.Group(), o = { g, id: Pose.slot(), door: 0, ramp: 0, low: 0, roll: 0, steer: 0, px: 0, pz: 0, seen: false }; g.userData = { bus: o, setDoor: v => { o.door = v; } }; this.list.push(o); return g; },
  time(k) { this.near.value = { day: .9, dusk: 1.05, night: 1.5 }[k]; this.lamp.value = { day: .22, dusk: .6, night: 1.25 }[k]; },
  wait: null, // 휠체어 이용 승객: {bus?, x, z, ry, t, d}. x, z 는 지금 있는 자리
  swap: 0, // 운전기사가 나타나거나 사라졌다. 같은 화면에서 바로 바꿔야 운전석에서 기사 뒷머리가 번쩍이지 않는다
  await(x, z, ry) { this.wait = { x, z, ry, t: 0, d: 0 }; },
  // 버스가 조금 빗나가 서면 먼저 뒷문 앞으로 온다. 그동안은 t 가 0 보다 작다
  board(g) { const w = this.wait; if (!w || w.bus) return; const a = g.rotation.y, X = w.x - g.position.x, Z = w.z - g.position.z; w.from = [Math.cos(a) * X - Math.sin(a) * Z, Math.sin(a) * X + Math.cos(a) * Z]; const d = Math.hypot(w.from[0] - RAMP.x, w.from[1] - RAMP.z); w.d = d > .3 && this.riders.some(q => q.chair) ? Math.min(5, .9 + d / 1.2) : 0; w.t = -w.d; w.bus = g.userData.bus; },
  // 휠체어가 지나는 길: 승강장 → 경사판 → 휠체어 자리. 버스 안쪽 좌표 [x, 바닥 높이, z, 방향]
  path(t, low = 1) {
    const e = t => t < 0 ? 0 : t > 1 ? 1 : t * t * (3 - 2 * t), a = e((t - .9) / 2), b = e((t - 2.6) / 1.7), x = RAMP.x + 2.72 * a + .93 * b, k = clamp((x + 1.82) / .62, 0, 1);
    return [x, .3 + k * (.04 - low * (1.25 - Math.max(-1.2, x)) * BX.KN), RAMP.z + 1.15 * b, Math.PI / 2 * (1 - b)];
  },
  draw(dt) {
    const C = cam.position, high = Eye.high, near = [], far = [], gl = [], R0 = LOW ? 34 : 62; let best = null, bd = LOW ? 26 : 46;
    for (const o of this.list) {
      const g = o.g, p = g.position; if (!g.visible) continue; const dx = p.x - C.x, dz = p.z - C.z, d0 = Math.sqrt(dx * dx + dz * dz), d = high ? Math.max(d0, C.y * .8) : d0; if (d > 640 || Eye.out(dx, dz, 26)) continue;
      const mv = Math.sqrt((p.x - o.px) ** 2 + (p.z - o.pz) ** 2); if (mv < 3) o.roll = (o.roll + mv / BX.WR) % 6.2832; o.px = p.x; o.pz = p.z; o.low += ((o.door > .05 ? 1 : 0) - o.low) * Math.min(1, dt * 3);
      Pose.set(o.id, 0, p.x, 0, p.z, g.rotation.y); Pose.set(o.id, 1, o.door, o.low, o.ramp, o.roll); Pose.set(o.id, 2, o.steer, 0, 0, 0); if (d < R0) { g === this.skip ? near.unshift(o.id) : near.push(o.id); if (g !== this.skip) gl.push(o.id); } else far.push(o.id); if (d < bd) { bd = d; best = o; }
    }
    if (this.skip && this.skip.visible) best = this.skip.userData.bus;
    this.order(this.skip && this.skip.visible ? EYE[G.mode === 'ride' ? 'ride' : 'bus'] : null); this.m[0].userData.fill(near); this.m[1].userData.fill(far); this.m[2].userData.fill(gl);
    // 승객: 가장 가까운 버스에만 태운다
    const at = (o, s, x, y, z, ry, fr) => { const a = o.g.rotation.y, c = Math.cos(a), n = Math.sin(a), q = o.g.position; s.x = q.x + c * x + n * z; s.z = q.z + c * z - n * x; Pose.set(s.id, 0, s.x, y - o.low * (1.25 - x) * BX.KN, s.z, a + ry); Pose.set(s.id, 1, s.base + fr, s.base + fr, 0, s.h); };
    if (best !== this.host) { this.host = best; People.dirty = true; }
    for (const s of this.riders) { if (s.chair) continue; const hide = !best || (s.drive && G.mode === 'drive' && best.g === myBus && !G.run.chase && !G.run.open) || (s.seat[2] < -8 && LOW); if (s.gone !== hide) { s.gone = hide; People.dirty = true; if (s.drive) this.swap = 1; } if (!hide) at(best, s, s.seat[0], s.seat[1], s.seat[2] - .04, 0, s.drive ? People.DR : People.SI); }
    const w = this.wait, s = this.riders.find(q => q.chair); if (!s) return; let on = 0;
    if (w) {
      const e = t => t < 0 ? 0 : t > 1 ? 1 : t * t * (3 - 2 * t); let vis = true;
      if (w.bus) { const o = w.bus; if (o.door > .9 || w.t > 0) w.t += dt; const t = w.t; o.ramp = e(t / .9) - e((t - 4.3) / .9); let [x, y, z, r] = this.path(t, o.low); if (t < 0) { const u = 1 + t / w.d, k = e(u), [X, Z] = w.from, h = Math.atan2(x - X, z - Z) - r, m = e(Math.min(u, 1 - u) * 4); x = X + (x - X) * k; z = Z + (z - Z) * k; r += Math.atan2(Math.sin(h), Math.cos(h)) * m; } w.at = z; vis = o.g.visible; if (vis) { const q = o.g.position, g = o.g.rotation.y, c = Math.cos(g), n = Math.sin(g); w.x = s.x = q.x + c * x + n * z; w.z = s.z = q.z + c * z - n * x; Pose.set(s.id, 0, s.x, y + .5, s.z, g + r); Pose.set(s.id, 1, s.base + People.SI, s.base + People.SI, 0, s.h); Pose.set(this.chairId, 0, s.x, y, s.z, g + r); on = 1; } }
      else { s.x = w.x; s.z = w.z; on = 1; Pose.set(s.id, 0, w.x, .8, w.z, w.ry); Pose.set(s.id, 1, s.base + People.SI, s.base + People.SI, 0, s.h); Pose.set(this.chairId, 0, w.x, .3, w.z, w.ry); }
      if (on && Math.hypot(s.x - C.x, s.z - C.z) > (LOW ? 40 : 90)) on = 0; if (on) Pose.set(this.chairId, 1, 0, 0, 0, 0);
    }
    if (s.gone !== !on) { s.gone = !on; People.dirty = true; } this.chair.userData.fill(on ? [this.chairId] : []);
  },
};
const makeBus = () => Bus.make();
