import * as THREE from 'three'
import { goober, weapon, item } from './assets.js'
import { skinMaterial, eyeMaterial, material } from './mats.js'
import { WEAPONS, TEAMS } from '../sim/defs.js'
import { grp, GROUPS } from '../sim/world.js'
const V3 = THREE.Vector3, Q = THREE.Quaternion, t1 = new V3(), t2 = new V3(), t3 = new V3(), t4 = new V3(), q1 = new Q(), q2 = new Q(), q3 = new Q(), eu = new THREE.Euler(), m1 = new THREE.Matrix4()
export const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), ss = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t) }
/** keyframes: [[time, value], ...] with smooth easing */
export function kf(t, K) { if (t <= K[0][0]) return K[0][1]; for (let i = 1; i < K.length; i++) if (t < K[i][0]) return lerp(K[i - 1][1], K[i][1], ss((t - K[i - 1][0]) / (K[i][0] - K[i - 1][0]))); return K[K.length - 1][1] }
class Spring { constructor(k = 160, d = 12) { this.x = this.v = 0; this.k = k; this.d = d } step(target, dt) { dt = Math.min(dt, .033); this.v += ((target - this.x) * this.k - this.v * this.d) * dt; this.x += this.v * dt; return this.x } }
export { Spring }
const HIP = .40

export class Avatar {
  constructor(scene, info) {
    this.scene = scene; this.g = new THREE.Group(); this.m = goober(); this.g.add(this.m); scene.add(this.g); this.b = {}; this.rest = {}; this.meshes = []
    this.skin = skinMaterial(info.cos?.skin); this.eye = eyeMaterial()
    this.m.traverse(n => { if (n.isBone) { this.b[n.name] = n } if (n.isMesh) { n.frustumCulled = false; n.castShadow = n.receiveShadow = true; this.meshes.push(n); const k = (n.material.name || '').split('#')[0]; n.material = k === 'hide' ? this.skin : k === 'eye' ? this.eye : k === 'hair' ? material('hair#3a2415') : material(n.material.name) } })
    this.g.updateMatrixWorld(true); const inv = new Q(); this.m.getWorldQuaternion(inv).invert()
    for (const [n, b] of Object.entries(this.b)) this.rest[n] = { q: b.quaternion.clone(), p: b.position.clone(), P: b.parent.getWorldQuaternion(new Q()).premultiply(inv), wp: this.m.worldToLocal(b.getWorldPosition(new V3())) }
    this.L = { a: this.rest.forearmR.p.length(), b: this.rest.handR.p.length() }
    this.hold = new THREE.Group(); this.g.add(this.hold); this.guns = {}; this.ear = new Spring(130, 7); this.earX = new Spring(130, 7); this.tail = new Spring(90, 6); this.sq = new Spring(260, 13); this.lean = new Spring(120, 14); this.kick = new Spring(300, 20)
    this.phase = Math.random() * 6; this.blink = 1 + Math.random() * 3; this.lookY = 0; this.yaw = 0; this.legYaw = 0; this.air = 0; this.crouch = 0; this.stagger = 0; this.alive = false; this.g.visible = false; this.emote = null; this.t = Math.random() * 9
    this.shadow = new THREE.Mesh(BLOB.g, BLOB.m); this.shadow.renderOrder = 1; scene.add(this.shadow); this.setInfo(info); this.tag()
  }
  setInfo(info) {
    this.info = info; for (const o of [this.hat, this.face]) o?.removeFromParent(); this.hat = this.face = null; const h = this.b.head, inv = m1.copy(h.matrixWorld).invert()
    if (info.cos?.skin && info.cos.skin !== this.skinId) { this.skinId = info.cos.skin; const s = skinMaterial(info.cos.skin); for (const n of this.meshes) if (n.material === this.skin) n.material = s; this.skin = s }
    const put = (id, x, y, z) => { const o = item(id), w = new THREE.Group(); w.add(o); this.g.updateMatrixWorld(true); const hp = this.rest.head.wp; w.position.set(x - hp.x, y - hp.y, z - hp.z).applyQuaternion(this.headRestQ().invert()); w.quaternion.copy(this.headRestQ().invert()); h.add(w); return w }
    if (info.cos?.hat) { this.hat = put(info.cos.hat, 0, 1.395, .045); this.hat.scale.setScalar(1.12); this.b.sprout.scale.setScalar(.01) } else this.b.sprout.scale.setScalar(1)
    if (info.cos?.face) this.face = put(info.cos.face, 0, 1.10, -.31)
  }
  headRestQ() { return this.rest.head.P.clone().multiply(this.rest.head.q) }
  tag() { }
  rot(n, x = 0, y = 0, z = 0) { const r = this.rest[n]; q1.setFromEuler(eu.set(x, y, z, 'YXZ')); this.b[n].quaternion.copy(r.P).invert().multiply(q1).multiply(r.P).multiply(r.q) }
  gun(id) { for (const k in this.guns) this.guns[k].visible = k === id; if (!this.guns[id]) { const w = this.guns[id] = weapon(id); w.traverse(n => { if (n.isMesh) n.castShadow = true }); this.hold.add(w) } this.cur = this.guns[id]; return this.cur }
  /** rubbery two-bone IK: arms stretch when the gun is simply too long for a goober */
  ik(side, target, pole) {
    const U = this.b['upperarm' + side], F = this.b['forearm' + side], H = this.b['hand' + side], rF = this.rest['forearm' + side], rH = this.rest['hand' + side], { a, b } = this.L
    const S = U.getWorldPosition(new V3()), sc = this.scale || 1, D = t1.copy(target).sub(S), d0 = D.length(), d = d0 / sc, L = a + b, st = Math.max(1, d / (L * .985)); F.position.copy(rF.p).multiplyScalar(st); H.position.copy(rH.p).multiplyScalar(st)
    const A = a * st, B = b * st, c = clamp((A * A + d * d - B * B) / (2 * A * d), -1, 1), dir = D.normalize(), pv = t2.copy(pole).sub(S); pv.addScaledVector(dir, -pv.dot(dir)).normalize(); const an = Math.acos(c), elbow = t3.copy(dir).multiplyScalar(Math.cos(an) * A * sc).addScaledVector(pv, Math.sin(an) * A * sc).add(S)
    this.aim(U, F, S, elbow); U.updateMatrixWorld(true); this.aim(F, H, F.getWorldPosition(t4), target); F.updateMatrixWorld(true)
  }
  aim(b, child, from, to) { const cur = child.getWorldPosition(new V3()).sub(from).normalize(), want = new V3().copy(to).sub(from).normalize(); q1.setFromUnitVectors(cur, want).multiply(b.getWorldQuaternion(q2)); b.quaternion.copy(b.parent.getWorldQuaternion(q3).invert().multiply(q1)) }

