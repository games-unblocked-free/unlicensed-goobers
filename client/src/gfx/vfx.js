import * as THREE from 'three'
import { U, FOG_GLSL } from './mats.js'
export const F = Object.fromEntries('smoke puff ring_smoke fire flame muzzle muzzle2 star star2 dot ring dirt scorch zap heart slash sparkle smoke2 fire2 zap2 light3 twirl star3 streak splat light muzzle3 star4 scorch2 circle confetti feather'.split(' ').map((n, i) => [n, i]))
const R = Math.random, rr = (a, b) => a + R() * (b - a)
/** All particles in one draw call. Atlas art: Kenney's CC0 particle pack. */
export class VFX {
  constructor(scene, max = 1400) {
    this.max = max; this.n = 0; this.P = []; const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3])
    const A = (n, s) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(max * s), s); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return a }
    this.a = { p: A('iP', 4), d: A('iD', 4), c: A('iC', 4), f: A('iF', 2) }; g.instanceCount = 0; this.g = g
    const t = this.tex = new THREE.TextureLoader().load(import.meta.env.BASE_URL + 'vfx/atlas.webp'); t.anisotropy = 4
    const m = new THREE.ShaderMaterial({
      uniforms: { ...U, t: { value: t } }, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendEquation: THREE.AddEquation, side: THREE.DoubleSide,
      vertexShader: `attribute vec4 iP,iD,iC;attribute vec2 iF;varying vec2 v;varying vec4 c;varying float ad;varying vec3 vWP;
        void main(){float s=iP.w;vec3 w=iP.xyz;vec4 mv;float L=length(iD.xyz);
          if(L>.0001){vec3 dir=iD.xyz/L;vec3 side=normalize(cross(dir,cameraPosition-w));w+=side*position.x*s+dir*position.y*(iD.w>.5?L:max(L*.5,s));}   // stretched: beams, tracers, sparks
          else{float a=iD.w;vec2 q=mat2(cos(a),sin(a),-sin(a),cos(a))*position.xy*s;w+=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0])*q.x+vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1])*q.y;}
          vWP=w;mv=viewMatrix*vec4(w,1.);gl_Position=projectionMatrix*mv;v=(vec2(mod(iF.x,8.),3.-floor(iF.x/8.))+(position.xy*.488+.5))/vec2(8.,4.);c=iC;ad=iF.y;}`,
      fragmentShader: `uniform sampler2D t;varying vec2 v;varying vec4 c;varying float ad;varying vec3 vWP;${FOG_GLSL}
        void main(){vec4 q=texture2D(t,v);float a=q.a*c.a;if(a<.003)discard;vec3 k=q.rgb*c.rgb;if(ad<.5)k=applyFog(k,vWP);gl_FragColor=vec4(k*a,a*(1.-ad));}`,
    })
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 10; scene.add(this.mesh); this.scene = scene; this.fl = []
    // surface decals (bullet holes, scorches)
    const D = 160, dg = new THREE.PlaneGeometry(1, 1), uv = dg.attributes.uv; this.dn = 0; this.D = D
    const dm = new THREE.ShaderMaterial({ uniforms: { ...U, t: { value: t } }, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, vertexShader: `attribute vec4 iK;varying vec2 v;varying vec4 c;varying vec3 vWP;void main(){v=(vec2(mod(iK.w,8.),3.-floor(iK.w/8.))+uv*.97+.015)/vec2(8.,4.);c=iK;vec4 w=instanceMatrix*vec4(position,1.);vWP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`, fragmentShader: `uniform sampler2D t;varying vec2 v;varying vec4 c;varying vec3 vWP;${FOG_GLSL}void main(){float a=texture2D(t,v).a;if(a<.02)discard;gl_FragColor=vec4(applyFog(c.rgb,vWP),min(1.,a*1.5)*.85);}` })
    this.dk = new THREE.InstancedBufferAttribute(new Float32Array(D * 4), 4); dg.setAttribute('iK', this.dk); this.dm = new THREE.InstancedMesh(dg, dm, D); this.dm.count = 0; this.dm.frustumCulled = false; this.dm.renderOrder = 2; scene.add(this.dm)
  }
  clear() { this.P.length = 0; this.dn = 0; this.dm.count = 0; this.fl.length = 0 }
  add(o) { if (this.P.length >= this.max) this.P.shift(); this.P.push(Object.assign({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, s: .2, s1: null, a: 1, r: 0, vr: 0, t: 0, life: .5, g: 0, drag: 0, f: F.dot, add: 0, cr: 1, cg: 1, cb: 1, st: 0, fade: 1, fin: 0, floor: null }, o)) }
  burst(p, n, o, sp = 3, up = 0) { for (let i = 0; i < n; i++) { const a = R() * 6.283, b = Math.acos(rr(-1, 1)), s = sp * rr(.35, 1), q = typeof o === 'function' ? o(i) : o; this.add({ x: p.x, y: p.y, z: p.z, vx: Math.sin(b) * Math.cos(a) * s, vy: Math.cos(b) * s + up, vz: Math.sin(b) * Math.sin(a) * s, r: R() * 6.28, vr: rr(-2, 2), ...q }) } }
  beam(a, b, w, c, life, f = F.streak, k = 1, add = 1) { const x = (b.x - a.x) / 2, y = (b.y - a.y) / 2, z = (b.z - a.z) / 2; this.add({ x: a.x + x, y: a.y + y, z: a.z + z, bx: x, by: y, bz: z, s: w, s1: w * .3, life, f, add, cr: c[0] * k, cg: c[1] * k, cb: c[2] * k, beam: 1 }) }
  decal(p, n, s, f = F.scorch, c = [.02, .02, .02]) { const i = this.dn++ % this.D, m = new THREE.Matrix4(), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(n.x, n.y, n.z)), r = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), R() * 6.28); m.compose(new THREE.Vector3(p.x + n.x * .012, p.y + n.y * .012, p.z + n.z * .012), q.multiply(r), new THREE.Vector3(s, s, s)); this.dm.setMatrixAt(i, m); this.dk.setXYZW(i, ...c, f); this.dk.needsUpdate = this.dm.instanceMatrix.needsUpdate = true; this.dm.count = Math.min(this.D, this.dn) }
  flash(p, c, i, r, life = .08) { this.fl.push({ p, c, i, r, life, t: 0 }); if (this.fl.length > 4) this.fl.shift() }
  update(dt, cam) {
    const { p, d, c, f } = this.a; let n = 0; const P = this.P
    for (let i = P.length - 1; i >= 0; i--) if ((P[i].t += dt) >= P[i].life) P.splice(i, 1)
    if (cam) for (const q of P) q.z2 = (q.x - cam.x) ** 2 + (q.y - cam.y) ** 2 + (q.z - cam.z) ** 2; P.sort((a, b) => b.z2 - a.z2)
    for (const q of P) {
      const k = q.t / q.life; if (!q.beam) { q.vy -= q.g * dt; if (q.drag) { const e = Math.exp(-q.drag * dt); q.vx *= e; q.vy *= e; q.vz *= e } q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; q.r += q.vr * dt; if (q.floor !== null && q.y < q.floor) { q.y = q.floor; q.vy *= -.35; q.vx *= .6; q.vz *= .6; q.vr *= .5 } }
      const s = q.s1 === null ? q.s : q.s + (q.s1 - q.s) * (q.ease ? 1 - (1 - k) ** 3 : k); p.setXYZW(n, q.x, q.y, q.z, s)
      if (q.beam) d.setXYZW(n, q.bx, q.by, q.bz, 1); else if (q.st) d.setXYZW(n, q.vx * q.st, q.vy * q.st, q.vz * q.st, 0); else d.setXYZW(n, 0, 0, 0, q.r)
      const a = q.a * (q.fin && q.t < q.fin ? q.t / q.fin : 1) * (q.fade ? 1 - k ** (q.fade * 1.5) : 1); c.setXYZW(n, q.cr, q.cg, q.cb, a); f.setXY(n, q.f, q.add); if (++n >= this.max) break
    }
    this.g.instanceCount = n; for (const a of [p, d, c, f]) { a.clearUpdateRanges(); a.addUpdateRange(0, n * a.itemSize); a.needsUpdate = true }
    for (let i = this.fl.length - 1; i >= 0; i--) if ((this.fl[i].t += dt) > this.fl[i].life) this.fl.splice(i, 1)
    for (let i = 0; i < 4; i++) { const q = this.fl[i]; if (q) { const k = (1 - q.t / q.life) * q.i; U.uFlP.value[i].set(q.p.x, q.p.y, q.p.z, q.r); U.uFlC.value[i].set(q.c[0] * k, q.c[1] * k, q.c[2] * k) } else U.uFlC.value[i].set(0, 0, 0) }
  }
  // ---------------------------------------------------------------- recipes
  smoke(p, n, s = .5, c = .5, up = .8, life = 1.2, sp = .8) { this.burst(p, n, () => ({ s: s * .4, s1: s * rr(.9, 1.5), ease: 1, f: [F.smoke, F.puff, F.smoke2][(R() * 3) | 0], a: .45, life: life * rr(.7, 1.3), cr: c, cg: c, cb: c, drag: 2, vr: rr(-1, 1) }), sp, up) }
  sparks(p, n, dir) { this.burst(p, n, () => ({ s: .012, f: F.dot, add: 1, cr: 6, cg: 3.4, cb: 1.2, life: rr(.12, .4), g: 14, st: .035 }), 5, 1) }
  impact(p, n, kind) { const q = { x: p.x + n.x * .05, y: p.y + n.y * .05, z: p.z + n.z * .05 }; this.sparks(q, 4); this.add({ ...q, vx: n.x, vy: n.y + .3, vz: n.z, s: .06, s1: .34, f: F.puff, a: .5, life: .5, drag: 3, r: R() * 6, cr: .55, cg: .5, cb: .44 }); this.burst(q, 4, () => ({ s: .03, s1: .02, f: F.dirt, life: .5, g: 12, cr: .3, cg: .26, cb: .22 }), 2.4, 1) }
  boom(p, r, c = [1, .55, .2]) {
    const s = r / 3.6; this.flash({ ...p, y: p.y + .3 }, c, 30 * s, r * 3.2, .28); this.add({ ...p, s: .4 * s, s1: 3.4 * s, ease: 1, f: F.ring, add: 1, life: .32, cr: 3, cg: 2, cb: 1.2 }); this.add({ ...p, s: 1.6 * s, s1: 2.6 * s, f: F.star2, add: 1, life: .14, cr: 9, cg: 6, cb: 3, r: R() * 6 })
    this.burst(p, 11, () => ({ s: .35 * s, s1: 1.15 * s, ease: 1, f: R() < .5 ? F.fire : F.fire2, add: 1, life: rr(.25, .5), cr: 5 * c[0], cg: 5 * c[1], cb: 5 * c[2], drag: 5 }), 5 * s, .8); this.burst(p, 9, () => ({ s: .5 * s, s1: 1.9 * s, ease: 1, f: R() < .5 ? F.smoke : F.puff, a: .6, life: rr(.8, 1.7), cr: .16, cg: .14, cb: .13, drag: 3, fin: .08 }), 3.4 * s, 1.1); this.sparks(p, 20)
  }
  confetti(p, n = 40, sp = 6) { const C = [[1, .2, .25], [.2, .6, 1], [1, .8, .1], [.2, .9, .4], [1, .4, .8]]; this.burst(p, n, () => { const c = C[(R() * 5) | 0]; return { s: rr(.04, .08), f: F.confetti, life: rr(1.4, 2.8), g: 5, drag: 1.6, vr: rr(-14, 14), cr: c[0], cg: c[1], cb: c[2] } }, sp, 3.5) }
  feathers(p, n = 8) { this.burst(p, n, () => ({ s: .09, f: F.feather, life: rr(1, 2), g: 1.4, drag: 3, vr: rr(-5, 5), cr: 1, cg: .85, cb: .2 }), 3.5, 1.4) }
  splash(p, k = 1) { this.add({ ...p, s: .2, s1: 1.1 * k, f: F.ring, life: .6, a: .6, cr: .8, cg: 1, cb: 1 }); this.burst(p, 16 * k, () => ({ s: .05, s1: .02, f: F.dot, a: .8, life: rr(.4, .8), g: 13, st: .02, cr: .8, cg: .97, cb: 1 }), 3 * k, 3.6 * k); this.burst(p, 5, () => ({ s: .2, s1: .7, f: F.puff, a: .35, life: .6, cr: .9, cg: 1, cb: 1 }), 1.2, 1) }
  goo(p, c, n = 10) { this.burst(p, n, () => ({ s: rr(.03, .08), s1: .015, f: R() < .4 ? F.splat : F.dot, life: rr(.3, .7), g: 13, cr: c[0], cg: c[1], cb: c[2] }), 3.4, 1.6); this.add({ ...p, s: .12, s1: .5, f: F.splat, a: .75, life: .22, r: R() * 6, cr: c[0], cg: c[1], cb: c[2] }) }
  stars(p, n = 6) { this.burst(p, n, () => ({ s: .11, s1: .03, f: F.star4, add: .6, life: rr(.5, .9), g: 2, vr: rr(-8, 8), cr: 2, cg: 1.7, cb: .5 }), 2.6, 1.6) }
}
