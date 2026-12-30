// 1대1 결투: 규칙, 총, 몸놀림. 그리고 싸우는 버릇을 배우는 분신
CC_PART(function (root) {
  'use strict';
  const CC = root.CC, clamp = CC.clamp, wrap = CC.wrap, TAU = Math.PI * 2, D = CC.Duel = {};
  const DT = D.DT = 1 / 60, TICK = D.TICK = 6, R0 = .45, MAG = D.MAG = 24, EYE = D.EYE = 1.62, RATE = .115, RELOAD = 1.55, W = 17, H = 13; D.W = W; D.H = H; D.SECONDS = 60; D.HEAR = 3; D.ODD = .9;
  // 투기장: 가운데를 중심으로 반 바퀴 돌리면 똑같은 모양. 상자는 [x, z, 반폭, 반깊이, 높이, 종류]
  D.makeArena = function (seed) {
    for (let t = 0; t < 400; t++) {
      const r = CC.rng(seed * 131 + t * 7919 + 1), B = []; const put = (x, z, w, d, h, k) => { for (const b of B) if (Math.abs(x - b[0]) < w + b[2] + 1.5 && Math.abs(z - b[1]) < d + b[3] + 1.5) return false; B.push([x, z, w, d, h, k]); return true; };
      if (r() < .6) put(0, 0, 1.25 + r() * .9, 1.25 + r() * .9, 2.6, 1); let n = 0; for (let i = 0; i < 70 && n < 6; i++) { const long = n < 3, turn = r() < .5, w = long ? 3.05 : 1.1 + r() * .5, d = long ? 1.22 : 1.1, a = turn ? w : d, b = turn ? d : w, x = (r() * 2 - 1) * (W - 3.4 - a), z = 1 + r() * (H - 2.6 - b); if (Math.hypot(x + W - 2, z) < 6 + Math.max(a, b) || Math.hypot(x - W + 2, z) < 6 + Math.max(a, b) || z - b < .9) continue; const len = B.length; if (put(x, z, a, b, long ? 2.6 : 2.1, long ? 0 : 1) && !put(-x, -z, a, b, long ? 2.6 : 2.1, long ? 0 : 1)) B.length = len; else if (B.length > len) n++; }
      if (n < 6) continue; const A = { seed, B, spawn: [[-W + 1.6, 0, 0], [W - 1.6, 0, Math.PI]] }; if (D.sees(A, A.spawn[0][0], 0, A.spawn[1][0], 0)) continue; return A;
    }
    throw new Error('투기장을 못 만듦');
  };
  // 벽까지의 거리(최대 max)
  D.ray = function (A, x, z, dx, dz, max) { let t = max; if (dx > 1e-9) t = Math.min(t, (W - x) / dx); else if (dx < -1e-9) t = Math.min(t, (-W - x) / dx); if (dz > 1e-9) t = Math.min(t, (H - z) / dz); else if (dz < -1e-9) t = Math.min(t, (-H - z) / dz); for (const b of A.B) { let lo = 0, hi = t; const ix = 1 / (Math.abs(dx) < 1e-9 ? 1e-9 : dx), iz = 1 / (Math.abs(dz) < 1e-9 ? 1e-9 : dz); let a = (b[0] - b[2] - x) * ix, c = (b[0] + b[2] - x) * ix; if (a > c) { const q = a; a = c; c = q; } lo = Math.max(lo, a); hi = Math.min(hi, c); a = (b[1] - b[3] - z) * iz; c = (b[1] + b[3] - z) * iz; if (a > c) { const q = a; a = c; c = q; } lo = Math.max(lo, a); hi = Math.min(hi, c); if (lo <= hi && lo < t) t = lo; } return Math.max(0, t); };
  D.sees = (A, x, z, u, v) => { const dx = u - x, dz = v - z, L = Math.hypot(dx, dz); return L < .1 || D.ray(A, x, z, dx / L, dz / L, L) >= L - .02; };
  // 몸이 조금이라도 보이나: 가운데와 양 어깨
  D.spots = (A, p, q) => { const a = Math.atan2(q.z - p.z, q.x - p.x), sx = -Math.sin(a) * .32, sz = Math.cos(a) * .32; return D.sees(A, p.x, p.z, q.x, q.z) || D.sees(A, p.x, p.z, q.x + sx, q.z + sz) || D.sees(A, p.x, p.z, q.x - sx, q.z - sz); };

  D.Fighter = class { constructor(i) { this.i = i; this.in = { f: 0, s: 0, yaw: 0, pitch: 0, fire: 0, dash: 0, reload: 0 }; } spawn(A) { const s = A.spawn[this.i]; this.x = s[0]; this.z = s[1]; this.a = s[2]; this.p = 0; this.vx = this.vz = 0; this.hp = 100; this.ammo = MAG; this.load = 0; this.cool = 0; this.dash = 0; this.dashCd = 0; this.kick = 0; this.hurt = 0; this.gave = 0; this.shots = 0; this.hits = 0; this.heads = 0; this.step = 0; this.rate = 0; } };
  D.Match = class {
    constructor(A, r) { this.A = A; this.r = r || Math.random; this.f = [new D.Fighter(0), new D.Fighter(1)]; this.events = []; this.reset(); }
    reset() { for (const f of this.f) f.spawn(this.A); this.t = 0; this.n = 0; this.over = false; this.win = -1; this.events.length = 0; this.vis = false; this.since = [9, 9]; this.last = [[this.f[1].x, this.f[1].z], [this.f[0].x, this.f[0].z]]; this.look(); }
    look() { this.vis = D.spots(this.A, this.f[0], this.f[1]); }
    step() {
      const dt = DT, A = this.A; this.t += dt; this.n++; if (this.n % 2 === 0) this.look();
      for (const f of this.f) {
        const I = f.in, o = this.f[1 - f.i]; f.rate = I.yaw / dt; f.a = wrap(f.a + I.yaw); f.p = clamp(f.p + I.pitch, -1.2, 1.2); f.kick *= 1 - dt * 7; f.hurt = Math.max(0, f.hurt - dt); f.gave = Math.max(0, f.gave - dt); f.cool = Math.max(0, f.cool - dt); f.dashCd = Math.max(0, f.dashCd - dt); f.dash = Math.max(0, f.dash - dt);
        if (f.load > 0) { f.load -= dt; if (f.load <= 0) { f.ammo = MAG; f.load = 0; } } else if (I.reload && f.ammo < MAG || f.ammo === 0) { f.load = RELOAD; this.events.push({ k: 'load', i: f.i }); }
        const ca = Math.cos(f.a), sa = Math.sin(f.a), L = Math.hypot(I.f, I.s), k = L > 1 ? 1 / L : 1; let wx = (ca * I.f - sa * I.s) * k, wz = (sa * I.f + ca * I.s) * k, sp = f.load > 0 ? 4.1 : 4.9; if (I.dash && f.dashCd <= 0 && L > .1) { f.dash = .2; f.dashCd = 1.7; f.dx = wx; f.dz = wz; this.events.push({ k: 'dash', i: f.i }); } if (f.dash > 0) { wx = f.dx; wz = f.dz; sp = 12.5; }
        const g = Math.min(1, dt * (f.dash > 0 ? 30 : 11)); f.vx += (wx * sp - f.vx) * g; f.vz += (wz * sp - f.vz) * g; f.x += f.vx * dt; f.z += f.vz * dt; f.step += Math.hypot(f.vx, f.vz) * dt; this.block(f);
        if (I.fire && f.cool <= 0 && f.load <= 0 && f.ammo > 0) this.shoot(f, o);
      }
      { const [p, q] = this.f, dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz); if (d < R0 * 2 && d > 1e-4) { const o = (R0 * 2 - d) / 2 / d; p.x -= dx * o; p.z -= dz * o; q.x += dx * o; q.z += dz * o; this.block(p); this.block(q); } }
      for (const i of [0, 1]) if (this.vis) { this.since[i] = 0; this.last[i] = [this.f[1 - i].x, this.f[1 - i].z]; } else { this.since[i] += dt; if (this.since[i] > D.HEAR && this.n % 30 === 0) this.last[i] = [this.f[1 - i].x, this.f[1 - i].z]; } /* 오래 안 보이면 발소리로 어디쯤인지 앎 */
      if (!this.over && (this.f[0].hp <= 0 || this.f[1].hp <= 0 || this.t >= D.SECONDS)) { this.over = true; const a = this.f[0].hp, b = this.f[1].hp; this.win = a === b ? -1 : a > b ? 0 : 1; }
    }
    block(f) { f.x = clamp(f.x, -W + R0, W - R0); f.z = clamp(f.z, -H + R0, H - R0); for (const b of this.A.B) { const dx = f.x - b[0], dz = f.z - b[1], ox = b[2] + R0 - Math.abs(dx), oz = b[3] + R0 - Math.abs(dz); if (ox > 0 && oz > 0) { if (ox < oz) { f.x += dx > 0 ? ox : -ox; f.vx = 0; } else { f.z += dz > 0 ? oz : -oz; f.vz = 0; } } } }
    shoot(f, o) {
      f.cool = RATE; f.ammo--; f.shots++; const r = this.r, sp = .0075 + Math.hypot(f.vx, f.vz) * .0016 + f.kick * .55, a = f.a + (r() + r() - 1) * sp, p = f.p + f.kick * .35 + (r() + r() - 1) * sp * .8; f.kick = Math.min(.06, f.kick + .0125);
      const dx = Math.cos(a), dz = Math.sin(a), wall = D.ray(this.A, f.x, f.z, dx, dz, 60), rx = o.x - f.x, rz = o.z - f.z, along = rx * dx + rz * dz, side = Math.abs(-rx * dz + rz * dx); let hit = null, t = wall; const y = q => EYE + Math.tan(p) * q;
      if (along > 0 && along < wall + .2 && o.hp > 0) { const h = y(along), head = side < .17 && h > 1.45 && h < 1.84, body = side < .36 && h > .75 && h <= 1.45, leg = side < .27 && h > .05 && h <= .75; if (head || body || leg) { hit = head ? 'head' : body ? 'body' : 'leg'; t = along - .25; const dmg = head ? 24 : body ? 11 : 8; o.hp = Math.max(0, o.hp - dmg); o.hurt = .6; f.gave = .6; f.hits++; if (head) f.heads++; } }
      const h = y(t); if (!hit && h < 0) t = EYE / -Math.tan(p); this.events.push({ k: 'shot', i: f.i, x: f.x + dx * t, y: Math.max(.01, y(t)), z: f.z + dz * t, dx, dz, hit, far: h > 2.9 && !hit });
    }
  };

  // ---- 결정: 0.1초마다. 방향은 상대를 바라보는 쪽을 기준으로 0 멈춤, 1 앞, 3 오른쪽, 5 뒤, 7 왼쪽
  const NF = D.F = 40, NZ = 8, NH = 48, NO = 13, net = D.net = CC.makeNet(NF, NZ, NH, NO);
  D.sense = function (M, i, X, p, st) { // st = {dir, held}
    const f = M.f[i], o = M.f[1 - i], A = M.A, L = M.last[i], vis = M.vis, bx = Math.atan2(L[1] - f.z, L[0] - f.x), dist = Math.hypot(L[0] - f.x, L[1] - f.z); let q = p; X[q++] = vis ? 1 : 0; X[q++] = Math.tanh(M.since[i] / 2.5); X[q++] = dist / 14 - .6; X[q++] = f.hp / 50 - 1; X[q++] = o.hp / 50 - 1; X[q++] = f.ammo / 12 - 1; X[q++] = f.load > 0 ? 1 : 0; X[q++] = vis ? Math.max(0, Math.cos(wrap(o.a - bx - Math.PI))) ** 8 : 0; X[q++] = f.hurt / .6; X[q++] = f.gave / .6; X[q++] = f.dashCd <= 0 ? 1 : 0; X[q++] = vis ? Math.min(1, Math.abs(wrap(bx - f.a)) * 4) : 1; X[q++] = Math.tanh(st.held / .7); X[q++] = M.t / 60;
    for (let k = 0; k < 8; k++) { const a = bx + k * TAU / 8, dx = Math.cos(a), dz = Math.sin(a), w = D.ray(A, f.x, f.z, dx, dz, 9); X[q++] = Math.tanh(w / 3.2) * 2 - 1; const s = Math.min(2.6, Math.max(0, w - .5)); X[q++] = D.sees(A, f.x + dx * s, f.z + dz * s, L[0], L[1]) ? -.6 : .6; } for (let k = 0; k < 9; k++) X[q++] = st.dir === k ? 1 : 0; X[q++] = .3; return bx;
  };
  D.dirOf = (f, bx) => { const I = f.in; if (Math.hypot(I.f, I.s) < .3) return 0; const a = f.a + Math.atan2(I.s, I.f); return 1 + (Math.round(wrap(a - bx) / (TAU / 8)) + 8) % 8; };
  // 한 판의 기록
  D.Log = class {
    constructor(i) { this.i = i; this.X = []; this.Y = []; this.st = { dir: 0, held: 0 }; this.eye = []; this.stat = { t: 0, vis: 0, dist: 0, move: 0, fwd: 0, back: 0, left: 0, right: 0, flips: 0, fire: 0, fireVis: 0, dash: 0, load: 0, loadAt: 0, hide: 0, see: 0, react: 0, reactN: 0 }; this.fire = 0; this.dash = 0; this.load = 0; this.bx = 0; this.side = 0; this.wait = -1; this.loads = []; }
    // 걸음마다. 결정 시점에는 그 순간의 상황과 그때 고른 것을 함께 적음
    note(M) {
      const f = M.f[this.i], o = M.f[1 - this.i], I = f.in, s = this.stat; if (I.fire && f.load <= 0) this.fire++; if (I.dash && f.dashCd <= 0 && Math.hypot(I.f, I.s) > .1) this.dash = 1; if (f.load > RELOAD - DT * 1.5) { this.load = 1; s.load++; s.loadAt += f.ammo; this.loads.push(f.ammo); }
      const bx = Math.atan2(o.z - f.z, o.x - f.x), err = wrap(bx - f.a), dist = Math.hypot(o.x - f.x, o.z - f.z); if (M.n % 2 === 0) { const w = ((o.vz * Math.cos(bx) - o.vx * Math.sin(bx)) - (f.vz * Math.cos(bx) - f.vx * Math.sin(bx))) / Math.max(1, dist), tp = Math.atan2(1.15 - EYE, dist); this.eye.push([M.vis ? 1 : 0, err, w, (this.spin || 0) + I.yaw, wrap(Math.atan2(M.last[this.i][1] - f.z, M.last[this.i][0] - f.x) - f.a), Math.hypot(f.vx, f.vz) > 1 ? wrap(Math.atan2(f.vz, f.vx) - f.a) : 9, f.p - tp]); this.spin = 0; } else this.spin = I.yaw;
      if (M.vis && !this.saw) { this.wait = Math.abs(err) > .12 ? M.t : -1; } this.saw = M.vis; if (this.wait >= 0 && M.vis && Math.abs(err) < .06) { s.react += M.t - this.wait; s.reactN++; this.wait = -1; }
      if (M.n % TICK) return; const old = this.Y[this.Y.length - 1], shot = this.fire >= TICK / 2 ? 1 : 0; if (old) { old[2] = shot; old[3] = this.dash; old[4] = this.load; } // 쏘고 대시하고 장전한 것은 그 직전 상황에 붙여 적음
      const x = new Float32Array(NF), b = D.sense(M, this.i, x, 0, this.st), k = D.dirOf(f, b), ch = k !== this.st.dir; this.X.push(x); this.Y.push([ch ? 1 : 0, k, 0, 0, 0]); if (ch) { this.st.dir = k; this.st.held = 0; } else this.st.held += TICK * DT;
      s.t++; if (M.vis) { s.vis++; s.dist += dist; s.see++; s.fireVis += shot; } if (k) s.move++; if (k === 1 || k === 2 || k === 8) s.fwd++; if (k >= 4 && k <= 6) s.back++; if (k >= 2 && k <= 4) s.right++; if (k >= 6) s.left++; const sd = k >= 2 && k <= 4 ? 1 : k >= 6 ? -1 : 0; if (sd && sd !== this.side) { if (this.side) s.flips++; this.side = sd; } s.fire += shot; s.dash += this.dash; this.fire = this.dash = this.load = 0;
    }
    done(M) { const f = M.f[this.i], s = this.stat, n = Math.max(1, s.t), v = Math.max(1, s.vis); return { X: this.X, Y: this.Y, eye: this.eye, loads: this.loads, sum: { n: s.t, dist: s.vis > 5 ? s.dist / v : null, move: s.move / n, fwd: s.fwd / n, back: s.back / n, lean: (s.right - s.left) / Math.max(1, s.right + s.left), flips: s.flips / n * 10, fire: s.fireVis / v, dash: s.dash / n * 10, loadAt: s.load ? s.loadAt / s.load : null, hide: 1 - s.vis / n, react: s.reactN ? s.react / s.reactN : null, acc: f.shots > 4 ? f.hits / f.shots : null, head: f.hits > 2 ? f.heads / f.hits : null, win: M.win === this.i ? 1 : 0 } }; }
  };

  // ---- 손: 조준이 상대를 따라가는 빠르기, 늦게 반응하는 만큼, 떨림
  const HAND = { K: 7.5, lag: .15, V: .55, off: 0, noise: .55, corr: .8, max: 9, pitch: 0, pn: .02, seek: .6, w: 40 };
  D.fitHand = function (logs) { // 조준 속도 = K × (늦게 본 어긋남) + V × (상대가 옆으로 흐르는 속도) + 떨림
    const dt = DT * 2; let best = null; const H0 = HAND, lagS = [1, 2, 3, 4, 5, 6, 7, 8, 9]; for (const lag of lagS) { const S = [[0, 0, 0], [0, 0, 0], [0, 0, 0]], b = [0, 0, 0]; let yy = 0, n = 0; for (const L of logs) for (let i = lag; i < L.length; i++) { if (!L[i][0] || !L[i - lag][0]) continue; const e = L[i - lag][1]; if (Math.abs(e) > .9) continue; const x = [e, L[i - lag][2], 1], y = L[i][3] / dt; for (let p = 0; p < 3; p++) { b[p] += x[p] * y; for (let q = 0; q < 3; q++) S[p][q] += x[p] * x[q]; } yy += y * y; n++; } if (n < 40) continue; const P = [.4, 3, 30], p0 = [H0.K, H0.V, 0]; for (let p = 0; p < 3; p++) { S[p][p] += P[p]; b[p] += P[p] * p0[p]; yy += P[p] * p0[p] * p0[p]; } const c = solve(S, b); const res = (yy - c[0] * b[0] - c[1] * b[1] - c[2] * b[2]) / n; if (!best || res < best.res * .999) best = { res, lag, c, n }; }
    const o = Object.assign({}, H0); if (!best) return o; o.K = clamp(best.c[0], 1.5, 25); o.V = clamp(best.c[1], -.3, 1.5); o.off = clamp(best.c[2] / o.K, -.1, .1); o.lag = best.lag * dt; o.noise = clamp(Math.sqrt(Math.max(.01, best.res)), .08, 3); let a = 0, c = 0, prev = 0, mx = [], ps = 0, pp = 0, pn = 0, sk = 0, sn = 0; for (const L of logs) { prev = 0; for (let i = best.lag; i < L.length; i++) { const y = L[i][3] / dt; if (Math.abs(y) > 1) mx.push(Math.abs(y)); if (L[i][0]) { ps += L[i][6]; pp += L[i][6] ** 2; pn++; } else if (L[i][5] < 8 && Math.abs(wrap(L[i][4] - L[i][5])) > .5) { sk += Math.abs(L[i][4]) < Math.abs(L[i][5]) ? 1 : 0; sn++; } if (L[i][0] && L[i - best.lag][0] && Math.abs(L[i - best.lag][1]) < .9) { const e = y - o.K * L[i - best.lag][1] - o.V * L[i - best.lag][2]; a += e * prev; c += prev * prev; prev = e; } else prev = 0; } } o.corr = clamp(a / (c + 1e-9), 0, .97); mx.sort((x, y) => x - y); if (mx.length > 20) o.max = clamp(mx[Math.floor(mx.length * .97)] * 1.15, 3, 26); if (pn > 30) { o.pitch = clamp(ps / pn, -.1, .12); o.pn = clamp(Math.sqrt(Math.max(1e-6, pp / pn - (ps / pn) ** 2)), .004, .08); } o.seek = (sk + 6) / (sn + 10); o.w = best.n; return o;
  };
  function solve(S, b) { const A = S.map((r, i) => [...r, b[i]]), n = 3; for (let i = 0; i < n; i++) { let p = i; for (let j = i + 1; j < n; j++) if (Math.abs(A[j][i]) > Math.abs(A[p][i])) p = j; [A[i], A[p]] = [A[p], A[i]]; for (let j = 0; j < n; j++) if (j !== i) { const k = A[j][i] / A[i][i]; for (let q = i; q <= n; q++) A[j][q] -= k * A[i][q]; } } return A.map((r, i) => r[n] / r[i]); }

  // 결정을 몸으로 옮기는 바탕 실력: 고른 쪽으로 걷되 벽에 비비지 않고, 손 숫자대로 겨눔
  D.Body = class {
    constructor(M, i, hand, r) { this.M = M; this.i = i; this.h = hand; this.r = r; this.buf = []; this.nz = 0; this.pz = 0; this.dir = 0; this.held = 0; this.go = { fire: 0, dash: 0, reload: 0 }; }
    drive() {
      const M = this.M, f = M.f[this.i], o = M.f[1 - this.i], I = f.in, h = this.h, L = M.last[this.i], bx = Math.atan2(L[1] - f.z, L[0] - f.x); this.buf.push([M.vis ? wrap(Math.atan2(o.z - f.z, o.x - f.x) - 0) : null, o.x, o.z]); const n = Math.round(h.lag / DT), old = this.buf[Math.max(0, this.buf.length - 1 - n)]; if (this.buf.length > 60) this.buf.shift();
      if (M.n % 2 === 0) this.nz = this.nz * h.corr + CC.gauss(this.r) * h.noise * Math.sqrt(1 - h.corr * h.corr); let rate, tp;
      if (M.vis && old[0] !== null) { const past = this.ya ? this.ya[Math.max(0, this.ya.length - 1 - n)] : f.a, e = wrap(old[0] - past), dist = Math.hypot(o.x - f.x, o.z - f.z), w = ((o.vz * Math.cos(bx) - o.vx * Math.sin(bx)) - (f.vz * Math.cos(bx) - f.vx * Math.sin(bx))) / Math.max(1, dist); rate = h.K * (e + h.off) + h.V * w + this.nz; tp = Math.atan2(1.15 - EYE, dist) + h.pitch + this.pz * h.pn; }
      else { const mv = Math.hypot(f.vx, f.vz) > 1 ? Math.atan2(f.vz, f.vx) : bx, t = this.watch ? bx : mv; if (M.n % 50 === 0) this.watch = this.r() < h.seek; rate = wrap(t - f.a) * 5 + this.nz * .3; tp = -.03; } (this.ya = this.ya || []).push(f.a); if (this.ya.length > 60) this.ya.shift();
      if (M.n % 14 === 0) this.pz = CC.gauss(this.r); I.yaw = clamp(rate, -h.max, h.max) * DT; I.pitch = clamp((tp - f.p) * 9, -5, 5) * DT;
      if (this.dir) { let a = bx + (this.dir - 1) * TAU / 8; const free = q => D.ray(M.A, f.x, f.z, Math.cos(q), Math.sin(q), 1.4); if (free(a) < .62) { for (const q of [.5, -.5, .95, -.95, 1.4, -1.4]) if (free(a + q) > .9) { a += q; break; } } a -= f.a; I.f = Math.cos(a); I.s = Math.sin(a); } else I.f = I.s = 0; I.fire = this.go.fire; I.dash = this.go.dash; I.reload = this.go.reload; this.go.dash = this.go.reload = 0;
    }
  };

  // ---- 분신
  const act = { lin: y => y, sig: CC.sig };
  D.Copy = class {
    constructor(o) { this.base = o && o.base || (root.CC_ARENA ? CC.unpackWeights(root.CC_ARENA.w) : net.fresh(CC.rng(3))); this.reset(); }
    reset() { this.w = this.base.slice(); this.z = new Float32Array(NZ); this.top = null; this.logs = []; this.hand = Object.assign({}, HAND); this.rounds = 0; }
    add(log) { this.logs.push(log); if (this.logs.length > 12) this.logs.shift(); this.rounds++; return this; }
    // 방금 판이 분신의 짐작과 많이 달랐으면(gap) 예전 판을 덜 믿음. 사람은 하면서 바뀌므로
    shift(gap) { this.odd = gap; const k = gap > D.ODD ? clamp((D.ODD / gap) ** 5, .06, .6) : 1; for (const L of this.logs) L.k = (L.k == null ? 1 : L.k) * k; if (k < 1) { this.w = this.base.slice(); this.z.fill(0); } /* 굳은 버릇을 풀고 처음부터 다시 맞춤 */ return this; }
    learn(o) {
      o = Object.assign({ styleSteps: 90, fineSteps: 170, batch: 160, seed: 1 }, o); const R = []; this.logs.forEach((L, j) => { const age = Math.pow(.88, this.logs.length - 1 - j) * (L.k == null ? 1 : L.k); L.X.forEach((x, i) => R.push([x, L.Y[i], age * (x[0] > .5 ? 2.2 : 1)])); }); if (R.length < 15) return this; this.hand = D.fitHand(this.logs.map(L => L.eye)); const lo = this.logs.flatMap(L => L.loads || []); this.top = lo.length > 1 ? Math.max(...lo) : null; /* 장전은 드문 일이라, 총알이 이보다 많이 남았을 때는 안 하는 것만 따로 외움 */ const r = CC.rng(o.seed * 91 + R.length), S = D.trainer(this.w.length);
      for (const [steps, fine] of [[o.styleSteps, false], [o.fineSteps, true]]) { const az = new CC.Adam(NZ), aw = new CC.Adam(this.w.length), gz = new Float32Array(NZ); for (let s = 0; s < steps; s++) { S.g.fill(0); gz.fill(0); let sum = 0; for (let b = 0; b < o.batch; b++) { const q = R[Math.floor(r() * R.length)]; S.row(this.w, q[0], q[1], this.z, 0, gz, q[2]); sum += q[2]; } for (let i = 0; i < NZ; i++) gz[i] += this.z[i] * sum * .006; const fade = 1 - .7 * s / steps; az.step(this.z, gz, (fine ? .01 : .07) * fade, 1 / sum); if (fine) { for (let i = 0; i < S.g.length; i++) S.g[i] += (this.w[i] - this.base[i]) * sum * .006; aw.step(this.w, S.g, .0016 * fade, 1 / sum); } } } return this;
    }
    fighter(M, i, seed) { return new D.Brain(M, i, this, CC.rng(seed || 1)); }
  };
  // 한 줄 배우기: 방향을 바꿀지, 어느 쪽으로, 쏠지, 대시할지, 장전할지
  D.trainer = function (size) { const g = new Float32Array(size), h1 = new Float32Array(NH), h2 = new Float32Array(NH), y = new Float32Array(NO), e = new Float32Array(NO), d1 = new Float32Array(NH), d2 = new Float32Array(NH); return { g, y, loss: 0, row(w, x, Y, z, zp, gz, k) { net.forward(w, x, 0, z, zp, h1, h2, y); e.fill(0); const s = CC.sig; e[0] = (s(y[0]) - Y[0]) * k; if (Y[0]) { let m = -1e9, t = 0; for (let j = 0; j < 9; j++) m = Math.max(m, y[1 + j]); for (let j = 0; j < 9; j++) t += Math.exp(y[1 + j] - m); for (let j = 0; j < 9; j++) e[1 + j] = (Math.exp(y[1 + j] - m) / t - (j === Y[1] ? 1 : 0)) * k; } e[10] = (s(y[10]) - Y[2]) * k; e[11] = (s(y[11]) - Y[3]) * k; e[12] = x[6] ? 0 : (s(y[12]) - Y[4]) * k; net.backward(w, g, x, 0, z, zp, h1, h2, e, gz, zp, d1, d2); this.loss += -Math.log(Math.max(1e-6, Y[0] ? s(y[0]) : 1 - s(y[0]))) - Math.log(Math.max(1e-6, Y[2] ? s(y[10]) : 1 - s(y[10]))); } }; };
  D.Brain = class {
    constructor(M, i, copy, r) { this.M = M; this.i = i; this.c = copy; this.r = r; this.body = new D.Body(M, i, copy.hand, r); this.x = new Float32Array(NF); this.h1 = new Float32Array(NH); this.h2 = new Float32Array(NH); this.y = new Float32Array(NO); this.st = { dir: 0, held: 0 }; }
    act() { const M = this.M, r = this.r, B = this.body, y = this.y; if (M.n % TICK === 0) { D.sense(M, this.i, this.x, 0, this.st); net.forward(this.c.w, this.x, 0, this.c.z, 0, this.h1, this.h2, y); if (r() < CC.sig(y[0])) { let m = -1e9, t = 0; for (let j = 0; j < 9; j++) if (j !== this.st.dir) m = Math.max(m, y[1 + j]); const p = []; for (let j = 0; j < 9; j++) { const q = j === this.st.dir ? 0 : Math.exp(y[1 + j] - m); p.push(q); t += q; } let u = r() * t, k = 0; while (k < 8 && (u -= p[k]) > 0) k++; this.st.dir = k; this.st.held = 0; } else this.st.held += TICK * DT; B.dir = this.st.dir; B.go.fire = r() < CC.sig(y[10]) ? 1 : 0; B.go.dash = r() < CC.sig(y[11]) ? 1 : 0; B.go.reload = (this.c.top == null || M.f[this.i].ammo <= this.c.top + 1) && r() < CC.sig(y[12]) ? 1 : 0; } B.drive(); }
  };

  // ---- 바탕을 키울 때 쓰는 연습용 싸움꾼: 숫자로 정한 성격
  D.randomStyle = r => { const g = CC.gauss; return { want: clamp(8.5 + g(r) * 4.2, 1.8, 20), tol: 1 + r() * 2.5, strafe: .25 + r() * r() * 2.2, side: clamp(g(r) * .35, -.85, .85), idle: r() < .3 ? r() * .7 : r() * .12, shy: r(), burst: .15 + r() * 1.5, rest: r() < .35 ? .05 : r() * .9, aimed: .03 + r() * r() * .45, load: r() < .4 ? 0 : Math.floor(r() * 20), dash: r() * r() * .28, hunt: .25 + r() * .75, hand: { K: 3 + r() * 12, lag: .07 + r() * .2, V: r(), off: g(r) * .012, noise: .12 + r() * .9, corr: .5 + r() * .45, max: 5 + r() * 14, pitch: r() < .3 ? .035 : g(r) * .015, pn: .008 + r() * .035, seek: r() } }; };
  D.Planner = class {
    constructor(M, i, q, r) { this.M = M; this.i = i; this.q = q; this.r = r; this.body = new D.Body(M, i, q.hand, r); this.until = 0; this.s = r() < .5 ? 1 : -1; this.b = 0; this.on = false; }
    act() { const M = this.M, f = M.f[this.i], o = M.f[1 - this.i], q = this.q, r = this.r, B = this.body, t = M.t, L = M.last[this.i], dist = Math.hypot(L[0] - f.x, L[1] - f.z), bx = Math.atan2(L[1] - f.z, L[0] - f.x);
      if (M.n % TICK === 0) {
        const flee = q.shy > .45 && (f.hp < 45 * q.shy + 10 && f.hp < o.hp || f.load > 0); if (t >= this.until) { this.until = t + q.strafe * (.4 + 1.2 * r()); this.s = r() < .5 + q.side * .5 ? 1 : -1; this.stand = r() < q.idle; }
        let k = 0; const far = M.vis ? dist - q.want : q.hunt > r() || this.push > t ? 6 : -1; if (!M.vis && far === 6 && !(this.push > t)) this.push = t + .8; const fw = far > q.tol ? 1 : far < -q.tol ? -1 : 0; if (flee && M.vis) { let bk = -1; for (let j = 0; j < 8; j++) { const a = bx + j * TAU / 8, w = D.ray(M.A, f.x, f.z, Math.cos(a), Math.sin(a), 6), s = Math.min(3, w - .5); if (s > .8 && !D.sees(M.A, f.x + Math.cos(a) * s, f.z + Math.sin(a) * s, L[0], L[1])) { bk = j; if (r() < .5) break; } } k = bk >= 0 ? bk + 1 : this.s > 0 ? 4 : 6; } else if (flee) k = 0; else if (this.stand && M.vis) k = 0; else k = fw > 0 ? (this.s > 0 ? 2 : 8) : fw < 0 ? (this.s > 0 ? 4 : 6) : M.vis ? (this.s > 0 ? 3 : 7) : 0; if (!M.vis && k && r() < .5) k = 1; if (k !== B.dir && (t - (this.ct || 0) > .18 || flee)) { B.dir = k; this.ct = t; }
        const e = Math.abs(wrap(Math.atan2(o.z - f.z, o.x - f.x) - f.a)); if (t > this.b) { this.on = !this.on; this.b = t + (this.on ? q.burst : q.rest) * (.5 + r()); } B.go.fire = M.vis && e < q.aimed + .5 / Math.max(1, dist) && this.on ? 1 : 0; B.go.reload = !M.vis && f.ammo < q.load && f.load <= 0 ? 1 : 0; B.go.dash = r() < q.dash * (f.hurt > 0 ? 1.6 : .35) * .3 ? 1 : 0;
      } B.drive(); }
  };

  // ---- 시험용 가짜 사람: 규칙이 저마다 다른 상태 기계
  const hand = (K, lag, noise, o) => Object.assign({}, HAND, { K, lag, noise, V: .6, corr: .75, max: 11, pn: .018 }, o); D.PEOPLE = {
    rusher: { name: '돌격이', hand: hand(9, .16, .8), f(s) { return s.vis ? (s.dist > 3 ? (s.t % 1.1 < .55 ? 2 : 8) : s.t % .8 < .4 ? 3 : 7) : 1; }, fire: s => s.err < .3, dash: s => s.vis && s.dist > 6 && s.r() < .09, load: s => s.ammo < 3 },
    camper: { name: '숨은이', hand: hand(8, .17, .4), f(s) { if (s.vis) return s.t - s.seenAt > 1.1 || s.hurt ? s.cover : 0; return s.t - s.lostAt < 1.6 ? 0 : s.t - s.lostAt < 2.3 ? s.peek : 1; }, fire: s => s.err < .06, dash: s => s.hurt && s.r() < .1, load: s => !s.vis && s.ammo < 20 },
    circler: { name: '맴돌이', hand: hand(7, .19, .6), f(s) { return s.vis ? s.dist > 8 ? 2 : s.dist < 5 ? 4 : 3 : 2; }, fire: s => s.err < .16, dash: s => s.r() < .02, load: s => s.ammo < 8 && !s.vis },
    sniper: { name: '멀찍이', hand: hand(11, .2, .22, { pitch: .034, pn: .01 }), f(s) { return s.vis ? s.dist < 13 ? 5 : 0 : s.t - s.lostAt > 2 ? 1 : 0; }, fire: s => s.err < .025 && s.t % .55 < .2, dash: s => s.vis && s.dist < 7 && s.r() < .12, load: s => !s.vis && s.ammo < 16 },
    sprayer: { name: '난사꾼', hand: hand(5, .2, 1.3, { max: 7 }), f(s) { return s.vis ? s.t % 1.6 < .8 ? 3 : 7 : 1; }, fire: s => s.vis || s.t - s.lostAt < 1, dash: s => false, load: s => false },
    dancer: { name: '춤꾼', hand: hand(8, .15, .7), f(s) { return s.vis ? s.t % .5 < .25 ? 3 : 7 : s.t % .8 < .4 ? 2 : 8; }, fire: s => s.err < .12, dash: s => s.vis && s.r() < .07, load: s => s.ammo < 6 }
  };
  D.Person = class {
    constructor(M, i, q, r) { this.M = M; this.i = i; this.q = q; this.r = r; this.body = new D.Body(M, i, q.hand, r); this.s = { r, seenAt: 0, lostAt: 0, vis: false, cover: 5, peek: 3 }; this.wait = []; this.was = 0; }
    act() { const M = this.M, f = M.f[this.i], o = M.f[1 - this.i], s = this.s, B = this.body; if (M.n % 3 === 0) { if (M.vis !== s.vis) { if (M.vis) s.seenAt = M.t; else s.lostAt = M.t; } s.vis = M.vis; s.t = M.t; const L = M.last[this.i], bx = Math.atan2(L[1] - f.z, L[0] - f.x); s.dist = Math.hypot(L[0] - f.x, L[1] - f.z); s.err = Math.abs(wrap(Math.atan2(o.z - f.z, o.x - f.x) - f.a)); s.ammo = f.ammo; s.hurt = f.hurt > 0; if (M.n % 24 === 0) for (const j of [2, 6, 3, 5, 4]) { const a = bx + j * TAU / 8, w = Math.min(3, D.ray(M.A, f.x, f.z, Math.cos(a), Math.sin(a), 6) - .5); if (w > .8 && !D.sees(M.A, f.x + Math.cos(a) * w, f.z + Math.sin(a) * w, L[0], L[1])) { s.cover = j + 1; s.peek = (j + 4) % 8 + 1; break; } }
      this.wait.push([M.t + .13 + this.r() * .06, this.q.f(s), M.vis && this.q.fire(s) || !M.vis && this.q.name === '난사꾼' && this.q.fire(s) ? 1 : 0, this.q.dash(s) ? 1 : 0, this.q.load(s) ? 1 : 0]); } while (this.wait.length && this.wait[0][0] <= M.t) { const w = this.wait.shift(); B.dir = w[1]; B.go.fire = w[2]; if (w[3]) B.go.dash = 1; if (w[4]) B.go.reload = 1; } B.drive(); }
  };
  // 한 판을 화면 없이 돌림. make(M, i) → act()가 있는 싸움꾼
  D.fight = function (A, a, b, seed, both) { const M = new D.Match(A, CC.rng(seed)), p = a(M, 0), q = b(M, 1), L = new D.Log(0), K = both && new D.Log(1); while (!M.over) { p.act(); q.act(); L.note(M); if (K) K.note(M); M.step(); M.events.length = 0; } const o = L.done(M); if (both) o.other = K.done(M); o.time = M.t; o.hp = [M.f[0].hp, M.f[1].hp]; return o; };

  // ---- 닮은 정도: 싸움 버릇 열두 가지
  const KEYS = D.KEYS = { dist: 2.6, move: .14, fwd: .13, back: .1, lean: .34, flips: 2.6, fire: .17, dash: .45, loadAt: 4.5, hide: .14, react: .12, head: .13 };
  D.meanSum = list => { const o = {}; for (const k of [...Object.keys(KEYS), 'acc', 'win']) { let a = 0, n = 0; for (const s of list) { const v = s[k]; if (v == null) continue; a += v * s.n; n += s.n; } o[k] = n ? a / n : null; } return o; };
  // 버릇을 사람 말로. mine, copy는 숫자 묶음, crowd는 남들의 숫자 묶음들
  D.describe = function (a, c, crowd) {
    const mean = k => { const v = crowd.map(q => q[k]).filter(x => x != null); return v.length ? v.reduce((x, y) => x + y, 0) / v.length : null; }, R = Math.round, out = [], P = v => R(v * 100) + '%', add = (k, f) => { const m = mean(k); if (a[k] == null || m == null) return; const [text, num, cn] = f(a[k] - m, a[k], c && c[k]); out.push({ key: k, z: Math.abs(a[k] - m) / KEYS[k], text, num, copyNum: c && c[k] != null ? cn : '' }); };
    add('dist', (d, v, u) => [d > 0 ? '멀리 떨어져서 싸워요' : '바짝 붙어서 싸워요', `평균 ${v.toFixed(1)} m 거리에서 싸워요`, `${(u || 0).toFixed(1)} m`]); add('move', (d, v, u) => [d > 0 ? '쉬지 않고 움직여요' : '멈춰 서서 싸워요', `판의 ${P(v)}를 움직여요`, P(u)]); add('fwd', (d, v, u) => [d > 0 ? '앞으로 밀고 들어가요' : '좀처럼 다가가지 않아요', `판의 ${P(v)}는 다가가는 중이에요`, P(u)]); add('back', (d, v, u) => [d > 0 ? '물러서면서 싸워요' : '물러서지 않아요', `판의 ${P(v)}는 물러서는 중이에요`, P(u)]);
    add('lean', (d, v, u) => [v > 0 ? '오른쪽으로 피하는 편이에요' : '왼쪽으로 피하는 편이에요', `옆걸음이 ${v > 0 ? '오른쪽' : '왼쪽'}으로 ${P(Math.abs(v))} 쏠려요`, `${u > 0 ? '오른쪽' : '왼쪽'} ${P(Math.abs(u))}`]); add('flips', (d, v, u) => [d > 0 ? '좌우로 자주 방향을 바꿔요' : '한쪽으로 길게 움직여요', `10초에 ${v.toFixed(1)}번 방향을 바꿔요`, `${(u || 0).toFixed(1)}번`]); add('fire', (d, v, u) => [d > 0 ? '보이면 일단 쏴요' : '아껴서 쏴요', `상대가 보이는 시간의 ${P(v)}를 쏴요`, P(u)]); add('dash', (d, v, u) => [d > 0 ? '대시를 자주 써요' : '대시를 거의 안 써요', `10초에 ${v.toFixed(1)}번 써요`, `${(u || 0).toFixed(1)}번`]);
    add('loadAt', (d, v, u) => [d > 0 ? '총알이 남아도 미리 채워요' : '총알을 거의 다 쓰고 채워요', `평균 ${R(v)}발 남았을 때 채워요`, `${R(u)}발`]); add('hide', (d, v, u) => [d > 0 ? '숨어 있는 시간이 길어요' : '몸을 드러내고 싸워요', `판의 ${P(v)}는 상대 눈에 안 보여요`, P(u)]); add('react', (d, v, u) => [d > 0 ? '천천히 겨눠요' : '빨리 겨눠요', `보이고 ${v.toFixed(2)}초 만에 겨눠요`, `${(u || 0).toFixed(2)}초`]); add('head', (d, v, u) => [d > 0 ? '머리를 노려요' : '몸통을 노려요', `맞힌 것 중 ${P(v)}가 머리예요`, P(u)]); return out.sort((x, y) => y.z - x.z);
  };
  D.freeze = c => ({ w: c.w.slice(), z: c.z.slice(), hand: Object.assign({}, c.hand), top: c.top, rounds: c.rounds }); D.fromFrozen = o => { const c = Object.create(D.Copy.prototype); return Object.assign(c, o, { logs: [] }); };
  D.gap = (a, b) => { let s = 0, n = 0; for (const k in KEYS) { if (a[k] == null || b[k] == null) continue; s += Math.min(3, Math.abs(a[k] - b[k]) / KEYS[k]); n++; } return n ? s / n : 3; };
});