  update(dt, p, w, ctx) {
    this.t += dt; const g = this.g; if (this.rag) { this.rag.t += dt; this.updateDeath(dt, w, ctx); return }
    if (!p.alive) { g.visible = false; this.shadow.visible = false; this.alive = false; return }
    if (!this.alive) { this.alive = true; this.sq.x = -.8; this.yaw = p.yaw; this.reset() } g.visible = !ctx.hide; this.shadow.visible = g.visible
    const v = p.vel, sp = Math.hypot(v.x, v.z), c = Math.cos(p.yaw), s = Math.sin(p.yaw), f = -(v.x * s + v.z * c), r = v.x * c - v.z * s, W = WEAPONS[p.load[p.slot]], id = p.load[p.slot], now = w.t, k = 1 - Math.exp(-dt * 12)
    this.yaw = p.yaw; const S = this.scale = w.scale; g.position.set(p.pos.x, p.pos.y, p.pos.z); g.rotation.set(0, p.yaw, 0)
    this.air = lerp(this.air, p.ground ? 0 : 1, k); this.crouch = lerp(this.crouch, p.slide ? 1 : 0, k)
    if (p.ground && !this.wasG) this.sq.v -= clamp(-(this.lastVy || 0) * .55, 0, 6); if (!p.ground && this.wasG && v.y > 2) this.sq.v += 3; this.wasG = p.ground; this.lastVy = v.y
    const sq = clamp(this.sq.step(0, dt), -.45, .4), flat = p.squashT > now ? .34 : 1; this.flat = lerp(this.flat || 1, flat, 1 - Math.exp(-dt * (flat < 1 ? 40 : 7))); const sy = (1 + sq) * this.flat, sx = 1 / Math.sqrt(Math.max(.2, sy)); g.scale.set(S * sx, S * sy, S * sx)
    // legs: swing along the movement direction, hips twist into strafes
    const moving = clamp(sp / 6, 0, 1.2) * (1 - this.air); this.phase += dt * (5 + sp * 1.35) * (sp > .4 ? 1 : 0); const back = f < -.5, ang = sp > .6 ? Math.atan2(-r, Math.abs(f) + .001) * (back ? -1 : 1) * .75 : 0; this.legYaw = lerp(this.legYaw, ang, k); const ph = this.phase * (back ? -1 : 1), bob = Math.abs(Math.sin(this.phase)) * .055 * moving
    const slip = p.slipT > now ? 1 : 0, spin = p.spinT > now ? (p.spinT - now) / .7 : 0
    const breathe = Math.sin(this.t * 2.2) * .012, cr = this.crouch; this.b.root.position.copy(this.rest.root.p); this.b.hips.position.copy(this.rest.hips.p); this.b.hips.position.y += bob * 1 - cr * .17 - .02 * moving
    const lean = this.lean.step(clamp(f * .022, -.2, .24) + cr * -.42 + slip * -1.1 - this.air * clamp(v.y * .012, -.15, .15), dt), roll = clamp(-r * .018, -.16, .16)
    this.rot('root', 0, spin ? spin * 12.6 : 0, 0); this.rot('hips', -lean * .55, this.legYaw * .7, roll * .6)
    for (const [n, o, m] of [['R', 0, 1], ['L', Math.PI, -1]]) {
      const a = Math.sin(ph + o) * .95 * moving, kn = Math.max(0, Math.cos(ph + o)) * 1.25 * moving, j = this.air * (m > 0 ? .9 : .35), sl = cr * (m > 0 ? 1.45 : 1.0), fl = this.air * Math.sin(this.t * 16 + o) * .22
      this.rot('thigh' + n, a + j + sl + lean * .5 + fl + slip * (1.3 + Math.sin(this.t * 22 + o) * .5), 0, m * .05); this.rot('shin' + n, -kn - j * 1.2 - cr * (m > 0 ? .25 : 1.5) - .02, 0, 0); this.rot('foot' + n, -a * .55 + kn * .45 + this.air * .55 + cr * .4 - lean * .2, m * -.16, 0)
    }
    // torso + head follow the aim
    const melee = W.kind === 'melee', twist = melee ? 0 : -.42, pit = p.pitch; this.rot('spine', -lean * .5 + pit * .22 + breathe, twist - this.legYaw * .55 + (spin ? spin * 2 : 0), roll * .4)
    const hx = pit * .62 + lean * .6 + Math.sin(this.phase * 2) * .02 * moving; this.rot('head', hx - slip * .5, -twist * .92, -roll * .7 + (this.stagger *= Math.exp(-dt * 7)) * Math.sin(this.t * 40)); const hs = (w.mut.head || 1) * (1 + p.big); this.hs = lerp(this.hs || 1, hs, 1 - Math.exp(-dt * 16)); this.b.head.scale.setScalar(this.hs * (1 + sq * .15))
    const e = this.ear.step(clamp(-v.y * .05 + (p.ground ? Math.sin(this.phase * 2) * .16 * moving : 0), -.8, .8), dt), ex = this.earX.step(clamp(f * .05, -.4, .5), dt); this.rot('earR', 0, ex, e); this.rot('earL', 0, -ex, -e); this.rot('tail', this.tail.step(clamp(v.y * .06, -.7, .7) + .1, dt), Math.sin(this.t * (3 + moving * 9)) * (.25 + moving * .3), 0); this.rot('sprout', ex * 1.5 + Math.sin(this.t * 3) * .05, 0, -e * .6)
    this.face3(dt, p, now)
    this.weapon(dt, p, w, W, id, melee, now, ctx, slip)
    const gy = ctx.groundY ? ctx.groundY(p) : p.pos.y; this.shadow.position.set(p.pos.x, gy + .02, p.pos.z); const h = p.pos.y - gy; this.shadow.scale.setScalar(S * clamp(1.05 + h * .2, 0, 2)); this.shadow.visible = g.visible && h < 4 && h > -.5
  }
  face3(dt, p, now) { // lids and eyes
    this.blink -= dt; if (this.blink < -.12) this.blink = 1.2 + Math.random() * 4; const shut = this.blink < 0 ? 1 : 0, hurt = now - p.lastHurt < .35, mad = now - (p.fireT || -9) < .5; const lid = shut ? 1.75 : hurt ? 1.3 : mad ? .55 : .1
    this.lid = lerp(this.lid || 0, lid, .45); this.rot('lidR', -this.lid + .55, 0, mad ? .25 : -.08); this.rot('lidL', -this.lid + .55, 0, mad ? -.25 : .08); const lx = Math.sin(this.t * .7) * .22 + Math.sin(this.t * 1.9) * .1; this.rot('eyeR', 0, lx, 0); this.rot('eyeL', 0, lx * .8 + .1, 0)
    const u = this.skin.userData.u; u.uHurt.value = Math.max(0, 1 - (now - p.lastHurt) / .22); u.uProt.value = lerp(u.uProt.value, p.prot > now ? .8 : 0, .2); u.uWetK.value = lerp(u.uWetK.value, p.wet ? 1 : 0, p.wet ? .1 : .003)
  }
  weapon(dt, p, w, W, id, melee, now, ctx, slip) {
    const G = this.gun(id), H = this.hold, fa = now - (p.fireT || -9), pit = p.pitch * .92, rl = p.reloadT > now; this.kick.step(0, dt); if (p.fireT !== this.lastFire) { this.lastFire = p.fireT; this.kick.v += melee ? 0 : 3.2 }
    G.visible = !(id === 'potato' && fa < .35) ; const dance = this.emote && this.t - this.emote.t < this.emote.d ? this.emote : null; if (!dance) this.emote = null
    const y0 = .80 - this.crouch * .24
    if (dance) { H.visible = false; this.dance(dance, this.t - dance.t); return } H.visible = true
    if (!melee) {
      const big = W.slot === 0, dn = rl ? .5 : 0; H.position.set(big ? .13 : .10, y0 + Math.sin(pit) * .30 - (rl ? .05 : 0), -(big ? .20 : .40) * Math.cos(pit) + this.kick.x * .5); H.rotation.set(pit - dn + this.kick.x * 1.2, rl ? .35 : 0, rl ? .25 + Math.sin(this.t * 9) * .1 : 0)
      const sp = G.getObjectByName('spin'); if (sp) sp.rotation.z += dt * p.spin * 28
      this.g.updateMatrixWorld(true); const R = t1.set(.03, -.045, .05).applyMatrix4(H.matrixWorld).clone(), gl = G.getObjectByName('gripL'); this.ik('R', R, t2.set(.7, .2, .4).applyMatrix4(this.g.matrixWorld).clone())
      const L = rl ? t1.set(-.12 + Math.sin(this.t * 11) * .08, .1 + Math.sin(this.t * 7) * .12, -.12).applyMatrix4(H.matrixWorld).clone() : gl ? gl.getWorldPosition(new V3()).add(t2.set(-.03, -.03, .03).applyQuaternion(this.g.quaternion)) : t1.set(-.36, .55, -.25).applyMatrix4(this.g.matrixWorld).clone(); this.ik('L', L, t2.set(-.7, .1, .3).applyMatrix4(this.g.matrixWorld).clone())
    } else {
      const M = meleePose(id, fa, W.rate, p.block, p.spinT > now, this.t); H.position.set(.30 + M.x * .6, y0 - .08 + M.y * .7 + Math.sin(pit) * .25, -.34 + M.z * .7); H.rotation.set(-.75 + M.rx + pit * .6, M.ry, M.rz)
      this.g.updateMatrixWorld(true); this.ik('R', t1.set(0, -.03, .05).applyMatrix4(H.matrixWorld).clone(), t2.set(.9, .2, .5).applyMatrix4(this.g.matrixWorld).clone()); const sw = Math.sin(this.phase) * .16; this.ik('L', t1.set(-.40, .52 + Math.abs(sw) * .4, -.05 + sw - (p.block ? .2 : 0)).applyMatrix4(this.g.matrixWorld).clone(), t2.set(-.9, .4, .6).applyMatrix4(this.g.matrixWorld).clone())
    }
    if (slip) for (const n of ['R', 'L']) { const m = n === 'R' ? 1 : -1; this.b['forearm' + n].position.copy(this.rest['forearm' + n].p); this.rot('upperarm' + n, 0, 0, m * (1.7 + Math.sin(this.t * 24) * .6)) }
  }
  dance(d, t) { // emotes
    const b = t * 8.2, A = Math.sin(b), C = Math.cos(b); const arms = (rx, rz, lx, lz, fr = 0, fl = 0) => { for (const [n, x, z, f] of [['R', rx, rz, fr], ['L', lx, lz, fl]]) { this.b['forearm' + n].position.copy(this.rest['forearm' + n].p); this.b['hand' + n].position.copy(this.rest['hand' + n].p); this.rot('upperarm' + n, x, 0, z); this.rot('forearm' + n, f, 0, 0); this.b['hand' + n].quaternion.copy(this.rest['hand' + n].q) } }
    if (d.id === 'wiggle') { this.b.hips.position.x += A * .08; this.rot('hips', 0, 0, A * .3); this.rot('spine', 0, 0, -A * .5); this.rot('head', 0, A * .4, A * .3); arms(1.2 + A * .3, .6 + C * .4, 1.2 - A * .3, -.6 + C * .4, .9, .9) }
    else if (d.id === 'chicken') { const f = Math.abs(A); this.rot('hips', -.25, 0, 0); this.rot('spine', -.2 + A * .12, 0, 0); this.rot('head', Math.max(0, C) * -.55, 0, 0); arms(-.3, 1.1 * f + .2, -.3, -1.1 * f - .2, 2, 2) }
    else if (d.id === 'spin') { this.rot('root', 0, t * 11, 0); arms(0, 1.6, 0, -1.6); this.rot('head', -.4, 0, 0) }
    else if (d.id === 'worm') { this.b.hips.position.y += -.24 + A * .05; this.rot('hips', 1.35 + A * .25, 0, 0); this.rot('spine', -Math.sin(b + 1) * .5, 0, 0); this.rot('head', -.8, 0, 0); arms(1.6, .5, 1.6, -.5, .4, .4); for (const n of 'RL') this.rot('thigh' + n, Math.sin(b - 1) * .4 - .1, 0, 0) }
    else if (d.id === 'taunt') { this.rot('spine', .0, 0, A * .06); this.rot('head', -.25, 0, A * .15); arms(1.9, 1.25 + A * .1, 1.9, -1.25 - A * .1, 1.7 + C * .3, 1.7 + C * .3); this.b.hips.position.y += Math.abs(A) * .06 }
    else { arms(2.7, .4 + A * .5, 0, -.2); this.rot('head', 0, 0, A * .15) }
  }
  reset() { for (const [n, b] of Object.entries(this.b)) { b.quaternion.copy(this.rest[n].q); b.position.copy(this.rest[n].p); if (n !== 'sprout') b.scale.setScalar(1) } this.g.scale.setScalar(1); this.m.position.set(0, 0, 0); this.m.quaternion.identity(); this.m.visible = true; this.b.root.updateMatrixWorld(true) }

