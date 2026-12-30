// 얼마나 닮았나: 바퀴 둘의 차이, 버릇 숫자
CC_PART(function (root) {
  'use strict';
  const CC = root.CC, clamp = CC.clamp;
  // 같은 길을 달린 두 바퀴의 차이. 옆으로 1 m, 속도 6%를 각각 1로 셈
  CC.lapGap = function (T, a, b, ok) { let d = 0, v = 0, n = 0; const m = T.m; for (let i = 0; i < m; i++) { if (ok && !(ok[i] > 0) || !(a.v[i] > 0) || !(b.v[i] > 0)) continue; d += Math.min(4, Math.abs(a.d[i] - b.d[i])); v += Math.min(4, Math.abs(Math.log(a.v[i] / b.v[i])) / .06); n++; } return n ? { all: (d + v) / 2 / n, d: d / n, v: v * .06 / n, n } : null; };
});
