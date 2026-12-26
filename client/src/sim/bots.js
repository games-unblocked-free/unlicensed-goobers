import { WEAPONS, HP, MOVE, pick } from './defs.js'
import { v3, add, sub, mul, dot, len, dist, hdist, norm, clamp, lerp, wrap, dirOf, yawTo, pitchTo, va } from './vec.js'

// Preferred fighting distance and how the bot uses each gun
const STYLE = {
  quack: [6, 22, 14], toaster: [0, 9, 5], swapper: [12, 60, 24], bass: [5, 22, 12], gumball: [3, 18, 9], yoinker: [2, 16, 8], bees: [3, 19, 9], bowling: [2, 20, 9], stapler: [2, 20, 10], popper: [0, 7, 3.6], chicken: [0, 2.5, 1.3], umbrella: [0, 3.1, 2],
  pistol: [2, 18, 9], banana: [5, 26, 14], bubble: [2, 13, 7], bighead: [4, 28, 13], potato: [4, 14, 9], trout: [0, 2.6, 1.4], mallet: [0, 2.5, 1.3], plunger: [0, 2.6, 1.3], pan: [0, 2.5, 1.3], baguette: [0, 3.4, 2.2],
}
const TRAITS = ['rusher', 'sneaky', 'steady', 'jumpy']

