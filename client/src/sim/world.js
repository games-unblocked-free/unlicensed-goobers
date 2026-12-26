import { WEAPONS, PRIMARY, SECONDARY, MELEE, HP, EYE, RADIUS, HEIGHT, MOVE, RESPAWN, REGEN, REGEN_DELAY, HEAD, MODES, MUTATORS, pick } from './defs.js'
import { v3, add, sub, mul, dot, len, dist, hdist, norm, clamp, lerp, wrap, dirOf, spreadDir, ar, ard, va, raySphere, rayCapsuleY } from './vec.js'

const G = { STATIC: 1, PLAYER: 2, PROP: 4, RAG: 8 }
export const grp = (m, f) => ((m << 16) | f) >>> 0
export const GROUPS = G
export const PROPS = {
  p_crate: { s: 'box', h: [.45, .45, .45], m: 14, r: .1 }, p_barrel: { s: 'cyl', r0: .3, h: .45, m: 11, r: .15, hp: 40, boom: true },
  p_ball: { s: 'ball', r0: .45, m: 1.1, r: .88 }, p_gnome: { s: 'cyl', r0: .18, h: .4, m: 6, r: .25 }, p_duck: { s: 'ball', r0: .37, m: 2.6, r: .65 },
  p_chair: { s: 'cyl', r0: .27, h: .48, m: 5, r: .3, f: .08 }, p_bear: { s: 'ball', r0: .42, m: 2.4, r: .55 },
  p_cone: { s: 'cyl', r0: .2, h: .3, m: 2.2, r: .3 }, p_stool: { s: 'cyl', r0: .22, h: .37, m: 5, r: .2 }, p_melon: { s: 'ball', r0: .28, m: 4.5, r: .2, splat: true },
}
const INNER = { baths: [21.55, 14.5], garden: [24.05, 17.05], diner: [24.55, 17.5], office: [21.55, 14.5], pier: [24.5, 18] }
const wy0 = w => w.map.water.y
let KEY = 1 + ((Math.random() * 1e5) | 0) * 1000

export class World {
  constructor({ R, map, mapId, mode = 'ffa', mutator = 'none', host = true, me = null, emit = () => {}, send = () => {}, rnd = Math.random }) {
    Object.assign(this, { R, map, mapId, mode, host, me, emit, send, rnd })
    this.rules = MODES[mode]; this.mut = MUTATORS[mutator]; this.mutId = mutator
    this.t = 0; this.players = new Map(); this.proj = new Map(); this.props = new Map(); this.peels = new Map(); this.frozen = true
    this.pickups = map.pickups.map(p => ({ p: va(p), up: true, at: 0 }))
    this.tramps = map.tramps.map(t => ({ p: va(t.p), v: va(t.v), t: 0 }))
    this.flags = this.rules.flag === undefined && mode === 'ctf' ? [0, 1].map(i => ({ home: va(map.flags[i]), p: va(map.flags[i]), by: null, away: false, t: 0 })) : null
    this.score = [0, 0]; this.inner = INNER[mapId] || map.bounds
    const w = this.phys = new R.World({ x: 0, y: -MOVE.gravity * (this.mut.gravity || 1) * .8, z: 0 }); w.timestep = 1 / 60
    this.statics = map.colliders.map(c => {
      const d = c.t === 'box' ? R.ColliderDesc.cuboid(...c.h) : c.t === 'cyl' ? R.ColliderDesc.cylinder(c.h, c.r) : R.ColliderDesc.ball(c.r)
      d.setTranslation(...c.p).setRotation({ x: c.q[0], y: c.q[1], z: c.q[2], w: c.q[3] }).setFriction(.8).setCollisionGroups(grp(G.STATIC, 0xffff)); return w.createCollider(d)
    })
    const [bx, bz] = this.inner
    for (const [x, z, hx, hz] of [[bx + 1.4, 0, 1, bz + 3], [-bx - 1.4, 0, 1, bz + 3], [0, bz + 1.4, bx + 3, 1], [0, -bz - 1.4, bx + 3, 1]]) w.createCollider(R.ColliderDesc.cuboid(hx, 20, hz).setTranslation(x, 10, z).setCollisionGroups(grp(G.STATIC, G.PROP | G.RAG)))
    this.kcc = w.createCharacterController(.02); this.kcc.enableAutostep(.42, .15, false); this.kcc.enableSnapToGround(.32); this.kcc.setMaxSlopeClimbAngle(.95); this.kcc.setMinSlopeSlideAngle(1.0); this.kcc.setApplyImpulsesToDynamicBodies(host); this.kcc.setCharacterMass(5)
    let n = 0; for (const p of map.props) this.addProp(n++, p.t, va(p.p), p.yaw)
    this.propN = 100; w.step()
  }
  /** a client becomes the host mid-round */
  promote(me) {
    this.host = true; this.kcc.setApplyImpulsesToDynamicBodies(true); for (const o of this.props.values()) { o.body.setBodyType(this.R.RigidBodyType.Dynamic, true); o.home ||= { ...o.n.p }; if (o.holder != null) { o.holder = null; o.body.setGravityScale(1, true) } } this.propN = Math.max(100, ...[...this.props.keys()].map(k => k + 1)) + 50
    for (const p of this.players.values()) { p.hold = null; if (p.bot) { p.sim = true; p.buf = []; p.dmgBudget = 300 } }
  }
  dispose() { this.phys.free(); this.dead = true }

