// 길: 가운데 선, 너비, 높낮이, 그리고 "가장 완만한 줄"과 그 줄의 한계 속도
CC_PART(function (root) {
  'use strict';
  const CC = root.CC, TAU = Math.PI * 2;
  CC.rng = function (seed) { let a = seed >>> 0 || 1; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
  CC.gauss = r => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(TAU * r());
  CC.clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  CC.wrap = a => { a = (a + Math.PI) % TAU; if (a < 0) a += TAU; return a - Math.PI; };
  const clamp = CC.clamp, DS = CC.DS = 2, STEP = CC.STEP = 2; // 가운데 선은 2 m 간격, 기록과 계획은 그 두 칸(4 m)마다
  CC.RUNOFF = 6.5; CC.GRIP = 1.32; const G = 9.81;

  function spline(pts, n) { // 닫힌 캣멀롬 곡선을 같은 간격 점 n개로
    const m = pts.length, fine = [], K = 24;
    for (let i = 0; i < m; i++) {
      const p0 = pts[(i + m - 1) % m], p1 = pts[i], p2 = pts[(i + 1) % m], p3 = pts[(i + 2) % m];
      for (let k = 0; k < K; k++) { const t = k / K, a = t * t, b = a * t; fine.push([0, 1].map(j => .5 * (2 * p1[j] + (p2[j] - p0[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * a + (3 * p1[j] - p0[j] - 3 * p2[j] + p3[j]) * b))); }
    }
    return resample(fine, n);
  }
  function lengthOf(p) { let L = 0; for (let i = 0; i < p.length; i++) { const q = p[(i + 1) % p.length]; L += Math.hypot(q[0] - p[i][0], q[1] - p[i][1]); } return L; }
  function resample(p, n) {
    const L = lengthOf(p); n = n || 2 * Math.round(L / DS / 2); const out = [], step = L / n; let acc = 0, want = 0;
    for (let i = 0; i < p.length && out.length < n; i++) {
      const a = p[i], b = p[(i + 1) % p.length], d = Math.hypot(b[0] - a[0], b[1] - a[1]);
      while (want <= acc + d && out.length < n) { const t = d ? (want - acc) / d : 0; out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); want += step; }
      acc += d;
    }
    while (out.length < n) out.push(p[0].slice());
    return out;
  }
  function curv(p) {
    const n = p.length, k = new Float64Array(n);
    for (let i = 0; i < n; i++) { const a = p[(i + n - 2) % n], b = p[i], c = p[(i + 2) % n], x1 = b[0] - a[0], y1 = b[1] - a[1], x2 = c[0] - b[0], y2 = c[1] - b[1]; k[i] = CC.wrap(Math.atan2(y2, x2) - Math.atan2(y1, x1)) / ((Math.hypot(x1, y1) + Math.hypot(x2, y2)) / 2); }
    return k;
  }
  function blur(a, r) { const n = a.length, o = new Float64Array(n); for (let i = 0; i < n; i++) { let s = 0, w = 0; for (let k = -r; k <= r; k++) { const g = 1 - Math.abs(k) / (r + 1); s += a[(i + k + n * 4) % n] * g; w += g; } o[i] = s / w; } return o; }
  CC.blur = blur;
  function ease(p, minR) { // 너무 급한 곳만 펴서 최소 반지름을 지킴
    for (let it = 0; it < 500; it++) {
      const k = curv(p), n = p.length; let bad = 0; const q = p.map(v => v.slice());
      for (let i = 0; i < n; i++) if (Math.abs(k[i]) > 1 / minR) { bad++; for (let j = -5; j <= 5; j++) { const m = (i + j + n) % n, a = p[(m + n - 3) % n], b = p[(m + 3) % n], w = .25 * (1 - Math.abs(j) / 6); q[m][0] += ((a[0] + b[0]) / 2 - p[m][0]) * w; q[m][1] += ((a[1] + b[1]) / 2 - p[m][1]) * w; } }
      if (!bad) return p; p = it % 10 === 9 ? resample(q) : q;
    }
    return p;
  }
  function tooClose(p, gap) { const n = p.length; for (let i = 0; i < n; i += 4) for (let j = i + 40; j < n; j += 4) { if (n - j + i < 40) break; if (Math.hypot(p[i][0] - p[j][0], p[i][1] - p[j][1]) < gap) return true; } return false; }

  CC.randomShape = function (seed) {
    for (let tryN = 0; tryN < 200; tryN++) {
      const r = CC.rng(seed * 7919 + tryN * 104729 + 13), n = 9 + Math.floor(r() * 5), R = 205 + r() * 55, ax = 1.0 + r() * .5, pts = [], ph = r() * TAU;
      for (let i = 0; i < n; i++) { const a = ph + (i + (r() - .5) * .62) / n * TAU, q = R * (.52 + r() * .68); pts.push([Math.cos(a) * q * ax, Math.sin(a) * q / Math.sqrt(ax)]); }
      let p = ease(spline(pts), 15); const L = lengthOf(p); if (L < 1300 || L > 2000 || tooClose(p, 40)) continue;
      const k = curv(p); let sharp = 0; for (const v of k) if (Math.abs(v) > 1 / 45) sharp++; if (sharp * DS < 120) continue;
      if (r() < .5) p.reverse();
      return resample(p);
    }
    throw new Error('길을 못 그림 ' + seed);
  };

  CC.trackId = s => [s.seed || 1, s.theme || 0, s.hills == null ? '' : s.hills].join('_');
  CC.makeTrack = function (spec) {
    const T = { id: CC.trackId(spec), name: spec.name || '', theme: spec.theme || 0, seed: spec.seed || 1, hillsIn: spec.hills };
    let p = CC.randomShape(spec.seed);
    const r = CC.rng((spec.seed || 1) * 31 + 5), n = T.n = p.length, L = T.L = lengthOf(p), ds = T.ds = L / n;
    const k = T.k = blur(blur(curv(p), 3), 2);
    // 출발선은 가장 긴 곧은 곳의 앞쪽에
    if (spec.start == null) { let best = 0, run = 0, end = 0; for (let i = 0; i < n * 2; i++) { if (Math.abs(k[i % n]) < 1 / 160) { if (++run > best && run < n) { best = run; end = i; } } else run = 0; } T.shift = (end - Math.round(best * .45) + n * 2) % n; } else T.shift = spec.start;
    const sh = T.shift; p = p.map((_, i) => p[(i + sh) % n]); T.k = k.map((_, i) => k[(i + sh) % n]);
    const F = () => new Float64Array(n); T.x = F(); T.z = F(); T.a = F(); T.nx = F(); T.nz = F(); T.y = F(); T.grade = F(); T.kv = F(); T.bank = F(); T.hw = F();
    for (let i = 0; i < n; i++) { T.x[i] = p[i][0]; T.z[i] = p[i][1]; }
    for (let i = 0; i < n; i++) { const a = (i + n - 1) % n, b = (i + 1) % n; T.a[i] = Math.atan2(T.z[b] - T.z[a], T.x[b] - T.x[a]); T.nx[i] = -Math.sin(T.a[i]); T.nz[i] = Math.cos(T.a[i]); }
    const hills = spec.hills == null ? 6 + r() * 8 : spec.hills, w = [1, 2, 3, 4].map(f => [f, r() * TAU, (r() * .8 + .3) / (f * f * .55 + .45)]); let ms = 0; for (const q of w) ms += q[2];
    for (let i = 0; i < n; i++) { let y = 0; for (const q of w) y += Math.sin(q[0] * TAU * i / n + q[1]) * q[2] / ms; T.y[i] = y * hills; T.hw[i] = (spec.hw || 5.6) + .7 * Math.sin(TAU * 2 * i / n + w[0][1]); }
    for (let i = 0; i < n; i++) { const a = T.y[(i + n - 3) % n], b = T.y[(i + 3) % n]; T.grade[i] = (b - a) / (6 * ds); T.kv[i] = (a + b - 2 * T.y[i]) / (9 * ds * ds); }
    T.bank = blur(T.k.map(v => clamp(v * 2.2, -.07, .07)), 8);
    T.m = n / STEP; T.dm = ds * STEP;
    T.line = bestLine(T); T.vmax = limitSpeed(T, T.line);
    T.corners = findCorners(T);
    return T;
  };

  // 안쪽 바깥쪽을 다 써서 가장 완만하게 도는 줄 (성긴 간격에서 촘촘한 간격으로)
  function bestLine(T) {
    const n = T.n; let d = new Float64Array(n);
    for (const g of [16, 8, 4, 2]) {
      const idx = []; for (let i = 0; i < n; i += g) idx.push(i); const m = idx.length, it = g === 16 ? 600 : 260;
      const px = i => T.x[i] + T.nx[i] * d[i], pz = i => T.z[i] + T.nz[i] * d[i];
      for (let q = 0; q < it; q++) for (let j = 0; j < m; j++) {
        const i = idx[j], a2 = idx[(j + m - 2) % m], a = idx[(j + m - 1) % m], b = idx[(j + 1) % m], b2 = idx[(j + 2) % m];
        const tx = (4 * (px(a) + px(b)) - px(a2) - px(b2)) / 6, tz = (4 * (pz(a) + pz(b)) - pz(a2) - pz(b2)) / 6, lim = T.hw[i] - 1.05;
        d[i] = clamp(d[i] + 1.25 * ((tx - T.x[i]) * T.nx[i] + (tz - T.z[i]) * T.nz[i] - d[i]), -lim, lim);
      }
      for (let j = 0; j < m; j++) { const a = idx[j], e = j + 1 < m ? idx[j + 1] : n, b = idx[(j + 1) % m]; for (let i = a + 1; i < e; i++) d[i] = d[a] + (d[b] - d[a]) * (i - a) / (e - a); }
    }
    return blur(d, 2);
  }
  // 어떤 줄(d)을 따라갈 때 타이어가 버티는 가장 빠른 속도. 감속과 가속 힘도 따짐
  function limitSpeed(T, d, grip) {
    const n = T.n, v = new Float64Array(n), mu = (grip || 1) * CC.GRIP * .93, k = CC.lineCurv(T, d);
    for (let i = 0; i < n; i++) v[i] = Math.min(75, Math.sqrt(mu * G * (1 + .25 * Math.min(1, 1)) / Math.max(1e-4, Math.abs(k[i]))));
    for (let q = 0; q < 2; q++) {
      for (let i = n - 1; i >= 0; i--) { const j = (i + 1) % n, ay = v[j] * v[j] * Math.abs(k[j]), ax = Math.sqrt(Math.max(0, (mu * G) ** 2 - ay * ay)) * .92 + G * T.grade[i]; v[i] = Math.min(v[i], Math.sqrt(v[j] * v[j] + 2 * Math.max(1, ax) * T.ds)); }
      for (let i = 0; i < n; i++) { const j = (i + 1) % n, a = Math.min(8.2, 245 / Math.max(8, v[i])) - .00042 * v[i] * v[i] - G * T.grade[i]; v[j] = Math.min(v[j], Math.sqrt(Math.max(9, v[i] * v[i] + 2 * a * T.ds))); }
    }
    return v;
  }
  CC.limitSpeed = limitSpeed;
  CC.lineCurv = function (T, d) {
    const n = T.n, g = 3, k = new Float64Array(n), X = i => T.x[i] + T.nx[i] * d[i], Z = i => T.z[i] + T.nz[i] * d[i];
    for (let i = 0; i < n; i++) { const a = (i + n - g) % n, b = (i + g) % n, x1 = X(i) - X(a), z1 = Z(i) - Z(a), x2 = X(b) - X(i), z2 = Z(b) - Z(i); k[i] = CC.wrap(Math.atan2(z2, x2) - Math.atan2(z1, x1)) / ((Math.hypot(x1, z1) + Math.hypot(x2, z2)) / 2 + 1e-9); }
    return blur(k, 2);
  };
  function findCorners(T) { // 한계 속도가 움푹 꺼지는 곳 = 코너. i는 꼭짓점(가장 느린 곳), 4 m 칸으로 셈
    const n = T.n, out = [], v = T.vmax, k = T.k;
    for (let i = 0; i < n; i++) {
      if (v[i] > 50) continue; let low = true; for (let j = -14; j <= 14 && low; j++) { const q = (i + j + n) % n; if (v[q] < v[i] || v[q] === v[i] && j < 0) low = false; }
      if (!low) continue; let s = 0; for (let j = -5; j <= 5; j++) s += k[(i + j + n) % n];
      out.push({ i, side: s > 0 ? 1 : -1, v: v[i] });
    }
    out.forEach((c, j) => { const b = out[(j + 1) % out.length].i, a = out[(j + out.length - 1) % out.length].i; const gapA = ((c.i - a + n) % n || n), gapB = ((b - c.i + n) % n || n); c.from = Math.round((c.i - Math.min(70, gapA * .62) + n * 2) % n); c.to = Math.round((c.i + Math.min(40, gapB * .38)) % n); c.no = j + 1; });
    return out;
  }
  // 점 (x, z)이 길의 어디쯤인지. hint 근처만 찾고, 멀면 전체를 다시 찾음
  CC.locate = function (T, x, z, hint, o) {
    const n = T.n; let best = -1, bd = 1e18; const at = i => { const dx = x - T.x[i], dz = z - T.z[i], q = dx * dx + dz * dz; if (q < bd) { bd = q; best = i; } };
    if (hint >= 0) for (let j = -8; j <= 8; j++) at((hint + j + n) % n);
    if (hint < 0 || bd > 900) for (let i = 0; i < n; i++) at(i);
    const dx = x - T.x[best], dz = z - T.z[best], c = Math.cos(T.a[best]), s = Math.sin(T.a[best]); o = o || {};
    const along = dx * c + dz * s; o.i = best; o.d = -dx * s + dz * c; o.s = (best * T.ds + along + T.L) % T.L; o.a = T.a[best] + T.k[best] * along;
    return o;
  };
  CC.sample = (a, s, ds) => { const n = a.length, q = s / ds, i = Math.floor(q), t = q - i, A = a[(i % n + n) % n], B = a[((i + 1) % n + n) % n]; return A + (B - A) * t; };
});
