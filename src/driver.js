// 운전 실력(누구나 같은 바탕)과, 시험용 가짜 사람들
CC_PART(function (root) {
  'use strict';
  const CC = root.CC, clamp = CC.clamp, G = 9.81;
  // 계획 = 4 m마다 "길의 어디를(d), 얼마나 빨리(v), 옆으로 미끄러지나(slip)". Pilot은 그 계획대로 핸들과 페달을 밟습니다.
  CC.Pilot = class {
    constructor(car, plan) { this.car = car; this.plan = plan; this.push = 0; this.slow = 1; this.hold = 0; this.stuck = 0; this.gas = 0; this.brake = 0; this.st = 0; }
    act(dt) {
      const c = this.car, T = c.T, p = this.plan, v = Math.max(1, c.speed), dm = T.dm, o = c.in, at = (a, m) => CC.sample(a, c.s + m, dm);
      const look = 4.5 + v * .3, s = c.s + look, tx = CC.sample2(T, s, clamp(at(p.d, look) + this.push, -T.hw[c.i] - .4, T.hw[c.i] + .4)), dx = tx[0] - c.x, dz = tx[1] - c.z;
      // 지금 가는 방향에서 목표점까지의 각 → 필요한 곡률 → 바퀴 각
      const head = c.a + c.beta * .5, al = CC.wrap(Math.atan2(dz, dx) - head), k = 2 * Math.sin(al) / Math.max(4, Math.hypot(dx, dz)), max = CC.steerMax(v);
      let st = (Math.atan(CC.CAR.wb * k) + k * v * v * .0046 - (c.r - k * v) * .045 * clamp(v / 14, 0, 1)) / max; st = clamp(st, -1, 1); this.st += clamp(st - this.st, -dt * 7, dt * 7); o.steer = this.st;
      // 앞쪽 몇 걸음의 계획 속도에서 지금 필요한 가감속을 거꾸로 셈
      const u0 = at(p.v, v * .1), ua = at(p.v, v * .1 + 7), ub = at(p.v, v * .1 - 3); let ax = (ua * ua - ub * ub) / 20 + (u0 - v) * 3.2;
      for (const m of [10 + v * .2, 18 + v * .5, 26 + v * .9]) { const u = at(p.v, m), q = (u * u - v * v) / (2 * m); if (q < -7.5) ax = Math.min(ax, q); }
      if (this.slow < 1) ax = Math.min(ax, (this.slow - 1) * v * 2.2); const drag = (.62 * v * v + 13 * v) / 1180 + G * T.grade[c.i], room = Math.sqrt(Math.max(.05, 1 - Math.min(1, (v * c.r / (CC.GRIP * G * 1.08)) ** 2))), full = Math.min(9700, 285e3 / Math.max(8, v)) / 1180;
      let gas = 0, brake = 0; const need = ax + drag; if (need > 0) gas = clamp(need / full, 0, 1) * clamp(1.25 - Math.abs(c.beta) * 1.6, .3, 1); else if (need < -1) brake = clamp(-need / (1.1 * CC.GRIP * G), 0, .25 + .75 * room);
      if (gas > .82 && Math.abs(c.beta) < .2) gas = 1;
      this.gas += clamp(gas - this.gas, -dt * 9, dt * 6); this.brake += clamp(brake - this.brake, -dt * 10, dt * 7); o.gas = this.gas; o.brake = this.brake;
      o.hand = p.hand && v > 9 && at(p.hand, 1) > .5 && Math.abs(c.beta) < .55 ? 1 : 0;
      if (p.slip && v > 9) { // 이 사람이 차를 미끄러뜨리던 곳이면, 손브레이크를 톡톡 당겨 그만큼 미끄러뜨림
        const w = at(p.slip, v * .12), b = c.beta, turning = -Math.sign(w) === Math.sign(c.r) && Math.abs(c.r) > .12; this.tug = Math.max(0, (this.tug || 0) - dt);
        if (Math.abs(w) > .09 && turning) { if (this.tug <= 0 && b * Math.sign(w) < Math.abs(w) * .75) this.tug = .1; if (this.tug > 0 && b * Math.sign(w) < Math.abs(w) * 1.05) o.hand = 1; }
      }
      // 벽에 박혀 못 가면 뒤로 뺐다가 다시
      const rel = CC.wrap(c.a - T.a[c.i]); if (this.hold > 0) { this.hold -= dt; o.gas = 0; o.brake = 1; o.hand = 0; o.steer = clamp(rel * 3, -1, 1); if (Math.abs(rel) < .3 && c.vx < -1) this.hold = 0; }
      else { this.stuck = c.speed < 2 || Math.abs(rel) > 1.9 ? this.stuck + dt : 0; if (this.stuck > 1.4 && c.t > 2) { this.hold = 1.6; this.stuck = 0; } }
    }
  };
  CC.sample2 = function (T, s, d) { const n = T.n, q = ((s / T.ds) % n + n) % n, i = Math.floor(q), t = q - i, j = (i + 1) % n; return [T.x[i] + (T.x[j] - T.x[i]) * t + (T.nx[i] + (T.nx[j] - T.nx[i]) * t) * d, T.z[i] + (T.z[j] - T.z[i]) * t + (T.nz[i] + (T.nz[j] - T.nz[i]) * t) * d]; };

  // 달린 흔적: 4 m 칸마다 위치, 속도, 조작을 적음
  CC.Log = class {
    constructor(T) { this.T = T; this.reset(0); }
    reset(lap) { const m = this.T.m, F = () => new Float32Array(m); this.lap = lap; this.r = { d: F(), v: F(), beta: F(), gas: F(), brake: F(), steer: F(), hand: F(), t: F(), rel: F(), w: F() }; this.last = -1; this.t0 = 0; this.n = 0; this.taps = 0; this.was = 0; }
    // 새 칸을 지날 때마다 그 칸 번호들을 돌려줌. w = 배울 만한가(상대 차에 막히면 0)
    note(car, w, time) {
      const T = this.T, m = T.m, j = Math.floor(car.s / T.dm) % m, I = car.in, dir = Math.abs(I.steer) > .25 ? Math.sign(I.steer) : 0; if (dir !== this.was) { if (dir) this.taps++; this.was = dir; }
      if (j === this.last) return null; let gap = this.last < 0 ? 1 : (j - this.last + m) % m; if (gap > m / 2) return null; if (gap > 6) gap = 1; const out = [], r = this.r;
      for (let q = gap - 1; q >= 0; q--) { const i = (j - q + m) % m; r.d[i] = car.d; r.v[i] = car.speed; r.beta[i] = car.beta; r.gas[i] = I.gas; r.brake[i] = car.brakeOn; r.steer[i] = I.steer; r.hand[i] = I.hand > .5 ? 1 : 0; r.t[i] = time; r.rel[i] = CC.wrap(car.a - T.a[car.i]); r.w[i] = w; out.push(i); this.n++; }
      this.last = j; return out;
    }
  };
  // 혼자 여러 바퀴 돌려서 바퀴마다 흔적을 돌려줌. make(car) → act(dt)가 있는 운전자
  CC.drive = function (T, make, laps, opt) {
    opt = opt || {}; const car = new CC.Car(T); car.put(-12, 0); const who = make(car), log = new CC.Log(T), out = [], dt = CC.DT; let lap = 0, t = 0, t0 = 0; car.far = -12; if (opt.rolling) car.vx = T.vmax[0] * .7;
    while (lap <= laps && t < laps * 160 + 40) {
      who.act(dt); car.step(dt); t += dt; const now = Math.floor(car.far / T.L) + 1;
      if (now > lap) { if (lap > 0) { const r = log.r; r.time = t - t0; r.taps = log.taps; r.ok = log.n > T.m * .97; out.push(r); if (who.newLap) who.newLap(lap); } lap = now; t0 = t; log.reset(lap); }
      if (lap > 0) log.note(car, 1, t - t0);
    }
    return out;
  };

  // 바탕 신경망을 키울 때 쓰는 연습용 운전자: 성격 숫자 몇 개로 줄과 속도를 정함
  CC.randomPlanner = function (r) {
    const g = CC.gauss; return { use: clamp(.62 + g(r) * .38, -.35, 1.05), bias: clamp(g(r) * .18, -.6, .6), cut: r() < .5 ? clamp(g(r) * .4, -.6, .9) : 0, shift: g(r) * 9, flat: r() < .25 ? 14 : 4, grip: clamp(.8 + g(r) * .14, .42, 1.06), brake: clamp(.68 + g(r) * .22, .25, 1.12), fear: clamp(g(r) * .1 + .04, -.12, .3), top: r() < .25 ? 28 + r() * 22 : 75, slowin: clamp(g(r) * .05, -.12, .12), hand: r() < .22 ? 15 + r() * 7 : 0, wob: r() * .35 };
  };
  CC.planOf = function (T, q, r) {
    const n = T.n, d = new Float64Array(n), sh = Math.round(q.shift / T.ds), k0 = CC.blur(T.k, 4); for (let i = 0; i < n; i++) d[i] = clamp(T.line[((i - sh) % n + n) % n] * q.use + q.bias * T.hw[i] + (q.cut || 0) * T.hw[i] * Math.tanh(k0[((i - sh) % n + n) % n] * 34), -T.hw[i] + .8, T.hw[i] - .8);
    const e = CC.blur(d, q.flat), k = CC.lineCurv(T, e), v = new Float64Array(n), mu = CC.GRIP * .93 * G;
    for (let i = 0; i < n; i++) { const c = Math.max(1e-4, Math.abs(k[i])); let u = Math.sqrt(mu * q.grip * q.grip / c); u *= 1 - q.fear * clamp((u - 18) / 30, 0, 1); v[i] = Math.min(75, q.top, u); }
    for (let w = 0; w < 2; w++) for (let i = n - 1; i >= 0; i--) { const j = (i + 1) % n, ay = v[j] * v[j] * Math.abs(k[j]), a = Math.sqrt(Math.max(4, mu * mu - ay * ay)) * q.brake; v[i] = Math.min(v[i], Math.sqrt(v[j] * v[j] + 2 * a * T.ds)); }
    const m = T.m, P = { d: new Float64Array(m), v: new Float64Array(m), hand: new Float64Array(m) }, ph = r ? r() * 9 : 0;
    for (let j = 0; j < m; j++) { P.d[j] = e[j * 2] + Math.sin(j * .11 + ph) * q.wob; P.v[j] = v[j * 2]; }
    if (q.hand) for (const c of T.corners) if (c.v < q.hand) for (let j = -5; j <= -1; j++) P.hand[((Math.round(c.i / 2) + j) % m + m) % m] = 1;
    return P;
  };

  // 시험용 가짜 사람. 연습용 운전자와 달리 계획표가 없고, 눈앞만 보고 늦게 반응하며 자판을 눌렀다 뗍니다.
  CC.PEOPLE = {
    careful: { name: '조심이', look: .62, cut: .25, grip: .58, brake: .38, lag: .22, dead: .05, err: .05, top: 38 },
    late: { name: '늦브레이크', look: .52, cut: .55, grip: .9, brake: .98, lag: .16, dead: .045, err: .06, top: 75 },
    inside: { name: '안쪽파', look: .6, cut: 1.0, grip: .8, brake: .7, lag: .16, dead: .04, err: .04, top: 75, home: .1 },
    outside: { name: '바깥파', look: .55, cut: -.35, grip: .76, brake: .62, lag: .18, dead: .05, err: .05, top: 75, home: -.35 },
    slider: { name: '미끄럼꾼', look: .55, cut: .7, grip: .86, brake: .72, lag: .16, dead: .05, err: .05, top: 75, hand: 21 },
    sloppy: { name: '덤벙이', look: .5, cut: .45, grip: .88, brake: .8, lag: .27, dead: .085, err: .16, top: 75 },
    leftie: { name: '왼쪽붙이', look: .55, cut: .15, grip: .72, brake: .55, lag: .18, dead: .05, err: .05, top: 75, home: -.55, abs: 1 },
    coaster: { name: '발떼기', look: .6, cut: .5, grip: .74, brake: .2, lag: .2, dead: .05, err: .05, top: 52, lift: 1 }
  };
  CC.Person = class {
    constructor(car, q, r) { this.c = car; this.q = q; this.r = r; this.h = new CC.Hands(); this.k = { left: 0, right: 0, gas: 0, brake: 0, hand: 0 }; this.next = 0; this.buf = []; this.t = 0; this.e1 = 0; this.e2 = 0; this.pull = 0; }
    act(dt) {
      const c = this.c, T = c.T, q = this.q, n = T.n, v = Math.max(1, c.speed); this.t += dt; const g = CC.gauss, r = this.r, w = Math.sqrt(dt);
      this.e1 += -this.e1 * dt * .5 + g(r) * q.err * w; this.e2 += -this.e2 * dt * .4 + g(r) * q.err * w; // 천천히 변하는 눈대중 실수
      this.next -= dt; if (this.next <= 0) { // 사람은 1초에 열댓 번쯤만 다시 봄
        this.next = .06; const K = m => T.k[((c.i + Math.round(m / T.ds)) % n + n) % n], ahead = v * q.look + 5;
        let kk = 0; for (let m = ahead * .6; m <= ahead * 1.6; m += 3) kk += K(m); kk /= Math.ceil(ahead / 3); const inside = clamp(kk * 38, -1, 1), hw = T.hw[c.i];
        const aim = clamp((q.abs ? q.home : q.home ? q.home * -inside * .6 + q.home * .15 : 0) * hw + inside * q.cut * hw * .82 + this.e1 * hw, -hw + .7, hw - .7), p = CC.sample2(T, c.s + ahead, aim), al = CC.wrap(Math.atan2(p[1] - c.z, p[0] - c.x) - c.a - c.beta * .6 - c.r * q.lag * .7);
        const need = Math.atan(2 * CC.CAR.wb * Math.sin(al) / ahead) / CC.steerMax(v) * (1 + v * v * .0014) - c.r * .05, k = { left: 0, right: 0, gas: 0, brake: 0, hand: 0 }, now = this.h.steer;
        if (need > now + q.dead + .06 || need > .55) k.right = 1; else if (need < now - q.dead - .06 || need < -.55) k.left = 1; if (Math.abs(need) < .05) k.left = k.right = 0;
        let allow = q.top; for (let m = 0; m < v * 3.2 + 12; m += 4) { const a = Math.abs(K(m)); if (a < 1 / 400) continue; const u = Math.sqrt(q.grip * CC.GRIP * G / a) * (1 + this.e2); allow = Math.min(allow, Math.sqrt(u * u + 2 * q.brake * 9 * Math.max(0, m - 5))); }
        if (v < allow - .4) k.gas = 1; else if (v > allow + (q.lift ? 2.5 : 1)) k.brake = 1; if (Math.abs(c.beta) > .35) { k.gas = 0; }
        if (q.hand && this.pull <= 0) { const a = Math.abs(K(8 + v * .35)); if (a > 1 / q.hand && v > 13 && this.t - (this.lastPull || -9) > 3) { this.pull = .32; this.lastPull = this.t; } }
        this.buf.push([this.t + q.lag, k]);
      }
      while (this.buf.length && this.buf[0][0] <= this.t) this.k = this.buf.shift()[1];
      this.pull -= dt; this.k.hand = this.pull > 0 ? 1 : 0; if (this.pull > 0) { this.k.gas = 0; }
      this.h.keys(this.k, v, dt, c.in);
    }
  };
});