export class Bot {
  constructor(w, nav, p, skill = .55) {
    Object.assign(this, { w, nav, p, r: w.rnd, skill }); this.trait = pick(TRAITS, this.r)
    this.yaw = 0; this.pitch = 0; this.vy = 0; this.vp = 0; this.mem = new Map(); this.target = null; this.path = null; this.pi = 0; this.goal = null; this.think = this.r() * .2; this.repath = 0
    this.strafe = 1; this.strafeT = 0; this.errA = this.r() * 9; this.hold = 0; this.stuck = 0; this.lastP = v3(); this.jumpT = 0; this.click = 0; this.emoteT = 0; this.role = this.r() < .5 ? 'attack' : 'roam'; this.slotT = 0
    this.I = { mx: 0, mz: 0, yaw: 0, pitch: 0, jump: false, crouch: false, fire: false, alt: false, reload: false, slot: -1 }
  }
  onEvent(e) { // ears
    const w = this.w, p = this.p
    if (e.e === 'spawn' && e.i === p.id) { this.path = null; this.goal = null; this.target = null; this.mem.clear(); this.yaw = p.yaw; this.pitch = 0; this.slotT = 0 }
    if (e.e === 'swap' && (e.a === p.id || e.b === p.id)) { this.path = null; this.yaw = p.yaw }
    if (e.e === 'dmg' && e.v === p.id && e.a != null && e.a !== p.id) { const a = w.players.get(e.a); if (a) this.see(a, .75, true) }
    if ((e.e === 'fire' || e.e === 'swing') && e.i !== p.id) { const a = w.players.get(e.i); if (a && w.foe(p, a) && dist(a.pos, p.pos) < 20) this.see(a, .35) }
    if (e.e === 'kill' && e.a === p.id && e.v !== p.id && this.r() < .4) this.emoteT = w.t + .5
  }
  see(a, c, hurt) { const m = this.mem.get(a.id) || { conf: 0, seen: -9, first: this.w.t }; m.conf = Math.max(m.conf, c); m.p = add(a.pos, v3((this.r() - .5) * 2, 0, (this.r() - .5) * 2)); m.v = { ...a.vel }; m.t = this.w.t; if (hurt) m.hurt = this.w.t; this.mem.set(a.id, m) }
  perceive() {
    const w = this.w, p = this.p, e = w.eye(p), f = dirOf(this.yaw, 0)
    for (const a of w.players.values()) {
      if (a === p || !a.alive || !w.foe(p, a)) { this.mem.delete(a.id); continue }
      const c = w.chest(a), s = sub(c, e), d = len(s), cone = d < 3.5 ? -1 : .15; if (d > 60 || dot(s, f) / d < cone) continue
      if (!w.los(e, c) && !w.los(e, w.headC(a))) continue
      const m = this.mem.get(a.id) || { conf: 0 }; if (w.t - (m.seen ?? -9) > .9) m.first = w.t; m.seen = m.t = w.t; m.p = { ...a.pos }; m.v = { ...a.vel }; m.conf = 1; m.vis = w.t; this.mem.set(a.id, m)
    }
    for (const [k, m] of this.mem) if (w.t - m.t > 6) this.mem.delete(k)
  }
  choose() { // who to bother
    const w = this.w, p = this.p; let best = null, bs = -1e9
    for (const [id, m] of this.mem) {
      const a = w.players.get(id); if (!a?.alive) continue; const d = dist(p.pos, m.p), vis = w.t - (m.vis ?? -9) < .3; let s = m.conf * 10 - d * .35 + (HP - a.hp) * .05 + (vis ? 9 : 0) + (m.hurt && w.t - m.hurt < 2 ? 7 : 0) + (id === this.target ? 4 : 0) + (w.carrying(a) ? 14 : 0) - (a.prot > w.t ? 14 : 0) - (a.block ? 4 : 0); if (s > bs) { bs = s; best = id }
    }
    this.target = best
  }
  weapon(d, vis) {
    const p = this.p, w = this.w; let best = p.slot, bs = -1e9
    for (let i = 0; i < 3; i++) {
      const id = p.load[i], W = WEAPONS[id], [lo, hi, mid] = STYLE[id]; let s = 0
      if (i === 2) s = d < hi + .6 ? 7.5 : d < 5 && (this.trait === 'rusher' || p.ammo[0] + p.ammo[1] === 0) ? 5 : -6; else { s = (i ? 5 : 6) - Math.max(0, lo - d) * .8 - Math.max(0, d - hi) * .35 - Math.abs(d - mid) * .05; if (!W.noammo && p.ammo[i] === 0) s -= vis ? 5 : 1.5; if (!W.noammo) s += Math.min(1, p.ammo[i] / W.mag) }
      if (i === p.slot) s += 1.6; if (s > bs) { bs = s; best = i }
    }
    if (best !== p.slot && w.t > this.slotT) { this.slotT = w.t + .9; return best } return -1
  }
  goalFor() {
    const w = this.w, p = this.p, F = w.flags, tgt = this.target != null ? this.mem.get(this.target) : null
    if (F) {
      const mine = F[p.team], theirs = F[1 - p.team]
      if (theirs.by === p.id) return { p: mine.home, k: 'home', r: .8 }
      if (mine.away && mine.by == null && dist(p.pos, mine.p) < 25) return { p: mine.p, k: 'return', r: .4 }
      if (mine.away && mine.by != null && (this.role !== 'attack' || dist(p.pos, mine.p) < 14)) return { p: mine.p, k: 'chase', r: 2 }
      if (p.hp < 40 && this.food()) return this.food()
      if (this.role === 'attack' || (theirs.away && theirs.by == null)) { if (theirs.by == null) return { p: theirs.p, k: 'steal', r: .4 }; const c = w.players.get(theirs.by); if (c) return { p: c.pos, k: 'escort', r: 4 } }
      if (this.role === 'guard' && (!tgt || dist(mine.home, tgt.p) > 14)) return { p: this.guardP && w.t < this.guardT ? this.guardP : (this.guardT = w.t + 4 + this.r() * 4, this.guardP = add(mine.home, v3((this.r() - .5) * 11, 0, (this.r() - .5) * 11))), k: 'guard', r: 1.5 }
    }
    if (p.hp < 45 && this.food()) return this.food()
    if (tgt) return { p: tgt.p, k: 'hunt', r: 1 }
    if (!this.roam || w.t > this.roamT || dist(p.pos, this.roam) < 2.5) { // wander toward where the fighting probably is
      const L = [...w.players.values()].filter(a => a.alive && w.foe(p, a)); const a = L.length && this.r() < .72 ? pick(L, this.r) : null
      const n = a ? this.nav.near(add(a.pos, v3((this.r() - .5) * 12, 0, (this.r() - .5) * 12))) : this.nav.random(this.r); if (n >= 0) this.roam = this.nav.pos(n); this.roamT = w.t + 9
    }
    return { p: this.roam || p.pos, k: 'roam', r: 2 }
  }
  food() { const w = this.w, p = this.p; let b = null, bd = 24; for (const f of w.pickups) if (f.up) { const d = dist(p.pos, f.p); if (d < bd) { bd = d; b = f } } return b && { p: b.p, k: 'food', r: .3 } }
  route(g) {
    const w = this.w, p = this.p; if (w.t < this.repath && this.path && dist(this.gp || v3(1e3), g.p) < 2.5) return
    if (!p.ground && this.path && w.t < this.repath + 1) return
    this.repath = w.t + .9 + this.r() * .5; this.gp = { ...g.p }; const a = this.nav.near(p.pos), b = this.nav.near(g.p); this.path = this.nav.path(a, b); this.pi = 1
  }
  steer() { // -> world-space direction from the path, plus jumps
    const p = this.p, N = this.nav, P = this.path; if (!P || this.pi >= P.length) return null
    while (this.pi < P.length) { const n = N.pos(P[this.pi].i), h = hdist(n, p.pos); if ((h < .5 && Math.abs(n.y - p.pos.y) < .9) || (h < 1.1 && p.ground && this.pi + 1 < P.length && P[this.pi + 1].t === 0 && P[this.pi].t === 0 && hdist(N.pos(P[this.pi + 1].i), p.pos) < hdist(N.pos(P[this.pi + 1].i), n) + .1)) this.pi++; else break }
    if (this.pi >= P.length) return null
    let k = this.pi; if (P[k].t === 0) { const from = P[Math.max(0, this.pi - 1)].i; for (let j = Math.min(P.length - 1, this.pi + 9); j > this.pi; j--) { let ok = true; for (let q = this.pi; q <= j; q++) if (P[q].t) { ok = false; break } if (ok && N.walkable(from, P[j].i)) { k = j; break } } }
    const n = N.pos(P[k].i), t = P[this.pi].t; let jump = false
    if (t === 1 && hdist(n, p.pos) < 1.7 && n.y > p.pos.y + .3) jump = true
    if (t === 3) { const pad = N.pos(P[Math.max(0, this.pi - 1)].i); if (p.ground && p.vel.y < 1) return { d: norm(sub({ ...this.padAt(pad), y: 0 }, { ...p.pos, y: 0 })), jump: false } }
    const d = sub(n, p.pos); d.y = 0; return { d: len(d) > .05 ? norm(d) : v3(), jump, n }
  }
  padAt(q) { let b = q, bd = 3; for (const T of this.w.tramps) { const d = dist(T.p, q); if (d < bd) { bd = d; b = T.p } } return b }

