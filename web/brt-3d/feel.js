/* 타는 느낌: 몸이 쏠리는 카메라, 핸들, 엔진·문·신호 소리, 진동.
   소리는 파일을 받지 않고 코드로 만든다. 계산은 아주 조금이라 화면을 그리는 데 걸리적거리지 않는다 */
'use strict';
/* ---------- 쏠림 ---------- */
const Feel = {
  v: 0, a: 0, h: 0, yr: 0, on: null, pitch: 0, pv: 0, roll: 0, rv: 0, way: 0, wheel: 0,
  // 용수철: 급히 서면 앞으로 숙였다가 제자리로 한 번 되돌아온다
  spring(x, v, to, dt) { const W = 8.5; v += (W * W * (to - x) - 2 * .45 * W * v) * dt; return [x + v * dt, v]; },
  rest() { this.a = this.yr = this.pitch = this.pv = this.roll = this.rv = this.wheel = 0; },
  step(dt) {
    const r = G.run, o = r && (G.mode === 'drive' ? r.kind === 'bus' ? myBus : myCar : G.mode === 'ride' && r.bus ? r.bus.g : null); if (o !== this.on) { this.rest(); this.on = o; this.v = o ? (G.mode === 'drive' ? r : r.bus).v || 0 : 0; this.h = o ? o.rotation.y : 0; } if (!o || !(dt > 0)) return;
    const v = (G.mode === 'drive' ? r : r.bus).v || 0, turn = o.rotation.y - this.h, y = Math.atan2(Math.sin(turn), Math.cos(turn)) / dt, a = (v - this.v) / dt; this.v = v; this.h = o.rotation.y; this.way += v * dt;
    if (Math.abs(a) < 30) this.a += (clamp(a, -7, 4) - this.a) * (1 - Math.exp(-dt * 14)); this.yr += ((Math.abs(y) < 1.5 ? y : 0) - this.yr) * (1 - Math.exp(-dt * 8)); // 장면을 건너뛰어 빠르기가 확 바뀐 때는 넘어간다
    [this.pitch, this.pv] = this.spring(this.pitch, this.pv, this.a * .0078, dt); [this.roll, this.rv] = this.spring(this.roll, this.rv, clamp(-v * this.yr, -3, 3) * .011, dt);
    const lane = r.kind === 'car' && r.dir < 0 && !r.uturn ? -(r.vx || 0) * .5 : 0; this.wheel += (clamp(this.yr / Math.max(v, 2) * 32 + lane, -4, 4) - this.wheel) * (1 - Math.exp(-dt * 7));
    if (o === myBus) o.userData.bus.steer = this.wheel; else if (o === myCar) { myCar.userData.wheel.rotation.z = -this.wheel; const k = calm || !r.chase ? 0 : 1; myCar.rotation.x = -this.pitch * .4 * k; myCar.rotation.z = -this.roll * 1.3 * k; }
  },
  // 차 안에서 보는 눈. 어느 쪽을 보든 차가 쏠리는 방향 그대로 기운다. 움직임을 줄이도록 설정한 기기에서는 끈다
  eye(o, e, yaw, pitch, fov, near) {
    const k = calm ? 0 : 1, s = Math.sin(look.yaw), c = Math.cos(look.yaw), P = this.pitch * k, Q = this.roll * k, q = Math.min(1, this.v / 13.6), w = this.way, p = local(o, e[0], e[1] + k * q * .0035 * (Math.sin(w * 1.9) + Math.sin(w * 3.1 + 1)), e[2] - P * 1.5);
    setCam(p.x, p.y, p.z, yaw + look.yaw, pitch + look.pitch + P * c - Q * s, fov + k * 3.5 * q * q, near, P * s + Q * c); return p;
  },
};