  // ------------------------------------------------------------- bodies
  addProp(id, t, p, yaw = 0, extra = false) {
    const R = this.R, d = PROPS[t], b = this.phys.createRigidBody((this.host ? R.RigidBodyDesc.dynamic() : R.RigidBodyDesc.kinematicPositionBased()).setTranslation(p.x, p.y, p.z).setRotation({ x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) }).setAngularDamping(.6).setLinearDamping(.12).setCcdEnabled(true))
    const c = (d.s === 'box' ? R.ColliderDesc.roundCuboid(...d.h.map(h => h - .03), .03) : d.s === 'cyl' ? R.ColliderDesc.cylinder(d.h, d.r0) : R.ColliderDesc.ball(d.r0)).setMass(d.m).setRestitution(d.r).setFriction(d.f ?? .7).setCollisionGroups(grp(G.PROP, 0xffff))
    const o = { id, t, d, body: b, col: this.phys.createCollider(c, b), hp: d.hp || 0, by: null, byT: 0, holder: null, extra, born: this.t, home: { ...p }, yaw, n: { p: { ...p }, q: { x: 0, y: 0, z: 0, w: 1 } } }
    o.col.prop = o; this.props.set(id, o); this.colProp ||= new Map(); this.colProp.set(o.col.handle, o); return o
  }
  delProp(id) { const o = this.props.get(id); if (!o) return; this.colProp.delete(o.col.handle); this.phys.removeRigidBody(o.body); this.props.delete(id) }
  addPlayer(o) {
    const R = this.R, p = Object.assign({ id: 0, name: '?', bot: false, team: 0, cos: {}, sim: false }, o, {
      pos: v3(0, -50, 0), vel: v3(), yaw: 0, pitch: 0, hp: 0, alive: false, slot: 0, load: ['quack', 'pistol', 'trout'], ammo: [0, 0, 0], nextFire: 0, reloadT: 0, spin: 0, shots: 0, ground: false, coy: 0, jbuf: 0, slide: false, slideCd: 0,
      big: 0, bigT: 0, slipT: 0, floatT: 0, squashT: 0, prot: 0, block: false, spinT: 0, altCd: 0, bites: 3, hold: null, grap: null, ads: false, crouch: false, buf: [], k: 0, d: 0, cap: 0, streak: 0, last: null, lastHurt: -9, spawnAt: 0, stepD: 0, wet: false, dmgBudget: 300, ping: 0, landV: 0, tapeT: 0, glide: false, burstN: 0,
    })
    p.body = this.phys.createRigidBody(R.RigidBodyDesc.kinematicPositionBased().setTranslation(0, -50, 0)); const s = this.scale
    p.col = this.phys.createCollider(R.ColliderDesc.capsule((HEIGHT / 2 - RADIUS) * s, RADIUS * s).setCollisionGroups(grp(G.PLAYER, G.PROP | G.RAG)), p.body)
    this.players.set(p.id, p); return p
  }
  removePlayer(id) { const p = this.players.get(id); if (!p) return; this.dropHeld(p); this.dropFlag(p); this.phys.removeRigidBody(p.body); this.players.delete(id) }
  get scale() { return this.mut.scale || 1 }
  headR(p) { return .29 * this.scale * (this.mut.head || 1) * (1 + p.big) }
  headC(p) { const s = this.scale; return { x: p.pos.x, y: p.pos.y + (p.squashT > 0 ? .5 : p.slide ? .72 : 1.2) * s + (this.headR(p) - .29 * s) * .7, z: p.pos.z } }
  chest(p) { return { x: p.pos.x, y: p.pos.y + (p.squashT > 0 ? .3 : p.slide ? .45 : .72) * this.scale, z: p.pos.z } }
  eye(p) { return { x: p.pos.x, y: p.pos.y + (p.slide ? .78 : EYE) * this.scale, z: p.pos.z } }
  foe(a, b) { return a !== b && (!this.rules.teams || a.team !== b.team) }

  // ------------------------------------------------------------- queries
  ray(o, d, max, props = true) {
    const r = this._ray ||= new this.R.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 1 }); r.origin = o; r.dir = d
    const h = this.phys.castRayAndGetNormal(r, max, true, undefined, grp(0xffff, G.STATIC | (props ? G.PROP : 0)))
    return h && { t: h.timeOfImpact, n: h.normal, prop: props ? this.colProp?.get(h.collider.handle) : null }
  }
  los(a, b) { const d = sub(b, a), l = len(d); return l < .01 || !this.ray(a, mul(d, 1 / l), l - .05, false) }
  rayPlayer(p, o, d) { // -> {t, head}
    const s = this.scale, hr = this.headR(p), th = raySphere(o, d, this.headC(p), hr), r = .33 * s, top = p.squashT > 0 ? .35 : p.slide ? .5 : .88
    const tb = rayCapsuleY(o, d, p.pos.x, p.pos.z, p.pos.y + r, p.pos.y + top * s, r)
    if (th < 0 && tb < 0) return null
    return th >= 0 && (tb < 0 || th <= tb + .12) ? { t: th, head: true } : { t: tb, head: false }
  }
  trace(p, o, d, max) {
    const w = this.ray(o, d, max); let best = w ? { t: w.t, n: w.n, prop: w.prop } : { t: max }
    for (const q of this.players.values()) if (q !== p && q.alive && this.foe(p, q)) { const h = this.rayPlayer(q, o, d); if (h && h.t < best.t) best = { t: h.t, who: q, head: h.head } }
    best.p = add(o, d, best.t); return best
  }

  // ------------------------------------------------------------- events
  ev(e) { this.send(e); this.apply(e) }                 // originate here
  hostEv(e) { if (this.host) this.ev(e) }
  isSim(id) { const p = this.players.get(id); return p ? p.sim : this.host }
  apply(e) {
    const P = this.players, p = P.get(e.i)
    switch (e.e) {
      case 'proj': this.proj.set(e.k, { k: e.k, by: e.i, type: e.t, w: e.w, p: va(e.o), v: va(e.v), born: this.t, bounces: 0, stick: null, fuse: 0, trail: 0, back: e.b, cool: new Map() }); break
      case 'pend': this.proj.delete(e.k); break
      case 'stick': { const q = this.proj.get(e.k); if (q) { q.stick = { id: e.v, off: va(e.o) }; q.v = v3(); if (!q.fuse) q.fuse = this.t + 1.35; q.passT = this.t } break }
      case 'claim': if (this.host) this.judge(e); return
      case 'boom': if (this.host) this.shove(va(e.p), e.r, e.i); break
      case 'phit': if (this.host) { const o = this.props.get(e.n); if (o) { const m = va(e.m); o.body.applyImpulseAtPoint(m, va(e.p), true); if (e.d) this.hurtProp(o, e.d, e.i) } } return
      case 'yoink': if (this.host && p?.alive) this.yoink(p); return
      case 'throw': if (this.host && p) this.throwHeld(p, va(e.d)); return
      case 'dmg': {
        const v = P.get(e.v); if (!v) break
        v.hp = e.hp; v.lastHurt = this.t; v.hurtBy = e.a
        if (v.sim) { const m = va(e.m), k = v.ground && m.y < 3 ? 1 : .9; v.vel = add(v.vel, m, k); if (m.y > 2) v.ground = false }
        if (e.s === 'inflate') { v.big = Math.min(1.1, v.big + WEAPONS.bighead.inflate); v.bigT = this.t + 6 }
        if (e.s === 'float') { v.floatT = this.t + .55; if (v.sim) v.vel.y = Math.max(v.vel.y, 3.2) }
        if (e.s === 'squash') v.squashT = this.t + 1.6
        if (e.s === 'tape') v.tapeT = this.t + 1
        break
      }
      case 'kill': {
        if (e.s) this.score = e.s; const v = P.get(e.v), a = P.get(e.a); if (!v) break
        v.alive = false; v.hp = 0; v.d++; v.streak = 0; v.hold = null; v.grap = null; v.block = v.glide = false; v.slide = false; v.spawnAt = this.t + RESPAWN
        if (a && a !== v) { a.k++; a.streak++; a.last = this.t }
        break
      }
      case 'spawn': {
        if (!p) break
        Object.assign(p, { pos: va(e.p), vel: v3(), yaw: e.y, pitch: 0, hp: HP, alive: true, load: e.l, ammo: e.l.map(w => WEAPONS[w].mag || 0), slot: 0, nextFire: this.t + .25, reloadT: 0, spin: 0, shots: 0, big: 0, slipT: 0, floatT: 0, squashT: 0, prot: this.t + 1.6, turned: e.y, spawnN: (p.spawnN || 0) + 1, warpT: this.t + .35, emote: null, block: false, spinT: 0, altCd: 0, bites: 3, tapeT: 0, glide: false, burstN: 0, hold: null, grap: null, slide: false, buf: [], lastHurt: -9, prev: null }); this.sync(p); break
      }
      case 'swap': {
        const a = P.get(e.a), b = P.get(e.b); if (!a || !b) break
        for (const [q, to, y] of [[a, e.pa, e.yb], [b, e.pb, e.ya]]) { q.buf = []; q.pos = va(to); q.prev = null; q.warpT = this.t + .35; if (q.sim) { q.vel = v3(0, 1, 0); q.yaw = y; q.turned = y; q.nextFire = Math.max(q.nextFire, this.t + .15); this.sync(q) } }
        break
      }
      case 'peel': this.peels.set(e.k, { k: e.k, p: va(e.p), by: e.i, t: this.t }); if (this.peels.size > 14) this.peels.delete(this.peels.keys().next().value); break
      case 'slip': this.peels.delete(e.k); if (p) { p.slipT = this.t + .95; if (p.sim) p.vel = add(mul(p.vel, 1.25), v3(0, 3.4, 0)) } break
      case 'food': { const f = this.pickups[e.n]; f.up = false; f.at = this.t + 16; if (p) p.hp = Math.min(HP, p.hp + 45); break }
      case 'go': this.frozen = false; break
      case 'over': this.frozen = true; break
      case 'tramp': this.tramps[e.n].hit = 1; break
      case 'heal': if (p) p.hp = Math.min(HP, p.hp + e.d); break
      case 'foodup': this.pickups[e.n].up = true; break
      case 'prop+': if (!this.host) this.addProp(e.n, e.t, va(e.p), 0, true); break
      case 'prop-': this.delProp(e.n); break
      case 'hold': { const o = this.props.get(e.n); for (const q of P.values()) if (q.hold === e.n) q.hold = null; if (o) o.holder = e.i ?? null; if (p) p.hold = e.n; break }
      case 'flag': { const f = this.flags?.[e.n]; if (f) { f.by = e.by ?? null; f.p = va(e.p); f.away = e.w; f.t = this.t; if (e.s) { this.score = e.s; const c = P.get(e.c); if (c) c.cap++ } } break }
      case 'rl': if (p && !p.sim) p.reloadT = this.t + e.d; break
      case 'fire': if (p && !p.sim) { p.shots++; p.fireT = this.t; p.slot = WEAPONS[e.w].slot } break
      case 'swing': if (p && !p.sim) { p.fireT = this.t; p.slot = 2; if (e.x === 'spin') p.spinT = this.t + .7; if (e.x === 'grapple') p.grapV = va(e.p) } if (p && e.x === 'scream') { p.screamT = this.t + .5; if (this.host) this.shove(add(p.pos, v3(0, .6, 0)), 5, p.id, false) }; break
    }
    this.emit(e)
  }

  // ------------------------------------------------------------- host rulings
  claim(a, v, w, d, head, m, s) { const e = { e: 'claim', i: a.id, v: v.id, w, d: Math.round(d * 10) / 10, h: head ? 1 : 0, m: ar(m), s }; this.host ? this.judge(e) : this.send(e, true) }
  judge(e) {
    const a = this.players.get(e.i), v = this.players.get(e.v), W = WEAPONS[e.w]
    if (!v?.alive || !a || this.frozen || !Number.isFinite(e.d) || !Array.isArray(e.m) || !e.m.every(Number.isFinite)) return
    if (a !== v && !this.foe(a, v)) return
    if (!a.alive && this.t > a.spawnAt - RESPAWN + 2.5) return
    if (v.prot > this.t && a !== v) return this.ev({ e: 'nope', i: v.id })
    let d = clamp(e.d, 0, 150); if (a.dmgBudget < d * .5) return; a.dmgBudget -= d     // rate-limits impossible damage
    const m = va(e.m), ml = len(m); if (ml > 26) Object.assign(m, mul(m, 26 / ml))
    this.damage(v, a, d, e.w, e.h, m, e.s)
    if (e.w === 'swapper' && v.alive && a.alive) this.ev({ e: 'swap', a: a.id, b: v.id, pa: ar(v.pos), pb: ar(a.pos), ya: a.yaw, yb: v.yaw })
  }
  damage(v, a, d, w, h, m, s) {
    v.hp -= d; v.lastHurt = this.t; if (a && a !== v) { v.assist = v.assist || new Map(); v.assist.set(a.id, this.t); a.dealt = (a.dealt || 0) + d }
    this.ev({ e: 'dmg', v: v.id, a: a?.id, d: Math.round(d), h: h ? 1 : 0, w, m: ar(m), hp: Math.max(0, Math.round(v.hp * 10) / 10), s })
    if (v.hp <= 0) this.kill(v, a, w, h, m)
  }
  kill(v, a, w, h, m) {
    this.dropHeld(v); this.dropFlag(v)
    if (this.mode === 'tdm' && a && a !== v) this.score = this.score.map((n, i) => n + (i === a.team ? 1 : 0))
    this.ev({ e: 'kill', v: v.id, a: a?.id ?? v.id, w, h: h ? 1 : 0, m: ar(m), s: this.mode === 'tdm' ? this.score : undefined })
  }
  shove(p, r, by, hurt = true) { // explosion vs physics props
    for (const o of [...this.props.values()]) {
      const q = o.body.translation(), d = dist(p, q); if (d > r * 1.3 || (o.d.boom && o.hp <= 0)) continue
      const k = 1 - d / (r * 1.3), n = norm(add(sub(q, p), v3(0, .5, 0))); o.body.applyImpulse(mul(n, o.d.m * 13 * k), true); o.body.applyTorqueImpulse(mul(v3(this.rnd() - .5, this.rnd() - .5, this.rnd() - .5), o.d.m * .8), true); o.by = by; o.byT = this.t
      if (o.d.boom && hurt) this.hurtProp(o, 60 * k, by, .12 + this.rnd() * .15)
    }
  }
  hurtProp(o, d, by, delay = 0) { if (!o.d.boom || o.hp <= 0) return; o.hp -= d; if (o.hp <= 0) { o.boomAt = this.t + delay; o.by = by } }
  blowProp(o) { const p = { ...o.body.translation() }, a = this.players.get(o.by) || null; this.dropPropFrom(o); this.ev({ e: 'prop-', n: o.id }); o.respawn = this.t + 14; (this.gone ||= []).push(o); this.blast(a, p, 4.2, 92, 'barrel', 13) }
  dropPropFrom(o) { if (o.holder != null) this.ev({ e: 'hold', n: null, i: o.holder }); o.holder = null }
  /** splash damage, run by whoever simulates the owner */
  blast(a, p, r, dmg, w, imp, direct = null) {
    this.ev({ e: 'boom', i: a?.id, p: ar(p), r, w })
    for (const v of this.players.values()) {
      if (!v.alive || (a && v !== a && !this.foe(a, v))) continue
      const c = this.chest(v), d = Math.max(0, dist(p, c) - .35); if (d > r || !this.los(add(p, v3(0, .15, 0)), c)) continue
      const k = 1 - d / r * .75, n = norm(add(sub(c, p), v3(0, .55, 0))), self = v === a, dd = v === direct ? 0 : dmg * k * (self ? .32 : 1)
      if (a) this.claim(a, v, w, dd, false, mul(n, imp * k)); else if (this.host) this.damage(v, null, dd, w, false, mul(n, imp * k))
    }
  }
  yoink(p) {
    if (p.hold != null || p.nextYoink > this.t) return
    const o = this.eye(p), d = dirOf(p.yaw, p.pitch); let best = null, bs = 1e9
    for (const q of this.props.values()) { if (q.holder != null) continue; const c = q.body.translation(), s = sub(c, o), l = len(s), ang = Math.acos(clamp(dot(s, d) / l, -1, 1)); if (l < 11 && ang < .30 && ang * 8 + l * .2 < bs && this.los(o, c)) { bs = ang * 8 + l * .2; best = q } }
    if (!best) { const id = this.propN++, at = add(o, d, 1.3); if (this.ray(o, d, 1.4, false)) Object.assign(at, add(o, d, .5)); best = this.addProp(id, 'p_gnome', at, p.yaw, true); this.ev({ e: 'prop+', n: id, t: 'p_gnome', p: ar(at), i: p.id }) }
    p.nextYoink = this.t + .45; best.body.setGravityScale(0, true); best.by = p.id; this.ev({ e: 'hold', n: best.id, i: p.id })
  }
  throwHeld(p, d) {
    const o = this.props.get(p.hold); if (!o) return
    o.holder = null; o.body.setGravityScale(1, true); const c = o.body.translation(), e = this.eye(p), s = add(e, d, 1.15)
    if (!this.ray(e, d, 1.4, false)) o.body.setTranslation(s, true); else o.body.setTranslation(add(e, d, .3), true)
    o.body.setLinvel(add(mul(norm(d), 31), mul(p.vel, .4)), true); o.body.setAngvel(v3(this.rnd() * 14 - 7, this.rnd() * 14 - 7, this.rnd() * 14 - 7), true)
    o.by = p.id; o.byT = this.t; o.live = true; o.hitS = new Set(); this.ev({ e: 'hold', n: null, i: p.id }); this.ev({ e: 'toss', i: p.id, n: o.id })
  }
  dropHeld(p) { if (!this.host || p.hold == null) return; const o = this.props.get(p.hold); if (o) { o.holder = null; o.body.setGravityScale(1, true) } this.ev({ e: 'hold', n: null, i: p.id }) }
  dropFlag(p) { if (!this.host || !this.flags) return; this.flags.forEach((f, n) => { if (f.by === p.id) { const g = this.ray(add(p.pos, v3(0, .5, 0)), v3(0, -1, 0), 20, false), q = g ? add(add(p.pos, v3(0, .5, 0)), v3(0, -1, 0), g.t) : f.home; this.ev({ e: 'flag', n, by: null, p: ar(q.y < this.map.kill + 1 ? f.home : q), w: q.y >= this.map.kill + 1, m: 'drop', i: p.id }) } }) }

  // ------------------------------------------------------------- movement
  sync(p) { p.body.setTranslation({ x: p.pos.x, y: p.pos.y + HEIGHT / 2 * this.scale, z: p.pos.z }, true); if (p.sim) p.col.setTranslation({ x: p.pos.x, y: p.pos.y + HEIGHT / 2 * this.scale, z: p.pos.z }) }
  move(p, I, dt) {
    const M = MOVE, mu = this.mut, W = WEAPONS[p.load[p.slot]], slip = p.slipT > this.t, float = p.floatT > this.t
    p.yaw = wrap(I.yaw); p.pitch = clamp(I.pitch, -1.54, 1.54)
    let fx = 0, fz = 0; if (!slip) { fx = I.mx; fz = I.mz } const l = Math.hypot(fx, fz); if (l > 1) { fx /= l; fz /= l }
    const s = Math.sin(p.yaw), c = Math.cos(p.yaw), wx = fx * c - fz * s, wz = -fx * s - fz * c
    const wy = this.map.water && !this.map.water.decor ? this.map.water.y : -99, wr = this.map.water?.rect; const wet = wr && p.pos.y < wy - .35 && p.pos.x > wr[0] && p.pos.x < wr[1] && p.pos.z > wr[2] && p.pos.z < wr[3]
    if (wet && !p.wet) this.ev({ e: 'splash', p: [p.pos.x, wy, p.pos.z], i: p.id }); p.wet = !!wet
    let sp = M.speed * (mu.speed || 1) * (p.block ? .55 : 1) * (I.ads && !W.scope ? .82 : 1) * (I.ads && W.scope ? .55 : 1) * (wet ? M.water : 1) * (this.carrying(p) ? .92 : 1) * (p.slot === 2 ? 1.06 : 1) * (p.squashT > this.t ? .8 : 1) * (p.tapeT > this.t ? .72 : 1)
    const v = p.vel, hs = Math.hypot(v.x, v.z)
    // slide
    if (I.crouch && p.ground && !p.slide && hs > 5 && this.t > p.slideCd && !wet) { p.slide = true; p.slideT = this.t; const k = Math.max(1, M.slideBoost * (mu.speed || 1) / hs); v.x *= k; v.z *= k; this.ev({ e: 'slide', i: p.id }) }
    if (p.slide && (!I.crouch || (p.ground && hs < 3.6) || this.t - p.slideT > 1.1)) { p.slide = false; p.slideCd = this.t + .55 }
    if (p.ground) {
      const fr = (p.slide ? M.slideFriction : slip ? .7 : M.friction) * (p.slide ? 1 : mu.friction || 1), drop = Math.max(0, hs - Math.max(hs, 2.4) * fr * dt), k = hs > .001 ? drop / hs : 0; v.x *= k; v.z *= k
      if (!p.slide) { const cur = v.x * wx + v.z * wz, ad = clamp(sp * Math.min(1, l) - cur, 0, M.accel * (mu.accel || 1) * dt); v.x += wx * ad; v.z += wz * ad }
    } else {
      const ws = Math.min(sp, M.airCap * (mu.speed || 1)), cur = v.x * wx + v.z * wz, ad = clamp(ws - cur, 0, M.airAccel * dt); if (l > 0) { v.x += wx * ad; v.z += wz * ad }
    }
    p.jbuf = I.jump && !p.jheld ? M.buffer : p.jbuf - dt; p.jheld = I.jump; p.coy = p.ground ? M.coyote : p.coy - dt
    if (p.jbuf > 0 && p.coy > 0 && !slip) { v.y = M.jump * (wet ? .92 : 1); p.jbuf = p.coy = 0; p.ground = false; p.jumped = true; if (p.slide) { p.slide = false; p.slideCd = this.t + .55 } this.ev({ e: 'jump', i: p.id }) }
    const g = M.gravity * (mu.gravity || 1) * (float ? -.12 : wet ? .6 : 1); if (!p.ground || v.y > 0) v.y = Math.max(v.y - g * dt, -34)
    if (p.glide && !p.ground) v.y = Math.max(v.y, -1.9)
    if (p.grap) { // plunger line
      const to = sub(p.grap.p, this.chest(p)), d = len(to); if (d < 1.3 || this.t > p.grap.until) { p.grap = null; v.y = Math.max(v.y, 4.5); this.ev({ e: 'ungrap', i: p.id }) } else { const n = mul(to, 1 / d); p.ground = false; v.x = lerp(v.x, n.x * 19, .22); v.y = lerp(v.y, n.y * 19 + 1.5, .22); v.z = lerp(v.z, n.z * 19, .22) }
    }
    const want = { x: v.x * dt, y: p.ground && v.y <= 0 ? -.06 : v.y * dt, z: v.z * dt }
    this.sync(p); this.kcc.computeColliderMovement(p.col, want, undefined, grp(G.PLAYER, G.STATIC | G.PROP), this._pred ||= (c => { const o = this.colProp?.get(c.handle); return !(o && o.holder != null) }))
    const m = this.kcc.computedMovement(), was = p.ground, vy = v.y; p.ground = this.kcc.computedGrounded() && v.y <= .01
    const y0 = p.pos.y; p.pos = add(p.pos, m); if (this.map.water?.sea && y0 >= wy0(this) && p.pos.y < wy0(this)) this.ev({ e: 'splash', p: [p.pos.x, wy0(this), p.pos.z], i: p.id }); const [bx, bz] = this.inner; p.pos.x = clamp(p.pos.x, -bx, bx); p.pos.z = clamp(p.pos.z, -bz, bz)
    const ax = m.x / dt, az = m.z / dt; if (Math.abs(ax) < Math.abs(v.x) * .9) v.x = lerp(v.x, ax, .7); if (Math.abs(az) < Math.abs(v.z) * .9) v.z = lerp(v.z, az, .7)
    if (p.ground) { if (!was) { p.landV = -vy; if (vy < -7) this.ev({ e: 'land', i: p.id, v: Math.round(-vy) }) } v.y = 0 } else if (v.y > 0 && m.y < want.y * .4) v.y = 0; else if (was && v.y <= 0 && !p.jumped) v.y = 0
    if (p.ground) p.jumped = false
    if (p.ground && !p.slide) { p.stepD += hs * dt; if (p.stepD > 2.1) { p.stepD = 0; this.emit({ e: 'step', i: p.id }) } }
    for (const T of this.tramps) if (this.t - T.t > .05 && v.y <= .5 && Math.hypot(p.pos.x - T.p.x, p.pos.z - T.p.z) < .85 && Math.abs(p.pos.y - T.p.y - .12) < .55) { const g2 = Math.sqrt(mu.gravity || 1); v.x = v.x * .25 + T.v.x * g2; v.z = v.z * .25 + T.v.z * g2; v.y = T.v.y * (mu.gravity ? .75 : 1); p.ground = false; p.jumped = true; p.slide = false; this.ev({ e: 'tramp', i: p.id, n: this.tramps.indexOf(T) }) }
    for (const q of this.players.values()) if (q !== p && q.alive) { const dx = p.pos.x - q.pos.x, dz = p.pos.z - q.pos.z, d = Math.hypot(dx, dz), min = RADIUS * 1.9 * this.scale; if (d < min && d > .001 && Math.abs(p.pos.y - q.pos.y) < 1.2) { const k = (min - d) * 9 / d; v.x += dx * k * .6; v.z += dz * k * .6 } }
    for (const q of this.peels.values()) if (this.t - q.t > .35 && !slip && p.prot < this.t && Math.hypot(p.pos.x - q.p.x, p.pos.z - q.p.z) < .5 && Math.abs(p.pos.y - q.p.y) < .4) { const o = this.players.get(q.by); if (o && o !== p && !this.foe(o, p)) continue; this.ev({ e: 'slip', i: p.id, k: q.k }); break }
    this.sync(p)
  }
  carrying(p) { return this.flags && this.flags.findIndex(f => f.by === p.id) >= 0 }

  // ------------------------------------------------------------- weapons
  arms(p, I, dt) {
    if (I.slot >= 0 && I.slot < 3 && I.slot !== p.slot) { p.slot = I.slot; p.reloadT = 0; p.spin = 0; p.nextFire = Math.max(this.t + .22, 0); p.block = p.glide = false; p.burstN = 0; if (p.hold != null) this.ev({ e: 'throw', i: p.id, d: ard(mul(dirOf(p.yaw, p.pitch), .3)) }); this.ev({ e: 'draw', i: p.id, s: p.slot }) }
    const id = p.load[p.slot], W = WEAPONS[id], slip = p.slipT > this.t, press = I.fire && !p.fheld, pa = I.alt && !p.aheld; p.fheld = I.fire; p.aheld = I.alt; p.ads = I.alt && W.kind !== 'melee' && W.kind !== 'yoink' && !p.reloadT
    if (p.reloadT && this.t >= p.reloadT) { p.reloadT = 0; if (W.shells) { p.ammo[p.slot]++; if (p.ammo[p.slot] < W.mag && !I.fire) this.reload(p) } else p.ammo[p.slot] = W.mag }
    if (slip || this.frozen) { p.block = p.glide = false; p.spin = 0; p.burstN = 0; return }
    if (W.kind === 'melee') return this.melee(p, id, W, I, press, pa)
    if (W.kind === 'yoink') { if (press && this.t >= p.nextFire) { if (p.hold != null) { p.nextFire = this.t + W.rate; p.fireT = this.t; this.ev({ e: 'throw', i: p.id, d: ard(dirOf(p.yaw, p.pitch)) }) } else { p.nextFire = this.t + .22; this.ev({ e: 'yoink', i: p.id }) } } return }
    if (I.reload && p.ammo[p.slot] < W.mag && !p.reloadT) this.reload(p)
    if (W.spin) { p.spin = clamp(p.spin + (I.fire && p.ammo[p.slot] > 0 && !p.reloadT ? dt / W.spin : -dt * 2.5), 0, 1) }
    if (!(W.auto ? I.fire : press || p.burstN || (I.fire && W.rate > .35)) || this.t < p.nextFire) return
    if (p.reloadT) { if (W.shells && p.ammo[p.slot] > 0) p.reloadT = 0; else return }
    if (p.ammo[p.slot] <= 0) { if (press) this.emit({ e: 'dry', i: p.id }); this.reload(p); return }
    if (W.spin && p.spin < 1) return
    const rt = W.burst && ++p.burstN < W.burst && p.ammo[p.slot] > 1 ? W.burstT : (p.burstN = 0, W.rate); p.nextFire = (this.t - p.nextFire < .034 ? p.nextFire : this.t) + rt; p.ammo[p.slot]--; p.shots++; p.fireT = this.t; p.prot = 0
    const o = this.eye(p), aim = dirOf(p.yaw, p.pitch), mv = Math.hypot(p.vel.x, p.vel.z) / MOVE.speed, sp = (p.ads ? W.ads : W.spread) * (1 + (p.ads ? .3 : .55) * mv + (p.ground ? 0 : p.ads ? .5 : .9))
    if (W.push) { p.vel = add(p.vel, aim, -W.push * (p.ground ? (id === 'pistol' ? .25 : id === 'popper' ? .5 : 1) : 1)); if (W.slot && aim.y < -.5) p.ground = false }
    if (W.kind === 'ray') {
      const rays = []
      for (let i = 0; i < (W.pellets || 1); i++) rays.push(this.shoot(p, id, W, o, spreadDir(aim, sp, this.rnd)))
      this.flushHits(p, id)
      this.ev({ e: 'fire', i: p.id, w: id, r: rays })
      if (id === 'quack' && p.shots % 10 === 0) this.launch(p, 'quack', 'duck', add(o, aim, .5), add(mul(aim, 21), v3(0, 2.5, 0)))
    } else {
      this.ev({ e: 'fire', i: p.id, w: id }); const d = spreadDir(aim, sp, this.rnd), up = W.proj === 'potato' ? 3 : W.proj === 'bass' ? 1.6 : W.proj === 'bowl' ? .8 : 0
      const near = this.ray(o, d, .6, false); this.launch(p, id, W.proj, add(o, d, near ? .05 : .55), add(add(mul(d, W.speed), v3(0, up, 0)), p.vel, W.proj === 'gum' || W.proj === 'bee' ? 0 : .25))
    }
    if (p.ammo[p.slot] <= 0) this.reload(p, .25)
  }
  reload(p, delay = 0) { const W = WEAPONS[p.load[p.slot]]; if (!W.mag || W.noammo || p.reloadT || p.ammo[p.slot] >= W.mag) return; p.reloadT = this.t + W.reload + delay; p.reloadS = this.t; p.spin = 0; this.ev({ e: 'rl', i: p.id, d: W.reload + delay, w: p.load[p.slot] }) }
  shoot(p, id, W, o, d) {
    let pts = [], from = o, dir = d, travelled = 0
    for (let b = 0; b < (W.ricochet ? 2 : 1); b++) {
      const h = this.trace(p, from, dir, b ? 14 : 130); travelled += h.t; pts.push(ar(h.p))
      if (h.who) {
        const v = h.who
        if (this.blocks(v, dir)) { this.ev({ e: 'clang', i: v.id, p: ar(h.p) }); const back = spreadDir(mul(dir, -1), .05, this.rnd); if (this.rnd() < .4) this.claim(v, p, 'pan', W.dmg * .5, false, mul(back, 0)); pts.push(ar(add(h.p, back, 12))); break }
        const f = travelled < W.range ? 1 : Math.max(W.min, 1 - (travelled - W.range) / W.range * (1 - W.min)), H = this._hits ||= new Map(), q = H.get(v) || { d: 0, h: 0, m: dir }
        q.d += W.dmg * f * (h.head ? (id === 'toaster' ? 1.25 : id === 'swapper' ? 1.6 : HEAD) : 1); q.h = q.h || (h.head ? 1 : 0); q.p = h.p; H.set(v, q); break
      }
      if (h.prop) { this.ev({ e: 'phit', i: p.id, n: h.prop.id, p: ar(h.p), m: ar(mul(dir, W.imp * 5 / (W.pellets || 1) + 2)), d: W.dmg }); pts.push(2); break }
      if (h.n) {
        if (W.ricochet && !b) { dir = norm(sub(dir, mul(h.n, 2 * dot(dir, h.n)))); from = add(h.p, h.n, .03); continue }
        if (W.peel && h.n.y > .6) this.ev({ e: 'peel', i: p.id, k: p.id + ':' + KEY++, p: ar(h.p) })
        pts.push(1); this._n = h.n
      }
    }
    return pts.flat()
  }
  flushHits(p, id) { const H = this._hits; if (!H) return; for (const [v, q] of H) { const W = WEAPONS[id]; this.claim(p, v, id, q.d, q.h, add(mul(q.m, W.imp * (W.pellets ? Math.min(6, q.d / 9) : 1)), v3(0, W.imp * .12, 0)), W.inflate ? 'inflate' : W.tape ? 'tape' : undefined) } this._hits = null }
  blocks(v, dir) { return v.block && v.slot === 2 && dot(dirOf(v.yaw, 0), dir) < -.35 }
  launch(p, w, type, o, v, back) { this.ev({ e: 'proj', i: p.id, k: p.id + ':' + KEY++, w, t: type, o: ar(o), v: ar(v), b: back }) }
  melee(p, id, W, I, press, pa) {
    p.block = W.alt === 'block' && I.alt && this.t > p.nextFire - .15; p.glide = W.alt === 'glide' && I.alt && !p.ground && this.t > p.nextFire - .2
    if (pa && !p.block && this.t > p.altCd && this.t >= p.nextFire) {
      if (W.alt === 'bonk') {
        const g = this.ray(this.chest(p), v3(0, -1, 0), 1.9 * this.scale); if (g) { p.altCd = this.t + W.altCd; p.nextFire = this.t + .45; p.fireT = this.t; p.vel.y = 14.2 * Math.sqrt(Math.max(.6, this.mut.gravity || 1)); p.ground = false; p.jumped = true; const f = dirOf(p.yaw, 0); p.vel = add(p.vel, f, 3.5); this.ev({ e: 'swing', i: p.id, w: id, x: 'bonk' }); for (const v of this.players.values()) if (v.alive && this.foe(p, v) && dist(v.pos, p.pos) < 3) this.claim(p, v, id, 22, false, add(mul(norm(sub(v.pos, p.pos)), 6), v3(0, 9, 0)), 'squash') }
      } else if (W.alt === 'spin') { p.altCd = this.t + W.altCd; p.nextFire = this.t + .85; p.spinT = this.t + .7; p.spinHit = new Set(); p.prot = 0; this.ev({ e: 'swing', i: p.id, w: id, x: 'spin' }) }
      else if (W.alt === 'scream') {
        p.altCd = this.t + W.altCd; p.nextFire = this.t + .55; p.fireT = this.t; p.screamT = this.t + .5; p.prot = 0; this.ev({ e: 'swing', i: p.id, w: id, x: 'scream' }); const o = this.chest(p)
        for (const v of this.players.values()) if (v.alive && this.foe(p, v)) { const c = this.chest(v), d = dist(o, c); if (d < 6.5 && this.los(o, c)) this.claim(p, v, id, 14, false, add(mul(norm(sub(v.pos, p.pos)), 14 * (1 - d / 11)), v3(0, 6, 0))) }
      } else if (W.alt === 'glide') { p.altCd = this.t + W.altCd; p.vel.y = Math.max(p.vel.y, 9.4 * Math.sqrt(Math.max(.6, this.mut.gravity || 1))); p.ground = false; p.jumped = true; p.glide = true; this.ev({ e: 'swing', i: p.id, w: id, x: 'open' }) }
      else if (W.alt === 'grapple') {
        const o = this.eye(p), d = dirOf(p.yaw, p.pitch), h = this.trace(p, o, d, 24); p.altCd = this.t + (h.t < 24 ? W.altCd : 1); p.nextFire = this.t + .35; p.fireT = this.t
        if (h.who) { this.claim(p, h.who, id, 14, false, add(mul(d, -13), v3(0, 5, 0))); this.ev({ e: 'swing', i: p.id, w: id, x: 'grapple', p: ar(h.p) }) } else if (h.n) { p.grap = { p: add(h.p, h.n, .4), until: this.t + 1.5 }; this.ev({ e: 'swing', i: p.id, w: id, x: 'grapple', p: ar(h.p) }) } else this.ev({ e: 'swing', i: p.id, w: id, x: 'grapple', p: ar(h.p) })
      } else if (W.alt === 'eat' && p.bites > 0 && p.hp < HP) { p.bites--; p.altCd = this.t + W.altCd; p.nextFire = this.t + .8; this.ev({ e: 'eat', i: p.id }); this.ev({ e: 'heal', i: p.id, d: 28 }) }
    }
    if (p.spinT > this.t) for (const v of this.players.values()) if (v.alive && this.foe(p, v) && !p.spinHit.has(v.id) && dist(this.chest(v), this.chest(p)) < 2.7) { p.spinHit.add(v.id); this.claim(p, v, id, 40, false, add(mul(norm(sub(v.pos, p.pos)), 15), v3(0, 6, 0))) }
    if (!I.fire || p.block || this.t < p.nextFire) return
    p.nextFire = this.t + W.rate; p.fireT = this.t; p.prot = 0; p.swingAt = this.t + .11; p.swingId = id; this.ev({ e: 'swing', i: p.id, w: id })
  }
  swingHit(p) {
    const id = p.swingId, W = WEAPONS[id], o = this.eye(p), d = dirOf(p.yaw, p.pitch), reach = W.reach - (id === 'baguette' ? (3 - p.bites) * .35 : 0); let best = null, bs = 1e9
    for (const v of this.players.values()) {
      if (!v.alive || !this.foe(p, v)) continue
      const c = this.chest(v), s = sub(c, o), l = len(s), a = Math.acos(clamp(dot(s, d) / l, -1, 1)); if (l > reach + .45 || (a > W.arc && l > 1.1) || a > 1.5 || !this.los(o, c)) continue; if (a + l * .1 < bs) { bs = a + l * .1; best = v }
    }
    if (best) {
      const back = dot(dirOf(best.yaw, 0), dirOf(p.yaw, 0)) > .55, dir = dirOf(p.yaw, Math.max(0, p.pitch))
      if (this.blocks(best, d)) { this.ev({ e: 'clang', i: best.id, p: ar(this.chest(best)) }); p.vel = add(p.vel, d, -11); return }
      this.claim(p, best, id, W.dmg * (back ? 1.5 : 1), back, add(mul(dir, W.imp), v3(0, W.up, 0)), W.squash ? 'squash' : undefined); this.ev({ e: 'thwack', i: p.id, w: id, p: ar(add(this.chest(best), d, -.3)) }); return
    }
    const h = this.ray(o, d, reach); if (h) { this.ev({ e: 'thwack', i: p.id, w: id, p: ar(add(o, d, h.t)), x: 1 }); if (h.prop) this.ev({ e: 'phit', i: p.id, n: h.prop.id, p: ar(add(o, d, h.t)), m: ar(mul(d, W.imp * 3 + 12)), d: W.dmg }) }
  }

  // ------------------------------------------------------------- projectiles (custom ballistic; owner's sim decides hits)
  projectiles(dt) {
    const g = this.mut.gravity || 1
    for (const q of [...this.proj.values()]) {
      const a = this.players.get(q.by), sim = a ? a.sim : this.host, age = this.t - q.born, end = (x, p = q.p) => { this.ev({ e: 'pend', k: q.k, p: ar(p), t: q.type, x: x ? 1 : 0 }) }
      if (q.stick) {
        const s = q.stick, v = s.id != null ? this.players.get(s.id) : null
        if (v) { if (v.alive) q.p = add(v.pos, s.off); else if (sim) { s.id = null } }
        if (!sim || !a) { if (age > 9) this.proj.delete(q.k); continue }
        if (v?.alive && this.t - q.passT > .45) for (const o of this.players.values()) if (o !== v && o.alive && dist(o.pos, v.pos) < 1.15) { this.ev({ e: 'stick', k: q.k, v: o.id, o: [0, .95 * this.scale, .1] }); break }
        if (this.t > q.fuse) { end(1); this.blast(a, q.p, 3.7, WEAPONS.potato.splash, 'potato', WEAPONS.potato.imp) }
        continue
      }
      const GR = q.type === 'gum' ? 7 : q.type === 'bee' ? 0 : q.type === 'bubble' ? -.6 : 20; q.v.y -= GR * g * dt
      if (q.type === 'bubble') {
        q.v = mul(q.v, 1 - 1.1 * dt); let b = null, bd = 7; if (a) for (const o of this.players.values()) if (o.alive && this.foe(a, o)) { const d = dist(o.pos, q.p); if (d < bd) { bd = d; b = o } } if (b) { const to = norm(sub(this.chest(b), q.p)), s = len(q.v); q.v = mul(norm(add(norm(q.v), to, 2.4 * dt)), s) }
      }
      if (q.type === 'bee') { // bees hold grudges, but only against people roughly in front of them
        q.v = mul(q.v, 1 - .25 * dt); let b = null, bd = 13; const s = len(q.v), f = norm(q.v); if (a) for (const o of this.players.values()) if (o.alive && this.foe(a, o)) { const to = sub(this.chest(o), q.p), d = len(to); if (d < bd && dot(to, f) / d > .75) { bd = d; b = to } } if (b) q.v = mul(norm(add(f, norm(b), 5.5 * dt)), s)
      }
      let left = dt
      for (let i = 0; i < 3 && left > 1e-4; i++) {
        const s = len(q.v); if (s < .01) break; const d = mul(q.v, 1 / s), L = s * left, bowl = q.type === 'bowl', h = this.ray(q.p, d, L + .1, !bowl)
        if (sim && bowl) { const o = this.ray(q.p, d, L + .25), n = o?.prop?.id; if (n != null && !q.cool.has('p' + n)) { q.cool.set('p' + n, 1); this.ev({ e: 'phit', i: q.by, n, p: ar(add(q.p, d, o.t)), m: ar(add(mul(d, 60), v3(0, 22, 0))), d: 50 }) } }
        if (sim && a) { // player hits, swept
          let hit = null, ht = L + .05; const rad = q.type === 'bubble' ? .22 : q.type === 'gum' ? .06 : bowl ? .3 : .16
          for (const v of this.players.values()) { if (!v.alive || v === a || !this.foe(a, v) || (bowl && q.cool.has(v.id))) continue; const e = this.rayPlayerFat(v, q.p, d, rad); if (e && e.t < ht && (!h || e.t < h.t + .05)) { ht = e.t; hit = { v, head: e.head } } }
          if (hit && bowl && !this.blocks(hit.v, d)) { q.cool.set(hit.v.id, 1); const at = add(q.p, d, ht); this.ev({ e: 'strike', i: a.id, p: ar(at) }); this.claim(a, hit.v, 'bowling', WEAPONS.bowling.dmg * clamp(s / 25, .5, 1), false, add(mul(d, WEAPONS.bowling.imp), v3(0, 6.5, 0))) }
          else if (hit) { this.impact(q, a, hit.v, hit.head, d, add(q.p, d, ht), end); break }
        }
        if (h && h.t <= L + .08) {
          const at = add(q.p, d, Math.max(0, h.t - .05)); q.p = at; left -= h.t / s; q.bounces++
          if (h.prop && sim) this.ev({ e: 'phit', i: q.by, n: h.prop.id, p: ar(at), m: ar(mul(d, q.type === 'gum' ? 3 : 14)), d: q.type === 'gum' ? 9 : 30 })
          const rest = q.type === 'gum' ? .78 : q.type === 'duck' ? .72 : q.type === 'bass' ? .5 : 0
          if (q.type === 'potato') { if (sim) this.ev({ e: 'stick', k: q.k, v: null, o: ar(at) }); q.v = v3(); break }
          if (bowl) { // roll along floors, bounce off walls
            const vn = dot(q.v, h.n), floor = h.n.y > .5; q.p = add(q.p, h.n, floor ? .05 : .08); q.v = add(q.v, h.n, -vn * (floor ? (vn < -3 ? 1.3 : 1) : 1.55)); if (floor) q.bounces--; if (vn < -2.5) this.emit({ e: 'bounce', t: 'bowl', p: at, s: -vn }); if (q.bounces > 4 || len(q.v) < 4) { if (sim) end(0, at); else this.proj.delete(q.k); break } continue
          }
          if (q.type === 'bubble' || q.type === 'bee') { if (sim) end(0, at); else this.proj.delete(q.k); break }
          q.v = mul(sub(q.v, mul(h.n, 2 * dot(q.v, h.n))), rest); if (q.type === 'bass') { q.v.x += (this.rnd() - .5) * 3; q.v.z += (this.rnd() - .5) * 3; if (q.v.y < 3 && h.n.y > .5) q.v.y = 3.2 }
          this.emit({ e: 'bounce', t: q.type, p: at, s }); if (q.type === 'gum' && q.bounces > 3) { if (sim) end(0, at); else this.proj.delete(q.k); break }
        } else { q.p = add(q.p, d, L); left = 0 }
      }
      if (!this.proj.has(q.k)) continue
      const life = q.type === 'gum' ? 1.6 : q.type === 'bubble' ? 1.9 : q.type === 'bee' ? 1.35 : q.type === 'bowl' ? 2.2 : q.type === 'duck' ? 1.5 : q.type === 'bass' ? 1.55 : 6
      if (age > life || q.p.y < this.map.kill) { if (!sim || !a) { if (age > life + 1) this.proj.delete(q.k); continue } end(q.type === 'duck' || q.type === 'bass'); if (q.type === 'duck') this.blast(a, q.p, 2.6, 30, 'quack', 7); if (q.type === 'bass') this.blast(a, q.p, 3.5, WEAPONS.bass.splash, 'bass', 11) }
    }
  }
  rayPlayerFat(v, o, d, r) { const s = this.scale, hr = this.headR(v) + r, th = raySphere(o, d, this.headC(v), hr), tb = rayCapsuleY(o, d, v.pos.x, v.pos.z, v.pos.y + .3 * s, v.pos.y + (v.squashT > this.t ? .35 : v.slide ? .5 : .88) * s, .33 * s + r); if (th < 0 && tb < 0) return null; return th >= 0 && (tb < 0 || th < tb) ? { t: th, head: true } : { t: tb, head: false } }
  impact(q, a, v, head, d, p, end) {
    if (this.blocks(v, d)) { this.ev({ e: 'clang', i: v.id, p: ar(p) }); this.ev({ e: 'pend', k: q.k, p: ar(p), t: q.type, x: 0 }); this.launch(v, q.w, q.type, add(p, d, -.6), mul(q.v, -1), 1); return }
    const W = WEAPONS[q.w]
    if (q.type === 'potato') { this.ev({ e: 'stick', k: q.k, v: v.id, o: [0, .95 * this.scale, .1] }); this.claim(a, v, 'potato', 10, false, mul(d, 2)); return }
    end(q.type === 'duck' || q.type === 'bass', p)
    if (q.type === 'gum') this.claim(a, v, 'gumball', W.dmg * (head ? HEAD : 1), head, mul(d, W.imp))
    else if (q.type === 'bee') this.claim(a, v, 'bees', W.dmg * (head ? 1.25 : 1), head, mul(d, W.imp))
    else if (q.type === 'bubble') this.claim(a, v, 'bubble', W.dmg * (head ? 1.2 : 1), head, v3(), 'float')
    else if (q.type === 'duck') { this.claim(a, v, 'quack', 32, false, add(mul(d, 5), v3(0, 3, 0))); this.blast(a, p, 2.6, 30, 'quack', 7, v) }
    else if (q.type === 'bass') { this.claim(a, v, 'bass', W.dmg + 22 * .9, false, add(mul(d, W.imp), v3(0, 5, 0))); this.blast(a, p, 3.5, W.splash, 'bass', 8, v) }
  }

  // ------------------------------------------------------------- tick
  step(dt, inputs) {
    this.t += dt
    for (const p of this.players.values()) {
      if (p.big && this.t > p.bigT) p.big = Math.max(0, p.big - dt * .8)
      if (p.squashT && p.squashT < this.t) p.squashT = 0; if (p.dmgBudget < 300) p.dmgBudget += 320 * dt
      if (!p.sim) { this.interp(p); continue }
      if (!p.alive) continue
      const I = inputs.get(p.id) || p.lastI; if (!I) continue; p.lastI = I
      p.prev = { ...p.pos }
      if (this.frozen) { p.yaw = wrap(I.yaw); p.pitch = I.pitch; this.sync(p); if (I.slot >= 0) this.arms(p, { ...I, fire: false, alt: false }, dt); continue }
      this.move(p, I, dt); this.arms(p, I, dt); if (p.swingAt && this.t >= p.swingAt) { p.swingAt = 0; this.swingHit(p) }
    }
    this.projectiles(dt)
    for (const [k, q] of this.peels) if (this.t - q.t > 20) this.peels.delete(k)
    if (this.host) this.hostTick(dt); else this.propLerp()
    this.phys.step()
  }
  hostTick(dt) {
    for (const p of this.players.values()) {
      if (!p.alive) continue
      if (p.pos.y < this.map.kill) { const by = this.t - p.lastHurt < 4 ? this.players.get(p.hurtBy) : null; this.kill(p, by, 'fall', 0, v3()); continue }
      if (p.hp < HP && this.t - p.lastHurt > REGEN_DELAY) p.hp = Math.min(HP, p.hp + REGEN * dt)
      this.pickups.forEach((f, n) => { if (f.up && p.hp < HP - 1 && dist(p.pos, f.p) < 1.1) this.ev({ e: 'food', i: p.id, n }) })
    }
    this.pickups.forEach((f, n) => { if (!f.up && this.t > f.at) this.ev({ e: 'foodup', n }) })
    for (const o of [...this.props.values()]) {
      const c = o.body.translation()
      if (o.boomAt && this.t >= o.boomAt) { o.boomAt = 0; this.blowProp(o); continue }
      if (o.holder != null) { const p = this.players.get(o.holder); if (!p?.alive) { o.holder = null; o.body.setGravityScale(1, true); continue } const e = this.eye(p), d = dirOf(p.yaw, p.pitch), h = this.ray(e, d, 2.0, false), to = add(e, d, Math.min(1.75, (h ? h.t : 9) - .35)), v = mul(sub(to, c), 16); o.body.setLinvel(v, true); o.body.setAngvel(v3(0, 2, 0), true); continue }
      const v = o.body.linvel(), s = len(v)
      if (o.by != null && s > 8 && this.t - o.byT < 2.2) for (const p of this.players.values()) { // flying furniture hurts
        if (!p.alive || p.id === o.by || o.hitS?.has(p.id)) continue; const a = this.players.get(o.by); if (a && !this.foe(a, p)) continue
        const pc = this.chest(p); if (Math.hypot(pc.x - c.x, pc.z - c.z) < .75 && Math.abs(pc.y - c.y) < 1.05) { (o.hitS ||= new Set()).add(p.id); const d = norm(v); this.damage(p, a || null, o.live ? Math.min(70, WEAPONS.yoinker.dmg * clamp(s / 26, .4, 1.1)) : Math.min(35, s * 1.4), 'yoinker', 0, add(mul(d, 9), v3(0, 3.5, 0))); o.body.setLinvel(mul(v, .3), true); if (o.d.boom) this.hurtProp(o, 99, o.by); if (o.d.splat) o.boomSplat = true; break }
      }
      if (o.live && o.d.boom && o.lastS - s > 9) this.hurtProp(o, 99, o.by)
      if ((o.d.splat && o.lastS - s > 9) || o.boomSplat) { this.ev({ e: 'splat', p: ar(c) }); this.ev({ e: 'prop-', n: o.id }); if (!o.extra) { o.respawn = this.t + 12; (this.gone ||= []).push(o) } continue }
      o.lastS = s; if (this.t - o.byT > 2.2) { o.by = null; o.live = false; o.hitS = null }
      if (c.y < this.map.kill + 1 || (o.extra && this.t - o.born > 9 && s < 3)) { this.ev({ e: 'prop-', n: o.id }); if (!o.extra) { o.respawn = this.t + 6; (this.gone ||= []).push(o) } }
    }
    if (this.gone?.length) this.gone = this.gone.filter(o => { if (this.t < o.respawn) return true; const id = this.propN++, n = this.addProp(id, o.t, add(o.home, v3(0, 1, 0)), o.yaw); n.home = o.home; this.ev({ e: 'prop+', n: id, t: o.t, p: ar(add(o.home, v3(0, 1, 0))) }); return false })
    if (this.flags && !this.frozen) this.flags.forEach((f, n) => {
      if (f.by != null) { const p = this.players.get(f.by); if (!p?.alive) return; f.p = { ...p.pos }; const mine = this.flags[p.team]; if (hdist(p.pos, mine.home) < 1.7 && Math.abs(p.pos.y - mine.home.y) < 1.5 && !mine.away) { const s = [...this.score]; s[p.team]++; this.ev({ e: 'flag', n, by: null, p: ar(f.home), w: false, m: 'cap', i: p.id, c: p.id, s }) } return }
      for (const p of this.players.values()) {
        if (!p.alive || dist(p.pos, f.p) > 1.35) continue
        if (p.team !== n) { this.ev({ e: 'flag', n, by: p.id, p: ar(p.pos), w: true, m: 'take', i: p.id }); break } else if (f.away) { this.ev({ e: 'flag', n, by: null, p: ar(f.home), w: false, m: 'ret', i: p.id }); break }
      }
      if (f.away && f.by == null && this.t - f.t > 14) this.ev({ e: 'flag', n, by: null, p: ar(f.home), w: false, m: 'ret' })
    })
  }
  propLerp() { for (const o of this.props.values()) { if (!o.n) continue; const c = o.body.translation(), r = o.body.rotation(), k = .28, q = o.n.q, s = r.x * q.x + r.y * q.y + r.z * q.z + r.w * q.w < 0 ? -1 : 1, m = { x: lerp(r.x, q.x * s, k), y: lerp(r.y, q.y * s, k), z: lerp(r.z, q.z * s, k), w: lerp(r.w, q.w * s, k) }, l = Math.hypot(m.x, m.y, m.z, m.w) || 1; o.body.setNextKinematicTranslation(dist(c, o.n.p) > 5 ? o.n.p : add(c, sub(o.n.p, c), k)); o.body.setNextKinematicRotation({ x: m.x / l, y: m.y / l, z: m.z / l, w: m.w / l }) } }
  loadout(p) { const nx = (L, i) => { let w; do w = pick(L, this.rnd); while (w === p.load?.[i] && p.d + p.k > 0); return w }; return [nx(PRIMARY, 0), nx(SECONDARY, 1), nx(MELEE, 2)] }
  spawnPoint(p) {
    let best = null, bs = -1e9; const foes = [...this.players.values()].filter(q => q.alive && this.foe(p, q))
    for (const s of this.map.spawns) { if (this.rules.teams && s.team !== p.team) continue; const v = va(s.p); let d = 60; for (const q of foes) d = Math.min(d, dist(q.pos, v)); for (const q of this.players.values()) if (q.alive && dist(q.pos, v) < 1.2) d -= 50; d = Math.min(d, 26) + this.rnd() * 7; if (d > bs) { bs = d; best = s } }
    return best
  }
  spawn(p) { const s = this.spawnPoint(p), l = p.force || this.loadout(p); this.ev({ e: 'spawn', i: p.id, p: s.p, y: s.yaw, l }) }

  // ------------------------------------------------------------- network state
  flagsOf(p) { return (p.ground ? 1 : 0) | (p.slide ? 2 : 0) | (p.block ? 4 : 0) | (p.ads ? 8 : 0) | (p.slipT > this.t ? 16 : 0) | (p.wet ? 32 : 0) | (p.grap ? 64 : 0) | (p.spin > .3 ? 128 : 0) | (p.glide ? 256 : 0) }
  pack(p) { return [p.id, ...ar(p.pos), Math.round(p.yaw * 1e3) / 1e3, Math.round(p.pitch * 1e3) / 1e3, ...ar(p.vel), this.flagsOf(p), p.slot] }
  recv(a, now, trust = false) { // state sample for a player simulated elsewhere
    const p = this.players.get(a[0]); if (!p || p.sim || !p.alive || a.length < 11 || !a.every(Number.isFinite)) return
    p.buf.push({ t: now, p: { x: a[1], y: a[2], z: a[3] }, yaw: a[4], pitch: a[5], v: { x: a[6], y: a[7], z: a[8] }, f: a[9], s: a[10] }); if (p.buf.length > 30) p.buf.shift()
  }
  interp(p) {
    const b = p.buf; if (!b.length || !p.alive) return; const rt = this.clock() - this.delay(p); while (b.length > 2 && b[1].t <= rt) b.shift()
    const A = b[0], B = b[1]; let f = A
    if (B && rt >= A.t) { const k = clamp((rt - A.t) / Math.max(.001, B.t - A.t), 0, 1); if (dist(A.p, B.p) < 4) p.pos = { x: lerp(A.p.x, B.p.x, k), y: lerp(A.p.y, B.p.y, k), z: lerp(A.p.z, B.p.z, k) }; else p.pos = { ...B.p }; p.yaw = A.yaw + wrap(B.yaw - A.yaw) * k; p.pitch = lerp(A.pitch, B.pitch, k); f = k > .5 ? B : A } else { const ex = clamp(rt - A.t, 0, .12); p.pos = add(A.p, A.v, ex); p.yaw = A.yaw; p.pitch = A.pitch }
    p.vel = f.v; p.slot = f.s; const F = f.f; p.ground = !!(F & 1); p.slide = !!(F & 2); p.block = !!(F & 4); p.ads = !!(F & 8); if (F & 16) p.slipT = Math.max(p.slipT, this.t + .05); p.wet = !!(F & 32); p.grapOn = !!(F & 64); p.spin = F & 128 ? 1 : 0; p.glide = !!(F & 256)
    if (p.ground) { p.stepD += Math.hypot(p.vel.x, p.vel.z) / 60; if (p.stepD > 2.1 && !p.slide) { p.stepD = 0; this.emit({ e: 'step', i: p.id }) } }
    this.sync(p)
  }
  clock() { return this.t }
  delay() { return .1 }
}
