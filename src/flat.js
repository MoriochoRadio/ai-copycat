// WebGL이 없는 브라우저를 위한 평면 화면. Stage와 같은 이름의 일을 합니다.
(function (root) {
  'use strict';
  const CC = root.CC, TAU = Math.PI * 2, LOOK = [['#7fa05c', '#5a5d61', '#0b5d4e'], ['#c9ae9c', '#57535a', '#c93a4c'], ['#3b6678', '#4c5054', '#1f4fa3']];
  CC.FlatStage = class {
    constructor(canvas) { this.canvas = canvas; this.g = canvas.getContext('2d'); this.flat = true; this.cars = []; this.at = []; this.q = 0; this.seen = 2; this.ang = 0; this.marks = []; }
    world(T) { if (this.T === T) return; this.T = T; const p = this.path = new Path2D(), L = this.lineP = [new Path2D(), new Path2D()]; for (let i = 0; i <= T.n; i++) { const j = i % T.n; p.lineTo(T.x[j], T.z[j]); for (const s of [0, 1]) { const d = (s ? 1 : -1) * T.hw[j]; L[s].lineTo(T.x[j] + T.nx[j] * d, T.z[j] + T.nz[j] * d); } } this.marks = []; }
    car(i, look) { this.cars[i] = Object.assign(this.cars[i] || {}, look); return this.cars[i]; } show(n) { this.seen = n; } clearFx() { this.marks = []; }
    place(i, c) { this.at[i] = c; } fx(dt, list) { for (const c of list) if (c && Math.max(c.slipR || 0, c.slipF || 0) > .08) { this.marks.push([c.x, c.z]); if (this.marks.length > 500) this.marks.shift(); } }
    follow(c, dt, mode, o) { this.f = c; const w = mode === 'side' ? -Math.PI / 2 : c.a; this.ang = !o || !o.snap ? this.ang + CC.wrap(w - this.ang) * Math.min(1, dt * 5) : w; this.zoom = mode === 'side' ? 26 : 8 - Math.min(3.2, (c.speed || Math.hypot(c.vx || 0, c.vy || 0)) * .06); }
    size(w, h) { const d = Math.min(2, root.devicePixelRatio || 1); this.w = w; this.h = h; this.canvas.width = w * d; this.canvas.height = h * d; this.d = d; } pace() { } dispose() { }
    draw(dt, view) {
      const g = this.g, T = this.T, c = this.f, L = LOOK[T.theme % 3], v = view || { x: 0, y: 0, w: 1, h: 1 }, W = v.w * this.w, H = v.h * this.h; g.save(); g.setTransform(this.d, 0, 0, this.d, v.x * this.w * this.d, (1 - v.y - v.h) * this.h * this.d); g.beginPath(); g.rect(0, 0, W, H); g.clip(); g.fillStyle = L[0]; g.fillRect(0, 0, W, H); if (c) {
        g.translate(W / 2, H * .68); g.scale(this.zoom, this.zoom); g.rotate(-this.ang - Math.PI / 2); g.translate(-c.x, -c.z); g.lineJoin = 'round'; g.lineWidth = 25; g.strokeStyle = 'rgba(255,255,255,.22)'; g.stroke(this.path); g.lineWidth = 11.6; g.strokeStyle = L[1]; g.stroke(this.path); g.lineWidth = .3; g.strokeStyle = '#eef2f4'; g.stroke(this.lineP[0]); g.stroke(this.lineP[1]); g.fillStyle = 'rgba(15,15,18,.35)'; for (const m of this.marks) g.fillRect(m[0] - .3, m[1] - .3, .6, .6);
        g.save(); g.translate(T.x[0], T.z[0]); g.rotate(T.a[0]); g.fillStyle = '#fff'; g.fillRect(-.6, -T.hw[0], 1.2, T.hw[0] * 2); g.restore();
        for (let i = this.seen - 1; i >= 0; i--) { const p = this.at[i], k = this.cars[i]; if (!p || !k) continue; g.save(); g.translate(p.x, p.z); g.rotate(p.a); g.fillStyle = '#16264c'; g.fillRect(-2.25, -1.05, 4.5, 2.1); g.fillStyle = k.amount != null && k.amount < .5 ? '#aab3ba' : k.livery.base; g.fillRect(-2.1, -.92, 4.2, 1.84); g.fillStyle = k.livery.a; const q = k.amount == null ? 1 : k.amount; g.fillRect(-2.1, -.92, 4.2 * q, .8); g.fillStyle = '#10161d'; g.fillRect(-.9, -.7, 1.5, 1.4); if (p.brakeOn > .1) { g.fillStyle = '#ff2338'; g.fillRect(-2.25, -.85, .25, 1.7); } g.restore(); }
      } g.restore();
    }
  };
})(typeof globalThis !== 'undefined' ? globalThis : self);
