// 손: 자판, 화면 누르기, 게임패드. 그리고 기록을 되살리는 다시보기
(function (root) {
  'use strict';
  const CC = root.CC, clamp = CC.clamp;
  const KEY = { ArrowUp: 'gas', KeyW: 'gas', ArrowDown: 'brake', KeyS: 'brake', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', Space: 'hand' };
  CC.Input = class {
    constructor(doc, on) { this.k = { left: 0, right: 0, gas: 0, brake: 0, hand: 0 }; this.touch = { steer: null, gas: 0, brake: 0, hand: 0 }; this.hands = new CC.Hands(); this.live = false; this.kind = 'key'; const w = root;
      w.addEventListener('keydown', e => { const n = KEY[e.code], t = e.target && e.target.tagName; if (t === 'INPUT' || t === 'TEXTAREA' || t === 'SELECT') return; if (n && this.live) { e.preventDefault(); this.k[n] = 1; this.kind = 'key'; return; } if (!e.repeat && on(e.code)) e.preventDefault(); }); w.addEventListener('keyup', e => { const n = KEY[e.code]; if (n) this.k[n] = 0; }); w.addEventListener('blur', () => this.clear()); }
    clear() { for (const o of [this.k, this.touch]) for (const n in o) o[n] = n === 'steer' ? null : 0; this.hands.steer = this.hands.gas = this.hands.brake = 0; }
    pads(steer, knob, gas, brake, hand) { // 왼손은 옆으로 끌어 핸들, 오른손은 페달
      let id = null, x0 = 0; const T = this.touch, move = e => { if (e.pointerId !== id) return; const w = 74; T.steer = clamp((e.clientX - x0) / w, -1, 1); knob.style.transform = `translateX(${T.steer * w}px)`; }, up = e => { if (e.pointerId !== id) return; id = null; T.steer = 0; knob.style.transform = ''; }; steer.addEventListener('pointerdown', e => { if (id !== null) return; e.preventDefault(); id = e.pointerId; x0 = e.clientX; this.kind = 'touch'; T.steer = 0; try { steer.setPointerCapture(id); } catch (_) { } }); steer.addEventListener('pointermove', move); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) steer.addEventListener(n, up);
      for (const [el, n] of [[gas, 'gas'], [brake, 'brake'], [hand, 'hand']]) { el.addEventListener('pointerdown', e => { e.preventDefault(); this.kind = 'touch'; T[n] = 1; el.classList.add('on'); try { el.setPointerCapture(e.pointerId); } catch (_) { } }); for (const u of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(u, () => { T[n] = 0; el.classList.remove('on'); }); el.addEventListener('contextmenu', e => e.preventDefault()); }
    }
    read(car, dt) {
      const o = car.in, v = car.speed, H = this.hands, T = this.touch, gp = this.pad(); if (gp) { this.kind = 'pad'; o.steer = gp.steer; o.gas = gp.gas; o.brake = gp.brake; o.hand = gp.hand; return; }
      const k = { left: this.k.left, right: this.k.right, gas: this.k.gas || T.gas, brake: this.k.brake || T.brake, hand: this.k.hand || T.hand }; H.keys(k, v, dt, o); if (T.steer !== null) { H.steer += clamp(T.steer * Math.abs(T.steer) ** .3 - H.steer, -7 * dt, 7 * dt); o.steer = H.steer; }
    }
    pad() { const L = root.navigator && navigator.getGamepads ? navigator.getGamepads() : []; for (const p of L) { if (!p || !p.connected || p.axes.length < 2) continue; const a = p.axes[0], b = i => p.buttons[i] ? p.buttons[i].value : 0, dz = Math.abs(a) < .09 ? 0 : (a - Math.sign(a) * .09) / .91, gas = b(7), brake = b(6), hand = b(0) > .5 || b(5) > .5 ? 1 : 0; if (!dz && !gas && !brake && !hand && this.kind !== 'pad') continue; if (this.kind === 'pad' && (this.k.gas || this.k.left || this.k.right || this.k.brake)) { this.kind = 'key'; return null; } return { steer: Math.sign(dz) * Math.abs(dz) ** 1.4, gas, brake, hand }; } return null; }
  };

  // 4 m마다 적은 기록에서 어느 순간의 차 모습을 되살림
  CC.Replay = class {
    constructor(T, r) { this.T = T; this.r = r; this.o = { T, in: { steer: 0, gas: 0, brake: 0, hand: 0 } }; this.i = 0; this.end = r.t[T.m - 1]; }
    seek(s) { const j = clamp(Math.floor(s / this.T.dm), 0, this.T.m - 2); return this.r.t[j]; } // 그 자리를 지난 시각
    at(t) {
      const T = this.T, r = this.r, m = T.m; t = clamp(t, r.t[1], r.t[m - 2]); let i = clamp(this.i, 1, m - 3); while (i < m - 3 && r.t[i + 1] <= t) i++; while (i > 1 && r.t[i] > t) i--; this.i = i;
      const q = r.t[i + 1] - r.t[i] || 1e-3, u = clamp((t - r.t[i]) / q, 0, 1), cub = a => { const p0 = a[i - 1], p1 = a[i], p2 = a[i + 1], p3 = a[i + 2]; return p1 + .5 * u * (p2 - p0 + u * (2 * p0 - 5 * p1 + 4 * p2 - p3 + u * (3 * (p1 - p2) + p3 - p0))); }, lin = a => a[i] + (a[i + 1] - a[i]) * u, o = this.o;
      const s = (i + u) * T.dm, d = cub(r.d), v = cub(r.v), p = CC.sample2(T, s, d), b = lin(r.beta); o.s = s % T.L; o.i = Math.floor(o.s / T.ds) % T.n; o.d = d; o.x = p[0]; o.z = p[1]; o.a = CC.sampleAngle(T, s) + cub(r.rel); o.vx = v * Math.cos(b); o.vy = v * Math.sin(b); o.speed = v; o.r = 0; o.brakeOn = lin(r.brake); o.gasOn = lin(r.gas); o.in.steer = lin(r.steer); o.in.hand = r.hand[i]; o.delta = o.in.steer * CC.steerMax(v) + clamp(b, -.6, .6) * .6; o.ax = clamp((r.v[i + 1] - r.v[i]) / q, -12, 9); o.ay = v * v * T.k[o.i]; o.slipR = Math.max(0, Math.abs(b) - .07); o.slipF = 0; o.grass = Math.abs(d) > T.hw[o.i] + .9 ? 1 : 0; o.hit = 0; o.lock = 0; return o;
    }
  };
  CC.sampleAngle = function (T, s) { const n = T.n, q = ((s / T.ds) % n + n) % n, i = Math.floor(q), a = T.a[i], b = T.a[(i + 1) % n]; return a + CC.wrap(b - a) * (q - i); };
})(typeof globalThis !== 'undefined' ? globalThis : self);