  // ---------------------------------------------------------------- death
  die(w, p, e, ctx) {
    if (this.rag) this.endDeath(w); this.g.visible = true; this.hold.visible = false; this.shadow.visible = false; this.emote = null; const kind = e.w === 'mallet' ? 'pancake' : this.info.cos?.death || 'rag', I = new V3(...e.m)
    this.rag = { kind, t: 0, imp: I }; this.g.position.set(p.pos.x, p.pos.y, p.pos.z); this.alive = false; this.skin.userData.u.uHurt.value = 0; this.skin.userData.u.uProt.value = 0
    if (kind === 'confetti') { ctx.vfx.confetti({ x: p.pos.x, y: p.pos.y + .8, z: p.pos.z }, 90, 7); ctx.sfx('cheer', p.pos, .5); this.g.visible = false; this.rag.life = .5; return }
    if (kind === 'toast') { const o = item('g_toast'); o.scale.setScalar(4.6); this.scene.add(o); o.position.copy(this.g.position).y += .6; this.rag.obj = o; this.rag.v = I.clone().multiplyScalar(.45).add(t1.set(0, 5, 0)); this.g.visible = false; ctx.sfx('toaster_ding', p.pos, .9); ctx.vfx.smoke(o.position, 8, .8, .8); this.rag.life = 3.2; return }
    if (kind === 'balloon') { ctx.sfx('balloon', p.pos, .9); this.rag.life = 2.6; this.rag.v = I.clone().multiplyScalar(.12); return } if (kind === 'ascend') { ctx.sfx('heal', p.pos, 1); this.rag.life = 3; return } if (kind === 'disco') { ctx.sfx('v_laugh', p.pos, 1); this.rag.life = 2.2; return } if (kind === 'abduct') { ctx.sfx('yoink_pull', p.pos, 1); this.rag.life = 2.4; return } if (kind === 'pancake') { ctx.sfx('mallet', p.pos, 1); this.rag.life = 3; return }
    this.ragdoll(w, p, I, e)
  }
  ragdoll(w, p, I, e) {
    const R = w.R, ph = w.phys, S = w.scale; this.g.scale.setScalar(S); this.g.updateMatrixWorld(true); const wp = n => this.b[n].getWorldPosition(new V3()), P = { hips: wp('hips'), spine: wp('spine'), head: wp('head') }; const B = {}
    const mk = (n, pos, shape, mass) => { const d = R.RigidBodyDesc.dynamic().setTranslation(pos.x, pos.y, pos.z).setLinvel(p.vel.x * .7 + I.x * .55, Math.max(0, p.vel.y * .5) + I.y * .5 + 2, p.vel.z * .7 + I.z * .55).setAngularDamping(1.2).setLinearDamping(.15), b = ph.createRigidBody(d); ph.createCollider(shape.setMass(mass).setFriction(.8).setRestitution(.25).setCollisionGroups(grp(GROUPS.RAG, GROUPS.STATIC | GROUPS.PROP)), b); const bone = this.b[n], bq = bone.getWorldQuaternion(new Q()), bp = bone.getWorldPosition(new V3()); B[n] = { b, off: new THREE.Matrix4().makeTranslation(-pos.x, -pos.y, -pos.z).multiply(new THREE.Matrix4().compose(bp, bq, new V3(1, 1, 1))) }; return b }
    const J = (a, b, at) => { const A = B[a].b.translation(), C = B[b].b.translation(); ph.createImpulseJoint(R.JointData.spherical({ x: at.x - A.x, y: at.y - A.y, z: at.z - A.z }, { x: at.x - C.x, y: at.y - C.y, z: at.z - C.z }), B[a].b, B[b].b, true) }
    mk('hips', t1.copy(P.hips).add(t2.set(0, .02, 0)).clone(), R.ColliderDesc.ball(.23 * S), 3); mk('spine', P.spine.clone().add(t2.set(0, .12 * S, 0)), R.ColliderDesc.ball(.19 * S), 2.2); mk('head', P.head.clone().add(t2.set(0, .22 * S, 0)), R.ColliderDesc.ball(.27 * S * Math.min(2, this.hs || 1)), 1.8); J('hips', 'spine', P.spine); J('spine', 'head', P.head)
    for (const s of ['R', 'L']) { const a = wp('upperarm' + s), f = wp('forearm' + s), h = wp('hand' + s), t = wp('thigh' + s), k = wp('shin' + s), o = wp('foot' + s); mk('upperarm' + s, a.clone().lerp(f, .5), R.ColliderDesc.ball(.08 * S), .4); mk('forearm' + s, f.clone().lerp(h, .75), R.ColliderDesc.ball(.085 * S), .4); mk('thigh' + s, t.clone().lerp(k, .6), R.ColliderDesc.ball(.09 * S), .6); mk('foot' + s, o.clone().add(t2.set(0, .0, 0)), R.ColliderDesc.ball(.07 * S), .5); J('spine', 'upperarm' + s, a); J('upperarm' + s, 'forearm' + s, f); J('hips', 'thigh' + s, t); J('thigh' + s, 'foot' + s, k) }
    const tq = () => ({ x: (Math.random() - .5) * 9, y: (Math.random() - .5) * 6, z: (Math.random() - .5) * 9 }); B.hips.b.setAngvel(tq(), true); if (e.h) B.head.b.applyImpulse({ x: I.x * .6, y: 3 + I.y * .2, z: I.z * .6 }, true)
    this.rag.B = B; this.rag.w = w; this.rag.life = 4.2; this.order = ['hips', 'spine', 'head', 'upperarmR', 'forearmR', 'upperarmL', 'forearmL', 'thighR', 'footR', 'thighL', 'footL']
  }
  updateDeath(dt, w, ctx) {
    const r = this.rag, t = r.t, g = this.g; if (t > r.life || (r.w && (r.w !== w || w.dead))) { this.endDeath(w, ctx); return }
    if (r.B) {
      const inv = new THREE.Matrix4(), S = w.scale; g.updateMatrixWorld(true)
      for (const n of this.order) { const { b, off } = r.B[n], p = b.translation(), q = b.rotation(), m = new THREE.Matrix4().compose(t1.set(p.x, p.y, p.z), q1.set(q.x, q.y, q.z, q.w), t2.set(1, 1, 1)).multiply(off), B = this.b[n]; const wp = new V3(), wq = new Q(), s = new V3(); m.decompose(wp, wq, s); B.parent.updateWorldMatrix(true, false); B.quaternion.copy(B.parent.getWorldQuaternion(q2).invert().multiply(wq)); if (n === 'hips') B.position.copy(B.parent.worldToLocal(wp)); B.updateMatrixWorld(true) }
      if (t > r.life - .5) { const k = (r.life - t) / .5; g.scale.setScalar(S * Math.max(.02, k)); } return
    }
    if (r.kind === 'balloon') { const k = Math.min(1, t / .9); r.v.y = 1 + t * 1.6; g.position.addScaledVector(r.v, dt); g.scale.set(w.scale * (1 + k * 1.1), w.scale * (1 + k * .55), w.scale * (1 + k * 1.1)); g.rotation.z = Math.sin(t * 7) * .25; g.rotation.y += dt * 1.5; if (t > r.life - .06 && !r.pop) { r.pop = 1; g.visible = false; ctx.vfx.confetti(g.position.clone().add(t1.set(0, .8, 0)), 25, 5); ctx.vfx.smoke(g.position, 5, .8, 1); ctx.sfx('balloon_pop', g.position, 1) } }
    else if (r.obj) { r.v.y -= 16 * dt; const o = r.obj; o.position.addScaledVector(r.v, dt); const h = w.ray({ x: o.position.x, y: o.position.y + .5, z: o.position.z }, { x: 0, y: -1, z: 0 }, .95, false); if (h && r.v.y < 0) { o.position.y += .95 - h.t; if (r.v.y < -4) ctx.sfx('crunch2', o.position, .6); r.v.y *= -.4; r.v.x *= .7; r.v.z *= .7 } o.rotation.x += r.v.length() * dt * .8; o.rotation.z += r.v.x * dt; if (t > r.life - .3) o.scale.setScalar(4.6 * Math.max(.01, (r.life - t) / .3)) }
    else if (r.kind === 'ascend') { this.rot('upperarmR', 0, 0, 1.3 + Math.sin(t * 13) * .5); this.rot('upperarmL', 0, 0, -1.3 - Math.sin(t * 13) * .5); this.rot('head', .3, 0, 0); g.position.y += dt * (.4 + t * 1.3); g.rotation.y += dt * .6; if (Math.random() < .5) ctx.vfx.add({ x: g.position.x + (Math.random() - .5), y: g.position.y + .4, z: g.position.z + (Math.random() - .5), s: .12, f: 7, add: 1, life: .8, cr: 3, cg: 2.6, cb: 1, vy: -.3 }); if (!r.halo) { r.halo = new THREE.Mesh(new THREE.TorusGeometry(.2, .025, 8, 28), material('glow#ffe9a0')); r.halo.rotation.x = Math.PI / 2; r.halo.position.y = 1.62; g.add(r.halo) } g.scale.setScalar(w.scale * Math.min(1, (r.life - t) * 1.5)) }
    else if (r.kind === 'disco') { g.rotation.y += dt * (6 + t * 14); g.position.y += Math.sin(t * 9) * dt * .8; this.rot('upperarmR', 0, 0, 2.4); this.rot('upperarmL', .2, 0, -.7); g.scale.setScalar(w.scale * Math.max(.01, 1 - Math.max(0, t - 1.4) / .8)); if (Math.random() < .7) { const h = Math.random() * 6; ctx.vfx.burst(g.position.clone().add(t1.set(0, .8, 0)), 1, { s: .1, f: 23 + 4, add: 1, life: .7, cr: 2 + 2 * Math.sin(h), cg: 2 + 2 * Math.sin(h + 2), cb: 2 + 2 * Math.sin(h + 4) }, 3, 1) } }
    else if (r.kind === 'abduct') { g.position.y += dt * (t < .5 ? 0 : (t - .5) * 6); g.rotation.set(Math.sin(t * 5) * .4, g.rotation.y + dt * 4, Math.cos(t * 4) * .4); for (const [n, m] of [['R', 1], ['L', -1]]) { this.rot('upperarm' + n, Math.sin(t * 20 + m) * .6, 0, m * 1.7); this.rot('thigh' + n, Math.sin(t * 18 + m) * .7, 0, 0) } if (!r.beam) { r.beam = new THREE.Mesh(new THREE.CylinderGeometry(.35, 1.1, 14, 24, 1, true), new THREE.MeshBasicMaterial({ color: new THREE.Color(.25, 1.2, .55), transparent: true, opacity: .1, side: 2, depthWrite: false, blending: THREE.AdditiveBlending })); r.beam.position.copy(g.position).y += 7; this.scene.add(r.beam) } r.beam.material.opacity = .11 * Math.min(1, t * 5, (r.life - t) * 3) }
    else if (r.kind === 'pancake') { const k = Math.min(1, t / .08); g.scale.set(w.scale * lerp(1, 1.9, k), w.scale * lerp(1, .045, k), w.scale * lerp(1, 1.9, k)); if (t > r.life - .4) g.scale.multiplyScalar(Math.max(.01, (r.life - t) / .4)) }
  }
  endDeath(w) { const r = this.rag; this.rag = null; if (!r) return; r.obj?.removeFromParent(); r.beam?.removeFromParent(); r.halo?.removeFromParent(); if (r.B && r.w && !r.w.dead) for (const n in r.B) r.w.phys.removeRigidBody(r.B[n].b); this.g.visible = false; this.g.rotation.set(0, 0, 0); this.reset() }
  dispose(w) { this.endDeath(w); this.g.removeFromParent(); this.shadow.removeFromParent(); this.skin.dispose() }
}
/** Shared swing arcs so first and third person agree about who is being hit with what. */
export function meleePose(id, age, rate, block, spin, t) {
  const k = clamp(age / rate, 0, 1), w = kf(k, [[0, 0], [.12, 1], [.3, -1], [.62, -.6], [1, 0]]), o = { x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0 }; if (block) { o.x = -.26; o.y = .12; o.z = -.12; o.rx = .75; o.ry = -.15; o.rz = .1; return o } if (spin) { o.rx = -.8; o.x = .1; return o } if (k >= 1) return o
  if (id === 'trout') { o.rz = w * -1.1; o.ry = w * 1.0; o.x = w * .28; o.rx = -.75 * Math.abs(w); o.z = -Math.abs(w) * .22 } else if (id === 'mallet') { o.rx = w > 0 ? w * .9 : w * .95; o.y = w > 0 ? w * .22 : -w * .10; o.z = Math.min(0, w) * .28; o.x = -Math.abs(w) * .1 } else if (id === 'plunger') { o.z = w > 0 ? w * .16 : w * .5; o.rx = -1.05 * Math.min(1, Math.abs(w) * 1.4); o.x = -Math.abs(w) * .14 } else if (id === 'pan') { o.ry = -w * 1.35; o.x = -w * .30; o.rx = -.55 * Math.abs(w); o.rz = w * .9; o.z = -Math.abs(w) * .2 } else { o.rx = w > 0 ? w * .7 : w * 1.25; o.rz = w * -.65; o.x = w * .2; o.z = Math.min(0, w) * .34 }
  return o
}
const BLOB = (() => { const c = typeof document === 'undefined' ? null : document.createElement('canvas'); if (!c) return {}; c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 2, 32, 32, 31); r.addColorStop(0, 'rgba(0,0,0,.62)'); r.addColorStop(.5, 'rgba(0,0,0,.3)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); const G = new THREE.PlaneGeometry(1, 1); G.rotateX(-Math.PI / 2); return { g: G, m: new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, toneMapped: false, fog: false }) } })()
export { BLOB }
