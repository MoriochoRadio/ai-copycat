// 1대1 결투 진행: 조작, 판 넘기기, 화면 글자. 판이 끝날 때마다 분신이 그 판을 배웁니다.
(function (root) {
  'use strict';
  const CC = root.CC, D = CC.Duel, clamp = CC.clamp, wrap = CC.wrap, $ = id => document.getElementById(id), A = CC.app, U = A.ui, R = Math.round, DT = D.DT, WIN = 3, MAX = 7;
  const Q0 = new URLSearchParams(root.location ? root.location.search : ''), BOT = D.PEOPLE[Q0.get('fight')], FAST = Math.min(12, +Q0.get('fast') || 1); // 시험용: ?fight=rusher&fast=4 를 붙이면 가짜 싸움꾼이 대신 싸움
  const F = () => A.S.fight, like = () => { const s = F().scores; return s.length ? s[s.length - 1] : 0; };

  // ---- 손: 마우스와 자판, 화면 누르기, 게임패드
  const KEY = { KeyW: 'f', KeyS: 'b', KeyA: 'l', KeyD: 'r', ArrowUp: 'up', ArrowDown: 'dn', ArrowLeft: 'tl', ArrowRight: 'tr', KeyF: 'fire', Enter: 'fire' };
  class Aim {
    constructor() {
      this.k = {}; this.dx = this.dy = 0; this.mouse = 0; this.stick = null; this.press = 0; this.dash = this.load = 0; this.live = false; const w = root, typing = e => /INPUT|TEXTAREA|SELECT/.test(e.target && e.target.tagName || '');
      w.addEventListener('keydown', e => { if (!this.live || typing(e)) return; const n = KEY[e.code]; if (n) this.k[n] = 1; else if (/^Shift|^Space/.test(e.code)) { if (!e.repeat) this.dash = .16; } else if (e.code === 'KeyR') this.load = .16; else return; e.preventDefault(); }); w.addEventListener('keyup', e => { const n = KEY[e.code]; if (n) this.k[n] = 0; }); w.addEventListener('blur', () => this.clear());
      w.addEventListener('mousemove', e => { if (!this.live || e.sourceCapabilities && e.sourceCapabilities.firesTouchEvents) return; if (!this.locked() && !(e.target && e.target.id === 'view')) return; const s = .0021 * A.S.opt.aim; this.dx += clamp(e.movementX || 0, -300, 300) * s; this.dy -= clamp(e.movementY || 0, -300, 300) * s; });
      w.addEventListener('mousedown', e => { if (!this.live || e.target && e.target.closest && e.target.closest('button, #dPads')) return; if (e.button === 0) { if (!this.locked()) this.lock(); this.mouse = 1; } else if (e.button === 2) this.dash = .16; }); w.addEventListener('mouseup', e => { if (e.button === 0) this.mouse = 0; }); w.addEventListener('contextmenu', e => { if (A.mode === 'duel') e.preventDefault(); });
      document.addEventListener('pointerlockchange', () => { if (this.locked()) this.had = true; else if (this.had) { this.had = false; if (this.live && A.mode === 'duel') pause(); } });
    }
    locked() { return !!document.pointerLockElement; }
    lock() { if (document.body.classList.contains('touch') || BOT) return; const v = $('view'); try { const p = v.requestPointerLock && v.requestPointerLock(); if (p && p.catch) p.catch(() => { }); } catch (_) { } }
    free() { this.had = false; if (this.locked()) document.exitPointerLock(); }
    clear() { this.k = {}; this.dx = this.dy = 0; this.mouse = this.press = 0; this.stick = null; }
    pads(stick, knob, look, fire, dash, load) { // 왼쪽은 걷기, 오른쪽은 끌어서 겨누기. 쏘는 단추도 끌면 겨눠짐
      let id = null, x0 = 0, y0 = 0; const cap = (e, n) => { try { n.setPointerCapture(e.pointerId); } catch (_) { } }, off = (n, f) => { for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) n.addEventListener(t, f); }; stick.addEventListener('pointerdown', e => { if (id !== null) return; e.preventDefault(); id = e.pointerId; x0 = e.clientX; y0 = e.clientY; this.stick = [0, 0]; cap(e, stick); }); stick.addEventListener('pointermove', e => { if (e.pointerId !== id) return; const x = e.clientX - x0, y = e.clientY - y0, L = Math.hypot(x, y), k = Math.min(1, L / 52) / (L || 1); this.stick = [x * k, y * k]; knob.style.transform = `translate(${x * k * 46}px, ${y * k * 46}px)`; }); off(stick, e => { if (e.pointerId !== id) return; id = null; this.stick = null; knob.style.transform = ''; });
      const drag = (n, down, up) => { let p = null, x = 0, y = 0; n.addEventListener('pointerdown', e => { if (p !== null) return; e.preventDefault(); p = e.pointerId; x = e.clientX; y = e.clientY; cap(e, n); if (down) down(); }); n.addEventListener('pointermove', e => { if (e.pointerId !== p) return; const s = .0058 * A.S.opt.aim * (this.near ? .55 : 1); this.dx += (e.clientX - x) * s; this.dy -= (e.clientY - y) * s; x = e.clientX; y = e.clientY; }); off(n, e => { if (e.pointerId !== p) return; p = null; if (up) up(); }); n.addEventListener('contextmenu', e => e.preventDefault()); };
      drag(look); drag(fire, () => { this.press = 1; fire.classList.add('on'); }, () => { this.press = 0; fire.classList.remove('on'); }); drag(dash, () => { this.dash = .16; }); drag(load, () => { this.load = .16; });
    }
    pad(dt) { const L = root.navigator && navigator.getGamepads ? navigator.getGamepads() : []; for (const p of L) { if (!p || !p.connected || p.axes.length < 4) continue; const z = v => Math.abs(v) < .12 ? 0 : (v - Math.sign(v) * .12) / .88, b = i => p.buttons[i] && p.buttons[i].value > .4; const o = { x: z(p.axes[0]), y: z(p.axes[1]), fire: b(7) || b(5) }; const c = v => Math.sign(v) * Math.abs(v) ** 1.6; this.dx += c(z(p.axes[2])) * 3.6 * dt * A.S.opt.aim; this.dy -= c(z(p.axes[3])) * 2.2 * dt * A.S.opt.aim; if (b(0) || b(6)) this.dash = .05; if (b(2)) this.load = .05; if (o.x || o.y || o.fire) return o; } return null; }
    read(I, f, dt) { // 시뮬레이션 한 걸음
      const k = this.k, g = this.pad(dt), t = 2.6 * dt * A.S.opt.aim; if (k.tl) this.dx -= t; if (k.tr) this.dx += t; if (k.up) this.dy += t * .6; if (k.dn) this.dy -= t * .6; I.f = (k.f ? 1 : 0) - (k.b ? 1 : 0) - (this.stick ? this.stick[1] : 0) - (g ? g.y : 0); I.s = (k.r ? 1 : 0) - (k.l ? 1 : 0) + (this.stick ? this.stick[0] : 0) + (g ? g.x : 0); I.yaw = this.dx; I.pitch = this.dy; this.dx = this.dy = 0; I.fire = this.mouse || this.press || k.fire || g && g.fire ? 1 : 0;
      I.dash = this.dash > 0 ? 1 : 0; if (this.dash > 0) { this.dash -= dt; if (f.dashCd <= 0 && Math.hypot(I.f, I.s) > .1) this.dash = 0; } I.reload = this.load > 0 ? 1 : 0; this.load = Math.max(0, this.load - dt);
    }
  }
  const still = I => { I.f = I.s = I.yaw = I.pitch = I.fire = I.dash = I.reload = 0; };

  // ---- 한 경기: 세 판 먼저 이기기
  let aim = null, G = null;
  function start(other) { A.sound.wake(); aim = aim || hands(); aim.lock(); if (A.stage.yard) return begin(other); const w = $('wait'), t = w.textContent; w.textContent = '결투장을 여는 중이에요'; U.lay(() => { w.textContent = t; begin(other); }); } // 결투장을 처음 그릴 때는 잠깐 걸림
  function begin(other) {
    const S = A.S, n = F().played++ % 3; U.close(); G = A.fight = { arena: 1 + n, look: n, A: D.makeArena(1 + n), other: other || null, foe: null, won: 0, lost: 0, no: 0, phase: 'wait', t: 0, acc: 0, busy: 0, mine: [0, 0, 0], its: [0, 0, 0], items: null, scores: [] }; const g = G;
    A.msgs.dready = m => { if (G !== g) return; g.now = m.fighter; if (!g.foe) g.foe = other ? D.freeze(D.thaw(new D.Copy(), other.copy)) : m.fighter; round(); }; A.msgs.dround = learned; A.msgs.fail = m => { g.busy = 0; U.toast('분신이 잠깐 멈췄어요. 새로 고침하면 다시 배워요.'); };
    A.race = null; A.stage.arena(g.A, g.look); A.stage.clearFx && A.stage.clearFx(); A.stage.fighter(0, U.me()); U.setMode('duel'); aim.clear(); hud0(); A.ask({ cmd: 'dload', saved: S.fight.copy }); A.stage.eye && spawnView(g);
  }
  function hands() { const h = new Aim(); h.pads($('dStick'), $('dKnob'), $('dLook'), $('dFire'), $('dDashB'), $('dLoadB')); return h; }
  function spawnView(g) { g.M = new D.Match(g.A); g.p = g.M.f.map(copyOf); g.first = true; }
  const copyOf = f => ({ x: f.x, z: f.z, step: f.step, a: f.a });
  function round() {
    const g = G; g.no++; const M = g.M = new D.Match(g.A, Math.random), c = D.fromFrozen(g.foe); g.brain = c.fighter(M, 1, Math.floor(Math.random() * 1e6)); g.bot = BOT ? new D.Person(M, 0, BOT, CC.rng(Date.now() % 1e6)) : null; g.log = new D.Log(0); g.p = M.f.map(copyOf); g.phase = 'ready'; g.t = 2.9; g.first = true; g.fall = 0; g.steps = [0, 0]; g.hurtA = null; aim.live = true; aim.clear(); A.stage.fresh(); A.stage.fighter(1, g.other ? { livery: CC.LIVERIES[g.other.livery] || CC.LIVERIES[0], num: g.other.num, amount: null } : { livery: U.livery(), num: A.S.num, amount: F().rounds ? Math.max(.06, like()) : 0 }); U.count(`${g.no}판`); hud(true);
    if (g.no === 1 && !F().rounds) U.toast(document.body.classList.contains('touch') ? '왼손으로 걷고, 오른쪽을 끌어 겨눠요' : 'WASD로 걷고 마우스로 겨눠요. 시프트는 대시, R은 장전이에요');
  }
  function step(g) {
    const M = g.M, [me, it] = M.f; g.p = M.f.map(copyOf); if (g.phase === 'ready') { aim.read(me.in, me, DT); const y = me.in.yaw, p = me.in.pitch; still(me.in); me.a = wrap(me.a + y); me.p = clamp(me.p + p, -1.2, 1.2); const was = Math.ceil(g.t - .4); g.t -= DT; const now = Math.ceil(g.t - .4); if (now !== was && now >= 0) { if (now > 0 && now < 3) { U.count(now); A.sound.beep(440, .12, .06); } else if (!now) { U.count('시작'); A.sound.beep(880, .3, .06); g.phase = 'fight'; setTimeout(() => { if (G === g && g.phase === 'fight') U.count(''); }, 600); } } return; }
    if (g.phase !== 'fight') { g.t += DT; g.fall = Math.min(1, g.fall + DT * 2.2); for (const f of M.f) { still(f.in); f.kick *= .9; f.vx *= .86; f.vz *= .86; f.step += Math.hypot(f.vx, f.vz) * DT; } return; }
    if (g.bot) g.bot.act(); else aim.read(me.in, me, DT); g.brain.act(); g.log.note(M); M.step(); events(g, M);
    M.f.forEach((f, i) => { if (f.step - g.steps[i] > .78) { g.steps[i] = f.step; if (i) A.sound.foot(...place(me, it), .5); else A.sound.foot(1, 0, .22); } }); if (M.over) finish(g);
  }
  const place = (me, o) => { const dx = o.x - me.x, dz = o.z - me.z, L = Math.hypot(dx, dz); return [1 / (1 + L * L / 70), (-dx * Math.sin(me.a) + dz * Math.cos(me.a)) / Math.max(2, L)]; };
  function events(g, M) {
    const [me, it] = M.f, st = A.stage; for (const e of M.events) { const f = M.f[e.i]; if (e.k === 'shot') { st.shot(e, f); if (e.i) A.sound.shot(...place(me, it), false); else A.sound.shot(1, 0, true); if (e.hit) { if (!e.i) { A.sound.mark(e.hit === 'head'); const m = $('dMark'); m.className = ''; void m.offsetWidth; m.className = e.hit === 'head' ? 'on head' : 'on'; } else { A.sound.ouch(); st.shake = Math.min(1, (st.shake || 0) + .5); g.hurtA = Math.atan2(it.z - me.z, it.x - me.x); g.hurtT = .9; } } } else if (e.k === 'load') { if (!e.i) A.sound.reload(1, 0); else A.sound.reload(...place(me, it)); } else if (e.k === 'dash') A.sound.whoosh(...(e.i ? place(me, it) : [1, 0])); } M.events.length = 0;
  }
  function finish(g) {
    const M = g.M, [me, it] = M.f, w = M.win; g.phase = 'end'; g.t = 0; g.first = true; aim.clear(); if (w === 0) g.won++; else if (w === 1) g.lost++; U.count(w === 0 ? '이겼어요' : w === 1 ? '졌어요' : '비겼어요'); w === 0 ? A.sound.stick() : A.sound.beep(220, .4, .06); [[me, g.mine], [it, g.its]].forEach(([f, s]) => { s[0] += f.shots; s[1] += f.hits; s[2] += f.heads; });
    const log = g.log.done(M), S = F(); S.rounds++; w === 0 ? S.wins++ : w === 1 ? S.losses++ : 0; g.busy = 1; U.toast('분신이 방금 판을 배우는 중이에요'); A.ask({ cmd: 'dround', log, arena: g.arena, foe: g.foe, no: S.rounds }); A.save(); hud(true); g.last = g.won >= WIN || g.lost >= WIN || g.no >= MAX;
  }
  function learned(m) {
    const S = F(); S.copy = m.saved; S.items = m.items.slice(0, 8); let v = null; if (m.score && m.score.knew) { v = +m.score.like.toFixed(3); S.scores.push(v); S.scores = S.scores.slice(-60); } A.day(); A.save(); const g = G; if (!g || A.mode !== 'duel') return; g.busy = 0; g.now = m.fighter; if (!g.other) g.foe = m.fighter; if (v != null) g.scores.push(v); g.items = m.items; const it = m.items[(S.rounds - 1) % Math.max(1, Math.min(3, m.items.length))]; A.sound.stick(); hud(true); U.toast(m.odd ? `평소와 다르게 싸웠네요. 분신이 다시 맞춰 보고 있어요. 닮은 정도 ${U.pct(like())}` : v == null ? '첫 판을 배웠어요. 이제 분신이 나처럼 싸워 볼 거예요' : it ? `닮은 정도 ${U.pct(like())}. 배운 버릇: ${it.text}` : `닮은 정도 ${U.pct(like())}`);
  }
  function result() {
    const g = G, S = F(); aim.live = false; aim.free(); U.count(''); U.toast(''); U.setMode('duelend'); const win = g.won > g.lost, who = g.other ? g.other.label : '분신'; const ro = n => n + ('0367'.includes(n) ? '으로' : '로'); U.open(g.won === g.lost ? `${g.won} 대 ${g.lost}, 비겼어요` : win ? `${g.won} 대 ${ro(g.lost)} 내가 이겼어요` : `${g.lost} 대 ${ro(g.won)} ${who}${g.other ? ' 승리' : '이 이겼어요'}`); const box = $('sBody');
    if (S.scores.length) U.likeBox(box, S.scores, '아직 배우지 않은 판으로 재요. 싸움은 상대에 따라 판마다 달라서, 몇 판 모여야 숫자가 차분해져요.'); const t = U.el('table'), row = (a, b, c, h) => { const r = U.el('tr'); for (const v of [a, b, c]) r.append(U.el(h ? 'th' : 'td', '', v)); t.append(r); }, acc = s => s[0] ? U.pct(s[1] / s[0]) : '-'; row('', '나', who, true); row('맞힌 비율', acc(g.mine), acc(g.its)); row('머리에 붙인 스티커', g.mine[2] + '장', g.its[2] + '장'); box.append(t); if (S.items && S.items.length) { box.append(U.el('h3', '', '분신이 베낀 싸움 버릇')); for (const i of S.items.slice(0, 3)) box.append(U.habit(i)); }
    U.buttons([U.btn('한 번 더 겨루기', () => start(g.other), 'main'), U.btn('첫 화면', A.home)]);
  }
  function pause() { const g = G; if (!g || A.mode !== 'duel' || g.paused) return; g.paused = true; aim.live = false; aim.clear(); aim.free(); A.sound.quiet(); U.open('잠깐 멈췄어요'); U.buttons([U.btn('이어 싸우기', resume, 'main'), U.btn('그만하기', A.home)]); } function resume() { const g = G; if (!g) return; g.paused = false; U.close(); aim.live = true; aim.lock(); A.last = 0; }

  // ---- 매 화면
  const gh = [{}, {}]; function ghost(g, i, u) { const f = g.M.f[i], p = g.p[i], o = gh[i]; Object.assign(o, f); o.x = p.x + (f.x - p.x) * u; o.z = p.z + (f.z - p.z) * u; o.step = p.step + (f.step - p.step) * u; o.a = i || g.bot ? p.a + wrap(f.a - p.a) * u : f.a; return o; }
  function frame(dt, ms) {
    const g = G, st = A.stage; if (!g || !g.M) return; if (g.paused || A.mode === 'duelend') { if (A.mode === 'duelend') { g.endT = (g.endT || 0) + dt; draw(g, dt, 1); } else st.draw(0); return; } g.acc += dt * (g.bot ? FAST : 1); let n = 0; while (g.acc >= DT && n++ < 6 * FAST) { step(g); g.acc -= DT; if (G !== g) return; } if (n >= 6 * FAST) g.acc = 0; if (g.phase === 'end' && g.t > 2.6 && !g.busy) { if (g.last) return result(); return round(); }
    draw(g, dt, clamp(g.acc / DT, 0, 1)); hud(); st.pace(ms);
  }
  function draw(g, dt, u) {
    const st = A.stage, M = g.M, me = ghost(g, 0, u), it = ghost(g, 1, u), over = g.phase === 'end'; if (st.bots && !st.flat) { st.bots[1].pose(it, dt, over && M.win === 0 ? g.fall : 0); if (over) st.bots[0].pose(me, dt, over && M.win === 1 ? g.fall : 0); } if (over) { const t = M.win === 0 ? it : me; st.around(t, dt, g.t + (g.endT || 0), { snap: g.first, dist: 3.3, angle: .8 }); } else { const y = g.bot ? 0 : aim.dx, p = g.bot ? 0 : aim.dy; me.a += y; me.p = clamp(me.p + p, -1.2, 1.2); const turn = wrap(me.a - (g.seenA == null ? me.a : g.seenA)); g.seenA = me.a; const tp = me.p - (g.seenP || 0); g.seenP = me.p; aim.near = M.vis && Math.abs(wrap(Math.atan2(it.z - me.z, it.x - me.x) - me.a)) < .11; st.eye(me, dt, { yaw: turn, pitch: tp, snap: g.first, vis: M.vis, last: M.since[0] > D.HEAR ? M.last[0] : null }); } g.first = false; st.duelFx(dt, [me, it]); st.draw(dt);
  }

  // ---- 화면 글자
  const dots = (n, id) => { const e = $(id); e.textContent = ''; for (let i = 0; i < WIN; i++) e.append(U.el('i', i < n ? 'on' : '')); }; let seen = {}; const put = (id, k, v, f) => { if (seen[id + k] === v) return; seen[id + k] = v; f($(id), v); }, text = (id, v) => put(id, 't', v, (e, v) => { e.textContent = v; }), css = (id, p, v) => put(id, p, v, (e, v) => { e.style.setProperty(p, v); });
  function hud0() { seen = {}; $('dName').textContent = G.other ? G.other.label : '분신'; dots(0, 'dMe'); dots(0, 'dIt'); U.count(''); U.toast(''); like2(); }
  function like2() { const S = F(); U.round(G && G.other ? 1 : like()); $('hLike').textContent = G && G.other ? G.other.label : S.scores.length ? U.pct(like()) : '0%'; U.note(G && G.other ? '이 분신은 그대로예요' : S.rounds ? `${S.rounds}판 배움` : '아직 나를 몰라요'); }
  function hud(all) {
    const g = G, M = g.M, [me, it] = M.f; if (all) { dots(g.won, 'dMe'); dots(g.lost, 'dIt'); like2(); } text('dTime', String(Math.max(0, Math.ceil(D.SECONDS - M.t)))); text('dHp', String(Math.ceil(me.hp))); css('dHpBar', 'transform', `scaleX(${(me.hp / 100).toFixed(2)})`); css('dItBar', 'transform', `scaleX(${(it.hp / 100).toFixed(2)})`); text('dAmmo', me.load > 0 ? '장전' : String(me.ammo)); css('dLoadBar', 'transform', `scaleX(${me.load > 0 ? (1 - me.load / 1.55).toFixed(2) : (me.ammo / D.MAG).toFixed(2)})`); css('dDash', 'transform', `scaleX(${(1 - me.dashCd / 1.7).toFixed(2)})`); put('dhud', 'low', me.hp <= 35 && me.hp > 0, (e, v) => e.classList.toggle('low', v)); const over = g.phase === 'end'; put('dhud', 'end', over, (e, v) => e.classList.toggle('end', v)); css('dCross', '--g', (5 + me.kick * 260 + Math.hypot(me.vx, me.vz) * 1.1).toFixed(0) + 'px');
    if (g.hurtT > 0) g.hurtT -= .016; css('dHurt', 'opacity', g.hurtT > 0 ? Math.min(1, g.hurtT * 1.6).toFixed(2) : '0'); if (g.hurtT > 0) css('dHurt', 'transform', `rotate(${(wrap(g.hurtA - me.a) * 57.3).toFixed(0)}deg)`); const hear = M.since[0] > D.HEAR && !over && !M.vis; css('dHear', 'opacity', hear ? '1' : '0'); if (hear) css('dHear', 'transform', `rotate(${(wrap(Math.atan2(M.last[0][1] - me.z, M.last[0][0] - me.x) - me.a) * 57.3).toFixed(0)}deg)`);
  }
  function key(code) { if (code === 'KeyP' || code === 'Escape') { if (G && G.paused) resume(); else pause(); return true; } return false; }
  CC.fightPlay = { start, frame, key, pause, like, get G() { return G; }, stop() { G = null; A.fight = null; if (aim) { aim.live = false; aim.clear(); aim.free(); } }, get aim() { return aim; } };
})(typeof globalThis !== 'undefined' ? globalThis : self);
