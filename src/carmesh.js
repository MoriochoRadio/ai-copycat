// 차 모양과 데칼. 분신의 차에는 닮은 만큼만 내 데칼이 옮겨 붙습니다.
(function (root) {
  'use strict';
  const CC = root.CC, clamp = CC.clamp, L = 4.36, HALF = L / 2, WR = .335, AX = [1.24, -1.28], TRACKW = .8;
  const lerp = (pts, x) => { for (let i = 1; i < pts.length; i++) if (x <= pts[i][0]) { const a = pts[i - 1], b = pts[i], t = clamp((x - a[0]) / (b[0] - a[0]), 0, 1), s = t * t * (3 - 2 * t); return a[1] + (b[1] - a[1]) * s; } return pts[pts.length - 1][1]; };
  // 앞(+)에서 뒤(-)까지의 옆모습 숫자들
  const WIDE = [[-2.18, .8], [-1.9, .9], [-1.28, .955], [-.5, .9], [.4, .885], [1.24, .94], [1.8, .87], [2.1, .7], [2.18, .56]], BELT = [[-2.18, .8], [-1.95, .87], [-1.3, .92], [-.4, .86], [.7, .84], [1.25, .77], [1.8, .63], [2.18, .47]], SILL = [[-2.18, .42], [-1.85, .24], [-1.5, .19], [1.6, .17], [2.0, .2], [2.18, .26]];
  const ROOF = [[-1.95, .88], [-1.45, 1.0], [-.85, 1.18], [-.25, 1.245], [.15, 1.225], [.62, 1.06], [1.12, .8]], CABW = [[-1.95, .5], [-1.3, .64], [-.3, .72], [.4, .72], [1.12, .62]];

  function patch(nx, ny, f, uvf, drop) { // 격자를 곡면으로
    const pos = [], uv = [], idx = []; for (let i = 0; i <= nx; i++) for (let j = 0; j <= ny; j++) { const p = f(i / nx, j / ny); pos.push(...p); uv.push(...uvf(p, i / nx, j / ny)); }
    const at = (i, j) => i * (ny + 1) + j, P = k => [pos[k * 3], pos[k * 3 + 1], pos[k * 3 + 2]];
    for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { const a = at(i, j), b = at(i + 1, j), c = at(i, j + 1), d = at(i + 1, j + 1); if (drop && [a, b, c, d].every(k => drop(P(k)))) continue; idx.push(a, b, c, c, b, d); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
  }
  const inArch = p => AX.some(a => Math.hypot(p[0] - a, p[1] - WR - .02) < WR + .075);
  let shared = null;
  function geoms() {
    if (shared) return shared; const X = t => -HALF + t * L, S = {};
    // 옆면: 아래 문턱에서 허리선까지. u는 앞뒤, v는 위아래
    const side = s => patch(84, 14, (t, k) => { const x = X(s > 0 ? t : 1 - t), w = lerp(WIDE, x), y0 = lerp(SILL, x), y1 = lerp(BELT, x), y = y0 + (y1 - y0) * k, bulge = 1 - .11 * Math.pow(1 - k, 2.2) - .1 * Math.pow(k, 5) - .035 * Math.exp(-(((k - .42) / .12) ** 2)); return [x, y, s * w * bulge]; }, p => [(s > 0 ? (p[0] + HALF) / L : 1 - (p[0] + HALF) / L), .52 + clamp((p[1] - .15) / .8, 0, 1) * .46], inArch);
    S.sideR = side(1); S.sideL = side(-1);
    // 윗면: 보닛, 뒷덮개. 허리선에서 가운데로 살짝 솟음
    S.top = patch(72, 16, (t, k) => { const x = X(t), w = lerp(WIDE, x) * .9, y = lerp(BELT, x), q = 1 - k * 2, crown = (1 - Math.pow(Math.abs(q), 2.6)) * (x > .9 ? .085 : .05), vent = x > 1.25 && x < 1.65 && Math.abs(q) < .5 && Math.abs(q) > .18 ? -.018 : 0; return [x, y + crown + vent, q * w]; }, p => [(p[0] + HALF) / L, .03 + (1 - p[2]) / 2 * .44]);
    const cap = (x, s) => patch(1, 14, (t, k) => { const w = lerp(WIDE, x) * .89, y0 = lerp(SILL, x), y1 = lerp(BELT, x), q = k * 2 - 1; return [x + s * .015 * (1 - q * q), t ? y1 + (1 - Math.pow(Math.abs(q), 2.6)) * .05 : y0, s * q * -w]; }, () => [.5, .5]); S.nose = cap(HALF, 1); S.tail = cap(-HALF, -1); for (const g of [S.nose, S.tail]) { }
    // 지붕과 유리
    const cab = (t, k, grow) => { const x = -1.95 + t * 3.07, top = lerp(ROOF, x) + grow, base = lerp(BELT, x) + .02, w = lerp(CABW, x) + grow, q = k * 2 - 1, a = Math.abs(q), e = a < .58 ? a / .58 * .8 : .8 + (a - .58) / .42 * .2, z = Math.sign(q) * w * (a < .58 ? e * .92 : .736 + (a - .58) / .42 * .3), y = a < .58 ? top - .035 * (a / .58) ** 2 : top - .035 - (top - .035 - base) * ((a - .58) / .42) ** 1.15; return [x, Math.max(y, base - .03), -z]; };
    S.glass = patch(46, 28, (t, k) => cab(t, k, 0), (p, t, k) => [t, k]);
    S.roof = patch(16, 12, (t, k) => cab(.385 + t * .295, .2 + k * .6, .012), p => [(p[0] + HALF) / L, .03 + (1 - p[2]) / 2 * .44]);
    // 기둥
    const pil = (t0, t1, k) => patch(10, 1, (t, j) => cab(t0 + (t1 - t0) * t + j * .022, k, .011), () => [.5, .5]); S.pillars = [];
    for (const s of [0, 1]) { const f = k => s ? 1 - k : k; for (const [a, b] of [[.68, .97], [.385, .08]]) { const strip = patch(12, 2, (t, j) => { const k = f(.2 - t * .2 * .92), u = a + (b - a) * t + (j - 1) * .013; return cab(clamp(u, 0, 1), k, .012); }, () => [.5, .5]); S.pillars.push(strip); } S.pillars.push(patch(3, 6, (t, j) => cab(.5 + t * .02, f(.2 - j / 6 * .19 * 1.0), .011), () => [.5, .5])); }
    // 바퀴 둘레 덮개
    S.flare = new THREE.TorusGeometry(WR + .075, .034, 7, 30, Math.PI * 1.12).rotateZ(-Math.PI * .06); S.flare.scale(1, 1, 1.7);
    S.tyre = new THREE.CylinderGeometry(WR, WR, .27, 30, 1, true).rotateX(Math.PI / 2); const prof = [[.2, -.135], [.29, -.14], [.325, -.115], [WR, -.09], [WR, .09], [.325, .115], [.29, .14], [.2, .135]].map(p => new THREE.Vector2(p[0], p[1])); S.tyre = new THREE.LatheGeometry(prof, 34).rotateX(Math.PI / 2);
    const rim = new THREE.LatheGeometry([[.235, -.12], [.215, -.1], [.205, .0], [.215, .09], [.238, .125], [.232, .135], [.21, .11]].map(p => new THREE.Vector2(p[0], p[1])), 30).rotateX(Math.PI / 2); S.rim = rim;
    S.spoke = new THREE.BoxGeometry(.2, .034, .03).translate(.118, 0, 0); S.disc = new THREE.CylinderGeometry(.15, .15, .02, 22).rotateX(Math.PI / 2);
    return shared = S;
  }

  // ---- 데칼 그림
  CC.LIVERIES = [{ name: '소나무', base: '#0b5d4e', a: '#f4f6f8', b: '#ffc53a', c: '#e8336d' }, { name: '진달래', base: '#f4f6f8', a: '#e8336d', b: '#16264c', c: '#ffc53a' }, { name: '치자', base: '#ffbe2e', a: '#16264c', b: '#f4f6f8', c: '#0b5d4e' }, { name: '쪽빛', base: '#1f4fa3', a: '#f4f6f8', b: '#ff7a3d', c: '#bfd3e2' }];
  const W = 1024, H = 1024, SIDE = [0, H * .02, W, H * .46], TOP = [0, H * .53, W, H * .44];
  function drawDecals(g, l, num, who) { // 바탕색 없이 데칼만. 그림의 오른쪽이 차 앞
    const num2 = String(num); g.save(); g.translate(0, SIDE[1]); const h = SIDE[3]; // 옆면: 아래가 h
    g.fillStyle = l.a; g.beginPath(); g.moveTo(0, h * .62); g.bezierCurveTo(260, h * .3, 420, h * .85, 640, h * .52); g.bezierCurveTo(800, h * .3, 920, h * .42, 1024, h * .3); g.lineTo(1024, h * .62); g.bezierCurveTo(880, h * .62, 780, h * .7, 640, h * .86); g.bezierCurveTo(440, h * 1.12, 240, h * .72, 0, h * .98); g.fill();
    g.fillStyle = l.b; g.beginPath(); g.moveTo(0, h * .5); g.bezierCurveTo(260, h * .2, 420, h * .74, 640, h * .42); g.bezierCurveTo(800, h * .2, 920, h * .33, 1024, h * .22); g.lineTo(1024, h * .27); g.bezierCurveTo(920, h * .4, 800, h * .27, 640, h * .49); g.bezierCurveTo(420, h * .82, 260, h * .28, 0, h * .59); g.fill();
    g.fillStyle = '#fbfdfe'; g.beginPath(); g.ellipse(520, h * .5, 88, h * .34, 0, 0, 7); g.fill(); g.lineWidth = 7; g.strokeStyle = l.b; g.stroke(); g.fillStyle = '#16264c'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.save(); g.translate(520, h * .52); g.scale(num2.length > 1 ? .5 : .62, .92); g.font = '230px "Gasoek One", "Black Han Sans", sans-serif'; g.fillText(num2, 0, 6); g.restore();
    g.save(); g.translate(745, h * .36); g.scale(.8, 1); g.font = '58px "Gasoek One", sans-serif'; g.fillStyle = l.base === '#f4f6f8' ? l.b : '#fbfdfe'; g.fillText(who || '판박이', 0, 0); g.restore(); g.font = '30px "Gothic A1", sans-serif'; g.fillStyle = l.c; for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(250 + i * 44, h * .36); g.lineTo(272 + i * 44, h * .36); g.lineTo(290 + i * 44, h * .44); g.lineTo(272 + i * 44, h * .52); g.lineTo(250 + i * 44, h * .52); g.lineTo(268 + i * 44, h * .44); g.fill(); }
    g.restore(); g.save(); g.translate(0, TOP[1]); const t = TOP[3], m = t / 2; g.textAlign = 'center'; g.textBaseline = 'middle'; // 윗면: 가운데 두 줄과 큰 숫자
    g.fillStyle = l.a; g.beginPath(); g.moveTo(1024, m - 95); g.lineTo(700, m - 60); g.lineTo(0, m - 74); g.lineTo(0, m + 40); g.lineTo(700, m + 26); g.lineTo(1024, m + 30); g.fill(); g.fillStyle = l.b; g.fillRect(0, m + 52, 1024, 17); g.fillStyle = l.c; g.fillRect(0, m + 78, 1024, 7);
    g.fillStyle = '#fbfdfe'; g.beginPath(); g.ellipse(810, m, 74, 92, 0, 0, 7); g.fill(); g.lineWidth = 6; g.strokeStyle = l.b; g.stroke(); g.save(); g.translate(808, m); g.rotate(-Math.PI / 2); g.scale(num2.length > 1 ? .62 : .8, .8); g.fillStyle = '#16264c'; g.font = '150px "Gasoek One", sans-serif'; g.fillText(num2, 0, 6); g.restore(); g.save(); g.translate(478, m); g.rotate(Math.PI / 2); g.scale(num2.length > 1 ? .8 : 1, 1); g.fillStyle = l.base === '#f4f6f8' ? '#fbfdfe' : l.base; g.font = '150px "Gasoek One", sans-serif'; g.fillText(num2, 0, 6); g.restore(); g.restore();
  }
  // amount 0~1: 데칼이 얼마나 옮겨 붙었나. 붙은 조각의 가장자리에는 투명 필름 자국이 남음
  CC.paintLivery = function (canvas, l, num, amount, who) {
    canvas.width = W; canvas.height = H; const g = canvas.getContext('2d'), whole = amount == null || amount >= .995; g.fillStyle = whole ? l.base : '#737d86'; g.fillRect(0, 0, W, H);
    if (!whole) { g.fillStyle = '#69727b'; for (const [x, y] of [[250, .3], [690, .2], [890, .34], [130, .2]]) { g.beginPath(); g.ellipse(x, H * y, 90, 60, .3, 0, 7); g.fill(); } }
    const d = CC.canvas(W, H), k = d.getContext('2d'); k.fillStyle = l.base; k.fillRect(0, 0, W, H); drawDecals(k, l, num, who);
    if (whole) g.drawImage(d, 0, 0);
    else if (amount > .01) { // 문질러 붙인 자국처럼: 얼룩덜룩한 조각부터
      const N = 320, mask = CC.canvas(N, N), mg = mask.getContext('2d'), im = mg.createImageData(N, N), film = CC.canvas(N, N), fg = film.getContext('2d'), fm = fg.createImageData(N, N), cut = 1.02 - amount * 1.04;
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const n = CC.noise2(x * .026 + y * .014, y * .044 + 3) * .62 + CC.noise2(x * .08, y * .08 + 9) * .26 + CC.noise2(x * .22, y * .22) * .12, v = (n - .16) / .68, i = (y * N + x) * 4; im.data[i + 3] = clamp((v - cut) * 5200, 0, 255); fm.data[i] = fm.data[i + 1] = 235; fm.data[i + 2] = 245; fm.data[i + 3] = clamp((v - cut + .03) * 5200, 0, 95); }
      mg.putImageData(im, 0, 0); fg.putImageData(fm, 0, 0); k.globalCompositeOperation = 'destination-in'; k.imageSmoothingEnabled = true; k.drawImage(mask, 0, 0, W, H); g.drawImage(film, 0, 0, W, H); g.drawImage(d, 0, 0);
    }
    return canvas;
  };

  CC.makeCar = function (quality) {
    const S = geoms(), g = new THREE.Group(), body = new THREE.Group(), canvas = CC.canvas(8, 8), map = new THREE.CanvasTexture(canvas); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8; g.add(body);
    const Paint = quality > 0 ? THREE.MeshPhysicalMaterial : THREE.MeshStandardMaterial, paint = new Paint(Object.assign({ map, roughness: .42, metalness: .12, envMapIntensity: 1.0, side: THREE.DoubleSide }, quality > 0 ? { clearcoat: 1, clearcoatRoughness: .06 } : { roughness: .25 }));
    const std = o => new THREE.MeshStandardMaterial(o), dark = std({ color: 0x14161a, roughness: .55, metalness: .2, side: THREE.DoubleSide }), glass = std({ color: 0x0c1218, roughness: .06, metalness: .55, envMapIntensity: 1.5, side: THREE.DoubleSide }), rubber = std({ color: 0x17181a, roughness: .92 }), metal = std({ color: 0xc9ced3, roughness: .28, metalness: .9 }), head = std({ color: 0xffffff, emissive: 0xf4f8ff, emissiveIntensity: 1.6, roughness: .2 }), tail = std({ color: 0x6d0a14, emissive: 0xff1626, emissiveIntensity: .45, roughness: .3 });
    const put = (geo, m, p, r, s, to) => { const o = new THREE.Mesh(geo, m); if (p) o.position.set(...p); if (r) o.rotation.set(...r); if (s) o.scale.set(...s); o.castShadow = true; (to || body).add(o); return o; }, box = (w, h, d) => new THREE.BoxGeometry(w, h, d), plain = geo => { const u = geo.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, .5, .5); return geo; };
    for (const k of ['sideL', 'sideR', 'top', 'roof']) put(S[k], paint); put(S.tail, dark); put(S.nose, dark); put(plain(box(.06, .1, 1.0)), paint, [2.185, .43, 0]); put(S.glass, glass); for (const p of S.pillars) put(p, paint);
    put(box(3.9, .1, 1.5), dark, [0, .2, 0]); for (const a of AX) for (const s of [-1, 1]) { put(S.flare, dark, [a, WR + .02, s * .885]); put(new THREE.CylinderGeometry(WR + .07, WR + .07, .46, 20, 1, true, Math.PI / 2, Math.PI).rotateX(Math.PI / 2), dark, [a, WR + .04, s * .64]); }
    // 앞 흡기구, 전조등, 날개, 미등, 뒷바닥
     for (const s of [-1, 1]) { put(box(.1, .1, .2), dark, [2.06, .33, s * .7], [0, -s * .5, 0]); put(new THREE.SphereGeometry(.12, 14, 8), head, [1.8, .635, s * .585], [0, s * .34, -.3], [1.55, .42, .6]); put(new THREE.SphereGeometry(.14, 14, 8), dark, [1.79, .618, s * .585], [0, s * .34, -.3], [1.62, .44, .74]); put(plain(new THREE.SphereGeometry(.1, 12, 8)), paint, [.6, .96, s * .88], null, [1.1, .62, 1.15]); put(box(.02, .085, .18), glass, [.5, .96, s * .88]); put(box(.05, .03, .16), dark, [.62, .9, s * .78]); put(box(.05, .045, .44), tail, [-2.175, .68, s * .42]); put(new THREE.CylinderGeometry(.055, .055, .03, 14).rotateZ(Math.PI / 2), tail, [-2.18, .58, s * .5]); put(box(2.2, .045, .1), dark, [0, .16, s * .92]); put(box(.05, .23, .3), dark, [-2.1, .3, s * .3]); }
    put(box(.26, .026, 1.72), dark, [2.08, .17, 0]); put(box(.5, .05, 1.3), dark, [-2.02, .24, 0], [0, 0, -.2]); put(box(.05, .03, .5), tail, [-2.175, .68, 0]);
    for (const s of [-1, 1]) { put(box(.16, .24, .035), dark, [-1.86, 1.02, s * .5], [0, 0, .2]); put(box(.42, .2, .025), dark, [-1.95, 1.17, s * .87]); put(new THREE.CylinderGeometry(.05, .05, .14, 12).rotateZ(Math.PI / 2), metal, [-2.2, .33, s * .14]); } put(plain(box(.34, .032, 1.74)), paint, [-1.95, 1.16, 0], [0, 0, .11]);
    const wheels = []; for (const a of AX) for (const s of [-1, 1]) { const hub = new THREE.Group(), w = new THREE.Group(); hub.position.set(a, WR, s * TRACKW); put(S.tyre, rubber, null, null, null, w); put(S.rim, metal, null, null, null, w); for (let k = 0; k < 10; k++) { const sp = put(S.spoke, metal, [0, 0, s * .085], [0, 0, k * Math.PI / 5 + (k % 2) * .16], null, w); sp.castShadow = false; } put(S.disc, dark, [0, 0, s * -.02], null, null, w); hub.add(w); g.add(hub); wheels.push({ hub, w, front: a > 0 }); }
    if (quality < 1) g.traverse(o => { o.receiveShadow = false; }); let spin = 0, last = '', args = null;
    const C = { group: g, body, wheels, mats: { paint, glass, tail, head }, tail,
      dress(l, num, amount, who) { const key = [l.name, num, amount == null ? 1 : Math.round(amount * 50), who].join(); if (key === last) return; last = key; args = [l, num, amount, who]; CC.paintLivery(canvas, l, num, amount, who); map.dispose(); map.needsUpdate = true; },
      pose(c, y, pitch, roll, dt) { g.position.set(c.x, y, c.z); g.rotation.order = 'YZX'; g.rotation.set(roll, -c.a, pitch); spin -= (c.vx || 0) / WR * dt; for (const w of wheels) { w.w.rotation.z = spin; w.hub.rotation.y = w.front ? -(c.delta || 0) : 0; } const lean = clamp((c.ay || 0) * .0042, -.055, .055), dive = clamp((c.ax || 0) * .0032, -.045, .035); body.rotation.x += (lean - body.rotation.x) * Math.min(1, dt * 8); body.rotation.z += (dive - body.rotation.z) * Math.min(1, dt * 8); tail.emissiveIntensity = c.brakeOn > .08 ? 3.2 : .45; },
      redress() { if (args) { last = ''; C.dress(...args); } }, dispose() { map.dispose(); } };
    return C;
  };
})(typeof globalThis !== 'undefined' ? globalThis : self);
