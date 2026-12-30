// 얼마나 닮았나, 그리고 버릇을 사람 말로
CC_PART(function (root) {
  'use strict';
  const CC = root.CC, clamp = CC.clamp, mean = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0;
  // 같은 길을 달린 두 바퀴의 차이. 옆으로 1 m, 속도 6%를 각각 1로 셈
  CC.lapGap = function (T, a, b, ok) { let d = 0, v = 0, n = 0; const m = T.m; for (let i = 0; i < m; i++) { if (ok && !(ok[i] > 0) || !(a.v[i] > 0) || !(b.v[i] > 0)) continue; d += Math.min(4, Math.abs(a.d[i] - b.d[i])); v += Math.min(4, Math.abs(Math.log(a.v[i] / b.v[i])) / .06); n++; } return n ? { all: (d + v) / 2 / n, d: d / n, v: v * .06 / n, n } : null; };
  // 여러 바퀴의 평균 자리끼리의 차이. list = [[내 바퀴, [상대 바퀴들]], ...]
  CC.lineGap = function (T, list) {
    let D = 0, V = 0, N = 0; for (let i = 0; i < T.m; i++) { let d = 0, v = 0, n = 0; for (const [r, S] of list) { if (!(r.w[i] > 0) || !(r.v[i] > 1)) continue; for (const q of S) if (q.v[i] > 1) { d += q.d[i] - r.d[i]; v += Math.log(q.v[i] / r.v[i]); n++; } } if (!n) continue; D += Math.min(4, Math.abs(d / n)); V += Math.min(4, Math.abs(v / n) / .06); N++; } N = N || 1; return { all: (D + V) / 2 / N, d: D / N, v: V / N * .06 };
  };
  // 닮은 정도: 남들만큼 다르면 0, 내가 나와 다른 만큼만 다르면 1
  CC.likeness = (gap, others, self) => clamp((others - gap) / Math.max(.15, others - self), 0, 1);

  // 한 바퀴의 버릇 숫자
  CC.habits = function (T, r) {
    const m = T.m, n = T.n, out = { corners: [] }, half = i => Math.floor(i / 2) % m; let drift = 0, off = 0, on = 0, lift = 0, hand = 0, side = 0, ride = 0, mt = 0;
    for (let i = 0; i < m; i++) { if (!(r.v[i] > 1)) continue; const t = T.dm / Math.max(3, r.v[i]); mt += t; if (Math.abs(r.beta[i]) > .16) drift += t; if (Math.abs(r.d[i]) > T.hw[i * 2] + .9) off += t; if (r.gas[i] > .5) on += t; if (r.gas[i] < .1 && r.brake[i] < .1) lift += t; if (r.hand[i]) hand++; side += r.d[i] / T.hw[i * 2]; ride++; }
    out.drift = drift / mt; out.off = off / mt; out.gas = on / mt; out.lift = lift / mt; out.hand = hand; out.side = side / Math.max(1, ride); out.time = r.time; out.taps = r.taps == null ? null : r.taps / mt * 10;
    for (const c of T.corners) {
      const a = half(c.i), span = Math.round(((c.i - c.from + n) % n) / 2); let bp = 0, low = 1e9; for (let k = span; k >= 0; k--) { const i = (a - k + m) % m; if (r.brake[i] > .2) { bp = k * T.dm; break; } } for (let k = -4; k <= 4; k++) low = Math.min(low, r.v[(a + k + m) % m] || 1e9);
      const at = k => r.d[(a + Math.round(k / T.dm) + m * 4) % m] / T.hw[((a + Math.round(k / T.dm) + m * 4) % m) * 2] * c.side; out.corners.push({ brake: bp, low, vmax: c.v, enter: at(-34), apex: at(0), exit: at(26) });
    }
    const C = out.corners, B = C.filter(c => c.brake > 0); out.brake = B.length ? mean(B.map(c => c.brake)) : null; out.low = mean(C.map(c => c.low / c.vmax)); out.enter = mean(C.map(c => c.enter)); out.apex = mean(C.map(c => c.apex)); out.exit = mean(C.map(c => c.exit)); return out;
  };
  // 여러 바퀴의 평균
  CC.meanHabits = function (T, laps) { const H = laps.map(r => CC.habits(T, r)), o = { corners: [] }; for (const k of ['drift', 'off', 'gas', 'lift', 'hand', 'side', 'brake', 'low', 'enter', 'apex', 'exit', 'time', 'taps']) { const v = H.map(h => h[k]).filter(x => x != null); o[k] = v.length ? mean(v) : null; } T.corners.forEach((c, i) => { const q = {}; for (const k of ['brake', 'low', 'enter', 'apex', 'exit']) q[k] = mean(H.map(h => h.corners[i][k])); o.corners.push(q); }); return o; };
  // 남들과 견줘 가장 두드러진 것부터 문장으로. mine, copy는 버릇 숫자, crowd는 남들의 버릇 숫자 목록
  CC.describe = function (T, mine, copy, crowd) {
    const st = k => { const v = crowd.map(h => h[k]).filter(x => x != null), a = mean(v); return [a, Math.sqrt(mean(v.map(x => (x - a) ** 2))) + 1e-6]; }, out = [], add = (k, min, f) => { const a = mine[k], c = copy && copy[k]; if (a == null) return; const [m, s] = st(k), z = (a - m) / Math.max(s, min); out.push(Object.assign({ key: k, z: Math.abs(z), mine: a, copy: c, crowd: m }, f(a - m, a, m, c))); }, R = Math.round;
    // 브레이크 시작점은 코너마다 크게 달라서, 코너별로 남들과의 차이를 냄
    if (mine.brake != null) { let d = [], dc = []; T.corners.forEach((c, i) => { const o = mean(crowd.map(h => h.corners[i].brake).filter(v => v > 0)), a = mine.corners[i].brake; if (a > 0 && o > 0) { d.push(o - a); if (copy && copy.corners[i].brake > 0) dc.push(o - copy.corners[i].brake); } }); if (d.length) { const v = mean(d), c = dc.length ? mean(dc) : null; out.push({ key: 'brake', z: Math.abs(v) / 9, mine: v, copy: c, crowd: 0, text: v > 0 ? '브레이크를 늦게 밟아요' : '브레이크를 일찍 밟아요', num: `남들보다 ${R(Math.abs(v))} m ${v > 0 ? '늦게' : '일찍'} 밟아요`, copyNum: c == null ? '' : `${R(Math.abs(c))} m ${c > 0 ? '늦게' : '일찍'}` }); } }
    add('low', .04, (q, a, m, c) => ({ text: q > 0 ? '코너를 빠르게 돌아요' : '코너에서 속도를 많이 줄여요', num: `코너를 한계 속도의 ${R(a * 100)}%로 돌아요`, copyNum: c == null ? '' : `${R(c * 100)}%` }));
    add('apex', .12, (q, a, m, c) => ({ text: q > 0 ? '코너 안쪽을 깊게 파고들어요' : '코너 안쪽을 비워 두고 돌아요', num: `코너 한가운데서 ${a > 0 ? '안쪽' : '바깥쪽'}으로 ${R(Math.abs(a) * 100)}% 치우쳐요`, copyNum: c == null ? '' : `${c > 0 ? '안쪽' : '바깥쪽'} ${R(Math.abs(c) * 100)}%` }));
    add('enter', .14, (q, a, m, c) => ({ text: q < 0 ? '바깥으로 크게 벌렸다가 들어가요' : '벌리지 않고 바로 들어가요', num: a < 0 ? `들어갈 때 바깥으로 ${R(-a * 100)}% 벌려요` : `들어갈 때 이미 안쪽으로 ${R(a * 100)}%예요`, copyNum: c == null ? '' : c < 0 ? `바깥 ${R(-c * 100)}%` : `안쪽 ${R(c * 100)}%` }));
    add('side', .1, (q, a, m, c) => ({ text: a > 0 ? '길 오른쪽에 붙어 달려요' : '길 왼쪽에 붙어 달려요', num: `가운데에서 ${a > 0 ? '오른쪽' : '왼쪽'}으로 ${R(Math.abs(a) * 100)}% 치우쳐요`, copyNum: c == null ? '' : `${c > 0 ? '오른쪽' : '왼쪽'} ${R(Math.abs(c) * 100)}%` }));
    add('drift', .03, (q, a, m, c) => ({ text: q > 0 ? '차를 미끄러뜨리며 돌아요' : '미끄러지지 않게 반듯이 돌아요', num: `달린 시간의 ${R(a * 100)}%를 미끄러져요`, copyNum: c == null ? '' : `${R(c * 100)}%` }));
    add('off', .02, (q, a, m, c) => ({ text: q > 0 ? '길 밖으로 자주 나가요' : '길 안에서만 달려요', num: `달린 시간의 ${R(a * 100)}%가 길 밖이에요`, copyNum: c == null ? '' : `${R(c * 100)}%` }));
    add('lift', .06, (q, a, m, c) => ({ text: q > 0 ? '페달에서 발을 떼고 흘려보내요' : '가속 아니면 브레이크, 쉬지 않아요', num: `달린 시간의 ${R(a * 100)}%는 두 페달을 다 떼요`, copyNum: c == null ? '' : `${R(c * 100)}%` })); out.forEach(o => { if (o.key === 'lift') o.z *= .5; });
    return out.sort((a, b) => b.z - a.z);
  };
});
