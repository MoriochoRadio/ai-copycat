// 바탕 신경망: 성격이 제각각인 연습용 운전자 수백 명을 한 번에 배워서, 숫자 여덟 개만 바꾸면 여러 사람이 되게 함
const CC = require('./load.cjs'), fs = require('fs'), path = require('path'), N = CC.net;
const PEOPLE = +process.argv[2] || 320, STEPS = +process.argv[3] || 14000, r = CC.rng(2026), g = CC.gauss;
const tracks = Array.from({ length: 48 }, (_, i) => CC.makeTrack({ seed: 9000 + i })); tracks.forEach(CC.features); let t0 = Date.now(); const rows = [];
for (let p = 0; p < PEOPLE; p++) { const q = CC.randomPlanner(r); for (let k = 0; k < 5; k++) { const T = tracks[Math.floor(r() * tracks.length)], plan = CC.planOf(T, q, r), L = CC.drive(T, c => new CC.Pilot(c, plan), 1, { rolling: true })[0]; if (!L || !L.ok) continue; for (let i = 0; i < T.m; i++) if (L.v[i] > 3) rows.push([T, i, p, L.d[i] / T.hm[i], Math.log(L.v[i] / T.vm[i]) / CC.LV, Math.max(-2, Math.min(2, L.beta[i] / .35))]); } }
console.log('기록', rows.length, '칸', ((Date.now() - t0) / 1000).toFixed(0) + '초');
const w = CC.newWeights(r), G = new Float32Array(w.length), z = new Float32Array(PEOPLE * N.Z), gz = new Float32Array(z.length); for (let i = 0; i < z.length; i++) z[i] = g(r) * .1;
const aw = new CC.Adam(w.length), az = new CC.Adam(z.length), h1 = new Float32Array(N.H), h2 = new Float32Array(N.H), y = new Float32Array(3), e = new Float32Array(3), d1 = new Float32Array(N.H), d2 = new Float32Array(N.H), X = new Float32Array(N.F), B = 384; let ed = 0, ev = 0, en = 0;
const neg = new Float32Array(N.Z); t0 = Date.now();
for (let s = 1; s <= STEPS; s++) {
  G.fill(0); gz.fill(0);
  for (let b = 0; b < B; b++) { const q = rows[Math.floor(r() * rows.length)], p = q[2] * N.Z, none = r() < .12; for (let i = 0; i < N.F; i++) X[i] = q[0].feats[q[1] * N.F + i]; N.forward(w, X, 0, none ? neg : z, none ? 0 : p, h1, h2, y); const a = y[0] - q[3], c = y[1] - q[4]; if (!none) { ed += Math.abs(a); ev += Math.abs(c); en++; } e[0] = Math.max(-.5, Math.min(.5, a)); e[1] = Math.max(-1, Math.min(1, c)) * .8; e[2] = Math.max(-.5, Math.min(.5, y[2] - q[5])) * .4; N.backward(w, G, X, 0, none ? neg : z, none ? 0 : p, h1, h2, e, none ? null : gz, p, d1, d2); }
  for (let i = 0; i < z.length; i++) gz[i] += z[i] * .02; const lr = .003 * (s < STEPS * .5 ? 1 : 1 - (s / STEPS - .5) * 1.9); aw.step(w, G, lr, 1 / B); az.step(z, gz, lr * 3, 1 / 4);
  if (s % 1000 === 0) { console.log(s, '옆 m', (ed / en * 5.6).toFixed(3), '속도 %', (ev / en * CC.LV * 100).toFixed(2), ((Date.now() - t0) / 1000).toFixed(0) + '초'); ed = ev = en = 0; }
}
for (let k = 0; k < N.Z; k++) { // 성격 숫자마다 평균 0, 흩어짐 1이 되게 눈금을 바꿈
  let a = 0, q = 0; for (let p = 0; p < PEOPLE; p++) a += z[p * N.Z + k] / PEOPLE; for (let p = 0; p < PEOPLE; p++) q += (z[p * N.Z + k] - a) ** 2 / PEOPLE; q = Math.sqrt(q);
  for (let j = 0; j < N.H; j++) { w[N.IN * N.H + j] += a * w[(N.F + k) * N.H + j]; w[(N.F + k) * N.H + j] *= q; } for (let p = 0; p < PEOPLE; p++) z[p * N.Z + k] = (z[p * N.Z + k] - a) / q;
}
let sz = 0; for (const v of z) sz += v * v; console.log('성격 숫자 크기', Math.sqrt(sz / z.length).toFixed(2));
fs.mkdirSync(path.join(__dirname, '../data'), { recursive: true });
fs.writeFileSync(path.join(__dirname, '../data/base.js'), '// tools/train-base.cjs 가 만든 바탕 신경망입니다. 직접 고치지 마세요.\n(typeof globalThis !== "undefined" ? globalThis : self).CC_BASE = ' + JSON.stringify({ people: PEOPLE, w: CC.packWeights(w), z: +Math.sqrt(sz / z.length).toFixed(3) }) + ';\n');