  update(dt) {
    const w = this.w, p = this.p, I = this.I, S = this.skill; I.fire = I.alt = I.jump = I.crouch = I.reload = false; I.slot = -1; if (!p.alive) return I
    if (p.turned != null) { this.yaw = p.turned; p.turned = null }
    this.think -= dt; if (this.think <= 0) { this.think = .12 + this.r() * .08; this.perceive(); this.choose(); this.g = this.goalFor(); this.route(this.g) }
    const m = this.target != null ? this.mem.get(this.target) : null, a = m && w.players.get(this.target), vis = m && w.t - (m.vis ?? -9) < .28, D = m ? dist(p.pos, m.p) : 99, id = p.load[p.slot], W = WEAPONS[id], react = lerp(.46, .19, S)
    // ---- where to look
    let ty, tp = 0; const e = w.eye(p)
    if (vis && a?.alive) {
      const sp = W.speed || (id === 'yoinker' ? 31 : 0), fl = sp ? D / sp * (.75 + S * .25) : 0, head = (id === 'bighead' && a.big > .3) || (id === 'swapper' && S > .6) || (this.headAim ??= this.r() < S * .4)
      let c = head ? w.headC(a) : w.chest(a); c = add(c, a.vel, fl); if (fl && !a.ground) c.y -= 6 * fl * fl; if (W.proj === 'bass' || W.proj === 'potato' || W.proj === 'duck') c.y += 10 * fl * fl - (W.proj === 'potato' ? 3 : 1.6) * fl; if (id === 'yoinker') c.y += 8 * fl * fl; if (W.proj === 'bass' && a.ground) c.y -= .35; if (W.proj === 'bowl') { const f2 = Math.min(fl, .34); c.y += 10 * f2 * f2 - .8 * f2 - (a.ground ? .2 : 0) }
      this.errA += dt * (1.3 + this.r() * 2); const lat = Math.hypot(a.vel.x, a.vel.z), er = lerp(.085, .026, S) * (1 + lat * .07) * clamp(1.6 - (w.t - m.first) * .8, .75, 1.6) * (p.bigErr || 1)
      ty = yawTo(e, c) + Math.sin(this.errA * 1.7) * er; tp = pitchTo(e, c) + Math.cos(this.errA * 2.3) * er * .6
    } else if (m && w.t - m.t < 2.5) { const c = add(m.p, m.v || v3(), .4); ty = yawTo(e, c); tp = pitchTo(e, add(c, v3(0, 1, 0))) * .6 }
    const st = this.steer(); let mv = st ? st.d : v3()
    if (ty === undefined) { if (len(mv) > .1) { ty = Math.atan2(-mv.x, -mv.z) + Math.sin(w.t * .9 + this.errA) * .35; tp = st?.n ? clamp((st.n.y - p.pos.y) * .12, -.4, .4) : 0 } else ty = this.yaw + dt * 1.2 }
    // smooth, human-ish turn: critically damped spring with a speed limit
    const stiff = lerp(95, 210, S), damp = 2 * Math.sqrt(stiff) * .86, mx = lerp(7, 15, S), dy = wrap(ty - this.yaw), dp = tp - this.pitch
    this.vy = clamp(this.vy + (dy * stiff - this.vy * damp) * dt, -mx, mx); this.vp = clamp(this.vp + (dp * stiff - this.vp * damp) * dt, -mx, mx); this.yaw = wrap(this.yaw + this.vy * dt); this.pitch = clamp(this.pitch + this.vp * dt, -1.5, 1.5)
    // ---- fighting
    let fight = false; const carry = w.carrying(p)
    if (m && a?.alive && D < 40) {
      const [lo, hi, mid] = STYLE[id]; I.slot = this.weapon(D, vis)
      const aim = vis ? Math.hypot(wrap(ty - this.yaw), tp - this.pitch) : 9, tol = W.kind === 'melee' ? .5 : Math.max(.045, .55 / D) * (W.splash ? 1.6 : 1) * (W.auto ? 1.5 : 1)
      if (vis && w.t - m.first > react && !w.frozen) {
        if (W.kind === 'melee') { if (D < W.reach + .1) I.fire = this.tap(dt, .1); if (W.alt === 'bonk' && D > 3 && D < 9 && p.ground && this.r() < .02) I.alt = true; if (W.alt === 'spin' && D < 2.6 && this.r() < .05) I.alt = true; if (W.alt === 'scream' && D < 4.8 && this.r() < .05) I.alt = true; if (W.alt === 'glide' && D > 4 && D < 12 && p.ground && this.r() < .015) this.gl = w.t + 1.1; if (W.alt === 'grapple' && D > 4 && D < 18 && aim < .12 && this.r() < .06) I.alt = true }
        else if (id === 'yoinker') { if (p.hold == null) I.fire = this.tap(dt, .25); else { this.hold += dt; if (this.hold > .28 && aim < tol * 1.6 && D < 22) { I.fire = this.tap(dt, .1); if (I.fire) this.hold = 0 } } }
        else if (D < hi * 1.7) { if (W.spin && aim < tol * 4) I.fire = true; else if (aim < tol) I.fire = W.auto ? true : this.tap(dt, lerp(.16, .05, S)); if (D > 9 && W.kind !== "yoink") I.alt = W.scope ? D > 12 : D > 12 && W.ads < W.spread }
      }
      // somebody is swinging or shooting at the pan
      if (W.alt === 'block' && vis && !I.fire && a.fireT && w.t - a.fireT < .35 && D > 2.6 && dot(dirOf(a.yaw, 0), norm(sub(p.pos, a.pos))) > .85) I.alt = true
      if (p.load[2] === 'pan' && p.slot === 2 && D > 2.8 && D < 8 && w.t - (a.fireT || -9) < .3) I.alt = true
      fight = vis && !carry && this.g?.k !== 'return' && this.g?.k !== 'steal' && this.g?.k !== 'food'
      if (fight) {
        this.strafeT -= dt; if (this.strafeT <= 0) { this.strafeT = .28 + this.r() * .8; if (this.r() < .72) this.strafe *= -1; if (this.r() < (this.trait === 'jumpy' ? .5 : .2)) this.jumpT = .1; if (D > 5 && this.r() < .16) this.slideT = .5 }
        const f = norm({ x: m.p.x - p.pos.x, y: 0, z: m.p.z - p.pos.z }), side = { x: -f.z * this.strafe, y: 0, z: f.x * this.strafe }; const want = p.slot === 2 ? 0 : this.trait === 'rusher' ? mid * .7 : mid, low = p.hp < 35 && a.hp > p.hp && p.slot !== 2; let k = clamp((D - want) / 4, -1, 1); if (low || p.reloadT) k = Math.min(k, -.65); if (p.slot === 2) k = 1
        let go = add(mul(f, k), side, p.slot === 2 ? .35 : .95); if (k > .5 && st) go = add(mul(st.d, k), side, .5)
        go = norm(go); if (this.edge(go)) { this.strafe *= -1; go = st && k > 0 ? st.d : mul(go, -.3) } mv = go
      }
    } else {
      if (!m) { const i = [0, 1].find(i => !WEAPONS[p.load[i]].noammo && p.ammo[i] < WEAPONS[p.load[i]].mag * .6); if (i !== undefined && !p.reloadT) { if (p.slot !== i) I.slot = i; else I.reload = true } else if (i === undefined && p.slot !== 0 && !p.reloadT) I.slot = 0 }
      if (p.load[2] === 'baguette' && p.hp < 65 && p.bites > 0) { if (p.slot !== 2) I.slot = 2; else I.alt = this.tap(dt, .4) }
      if (p.ground && st && !st.jump && this.trait !== 'steady' && this.r() < .006) this.slideT = .6
    }
    if (st?.jump && p.ground) I.jump = true; if (this.jumpT > 0) { this.jumpT -= dt; I.jump = p.ground } if (this.slideT > 0) { this.slideT -= dt; I.crouch = true }
    if (p.load[2] === 'umbrella') { // an umbrella is also a parachute
      if (!p.ground && p.vel.y < -6 && !w.ray(p.pos, v3(0, -1, 0), 4.5, false)) { this.gl = w.t + 2.5; if (p.slot !== 2) I.slot = 2 } if (this.gl > w.t && p.slot === 2) { I.alt = true; I.fire = false }
    }
    // potato on me? run at someone
    for (const q of w.proj.values()) { if (q.stick?.id === p.id) { let b = null, bd = 9; for (const o of w.players.values()) if (o !== p && o.alive && dist(o.pos, p.pos) < bd) { bd = dist(o.pos, p.pos); b = o } if (b) mv = norm({ x: b.pos.x - p.pos.x, y: 0, z: b.pos.z - p.pos.z }) } else if ((q.type === 'bass' || q.type === 'potato' || q.type === 'bowl') && this.r() < S && dist(q.p, p.pos) < 3.4) { const o = w.players.get(q.by); if (o && w.foe(o, p)) { const aw = norm({ x: p.pos.x - q.p.x, y: 0, z: p.pos.z - q.p.z }); if (!this.edge(aw)) mv = norm(add(mv, aw, 1.6)) } } }
    // unstick
    if (len(mv) > .3 && !w.frozen) { this.stuckT = (this.stuckT || 0) + dt; if (this.stuckT > .55) { if (dist(p.pos, this.lastP) < .45 && !(fight && p.slot === 2)) { this.stuck++; I.jump = true; this.repath = 0; this.strafe *= -1; if (this.stuck > 1) { this.dodge = { d: norm(v3(this.r() - .5, 0, this.r() - .5)), t: w.t + .45 } } if (this.stuck > 5) { this.path = null; this.roamT = 0; this.stuck = 0; if (this.gp) { const n = this.nav.near(this.gp); if (n >= 0) this.nav.heat[n] += 3 } } } else this.stuck = 0; this.stuckT = 0; this.lastP = { ...p.pos } } } else this.stuckT = 0
    if (this.dodge && w.t < this.dodge.t && !this.edge(this.dodge.d)) mv = this.dodge.d
    // over open water: look where momentum is about to put these feet, and head back to solid planks if that is nowhere
    if (w.map.water?.sea && !st?.jump && p.vel.y < 6 && !(this.gl > w.t)) {
      const T = p.ground ? .3 : .22, o = { x: p.pos.x + p.vel.x * T + mv.x * .4, y: p.pos.y, z: p.pos.z + p.vel.z * T + mv.z * .4 }
      if (this.over(o)) { const i = this.nav.near(p.pos); if (i >= 0) { const n = this.nav.pos(i), to = v3(n.x - p.pos.x, 0, n.z - p.pos.z); mv = norm(add(to, v3(p.vel.x, 0, p.vel.z), p.ground ? -.3 : -.12)); I.jump = I.crouch = false; this.slideT = this.jumpT = 0; this.strafeT = 0 } }
    }
    const s = Math.sin(this.yaw), c = Math.cos(this.yaw); I.mx = mv.x * c - mv.z * s; I.mz = -mv.x * s - mv.z * c; I.yaw = this.yaw; I.pitch = this.pitch; return I
  }
  tap(dt, gap) { if (this.w.t > this.click) { this.click = this.w.t + gap + this.r() * gap * .7 + .035; return true } return false }
  over(q) { return !this.w.ray({ x: q.x, y: q.y + .6, z: q.z }, v3(0, -1, 0), 8, false) } // nothing but sea down there
  edge(d) { const q = add(add(this.p.pos, d, 1.1), v3(0, .6, 0)), o = add(this.p.pos, v3(0, .6, 0)); if (this.w.ray(o, d, 1.0, false)) return true; const h = this.w.ray(q, v3(0, -1, 0), 2.6, false); return !h }
}
