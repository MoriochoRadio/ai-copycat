// 길, 차, 결투장: 규칙이 맞게 도는지
const test = require('node:test'), assert = require('node:assert/strict'), CC = require('../tools/load.cjs'), D = CC.Duel;
test('길은 이어진 고리이고, 같은 씨앗이면 똑같다', () => {
  for (const seed of [2, 6, 7, 21345]) { const T = CC.makeTrack({ seed }), U = CC.makeTrack({ seed }); assert.deepEqual(Array.from(T.x), Array.from(U.x)); let far = 0; for (let i = 0; i < T.n; i++) { const j = (i + 1) % T.n; far = Math.max(far, Math.abs(Math.hypot(T.x[j] - T.x[i], T.z[j] - T.z[i]) - T.ds)); } assert.ok(far < .3, `${seed}: 이음새 ${far}`); assert.ok(T.L > 900 && T.corners.length >= 5); }
});
test('연습용 운전자는 어느 길에서든 한 바퀴를 돈다', () => {
  const r = CC.rng(5); for (const seed of [2, 6, 7, 901]) { const T = CC.makeTrack({ seed }); const L = CC.drive(T, c => new CC.Pilot(c, CC.planOf(T, CC.randomPlanner(r), r)), 1, { rolling: true })[0]; assert.ok(L && L.ok, `씨앗 ${seed}`); assert.ok(L.time > 35 && L.time < 130, `${L.time}초`); }
});
test('차는 가속하고, 브레이크를 밟으면 서고, 숫자가 튀지 않는다', () => {
  const T = CC.makeTrack({ seed: 2 }), c = new CC.Car(T); c.put(0, 0); c.in.gas = 1; for (let i = 0; i < 240; i++) c.step(CC.DT); const v = c.speed; assert.ok(v > 8, `2초 뒤 ${v}`); c.in.gas = 0; c.in.brake = 1; let slow = v; for (let i = 0; i < 480; i++) { c.step(CC.DT); slow = Math.min(slow, c.speed); } assert.ok(slow < .6, `${slow}`); const r = CC.rng(1); for (let i = 0; i < 20000; i++) { if (i % 30 === 0) Object.assign(c.in, { gas: r(), brake: r() < .2 ? 1 : 0, steer: r() * 2 - 1, hand: r() < .1 ? 1 : 0 }); c.step(CC.DT); assert.ok(Number.isFinite(c.x + c.z + c.a + c.vx + c.vy)); } assert.ok(Math.abs(c.d) < 40);
});
test('결투장은 반 바퀴 돌리면 같고, 시작 자리끼리는 서로 안 보인다', () => {
  for (let s = 1; s <= 12; s++) { const A = D.makeArena(s); for (const b of A.B) assert.ok(A.B.some(c => Math.abs(b[0] + c[0]) < 1e-6 && Math.abs(b[1] + c[1]) < 1e-6 && b[2] === c[2] && b[3] === c[3])); assert.ok(!D.sees(A, A.spawn[0][0], 0, A.spawn[1][0], 0)); }
});
test('벽은 총알과 몸을 막는다', () => {
  const A = { seed: 0, B: [[0, 0, 1, 3, 2.6, 0]], spawn: [[-6, 0, 0], [6, 0, Math.PI]] }, M = new D.Match(A, CC.rng(1)), [a, b] = M.f; a.in.fire = 1; a.in.f = 1; for (let i = 0; i < 200; i++) M.step(); assert.equal(b.hp, 100); assert.ok(a.x <= -1 - .44, `x ${a.x}`); assert.ok(a.shots > 10);
});
test('맞으면 체력이 줄고, 다 쓰면 장전하고, 대시는 쉬었다 쓴다', () => {
  const A = { seed: 0, B: [], spawn: [[-4, 0, 0], [4, 0, Math.PI]] }, M = new D.Match(A, CC.rng(2)), [a, b] = M.f; a.in.fire = 1; a.p = Math.atan2(1.15 - D.EYE, 8); let loads = 0; while (!M.over) { M.step(); for (const e of M.events) if (e.k === 'load') loads++; M.events.length = 0; } assert.equal(M.win, 0); assert.equal(b.hp, 0); assert.ok(M.t < 4);
  const N = new D.Match(A, CC.rng(2)), c = N.f[0]; c.in.f = 1; c.in.dash = 1; N.step(); assert.ok(c.dash > 0); const x = c.x; for (let i = 0; i < 12; i++) N.step(); assert.ok(c.x - x > 1.4); assert.ok(c.dashCd > 1.2); c.in.dash = 0; c.in.fire = 1; for (let i = 0; i < 60 * 4; i++) N.step(); assert.ok(c.load > 0 || c.shots > D.MAG); void loads;
});
