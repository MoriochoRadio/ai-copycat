// 뒤에서 배우고 재는 일꾼. 화면이 끊기지 않게 학습과 모의 주행을 여기서 합니다.
CC_PART(function (root) {
  'use strict';
  const CC = root.CC, CROWD = 16, mean = a => a.reduce((x, y) => x + y, 0) / a.length;
  const small = r => { const o = {}; for (const k of ['d', 'v', 'beta', 'gas', 'brake', 'steer', 'hand', 't', 'rel', 'w']) o[k] = r[k]; o.time = r.time; o.taps = r.taps; return o; };
  CC.makeCoach = function (post) {
    const tracks = {}; let copy = new CC.Copy(), T = null, seedN = 1, before = null, self = {}, pairs = {};
    const get = spec => { const id = CC.trackId(spec); if (!tracks[id]) { const t = tracks[id] = CC.makeTrack(spec); CC.features(t); } return tracks[id]; };
    // 남들: 연습용 운전자 열여섯 명이 이 길을 달린 기록
    const crowd = t => { if (!t.crowd) { const r = CC.rng(t.n * 7 + 1); t.crowd = []; for (let i = 0; t.crowd.length < CROWD && i < 30; i++) { const q = CC.randomPlanner(r), p = CC.planOf(t, q, r), L = CC.drive(t, c => new CC.Pilot(c, p), 1, { rolling: true })[0]; if (L && L.ok) t.crowd.push(small(L)); } t.crowdHabits = t.crowd.map(L => CC.habits(t, L)); } return t.crowd; };
    const run = (cp, t, n, o, opt) => { const out = []; for (let i = 0; i < n; i++) { const L = CC.drive(t, c => new CC.Pilot(c, cp.plan(t, Object.assign({ seed: ++seedN, shaky: 0 }, o))), 1, Object.assign({ rolling: true }, opt))[0]; if (L) out.push(small(L)); } return out; };
    const freeze = () => { const c = Object.create(CC.Copy.prototype); Object.assign(c, copy, { w: copy.w.slice(), z: copy.z.slice(), mem: Object.assign({}, copy.mem), sd: Object.assign({}, copy.sd), laps: copy.laps.slice() }); return c; };
    const plan = (seed, extra) => { const p = copy.plan(T, Object.assign({ seed }, extra)), m = copy.plan(T, { noise: 0, shaky: 0 }); return { d: p.d, v: p.v, slip: p.slip, mean: m.d }; };
    const state = () => ({ z: Array.from(copy.z), sd: copy.sd, corr: copy.corr, seen: copy.seen, metres: copy.metres, confidence: copy.confidence || 0 });
    const act = {
      load(m) { copy = new CC.Copy(); if (m.saved) CC.thaw(copy, m.saved, get); post({ type: 'loaded', state: state() }); },
      track(m) { T = get(m.spec); crowd(T); before = null; self[T.id] = self[T.id] || []; post({ type: 'track', id: T.id, plan: plan(m.seed || 1), crowdTime: mean(T.crowd.map(c => c.time)), state: state() }); },
      start() { before = freeze(); }, // 바퀴가 시작될 때의 분신을 얼려 둠. 점수는 늘 이 분신으로 잼
      live(m) { copy.add(T, m.r, true).learn({ styleSteps: 16, fineSteps: 14, seed: m.seed }); post({ type: 'plan', seed: m.seed, plan: plan(m.seed), state: state(), live: true }); },
      lap(m) { // 한 바퀴 끝: 배우기 전에 먼저 재고, 그다음에 배움
        const t = T, r = m.r, was = before || freeze(), knew = was.seen > 0, sims = run(was, t, 3, { shaky: knew ? 0 : 1 }), S = self[t.id], P = pairs[t.id] = pairs[t.id] || []; let score = null;
        // 들쭉날쭉한 사람도 공평하게 재려고, 최근 네 바퀴의 "평균 자리"끼리 견줌. 분신 쪽은 늘 그 바퀴를 배우기 전의 분신
        if (sims.length) { P.push({ r, sims }); if (P.length > 4) P.shift(); const use = knew ? P.filter(p => p.sims.knew !== false) : P.slice(-1); sims.knew = knew; const n = use.length, own = S.slice(-3).map(q => CC.lapGap(t, q, r, r.w)).filter(Boolean).map(g => g.all), noise = (own.reduce((x, y) => x + y, 0) + 1.1) / (own.length + 1), gap = CC.lineGap(t, use.map(p => [p.r, p.sims])), rest = crowd(t).map(o => CC.lineGap(t, use.map(p => [p.r, [o]]))), others = mean(rest.map(g => g.all)), me = Math.min(others * .75, noise * .82 / Math.sqrt(n)); score = { like: CC.likeness(gap.all, others, me), gap: gap.all, d: gap.d, v: gap.v, others, self: me, rank: 1 + rest.filter(o => o.all < gap.all).length, of: rest.length + 1, knew, n }; }
        S.push(r); if (S.length > 6) S.shift(); copy.add(t, r).learn({ seed: m.seed }); before = freeze();
        post({ type: 'lap', id: t.id, no: m.no, score, quiz: knew ? { track: t.id, mine: small(r), copy: sims[0] } : null, plan: plan(m.seed), seed: m.seed, state: state(), saved: CC.freezeCopy(copy) });
      },
      card(m) { // 버릇 카드: 내 최근 바퀴, 분신, 남들
        const t = m.spec ? get(m.spec) : T; crowd(t); const mine = m.laps && m.laps.length ? m.laps : self[t.id] || []; if (!mine.length) return post({ type: 'card', id: m.id, items: [] }); const a = CC.meanHabits(t, mine.slice(-4)), cl = run(copy, t, 3), c = CC.meanHabits(t, cl); post({ type: 'card', id: m.id, items: CC.describe(t, a, c, t.crowdHabits), mine: a, copy: c });
      },
      foresee(m) { // 처음 보는 길에서 내가 어떻게 달릴지 미리 달려 봄. 출발선에 서서 두 바퀴
        T = get(m.spec); crowd(T); const laps = []; for (let i = 0; i < 5; i++) { const cp = [copy.plan(T, { seed: 900 + i, shaky: 0 }), copy.plan(T, { seed: 950 + i, shaky: 0 })]; let who; const L = CC.drive(T, c => { who = new CC.Pilot(c, cp[0]); who.newLap = () => { who.plan = cp[1]; }; return who; }, 2); if (L.length === 2) laps.push(L.map(small)); } self[T.id] = self[T.id] || []; before = freeze();
        post({ type: 'foresee', id: T.id, times: laps.map(l => l.map(r => r.time)), laps, crowdTime: mean(T.crowd.map(c => c.time)), plan: plan(m.seed || 1) });
      },
      judge(m) { const g = m.guess.map(s => CC.lapGap(T, s, m.r, m.r.w).all), o = crowd(T).map(s => CC.lapGap(T, s, m.r, m.r.w).all), a = CC.meanHabits(T, m.guess), b = CC.habits(T, m.r); post({ type: 'judge', like: CC.likeness(mean(g), mean(o), Math.min(mean(o) * .72, 1.2)), rank: 1 + o.filter(v => v < mean(g)).length, of: o.length + 1, corners: T.corners.map((c, i) => ({ no: c.no, mine: b.corners[i], guess: a.corners[i] })) }); },
      other(m) { const c = new CC.Copy(); CC.thaw(c, m.saved, get); c.confidence = 9; T = get(m.spec); const plans = []; for (let i = 0; i < (m.laps || 4); i++) { const p = c.plan(T, { seed: m.seed + i, shaky: 0 }); plans.push({ d: p.d, v: p.v, slip: p.slip }); } post({ type: 'other', id: T.id, plans }); },
      forget() { copy = new CC.Copy(); self = {}; pairs = {}; before = null; post({ type: 'forgot', plan: T ? plan(1) : null, state: state() }); }
    };
    return m => act[m.cmd](m);
  };

  // ---- 저장: 숫자를 작은 정수로 줄여 글자로
  const i8 = (a, s) => { let t = ''; for (const v of a) t += String.fromCharCode(Math.max(-127, Math.min(127, Math.round(v / s))) & 255); return btoa(t); }, u8 = (b, s) => { const t = atob(b), o = new Float32Array(t.length); for (let i = 0; i < o.length; i++) { const q = t.charCodeAt(i); o[i] = (q > 127 ? q - 256 : q) * s; } return o; };
  const spec = T => ({ seed: T.seed, theme: T.theme, hills: T.hillsIn }), clean = s => ({ seed: Math.max(1, Math.min(1e6, Math.floor(+s.seed) || 1)), theme: (Math.floor(+s.theme) || 0) & 3, hills: s.hills == null ? undefined : Math.max(0, Math.min(20, +s.hills || 0)) });
  CC.freezeCopy = (c, light) => { const d = c.w.map((v, i) => v - c.base[i]), mem = {}; for (const k in c.mem) { const M = c.mem[k]; mem[k] = { s: spec(M.T), d: i8(M.d, .01), v: i8(M.v, .01), h: i8(M.slip, .012) }; } return { ver: 1, z: Array.from(c.z, v => +v.toFixed(3)), w: CC.packWeights(d), mem, sd: c.sd, corr: c.corr, heavy: c.heavy.map(v => +v.toFixed(2)), seen: c.seen, metres: Math.round(c.metres), laps: light ? [] : c.laps.filter(L => !L.live).map(L => ({ s: spec(L.T), d: i8(L.d, .0125), v: i8(L.v, .035), h: i8(L.slip, .016), w: i8(L.w, .01) })) }; };
  CC.thaw = (c, o, get) => { if (!o || o.ver !== 1) throw new Error('분신 파일이 아니에요'); const d = CC.unpackWeights(o.w); if (d.length !== c.w.length) throw new Error('다른 판의 분신이에요'); const num = (v, a, b, e) => Number.isFinite(+v) ? CC.clamp(+v, a, b) : e; c.z = Float32Array.from(o.z.slice(0, CC.STYLE), v => num(v, -9, 9, 0)); c.w = c.base.map((v, i) => v + num(d[i], -9, 9, 0)); c.sd = { d: num(o.sd.d, .02, .45, .16), v: num(o.sd.v, .03, .8, .2) }; c.corr = num(o.corr, .5, .97, .95); c.heavy = (o.heavy || []).slice(0, 90).map(v => num(v, .2, 3, 1)); if (!c.heavy.length) c.heavy = [1]; c.seen = num(o.seen, 0, 1e6, 0); c.metres = num(o.metres, 0, 1e9, 0); c.confidence = c.seen;
    for (const k of Object.keys(o.mem || {}).slice(-16)) { const M = o.mem[k], T = get(clean(M.s)), a = u8(M.d, .01), b = u8(M.v, .01), h = u8(M.h, .012); if (a.length === T.m && b.length === T.m && h.length === T.m) c.mem[T.id] = { T, d: a, v: b, slip: h }; } for (const L of (o.laps || []).slice(-14)) { const T = get(clean(L.s)), q = { T, d: u8(L.d, .0125), v: u8(L.v, .035), slip: u8(L.h, .016), w: u8(L.w, .01) }; if (q.d.length === T.m) { q.n = q.w.reduce((a, v) => a + (v > 0 ? 1 : 0), 0); c.laps.push(q); } } return c; };

  // 페이지가 이 파일들의 글자를 그대로 담은 blob으로 워커를 띄우면 여기로 들어옵니다.
  if (root.CC_IS_WORKER) { const go = CC.makeCoach(m => root.postMessage(m)); root.onmessage = e => { try { go(e.data); } catch (x) { root.postMessage({ type: 'error', cmd: e.data.cmd, message: String(x && x.message || x) }); } }; }
});
