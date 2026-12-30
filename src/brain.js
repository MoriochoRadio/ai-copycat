// 분신의 머리. 길 모양을 보고 "나라면 어디로, 얼마나 빨리"를 답하는 작은 신경망과, 그것을 내 주행으로 고쳐 가는 학습
CC_PART(function (root) {
  'use strict';
  const CC = root.CC, clamp = CC.clamp;
  const KO = [-60, -40, -25, -12, 0, 10, 20, 32, 46, 64, 86, 115, 155], LO = [-36, -18, 0, 18, 38, 70], VO = [-40, -18, 0, 18, 38, 66, 100, 150];
  const F = CC.FEATS = KO.length + LO.length + VO.length + 3, Z = CC.STYLE = 8, H = 48, O = 3, IN = F + Z; CC.LV = .25;
  // 길 모양을 숫자 30개로. 앞뒤의 굽은 정도, 완만한 줄, 한계 속도, 오르막
  CC.features = function (T) {
    if (T.feats) return T.feats; const m = T.m, X = new Float32Array(m * F), kb = [CC.blur(T.k, 2), CC.blur(T.k, 5)], at = (a, i, o) => a[((i * 2 + Math.round(o / T.ds)) % T.n + T.n) % T.n];
    for (let i = 0; i < m; i++) {
      let p = i * F; for (const o of KO) X[p++] = Math.tanh(at(Math.abs(o) > 40 ? kb[1] : kb[0], i, o) * 32); for (const o of LO) X[p++] = at(T.line, i, o) / at(T.hw, i, o) * 1.3; for (const o of VO) X[p++] = Math.log(at(T.vmax, i, o) / 30) * 1.4;
      X[p++] = at(T.grade, i, 0) * 8; X[p++] = at(T.grade, i, 50) * 8; X[p++] = (T.hw[i * 2] - 5.6) * .7;
    }
    T.feats = X; T.vm = Float64Array.from({ length: m }, (_, i) => T.vmax[i * 2]); T.hm = Float64Array.from({ length: m }, (_, i) => T.hw[i * 2]); return X;
  };
  CC.mirrorRow = function (X, p, Y, q) { for (let i = 0; i < F; i++) Y[q + i] = i < KO.length + LO.length ? -X[p + i] : X[p + i]; };
  // 입력 F개와 성격 숫자 Z개를 받는 작은 신경망. 레이싱과 결투가 크기만 달리해서 같이 씀
  CC.makeNet = function (F, Z, H, O) {
    const IN = F + Z;
    // 앞으로 계산. h1, h2는 중간값(학습 때 씀)
    function forward(w, x, xp, z, zp, h1, h2, y) {
      let p = 0; for (let j = 0; j < H; j++) h1[j] = w[IN * H + j]; for (let i = 0; i < IN; i++) { const v = i < F ? x[xp + i] : z[zp + i - F]; if (v) for (let j = 0; j < H; j++) h1[j] += v * w[p + j]; p += H; } p += H; for (let j = 0; j < H; j++) h1[j] = Math.tanh(h1[j]);
      const b2 = p + H * H; for (let j = 0; j < H; j++) h2[j] = w[b2 + j]; for (let i = 0; i < H; i++) { const v = h1[i]; for (let j = 0; j < H; j++) h2[j] += v * w[p + j]; p += H; } p += H; for (let j = 0; j < H; j++) h2[j] = Math.tanh(h2[j]);
      for (let k = 0; k < O; k++) { let s = w[p + H * O + k]; for (let i = 0; i < H; i++) s += h2[i] * w[p + i * O + k]; y[k] = s; }
    }
    function backward(w, g, x, xp, z, zp, h1, h2, e, gz, gzp, d1, d2) { // e = 출력의 기울기
      const pO = IN * H + H + H * H + H, p2 = IN * H + H; for (let k = 0; k < O; k++) g[pO + H * O + k] += e[k];
      for (let i = 0; i < H; i++) { let s = 0; const v = h2[i], q = pO + i * O; for (let k = 0; k < O; k++) { s += e[k] * w[q + k]; g[q + k] += e[k] * v; } d2[i] = s * (1 - v * v); g[p2 + H * H + i] += d2[i]; }
      for (let i = 0; i < H; i++) { let s = 0; const v = h1[i], q = p2 + i * H; for (let j = 0; j < H; j++) { s += d2[j] * w[q + j]; g[q + j] += d2[j] * v; } d1[i] = s * (1 - v * v); g[IN * H + i] += d1[i]; }
      for (let i = 0; i < IN; i++) { const q = i * H; if (i < F) { const v = x[xp + i]; for (let j = 0; j < H; j++) g[q + j] += d1[j] * v; } else { const v = z[zp + i - F]; let s = 0; for (let j = 0; j < H; j++) { g[q + j] += d1[j] * v; s += d1[j] * w[q + j]; } if (gz) gz[gzp + i - F] += s; } }
    }
    const N = { forward, backward, F, Z, H, O, IN, size: IN * H + H + H * H + H + H * O + O }; N.fresh = r => { const w = new Float32Array(N.size), g = CC.gauss; let p = 0; const fill = (a, b, s) => { for (let i = 0; i < a * b; i++) w[p++] = g(r) * s / Math.sqrt(a); p += b; }; fill(IN, H, 1); fill(H, H, 1); fill(H, O, .3); return w; }; return N;
  };
  CC.net = CC.makeNet(F, Z, H, O); const forward = CC.net.forward, backward = CC.net.backward; CC.WEIGHTS = CC.net.size; CC.newWeights = CC.net.fresh;
  CC.Adam = class { constructor(n) { this.m = new Float32Array(n); this.v = new Float32Array(n); this.t = 0; } step(w, g, lr, n) { this.t++; const a = 1 - Math.pow(.9, this.t), b = 1 - Math.pow(.999, this.t), m = this.m, v = this.v; for (let i = 0; i < w.length; i++) { const q = g[i] * n; m[i] += (q - m[i]) * .1; v[i] += (q * q - v[i]) * .001; w[i] -= lr * (m[i] / a) / (Math.sqrt(v[i] / b) + 1e-7); } } };
  const huber = (e, c) => e > c ? c : e < -c ? -c : e, sig = v => 1 / (1 + Math.exp(-v)); CC.sig = sig;

  CC.packWeights = w => { let hi = 0; for (const v of w) hi = Math.max(hi, Math.abs(v)); const s = hi / 32767, b = new Uint8Array(w.length * 2); w.forEach((v, i) => { const q = Math.round(v / s) & 65535; b[i * 2] = q & 255; b[i * 2 + 1] = q >> 8; }); let t = ''; for (let i = 0; i < b.length; i += 4096) t += String.fromCharCode.apply(null, b.subarray(i, i + 4096)); return { s, b: btoa(t) }; };
  CC.unpackWeights = o => { const t = atob(o.b), w = new Float32Array(t.length / 2); for (let i = 0; i < w.length; i++) { let q = t.charCodeAt(i * 2) | t.charCodeAt(i * 2 + 1) << 8; if (q > 32767) q -= 65536; w[i] = q * o.s; } return w; };
  CC.baseWeights = () => root.CC_BASE ? CC.unpackWeights(root.CC_BASE.w) : CC.newWeights(CC.rng(1));

  // ---- 한 사람을 닮아 가는 분신
  const KEEP = 14; // 기억하는 바퀴 수
  CC.Copy = class {
    constructor(o) { o = o || {}; this.base = o.base || CC.baseWeights(); this.reset(); }
    reset() { this.w = this.base.slice(); this.z = new Float32Array(Z); this.laps = []; this.mem = {}; this.sd = { d: .16, v: .045 }; this.seen = 0; this.corr = 1; this.heavy = [1]; this.metres = 0; }
    // 한 바퀴(또는 달리는 중인 바퀴)의 기록을 넣음. r.w가 0인 칸은 배우지 않음
    add(T, r, live) {
      CC.features(T); const m = T.m, L = { T, d: new Float32Array(m), v: new Float32Array(m), slip: new Float32Array(m), w: new Float32Array(m), live: !!live }; let n = 0;
      for (let i = 0; i < m; i++) { if (!(r.w[i] > 0) || !(r.v[i] > 1)) continue; const off = r.v[i] < T.vm[i] * .3 || Math.abs(r.rel[i]) > 1.2 ? .1 : Math.abs(r.d[i]) > T.hm[i] + 1.2 ? .5 : 1; L.d[i] = clamp(r.d[i] / T.hm[i], -1.5, 1.5); L.v[i] = clamp(Math.log(r.v[i] / T.vm[i]) / CC.LV, -4, 2); L.slip[i] = clamp(r.beta[i] / .35, -2, 2); L.w[i] = off * r.w[i]; n++; }
      if (this.laps.length && this.laps[this.laps.length - 1].live) this.laps.pop(); L.n = n; if (!live) this.shift(L); if (n > 3) this.laps.push(L); if (this.laps.length > KEEP) this.laps.shift();
      if (!live) { this.seen += n / m; this.metres += n * T.dm; } this.confidence = this.seen + (live ? n / m : 0); return this;
    }
    // 사람은 늘 그대로가 아님. 평소 흔들리는 폭보다 훨씬 다르게 달렸으면 예전 바퀴를 덜 믿음
    shift(L) {
      const M = this.mem[L.T.id]; if (!M || this.seen < 1.5 || L.n < L.T.m * .8) return; const P = this.raw(L.T); let d = 0, v = 0, n = 0; for (let i = 0; i < L.T.m; i++) if (L.w[i] > .5) { d += Math.abs(L.d[i] - P.d[i] - M.d[i]); v += Math.abs(L.v[i] - P.v[i] - M.v[i]); n++; } if (!n) return;
      this.odd = Math.sqrt(((d / n / (this.sd.d * .8 + .02)) ** 2 + (v / n / (this.sd.v * .8 + .03)) ** 2) / 2); const k = this.odd > 1.45 ? clamp((1.45 / this.odd) ** 3, .12, 1) : 1; for (const q of this.laps) q.k = (q.k == null ? 1 : q.k) * k; if (k < 1) { this.w = this.base.slice(); this.z.fill(0); } // 굳은 버릇을 풀고 처음부터 다시 맞춤
    }
    age(j, f) { const q = this.laps[j].k; return Math.pow(f, this.laps.length - 1 - j) * (q == null ? 1 : q); }
    rows() { const R = []; this.laps.forEach((L, j) => { const age = this.age(j, .84); for (let i = 0; i < L.T.m; i++) if (L.w[i] > 0) R.push([L, i, age * L.w[i]]); }); return R; }
    // 배우기: 1) 성격 숫자 여덟 개 2) 신경망 전체를 조금 3) 이 길에서만의 버릇
    learn(o) {
      o = Object.assign({ styleSteps: 50, fineSteps: 90, batch: 192, seed: 1 }, o); const R = this.rows(); if (R.length < 6) return this; const r = CC.rng(o.seed * 977 + R.length), B = Math.min(o.batch, R.length), x = CC.net, h1 = new Float32Array(H), h2 = new Float32Array(H), y = new Float32Array(O), e = new Float32Array(O), d1 = new Float32Array(H), d2 = new Float32Array(H);
      const run = (steps, fine) => {
        const g = new Float32Array(this.w.length), gz = new Float32Array(Z), az = new CC.Adam(Z), aw = fine && new CC.Adam(this.w.length);
        for (let s = 0; s < steps; s++) {
          g.fill(0); gz.fill(0); let sum = 0;
          for (let b = 0; b < B; b++) { const q = R[Math.floor(r() * R.length)], L = q[0], i = q[1], w = q[2], X = L.T.feats; forward(this.w, X, i * F, this.z, 0, h1, h2, y); e[0] = huber(y[0] - L.d[i], .35) * w; e[1] = huber(y[1] - L.v[i], .6) * w * .8; e[2] = huber(y[2] - L.slip[i], .5) * w * .4; sum += w; backward(this.w, g, X, i * F, this.z, 0, h1, h2, e, gz, 0, d1, d2); }
          for (let i = 0; i < Z; i++) gz[i] += this.z[i] * sum * .003; const fade = 1 - .7 * s / steps; az.step(this.z, gz, (fine ? .01 : .09) * fade, 1 / sum);
          if (fine) { const pull = sum * .004; for (let i = 0; i < g.length; i++) g[i] += (this.w[i] - this.base[i]) * pull; aw.step(this.w, g, .0022 * fade, 1 / sum); }
        }
      };
      run(o.styleSteps, false); if (R.length > 60 && o.fineSteps) run(o.fineSteps, true);
      this.remember(); return this;
    }
    raw(T) { const X = CC.features(T), m = T.m, h1 = new Float32Array(H), h2 = new Float32Array(H), y = new Float32Array(O), P = { d: new Float32Array(m), v: new Float32Array(m), slip: new Float32Array(m) }; for (let i = 0; i < m; i++) { forward(this.w, X, i * F, this.z, 0, h1, h2, y); P.d[i] = y[0]; P.v[i] = y[1]; P.slip[i] = y[2]; } return P; }
    remember() { // 이 길에서 신경망의 짐작과 늘 어긋나는 만큼을 따로 외우고, 바퀴마다 흔들리는 폭도 잼
      const by = {}; this.laps.forEach((L, j) => { (by[L.T.id] = by[L.T.id] || { T: L.T, laps: [] }).laps.push([L, this.age(j, .8)]); }); let sd = 0, sv = 0, sw = 0, c1 = 0, c0 = 0; const heavy = [];
      for (const id in by) {
        const T = by[id].T, m = T.m, P = this.raw(T), M = this.mem[id] = { T }; for (const f of ['d', 'v', 'slip']) {
          const num = new Float64Array(m), den = new Float64Array(m); for (const [L, a] of by[id].laps) for (let i = 0; i < m; i++) if (L.w[i] > 0) { const w = a * L.w[i]; num[i] += w * clamp(L[f][i] - P[f][i], -1.2, 1.2); den[i] += w; }
          const N = CC.blur(num, 2), D = CC.blur(den, 2); M[f] = Float32Array.from(N, (v, i) => v / (D[i] + .45));
          if (f !== 'slip') for (const [L, a] of by[id].laps) { // 자기 자신은 빼고 비교한 어긋남
            let q = 0, qn = 0, prev = 0, pi = -9; const u = f === 'd' ? .16 : .3;
            for (let i = 0; i < m; i++) if (L.w[i] > .5) { const w = a * L.w[i], res = L[f][i] - P[f][i], oth = Math.max(0, D[i] - w * .4), e = clamp(res - (N[i] - w * .4 * res) / (oth + .45), -1, 1); if (f === 'd') { sd += e * e * a; sw += a; if (pi === i - 1) { c1 += e * prev; c0 += prev * prev; } prev = e; pi = i; } else sv += e * e * a; q += (e / u) ** 2; qn++; if (qn === 24) { heavy.push(Math.sqrt(q / 24)); q = qn = 0; } }
          }
        }
      }
      if (sw > 20) { this.sd.d = clamp(Math.sqrt(sd / sw), .02, .45); this.sd.v = clamp(Math.sqrt(sv / sw), .03, .8); this.corr = clamp(c1 / (c0 + 1e-9), .5, .97); } if (heavy.length > 5) { const mean = Math.sqrt(heavy.reduce((a, b) => a + b * b, 0) / heavy.length); this.heavy = heavy.slice(-90).map(v => clamp(v / mean, .2, 3)); }
    }
    // 이번 바퀴의 계획. 사람처럼 바퀴마다 조금씩 다름. shaky = 아직 못 배운 만큼의 비틀거림
    plan(T, o) {
      o = Object.assign({ seed: 1, noise: 1, memory: true }, o); const P = this.raw(T), m = T.m, M = o.memory && this.mem[T.id], r = CC.rng(o.seed * 7717 + 3), out = { d: new Float32Array(m), v: new Float32Array(m), slip: new Float32Array(m) };
      const wave = (span) => { const k = Math.max(2, Math.round(m * T.dm / span)), a = Array.from({ length: k }, () => CC.gauss(r) * this.heavy[Math.floor(r() * this.heavy.length)]); return i => { const q = i / m * k, j = Math.floor(q), t = q - j, s = t * t * (3 - 2 * t); return (a[j % k] * (1 - s) + a[(j + 1) % k] * s) * 1.18; }; };
      const span = clamp(-2.2 * T.dm / Math.log(this.corr), 14, 70), nd = wave(span), nv = wave(Math.max(40, span)), shy = o.shaky == null ? Math.exp(-(this.confidence || 0) * 5) : o.shaky, ph = r() * 9;
      for (let i = 0; i < m; i++) {
        let d = P.d[i] + (M ? M.d[i] : 0), v = P.v[i] + (M ? M.v[i] : 0); d += nd(i) * this.sd.d * o.noise; v += nv(i) * this.sd.v * o.noise;
        d = d * (1 - shy) + shy * Math.sin(i * .23 + ph) * .34; let u = T.vm[i] * Math.exp(v * CC.LV); u = u * (1 - shy) + shy * Math.min(T.vm[i] * .62, 24) * (1 + .1 * Math.sin(i * .11)); out.d[i] = clamp(d, -1.3, 1.3) * T.hm[i]; out.v[i] = clamp(u, 5, 80); out.slip[i] = clamp((P.slip[i] + (M ? M.slip[i] : 0)) * .35, -.7, .7) * (1 - shy);
      }
      return out;
    }
  };
});
// 옆에 다른 차가 있을 때의 버릇: 뒤차를 막나, 앞차를 얼마나 비켜서 지나가나. 둘 다 내 주행에서 숫자 하나씩으로 배움
CC_PART(function (root) {
  'use strict';
  const CC = root.CC, clamp = CC.clamp;
  CC.Craft = class {
    constructor(o) { this.o = Object.assign({ bxy: 0, bxx: 0, pxy: 0, pxx: 0, n: 0, bump: 0, pass: 0 }, o); }
    get block() { return clamp((this.o.bxy + .12 * 14) / (this.o.bxx + 14), -.4, .9); } // 1이면 뒤차 앞을 그대로 가로막음
    get wide() { return clamp((this.o.pxy + .85 * 14) / (this.o.pxx + 14), .6, 1.4); } // 1이면 앞차 옆을 딱 부딪치지 않을 만큼 비킴
    static view(me, op, usual) { const L = me.T.L; let g = op.s - me.s; if (g > L / 2) g -= L; if (g < -L / 2) g += L; const x = op.d - usual, need = 2.25; if (g < -4 && g > -20 && op.speed > me.speed - 2) return { k: 'b', x: clamp(x, -4, 4) }; if (g > -4 && g < 24) { const r = need - Math.abs(x); if (r > 0) return { k: 'p', x: (x > 0 ? -1 : 1) * r, g }; } return null; }
    // 사람이 평소 줄(usual)에서 얼마나 벗어났는지로 배움
    note(me, op, usual) { const q = CC.Craft.view(me, op, usual), o = this.o; if (!q) return; const y = clamp(me.d - usual, -5, 5), f = .995; if (q.k === 'b') { o.bxy = o.bxy * f + q.x * y; o.bxx = o.bxx * f + q.x * q.x; } else { o.pxy = o.pxy * f + q.x * y; o.pxx = o.pxx * f + q.x * q.x; } o.n++; }
    // 바로 앞이 막혔으면 들이받지 않게 속도를 맞춤(누구나 하는 바탕 실력)
    ease(me, op) { let g = op.s - me.s; const L = me.T.L; if (g > L / 2) g -= L; if (g < -L / 2) g += L; if (g < 3 || g > 26 || Math.abs(op.d - me.d) > 1.95) return 1; const close = me.speed - op.speed; return close > 0 && g < 5.2 + close * 1.1 ? clamp(op.speed / Math.max(1, me.speed) + (g - 5) * .02, .3, 1) : 1; }
    // 분신이 평소 줄에서 옆으로 옮길 만큼
    push(me, op, usual, now, dt) { const q = CC.Craft.view(me, op, usual); let want = 0; if (q) want = q.k === 'b' ? q.x * this.block : q.x * this.wide; const hw = me.T.hw[me.i] - .9; want = clamp(usual + want, -hw, hw) - clamp(usual, -hw, hw); return now + clamp(want - now, -dt * 3.6, dt * 3.6); }
  };
});