/* ---------- 소리와 진동 ---------- */
const Sound = {
  on: true, c: null, n: null, t: 0, was: {}, idle: 0,
  init() { try { this.on = localStorage.getItem('brt-sound') !== 'off'; } catch (e) { } this.label(); $('b-snd').onclick = () => { this.on = !this.on; try { localStorage.setItem('brt-sound', this.on ? 'on' : 'off'); } catch (e) { } this.label(); if (this.on) { this.wake(); this.ding(880); this.buzz(12); } else if (this.c) this.c.suspend(); }; for (const k of ['pointerup', 'keydown', 'click']) addEventListener(k, () => this.wake()); document.addEventListener('visibilitychange', () => { if (this.c && document.hidden) this.c.suspend(); else this.wake(); }); },
  label() { const b = $('b-snd'); b.classList.toggle('off', !this.on); b.setAttribute('aria-pressed', this.on); b.title = this.on ? '소리와 진동 끄기' : '소리와 진동 켜기'; },
  // 브라우저는 사람이 누른 뒤에만 소리를 내게 해 준다
  wake() { const A = window.AudioContext || window.webkitAudioContext; if (!this.on || !A || document.hidden || G.mode === 'menu' || G.mode === 'fly') return; try { if (!this.c) this.make(new A()); if (this.c.state !== 'running') this.c.resume(); this.idle = 0; } catch (e) { this.on = false; } },
  make(c) {
    this.c = c; const out = c.createGain(), lim = c.createDynamicsCompressor(); out.gain.value = .55; out.connect(lim); lim.connect(c.destination);
    const b = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = b.getChannelData(0); let l = 0; for (let i = 0; i < d.length; i++) { l = l * .6 + (Math.random() * 2 - 1) * .4; d[i] = l * 1.6; }
    const gain = (to, v = 0) => { const g = c.createGain(); g.gain.value = v; g.connect(to); return g; }, filt = (type, f, to, q = .7) => { const x = c.createBiquadFilter(); x.type = type; x.frequency.value = f; x.Q.value = q; x.connect(to); return x; }, osc = (type, to) => { const o = c.createOscillator(); o.type = type; o.connect(to); o.start(); return o; }, hum = to => { const s = c.createBufferSource(); s.buffer = b; s.loop = true; s.connect(to); s.start(); return s; };
    const n = this.n = { out, noise: b, eng: gain(out), road: gain(out), city: gain(out) }; n.low = filt('lowpass', 260, n.eng); n.o1 = osc('sawtooth', n.low); n.o2 = osc('triangle', gain(n.eng, .16)); n.tyre = filt('bandpass', 420, n.road, .5); hum(n.tyre); hum(filt('lowpass', 320, n.city));
  },
  tone(f, at = 0, len = .35, vol = .12, type = 'sine') { if (!this.live()) return; const c = this.c, t = c.currentTime + at, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .012); g.gain.exponentialRampToValueAtTime(.0001, t + len); o.connect(g); g.connect(this.n.out); o.start(t); o.stop(t + len + .02); },
  hiss(len = .5, vol = .12, f = 2600, at = 0) { if (!this.live()) return; const c = this.c, t = c.currentTime + at, s = c.createBufferSource(), g = c.createGain(), x = c.createBiquadFilter(); s.buffer = this.n.noise; x.type = 'bandpass'; x.frequency.value = f; x.Q.value = .6; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + len); s.connect(x); x.connect(g); g.connect(this.n.out); s.start(t, Math.random()); s.stop(t + len + .02); },
  live() { return this.on && this.c && this.c.state === 'running'; },
  buzz(p) { if (this.on && navigator.vibrate) try { navigator.vibrate(p); } catch (e) { } },
  ding(f = 1046) { this.tone(f, 0, .5, .1); this.tone(f * 1.5, .09, .6, .07); },
  // 장면마다 나는 소리
  next() { this.ding(784); this.buzz(15); }, done() { [523, 659, 784, 1046].forEach((f, i) => this.tone(f, i * .12, .6, .11, 'triangle')); this.buzz([20, 60, 20, 60, 40]); }, bad() { this.tone(196, 0, .28, .13, 'square'); this.tone(165, .16, .36, .13, 'square'); this.buzz([60, 50, 60]); },
  door(open) { this.hiss(.55, .16, 2400); this.hiss(.25, .1, 900, .45); if (open) { this.tone(988, .1, .5, .09); this.tone(784, .34, .7, .09); } },
  step(dt) {
    if (!this.on) return; const c = this.c, w = this.was, r = G.run, play = G.mode === 'drive' || G.mode === 'walk' || G.mode === 'ride';
    if (!play) { if (c && c.state === 'running') { if (!this.idle) for (const k of ['eng', 'road', 'city']) this.n[k].gain.setTargetAtTime(0, c.currentTime, .15); if ((this.idle += dt) > 1.5) c.suspend(); } w.door = undefined; return; }
    // 내가 탄 차, 걸을 때는 가까이 지나가는 버스
    let v = Feel.v, a = Feel.a, near = 1, bus = G.mode === 'ride' || r && r.kind === 'bus', door = G.mode === 'drive' ? r.door || 0 : r && r.bus ? r.bus.door : 0;
    if (G.mode === 'walk') { near = v = a = 0; door = w.door || 0; bus = true; for (const b of Traffic.buses) { const dx = b.x - me.x, dz = b.z - me.z, d = dx * dx + dz * dz; if (d < 900) { const k = (1 - Math.sqrt(d) / 30) ** 2; if (k > near) { near = k; v = b.v; door = b.door; } } } }
    // 멈추는 순간, 문, 신호가 바뀌는 순간, 발걸음
    if (G.mode !== 'walk' && v < .05 && w.v > .05 && !G.pause) { if (bus) this.hiss(.4, .13, 3200); this.buzz(18); } w.v = v;
    if (w.door !== undefined && near > .05) { if (door > .05 && w.door <= .05) this.door(1); else if (door < .95 && w.door >= .95) this.door(0); } w.door = door;
    if (G.mode === 'walk' && me.moving) { const k = me.foot > Math.PI ? 1 : 0; if (k !== w.foot) this.hiss(.09, .05 + .02 * k, 700 + 200 * k); w.foot = k; }
    if (G.mode === 'drive' && !G.pause) {
      const q = r.kind === 'bus' ? r.stops.find(x => x[0] > r.s - .5 && x[0] - r.s < 60) : r.i === 2 && !r.uturn ? [0, 'N', 'nsL'] : null, k = q && Signal.get(q[1], q[2]).c; if (k === 'g' && w.sig && w.sig !== 'g') { this.ding(1175); this.buzz(25); } w.sig = k;
      const side = r.kind === 'bus' ? r.s > r.sN - 45 && r.s < r.sN + 34 : r.uturn || Math.abs([BUSX, POCKET, ...LANES][r.lane] - r.x) > .3; w.blink = side ? (w.blink || 0) + dt : 0; const b = side ? Math.floor(w.blink / .38) + 1 : 0; if (b && b !== w.tick) this.hiss(.03, .09, b % 2 ? 3000 : 2200); w.tick = b; // 깜빡이
    } else w.sig = w.tick = 0;
    if (!this.live() || (this.t -= dt) > 0) return; this.t = .05; const n = this.n, T = c.currentTime, set = (p, x) => p.setTargetAtTime(x, T, .07), q = Math.min(1, v / 13.6), push = clamp(a, 0, 3) / 3, hush = G.pause && !(r && r.out) ? .3 : 1; this.idle = 0;
    set(n.o1.frequency, (bus ? 34 : 42) + q * (bus ? 62 : 96) + push * 14); set(n.o2.frequency, 130 + q * 620); set(n.low.frequency, 170 + q * 320 + push * 260); set(n.eng.gain, near * hush * (.085 + .07 * push + .05 * q)); set(n.road.gain, near * hush * q * q * .16); set(n.tyre.frequency, 260 + q * 520); set(n.city.gain, .05 * hush);
  },
};
