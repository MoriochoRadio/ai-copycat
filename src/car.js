// 차: 앞뒤 타이어 두 개짜리 물리. 사람과 분신이 똑같은 차를 탑니다.
CC_PART(function (root) {
  'use strict';
  const CC = root.CC, clamp = CC.clamp, G = 9.81;
  const M = 1180, IZ = 1750, A = 1.22, B = 1.3, WB = A + B, H = .46, HALF = .84, POWER = 285e3, DRIVE = 9700, DRAG = .62, DOWN = 1.15;
  CC.DT = 1 / 120; CC.CAR = { len: 4.3, wid: 1.86, wb: WB, a: A, b: B };
  CC.steerMax = v => Math.min(.56, Math.atan(WB * 13.5 / Math.max(9, v * v)) + .085);
  CC.Car = class {
    constructor(T) { this.T = T; this.in = { steer: 0, gas: 0, brake: 0, hand: 0 }; this.loc = {}; this.put(0, 0); }
    put(s, d) { // 길 위 s 미터 지점, 가운데에서 오른쪽으로 d 미터에 세움
      const T = this.T, i = Math.floor((s / T.ds % T.n + T.n) % T.n); this.x = T.x[i] + T.nx[i] * d; this.z = T.z[i] + T.nz[i] * d; this.a = T.a[i];
      this.vx = this.vy = this.r = 0; this.ax = this.ay = 0; this.i = i; this.lap = 0; this.t = 0; this.slipF = this.slipR = 0; this.grass = 0; this.hit = 0; this.delta = 0; this.spin = 0; this.lock = 0; this.brakeOn = 0; this.gasOn = 0; this.free = 0; this.roll = this.pitch = 0;
      CC.locate(T, this.x, this.z, i, this.loc); this.s = this.loc.s; this.d = this.loc.d; this.far = this.s > T.L / 2 ? this.s - T.L : this.s; return this;
    }
    get speed() { return Math.hypot(this.vx, this.vy); }
    get beta() { return this.vx > 3 ? Math.atan2(this.vy, this.vx) : 0; } // 미끄러지는 각
    step(dt) {
      const T = this.T, I = this.in, i = this.i, v = Math.abs(this.vx), steer = clamp(I.steer, -1, 1), gas = clamp(I.gas, 0, 1), brake = clamp(I.brake, 0, 1), hand = I.hand > .5 ? 1 : 0;
      // 바닥: 좌우 바퀴가 각각 아스팔트, 연석, 풀 어디에 있나
      const hw = T.hw[i], off = d => { const o = Math.abs(d) - hw; return o < .9 ? 0 : Math.min(1, (o - .9) / .5); }, g1 = off(this.d - .78), g2 = off(this.d + .78), grass = this.grass = (g1 + g2) / 2;
      const mu = CC.GRIP * (1 - .5 * grass), light = clamp(1 + v * v * T.kv[i] / G, .55, 1.35), down = DOWN * v * v;
      const wt = M * G * light + down, shift = M * this.ax * H / WB, Ff = Math.max(900, wt * B / WB - shift), Fr = Math.max(900, wt * A / WB + shift);
      // 핸들: 미끄러지면 앞바퀴가 저절로 미끄러지는 쪽을 따라감(캐스터)
      const beta = this.beta, delta = this.delta = clamp(steer * CC.steerMax(v) + clamp(beta, -.6, .6) * .62 * clamp((v - 6) / 8, 0, 1), -.72, .72), cd = Math.cos(delta), sd = Math.sin(delta);
      const sgn = this.vx >= 0 ? 1 : -1, low = clamp(v / 4, 0, 1);
      const af = Math.atan2(this.vy + A * this.r, Math.max(1.2, v)) - delta * sgn, ar = Math.atan2(this.vy - B * this.r, Math.max(1.2, v));
      // 앞뒤로 쓰는 힘. 남은 접지력만 옆으로 쓸 수 있음(마찰원)
      const reverse = brake > .1 && this.vx < 1.2 && gas < .05; let drive = reverse ? (this.vx > -9 ? -4200 * brake : 0) : gas * Math.min(DRIVE, POWER / Math.max(8, v));
      const br = reverse ? 0 : brake * 1.08 * mu * wt, xf = drive * .32 - sgn * br * .64 * low, xr = drive * .68 - sgn * br * .36 * low - (hand ? sgn * low * mu * Fr * .72 : 0);
      const mf = mu * Ff, mr = mu * Fr * 1.03, cxf = clamp(xf, -mf * .96, mf * .96), cxr = clamp(xr, -mr * .97, mr * .955);
      const lf = Math.sqrt(1 - (cxf / mf) ** 2), lr = Math.sqrt(1 - (cxr / mr) ** 2) * (hand ? .42 : 1), pac = (q, b, c) => Math.sin(c * Math.atan(b * q));
      const yf = -mf * lf * pac(af, 10.5, 1.42), yr = -mr * lr * pac(ar, 12.5, 1.36);
      const fx = cxf * cd - yf * sd + cxr - DRAG * this.vx * v - 13 * this.vx - grass * 260 * clamp(this.vx, -12, 12) - M * G * T.grade[i] * Math.cos(this.a - T.a[i]);
      const fy = yf * cd + cxf * sd + yr - M * G * Math.sin(T.bank[i]) * -1 * Math.cos(this.a - T.a[i]) - 90 * this.vy;
      const ax = fx / M, ay = fy / M; this.ax += (ax - this.ax) * Math.min(1, dt * 9); this.ay += (ay - this.ay) * Math.min(1, dt * 9);
      this.vx += (ax + this.vy * this.r) * dt; this.vy += (ay - this.vx * this.r) * dt; this.r += ((A * (yf * cd + cxf * sd) - B * yr) / IZ - this.r * .55) * dt;
      if (v < 5) { // 느릴 때는 바퀴가 구르는 대로
        const q = 1 - v / 5, rr = this.vx * Math.tan(delta) / WB; this.r += (rr - this.r) * q * Math.min(1, dt * 14); this.vy += (rr * B - this.vy) * q * Math.min(1, dt * 14); if (!gas && !reverse && v < .5) this.vx *= 1 - Math.min(1, dt * (brake ? 20 : 2));
      }
      // 자세 도움: 핸들보다 차가 더 돌면 살짝 눌러 줌. 손브레이크로 일부러 미끄러질 때는 꺼 둠
      this.free = hand ? 1 : Math.max(0, this.free - dt * (Math.abs(beta) > .16 ? .25 : 1.6)); const want = clamp(v * Math.tan(steer * CC.steerMax(v)) / WB, -mu * G / Math.max(6, v), mu * G / Math.max(6, v)), extra = this.r - want;
      if (v > 6) { const help = (1 - this.free) * clamp((Math.abs(beta) - .05) / .12, 0, 1); if (extra * beta < 0) this.r -= extra * help * Math.min(1, dt * 7); this.vy -= this.vy * help * Math.min(1, dt * .8); }
      const c = Math.cos(this.a), s = Math.sin(this.a); this.x += (this.vx * c - this.vy * s) * dt; this.z += (this.vx * s + this.vy * c) * dt; this.a += this.r * dt;
      this.slipF = Math.max(0, Math.abs(af) - .11) * low; this.slipR = Math.max(0, Math.abs(ar) - .1) * low; this.lock = br * low > mu * wt * .97 ? 1 : 0; this.brakeOn = reverse ? 0 : brake; this.gasOn = gas; this.reverse = reverse; this.t += dt;
      this.locate();
      const lim = T.hw[this.i] + CC.RUNOFF - .95; this.hit = Math.max(0, this.hit - dt * 3);
      if (Math.abs(this.d) > lim) { // 벽
        const sd2 = this.d > 0 ? 1 : -1, nx = T.nx[this.i] * sd2, nz = T.nz[this.i] * sd2, over = Math.abs(this.d) - lim; this.x -= nx * over; this.z -= nz * over;
        const c2 = Math.cos(this.a), s2 = Math.sin(this.a); let wx = this.vx * c2 - this.vy * s2, wz = this.vx * s2 + this.vy * c2; const vn = wx * nx + wz * nz;
        if (vn > 0) { const tx = -nz, tz = nx, vt = (wx * tx + wz * tz) * (1 - Math.min(.5, vn * .035) - dt * .8), bn = -vn * .22; wx = tx * vt + nx * bn; wz = tz * vt + nz * bn; this.vx = wx * c2 + wz * s2; this.vy = -wx * s2 + wz * c2; this.r *= .5; const rel = CC.wrap(this.a - T.a[this.i]); if (Math.abs(rel) < 1.4) this.r -= rel * Math.min(3, vn * .4); this.hit = Math.max(this.hit, Math.min(1, vn / 9)); }
        this.locate();
      }
    }
    locate() { const T = this.T, was = this.s; CC.locate(T, this.x, this.z, this.i, this.loc); this.i = this.loc.i; this.s = this.loc.s; this.d = this.loc.d; let m = this.s - was; if (m > T.L / 2) m -= T.L; if (m < -T.L / 2) m += T.L; this.far += m; }
  };
  // 두 차가 부딪힘: 차마다 원 두 개
  CC.bump = function (p, q) {
    const R = .98, off = 1.05; let deep = 0;
    for (const a of [-off, off]) for (const b of [-off, off]) {
      const ca = Math.cos(p.a), sa = Math.sin(p.a), cb = Math.cos(q.a), sb = Math.sin(q.a), x1 = p.x + ca * a, z1 = p.z + sa * a, x2 = q.x + cb * b, z2 = q.z + sb * b; let nx = x2 - x1, nz = z2 - z1; const D = Math.hypot(nx, nz); if (D >= 2 * R || D < 1e-6) continue;
      nx /= D; nz /= D; const o = (2 * R - D) / 2; p.x -= nx * o; p.z -= nz * o; q.x += nx * o; q.z += nz * o;
      const w = (c, f, ox) => { const cs = Math.cos(c.a), sn = Math.sin(c.a), vy = c.vy + c.r * ox; return [c.vx * cs - vy * sn, c.vx * sn + vy * cs]; }, u = w(p, 0, a), t = w(q, 0, b), rel = (u[0] - t[0]) * nx + (u[1] - t[1]) * nz; if (rel <= 0) continue;
      const J = rel * .62, push = (c, k, ox) => { const cs = Math.cos(c.a), sn = Math.sin(c.a), jx = nx * J * k, jz = nz * J * k, ly = -jx * sn + jz * cs; c.vx += jx * cs + jz * sn; c.vy += ly; c.r += clamp(ox * ly * .32, -1.2, 1.2); }; push(p, -1, a); push(q, 1, b); deep = Math.max(deep, rel);
    }
    return deep;
  };
  // 자판은 눌렀다 뗐다뿐이라, 손이 핸들을 돌리는 속도로 부드럽게 바꿈
  CC.Hands = class {
    constructor() { this.steer = 0; this.gas = 0; this.brake = 0; }
    keys(k, v, dt, o) { const to = (a, b, up) => a + clamp(b - a, -up * dt, up * dt), want = k.right - k.left, turn = want === 0 || want * this.steer < 0 ? 5.2 : 3.1 - Math.min(1.1, v / 60); this.steer = to(this.steer, want, turn); this.gas = to(this.gas, k.gas, k.gas ? 5 : 9); this.brake = to(this.brake, k.brake, k.brake ? 5.5 : 10); o.steer = this.steer; o.gas = this.gas; o.brake = this.brake; o.hand = k.hand ? 1 : 0; return o; }
  };
});
