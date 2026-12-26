import * as THREE from 'three'
import { U, FOG_GLSL, material, patch, tex } from './mats.js'
import { A, item, teamItem, weapon } from './assets.js'
import { VFX, F } from './vfx.js'
import { Post } from './post.js'
import { BLOB } from './avatar.js'
import { TEAMS } from '../sim/defs.js'
const V3 = THREE.Vector3, Q = THREE.Quaternion, col = c => new THREE.Color(c), R = Math.random
export const QUALITY = {
  potato: { n: 'Potato', scale: .7, shadow: 0, msaa: 0, bloom: false, refl: 0, grass: 0 },
  low: { n: 'Low', scale: .85, shadow: 1024, msaa: 0, bloom: true, refl: 0, grass: .3 },
  medium: { n: 'Medium', scale: 1, shadow: 2048, msaa: 2, bloom: true, refl: .35, grass: .65 },
  high: { n: 'High', scale: 1, shadow: 2048, msaa: 4, bloom: true, refl: .5, grass: 1 },
}
// final look per map: bounce-light gain, floor light, exposure, bounce saturation, sun/moon gain
const LOOK = { baths: [2.8, .13, 1.35, 1, 1], garden: [3.2, .22, 1.18, .7, 1.45], diner: [5, .42, 1.5, 1, 4], office: [2.7, .15, 1.3, 1, 1.1], pier: [3.1, .22, 1.12, .85, 1.35] }
const inBox = (c, x, y, z, m) => { const p = new V3(x - c.p[0], y - c.p[1], z - c.p[2]); if (c.t === 'ball') return p.length() < c.r + m; p.applyQuaternion(new Q(...c.q).invert()); return c.t === 'box' ? Math.abs(p.x) < c.h[0] + m && Math.abs(p.y) < c.h[1] + .05 && Math.abs(p.z) < c.h[2] + m : Math.abs(p.y) < c.h + .05 && Math.hypot(p.x, p.z) < c.r + m }

/** Owns the renderer, the current map, lighting, water, props and projectiles. */
export class Stage {
  constructor(canvas) {
    const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false }); r.toneMapping = THREE.NoToneMapping; r.outputColorSpace = THREE.LinearSRGBColorSpace; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.info.autoReset = false
    this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(80, 1, .05, 220); this.cam.rotation.order = 'YXZ'; this.vs = new THREE.Scene(); this.vcam = new THREE.PerspectiveCamera(56, 1, .01, 12); this.vcam.rotation.order = 'YXZ'
    const sun = this.sun = new THREE.DirectionalLight(0xffffff, 1); sun.shadow.camera.near = 1; sun.shadow.camera.far = 110; sun.shadow.bias = -.0006; sun.shadow.normalBias = .035; sun.shadow.radius = 2.2; this.scene.add(sun, sun.target); this.vsun = new THREE.DirectionalLight(0xffffff, 1); this.vs.add(this.vsun, this.vsun.target)
    this.vfx = new VFX(this.scene); this.post = new Post(r); this.mcam = new THREE.PerspectiveCamera(); this.res = 1; this.dyn = new THREE.Group(); this.scene.add(this.dyn); this.shadeK = 1; this.shake = 0; this.rip = [0, 1, 2, 3, 4, 5].map(() => new THREE.Vector4(0, 0, -99, 0)); this.ripN = 0
    this.sky = this.makeSky(); this.scene.add(this.sky); this.avg = 0; this.q = QUALITY.high; this.clearDyn()
  }
  setQuality(id) {
    const q = this.q = QUALITY[id] || QUALITY.high; this.sun.castShadow = !!q.shadow; if (q.shadow && this.sun.shadow.mapSize.x !== q.shadow) { this.sun.shadow.mapSize.set(q.shadow, q.shadow); this.sun.shadow.map?.dispose(); this.sun.shadow.map = null }
    this.res = 1; this.resize(); if (this.view?.grass) this.view.grass.count = Math.floor(this.view.grass.userData.max * q.grass)
  }
  resize() {
    const w = innerWidth, h = innerHeight, d = Math.min(devicePixelRatio || 1, 1.5) * this.q.scale * this.res; this.r.setPixelRatio(d); this.r.setSize(w, h); const W = Math.max(2, Math.floor(w * d)), H = Math.max(2, Math.floor(h * d)); this.post.size(W, H, this.q.msaa, this.q.bloom); this.cam.aspect = this.vcam.aspect = w / h; this.vcam.updateProjectionMatrix()
    this.rrt?.dispose(); this.rrt = this.q.refl ? new THREE.WebGLRenderTarget(Math.floor(W * this.q.refl), Math.floor(H * this.q.refl), { type: THREE.HalfFloatType, samples: 0 }) : null
  }
  /** drops the internal resolution when the frame rate dips and puts it back when there is headroom */
  adapt(dt) {
    if (this.noAdapt) return; this.avg += (dt - this.avg) * .04; this.adT = (this.adT || 0) + dt; if (this.adT < 2.5) return; this.adT = 0; const old = this.res
    if (this.avg > 1 / 48 && this.res > .55) this.res = Math.max(.55, this.res - .12); else if (this.avg < 1 / 58 && this.res < 1 && (this.up = (this.up || 0) + 1) > 3) { this.res = Math.min(1, this.res + .08); this.up = 0 } if (old !== this.res) this.resize()
  }
  makeSky() {
    const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { ...U, a: { value: col('#fff') }, b: { value: col('#fff') }, c: { value: col('#fff') }, night: { value: 0 }, sk: { value: 1 }, dk: { value: 1 } }, vertexShader: 'varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.);gl_Position=p.xyww;}', fragmentShader: `varying vec3 d;uniform vec3 a,b,c,uSunD,uSunC;uniform float night,uT,sk,dk;uniform sampler2D uNoise;
      void main(){vec3 r=normalize(d);float y=r.y;vec3 k=mix(b,a,pow(clamp(y,0.,1.),.42));k=mix(k,c,smoothstep(0.,-.25,y));float s=max(dot(r,uSunD),0.);
      if(y>.01){vec2 q=r.xz/(y+.12);float n=texture2D(uNoise,q*.045+uT*.0011).r*.6+texture2D(uNoise,q*.11-uT*.0018).g*.4;float n2=texture2D(uNoise,q*.045+uSunD.xz*.02+uT*.0011).r*.6+texture2D(uNoise,q*.11+uSunD.xz*.03-uT*.0018).g*.4;
        float cl=smoothstep(.54,.80,n)*smoothstep(.03,.30,y);vec3 cc=mix(b,vec3(1.)*mix(1.25,.18,night),.7)*(1.+clamp((n-n2)*3.,-.35,.5));cc+=uSunC*pow(s,6.)*.10;k=mix(k,cc,cl*.8);
        if(night>.5){vec2 g=floor(r.xz/(y+.35)*90.);float h=fract(sin(dot(g,vec2(12.98,78.23)))*43758.5);k+=step(.9965,h)*smoothstep(.45,.1,length(fract(r.xz/(y+.35)*90.)-.5))*2.5*(1.-cl)*smoothstep(.05,.4,y)*(.6+.5*sin(uT*2.+h*900.))*vec3(.9,.95,1.2);}}
      k*=sk;k+=dk*uSunC*(smoothstep(.9993,.9998,s)*(night>.5?1.4:9.)+pow(s,90.)*.35+pow(s,9.)*.07);gl_FragColor=vec4(k,1.);}` })
    const o = new THREE.Mesh(new THREE.SphereGeometry(100, 32, 20), m); o.frustumCulled = false; o.renderOrder = -10; return o
  }
  setMap(id) {
    const M = A.maps[id]; if (this.view) this.view.g.removeFromParent(); this.clearDyn(); this.vfx.clear(); this.map = M.json; this.mapId = id; const j = M.json; const S = this.sun; U.uSunD.value.set(...j.sun.dir).normalize(); U.uSunC.value.copy(col(j.sun.c)).multiplyScalar(j.sun.i / Math.PI); S.color.copy(col(j.sun.c)); S.intensity = j.sun.i; this.vsun.color.copy(S.color)
    S.position.copy(U.uSunD.value).multiplyScalar(52); const sc = S.shadow.camera; sc.left = -29; sc.right = 29; sc.top = 25; sc.bottom = -25; sc.updateProjectionMatrix()
    U.uFogC.value.copy(col(j.fog.c)); U.uFog.value.set(j.fog.d, j.fog.h, j.fog.base, j.fog.sun * .5); const k = this.sky.material.uniforms; k.a.value = col(j.sky[0]); k.b.value = col(j.sky[1]); k.c.value = col(j.sky[2]); k.night.value = j.night ? 1 : 0; k.sk.value = j.skyI; const W = j.water; if (W && !W.decor) U.uWat.value.set(W.y, W.rect[1], W.rect[3], 0); else U.uWat.value.set(-99, 0, 0, 0)
    { const L = LOOK[id], c = col(j.sky[j.night ? 1 : 0]).lerp(col('#ffffff'), .4).multiplyScalar(L[1] * Math.PI); U.uAmb.value.set(c.r, c.g, c.b, L[3]); S.intensity *= L[4]; U.uSunC.value.multiplyScalar(L[4]) } U.uReflK.value = 0; for (const c of U.uPlC.value) c.set(0, 0, 0)
    if (!M.view) this.build(M, id); this.view = M.view; this.scene.add(M.view.g); this.setQuality(Object.keys(QUALITY).find(q => QUALITY[q] === this.q)); if (!M.env) this.bakeEnv(M); this.scene.environment = this.vs.environment = M.env; this.post.fin.uniforms.ex.value = LOOK[id][2]; this.mirror = W && (!W.decor || W.sea) ? W.y : j.wet ? 0 : null
  }
  build(M, id) {
    const j = M.json, g = new THREE.Group(), v = M.view = { g }; M.scene.traverse(n => { if (!n.isMesh) return; const name = n.material.name, gl = name.startsWith('glow'); n.material = material(name, { lightMap: M.lm, lmK: j.lmMax * Math.PI * LOOK[id][0], water: !!j.water && !j.water.decor, wet: !!j.wet, env: j.night ? .9 : .6, glow: j.night ? 3.4 : 2.4 }); n.castShadow = !gl && !name.startsWith('glass'); n.receiveShadow = !gl; n.matrixAutoUpdate = false; n.updateMatrix() }); g.add(M.scene)
    if (j.water) g.add(v.water = this.makeWater(j)); if (j.grass) g.add(v.grass = this.makeGrass(j)); for (const s of j.shafts) g.add(this.makeShaft(s, j)); v.tramps = j.tramps.map(t => { const o = item('g_tramp'); o.position.set(...t.p); g.add(o); return { o, t: 9 } })
    if (id === 'pier') v.wheels = [-1, 1].map(s => this.makeWheel(g, s))
  }
  makeWheel(g, s) { // the twelve cars are one draw call per material
    const o = item('g_wheel'), turn = o.getObjectByName('turn'), cars = [], M = new THREE.Matrix4(), inst = []; for (let i = 0; i < 12; i++) cars.push(turn.getObjectByName('car' + i)); const pos = cars.map(c => c.position.clone())
    cars[0].traverse(n => { if (!n.isMesh) return; const paint = n.material.name.startsWith('candy'), m = new THREE.InstancedMesh(n.geometry, paint ? material('candy#ffffff', { ao: true }) : n.material, 12); if (paint) for (let i = 0; i < 12; i++) m.setColorAt(i, col(['#e23c4a', '#2fa6a0', '#f4c02c', '#7b52e0'][i % 4])); m.frustumCulled = false; inst.push(m) })
    for (const c of cars) c.removeFromParent(); o.add(...inst); o.traverse(n => { n.castShadow = false }); o.position.set(s * -5, 7.4, s * 24.5); g.add(o)
    return a => { turn.rotation.z = a * s; for (let i = 0; i < 12; i++) { const p = pos[i], c = Math.cos(a * s), k = Math.sin(a * s); M.makeTranslation(p.x * c - p.y * k, p.x * k + p.y * c, p.z); for (const m of inst) m.setMatrixAt(i, M) } for (const m of inst) m.instanceMatrix.needsUpdate = true }
  }
  makeWater(j) {
    const W = j.water, r = W.rect, geo = W.round ? new THREE.CircleGeometry(W.round, 48) : new THREE.PlaneGeometry(r[1] - r[0], r[3] - r[2]); geo.rotateX(-Math.PI / 2)
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...U, c: { value: col(W.c) }, env: { value: null }, rip: { value: this.rip }, skyc: { value: col(j.sky[1]).multiplyScalar(j.skyI) }, sz: { value: new THREE.Vector4(r[1], r[3], W.round || 0, 0) } },
      vertexShader: 'varying vec3 vWP;void main(){vec4 w=modelMatrix*vec4(position,1.);vWP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
      fragmentShader: `varying vec3 vWP;uniform vec3 c,skyc;uniform sampler2D uRip,uRefl;uniform mat4 uReflM;uniform float uReflK;uniform vec4 rip[6];uniform vec4 sz;${FOG_GLSL}
      void main(){vec2 p=vWP.xz;vec2 n=(texture2D(uRip,p*.16+vec2(uT*.025,uT*.018)).xy+texture2D(uRip,p*.31-vec2(uT*.03,uT*.012)).xy-1.);
        for(int i=0;i<6;i++){float a=uT-rip[i].z;if(a<2.6&&a>0.){vec2 d=p-rip[i].xy;float l=length(d)+.001;float w=l-a*2.6;n+=d/l*sin(w*9.)*exp(-w*w*4.)*(1.-a/2.6)*rip[i].w;}}
        vec3 N=normalize(vec3(n.x*.42,1.,n.y*.42));vec3 V=normalize(cameraPosition-vWP);float fr=.03+.97*pow(1.-max(0.,dot(N,V)),5.);
        vec3 R=reflect(-V,N);vec3 rc=mix(skyc,skyc*1.1,R.y);if(uReflK>0.){vec4 q=uReflM*vec4(vWP,1.);rc=texture2D(uRefl,q.xy/q.w*.5+.5+N.xz*.045).rgb;}
        float sp=pow(max(dot(R,uSunD),0.),420.)*14.;float e=sz.z>0.?sz.z-length(p):min(sz.x-abs(p.x),sz.y-abs(p.y));float fo=smoothstep(.22,0.,e+n.x*.10)*.55;
        vec3 body=c*(uSunC*.18+skyc*.28);float al=mix(.52,.96,fr);vec3 k=mix(body,rc,clamp(fr*1.25,0.,1.))+uSunC*sp;k=mix(k,vec3(.9)*(uSunC*.3+skyc*.4),fo);gl_FragColor=vec4(applyFog(k,vWP),max(al,fo));}` })
    const o = new THREE.Mesh(geo, m); o.position.y = W.y; o.renderOrder = 3; return o
  }
  ripple(x, z, a = .6) { this.rip[this.ripN++ % 6].set(x, z, U.uT.value, a) }
  makeShaft(s, j) {
    const g = new THREE.CylinderGeometry(s.w * .5, s.w * .62, s.l, 28, 1, true); g.translate(0, -s.l / 2, 0); const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { ...U, L: { value: s.l } }, vertexShader: 'varying vec3 vWP,N;varying float h;void main(){h=-position.y;vec4 w=modelMatrix*vec4(position,1.);vWP=w.xyz;N=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*w;}', fragmentShader: `varying vec3 vWP,N;varying float h;uniform float uT,L;uniform vec3 uSunC;uniform sampler2D uNoise;void main(){vec3 V=normalize(cameraPosition-vWP);float a=pow(abs(dot(N,V)),2.5);float n=texture2D(uNoise,vWP.xz*.12+vec2(uT*.01,vWP.y*.03)).r*texture2D(uNoise,vWP.zy*.07-uT*.013).g*3.;a*=n*smoothstep(0.,.15,h/L)*smoothstep(1.,.35,h/L)*smoothstep(.5,3.,distance(cameraPosition,vWP));gl_FragColor=vec4(uSunC*a*.085,1.);}` })
    const o = new THREE.Mesh(g, m); o.position.set(...s.p); o.quaternion.setFromUnitVectors(new V3(0, 1, 0), new V3(...j.sun.dir).normalize()); o.renderOrder = 8; o.layers.set(1); return o
  }
  makeGrass(j) {
    const b = [], cN = [], idx = [], nm = []; for (let i = 0; i < 5; i++) { const a = i * 1.257 + .4, x = Math.cos(a) * .055, z = Math.sin(a) * .055, w = .013, h = .13 + (i % 3) * .05, l = .05, px = -Math.sin(a) * w, pz = Math.cos(a) * w, n = b.length / 3; b.push(x - px, 0, z - pz, x + px, 0, z + pz, x + Math.cos(a) * l * .4 - px * .7, h * .6, z + Math.sin(a) * l * .4 - pz * .7, x + Math.cos(a) * l * .4 + px * .7, h * .6, z + Math.sin(a) * l * .4 + pz * .7, x + Math.cos(a) * l, h, z + Math.sin(a) * l); for (const k of [.42, .42, .9, .9, 1.35]) cN.push(k * .92, k, k * .7); for (let q = 0; q < 5; q++) nm.push(0, 1, 0); idx.push(n, n + 1, n + 2, n + 1, n + 3, n + 2, n + 2, n + 3, n + 4) }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(b, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nm, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(cN, 3)); g.setIndex(idx)
    const m = patch(new THREE.MeshStandardMaterial({ color: '#7f9e3c', roughness: .75, vertexColors: true, side: THREE.DoubleSide, envMapIntensity: .55 }), { sway: 'position.y*.35', wrap: '.5', key: 'grass', rep: [['#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal=normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz);']] })
    const N = 15000, o = new THREE.InstancedMesh(g, m, N), M = new THREE.Matrix4(), q = new Q(), c = new THREE.Color(); const seg = [[-20, 0, -5, 0, 3], [-14, 0, -14, -12, 2.4], [-14, -12, 2, -12, 2.4]], path = (x, z) => { if (Math.hypot(x, z) < 5.35) return true; for (const f of [1, -1]) { const X = x * f, Y = -z * f; for (const [ax, ay, bx, by, w] of seg) { const dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, ((X - ax) * dx + (Y - ay) * dy) / (dx * dx + dy * dy))); if (Math.max(Math.abs(X - ax - dx * t), Math.abs(Y - ay - dy * t)) < w / 2 + .1) return true } } return false }
    let n = 0, s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, near = j.colliders.filter(k => k.p[1] > -.2)
    for (let i = 0; i < N * 3 && n < N; i++) { const x = (rnd() * 2 - 1) * 24, z = (rnd() * 2 - 1) * 17, d = Math.sin(x * .7 + 2) * Math.cos(z * .9) + Math.sin(x * .23 - z * .31); if (rnd() > .55 + d * .3 || path(x, z) || near.some(k => inBox(k, x, .12, z, .05))) continue; const h = .7 + rnd() * .75 + d * .12; M.compose(new V3(x, 0, z), q.setFromAxisAngle(new V3(0, 1, 0), rnd() * 6.28), new V3(.9 + rnd() * .5, h, .9 + rnd() * .5)); o.setMatrixAt(n, M); o.setColorAt(n, c.setHSL(.2 + rnd() * .05, .55 + rnd() * .2, .42 + rnd() * .16)); n++ }
    o.count = n; o.userData.max = n; o.receiveShadow = true; o.frustumCulled = false; o.layers.set(1); return o
  }
  bakeEnv(M, id = this.mapId) { // reflections and image-based light come from a photo of the actual map
    const rt = new THREE.WebGLCubeRenderTarget(128, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), cc = new THREE.CubeCamera(.1, 200, rt), c = M.json; cc.position.set(0, 3.4, id === 'office' ? 2.6 : c.water?.decor ? 6 : c.night ? 7 : 0); this.scene.environment = null; this.sky.material.uniforms.dk.value = .05; this.dyn.visible = false; this.vfx.mesh.visible = false; cc.update(this.r, this.scene); const p = new THREE.PMREMGenerator(this.r); M.env = p.fromCubemap(rt.texture).texture; p.dispose(); rt.dispose(); this.sky.material.uniforms.dk.value = 1; this.dyn.visible = true; this.vfx.mesh.visible = true
  }

  // ---------------------------------------------------------------- moving stuff
  clearDyn() { this.dyn.clear(); this.propO = new Map(); this.projO = new Map(); this.peelO = new Map(); this.foodO = []; this.flagO = []; this.ropes = new Map() }
  centred(o) { const b = new THREE.Box3().setFromObject(o), c = b.getCenter(new V3()), g = new THREE.Group(); o.position.sub(c); g.add(o); return g }
  setWorld(w) {
    this.clearDyn(); this.w = w; w.pickups.forEach((p, i) => { const o = item('g_hotdog'), s = new THREE.Mesh(BLOB.g, BLOB.m); o.position.set(p.p.x, p.p.y, p.p.z); o.scale.setScalar(1.15); this.dyn.add(o, s); this.foodO.push({ o, s }) })
    if (w.flags) w.flags.forEach((f, i) => { const m = patch(new THREE.MeshStandardMaterial({ color: col(TEAMS[i].c), map: tex('fabric_a', true), normalMap: tex('fabric_n'), roughness: .8, side: THREE.DoubleSide, vertexColors: true }), { key: 'flag', sway: '0.02' }), o = teamItem('g_flag', m), base = new THREE.Mesh(new THREE.RingGeometry(1.15, 1.45, 48), new THREE.MeshBasicMaterial({ color: col(TEAMS[i].c).multiplyScalar(1.5), transparent: true, opacity: .75, polygonOffset: true, polygonOffsetFactor: -3, depthWrite: false })); base.rotation.x = -Math.PI / 2; base.position.set(f.home.x, f.home.y + .03, f.home.z); this.dyn.add(o, base); this.flagO.push({ o, base }) })
  }
  proj(q) {
    let o; if (q.type === 'gum') { o = new THREE.Mesh(this.gG ||= new THREE.SphereGeometry(.075, 12, 9), (this.gM ||= ['#e8202a', '#f6c916', '#2f8fe0', '#3bb54a', '#ff5fa8', '#ffffff'].map(c => material('candy' + c)))[(R() * 6) | 0]); o.castShadow = true }
    else if (q.type === 'bubble') o = new THREE.Mesh(this.bG ||= new THREE.SphereGeometry(.2, 20, 14), this.bM ||= new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: U, vertexShader: 'varying vec3 N,vWP;uniform float uT;void main(){vec3 p=position*(1.+.09*sin(position.x*14.+uT*9.)+.07*sin(position.y*17.-uT*11.));N=normalize(mat3(modelMatrix)*normal);vec4 w=modelMatrix*vec4(p,1.);vWP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}', fragmentShader: `varying vec3 N,vWP;uniform float uT;uniform vec3 uSunD,uSunC;void main(){vec3 V=normalize(cameraPosition-vWP);float d=dot(normalize(N),V);float f=pow(1.-max(d,0.),2.2);vec3 ir=.5+.5*cos(6.28*(f*1.6+vWP.y*.6+uT*.2+vec3(0.,.33,.67)));float s=pow(max(dot(reflect(-V,N),uSunD),0.),60.);gl_FragColor=vec4(ir*(.7+uSunC*.25)*1.2+s*4.,f*.85+.07+s);}` }))
    else if (q.type === 'potato') { o = weapon('potato'); o.scale.setScalar(1.1) } else if (q.type === 'bee' || q.type === 'bowl') { o = item(q.type === 'bee' ? 'g_bee' : 'g_bowl'); if (q.type === 'bowl') { const b = o; o = new THREE.Group(); b.position.y = .2; o.add(b) } } else { o = item(q.type === 'duck' ? 'g_minduck' : 'g_fish'); o.scale.setScalar(q.type === 'duck' ? 1.5 : 1.15) }
    this.dyn.add(o); const e = { o, tr: 0, s: 0 }; this.projO.set(q.k, e); return e
  }
  sync(dt, w, me, avatars) {
    const k = 1 - Math.exp(-dt * 45), t = w.t
    for (const [id, p] of w.props) { let o = this.propO.get(id); const c = p.body.translation(), r = p.body.rotation(); if (!o) { o = this.centred(item(p.t)); o.position.copy(c); this.dyn.add(o); this.propO.set(id, o); if (p.extra) o.scale.setScalar(.01) } if (o.scale.x < 1) o.scale.setScalar(Math.min(1, o.scale.x + dt * 6)); if (o.position.distanceToSquared(c) > 9) o.position.copy(c); else o.position.lerp(c, k); o.quaternion.slerp(r, k) }
    for (const [id, o] of this.propO) if (!w.props.has(id)) { o.removeFromParent(); this.propO.delete(id) }
    for (const [id, q] of w.proj) {
      let e = this.projO.get(id); if (!e) { e = this.proj(q); e.o.position.copy(q.p) } const o = e.o; if (o.position.distanceToSquared(q.p) > 25) o.position.copy(q.p); else o.position.lerp(q.p, 1 - Math.exp(-dt * 70)); e.tr -= dt; const sp = Math.hypot(q.v.x, q.v.y, q.v.z)
      if (q.type === 'bass' || q.type === 'duck') { if (sp > 1) o.lookAt(o.position.x + q.v.x, o.position.y + q.v.y, o.position.z + q.v.z), o.rotateY(Math.PI), o.rotateZ(Math.sin(t * 22) * .5); if (e.tr <= 0) { e.tr = .035; this.vfx.add({ ...xyz(o.position), s: .1, s1: .34, f: F.puff, a: .4, life: .45, r: R() * 6, cr: .8, cg: .85, cb: .9 }) } }
      else if (q.type === 'potato') { o.rotation.x += dt * (q.stick ? 0 : 9); const left = q.stick ? Math.max(0, q.fuse - t) : 9, bl = Math.sin(t * (q.stick ? 14 + (1.4 - left) * 26 : 8)); o.scale.setScalar(1.1 + (q.stick ? .35 * Math.max(0, bl) : 0)); if (e.tr <= 0) { e.tr = .04; this.vfx.add({ ...xyz(o.position), s: .08, s1: .3, f: F.smoke, a: .5, life: .6, vy: .9, cr: .5, cg: .5, cb: .5 }); this.vfx.add({ ...xyz(o.position), vx: (R() - .5) * 2, vy: 1.6, vz: (R() - .5) * 2, s: .02, f: F.dot, add: 1, life: .3, g: 6, st: .03, cr: 7, cg: 3.5, cb: 1 }) } }
      else if (q.type === 'bee') { e.ph ??= R() * 9; o.lookAt(o.position.x + q.v.x, o.position.y + q.v.y, o.position.z + q.v.z); o.rotateY(Math.PI + Math.sin(t * 13 + e.ph) * .35); o.rotateZ(Math.sin(t * 17 + e.ph) * .4); e.w ??= [o.getObjectByName('wingR'), o.getObjectByName('wingL')]; const f = Math.sin(t * 160 + e.ph) * .9; if (e.w[0]) { e.w[0].rotation.z = f; e.w[1].rotation.z = -f } const u = Math.sin(t * 21 + e.ph) * .012; o.position.y += u }
      else if (q.type === 'bowl') { const h = Math.hypot(q.v.x, q.v.z), b = o.children[0]; if (h > .5) { q1.setFromAxisAngle(ax.set(q.v.z / h, 0, -q.v.x / h), h * dt / .2); b.quaternion.premultiply(q1) } if (e.tr <= 0 && h > 6) { e.tr = .05; this.vfx.add({ ...xyz(o.position), y: o.position.y + .1, s: .1, s1: .42, f: F.puff, a: .35, life: .4, r: R() * 6, cr: .85, cg: .8, cb: .72 }) } }
      else if (q.type === 'gum') { if (e.tr <= 0 && sp > 12) { e.tr = .03; this.vfx.add({ ...xyz(o.position), s: .035, s1: .005, f: F.dot, a: .5, life: .14, cr: 1, cg: .7, cb: .8 }) } }
    }
    for (const [id, e] of this.projO) if (!w.proj.has(id)) { e.o.removeFromParent(); this.projO.delete(id) }
    for (const [id, q] of w.peels) if (!this.peelO.has(id)) { const o = item('g_peel'); o.position.set(q.p.x, q.p.y + .01, q.p.z); o.rotation.y = R() * 6; o.scale.setScalar(1.35); this.dyn.add(o); this.peelO.set(id, o) } for (const [id, o] of this.peelO) if (!w.peels.has(id)) { o.removeFromParent(); this.peelO.delete(id) }
    w.pickups.forEach((p, i) => { const { o, s } = this.foodO[i]; o.visible = s.visible = p.up; o.rotation.y = t * 1.6; o.rotation.z = .35; o.position.y = p.p.y + .12 + Math.sin(t * 2.4 + i) * .07; s.position.set(p.p.x, p.p.y - .45, p.p.z); s.scale.setScalar(.8) })
    this.view.tramps.forEach((T, i) => { const q = w.tramps[i]; if (q.hit) { T.t = 0; q.hit = 0 } T.t += dt; const s = T.t < 1 ? Math.sin(T.t * 26) * Math.exp(-T.t * 6) * .6 : 0; T.o.scale.set(1 - s * .12, 1 + s, 1 - s * .12) })
    if (w.flags) w.flags.forEach((f, i) => { const { o, base } = this.flagO[i], c = f.by != null ? w.players.get(f.by) : null; base.material.opacity = f.away ? .25 + .2 * Math.sin(t * 6) : .75; if (c) { o.visible = c !== me || avatars.third; o.position.set(c.pos.x + Math.sin(c.yaw) * .28, c.pos.y + .45, c.pos.z + Math.cos(c.yaw) * .28); o.rotation.set(-.18 * Math.cos(c.yaw), c.yaw + 1.57, .18 * Math.sin(c.yaw)) } else { o.visible = true; o.position.set(f.p.x, f.p.y, f.p.z); o.rotation.set(0, t * .5 + i, 0) } })
    if (this.view.wheels) for (const f of this.view.wheels) f(U.uT.value * .11)
    // nearest coloured map lights for things that carry no lightmap
    if (this.map.lights.length && (this.lt = (this.lt || 0) - dt) <= 0) { this.lt = .1; const c = this.cam.position, f = this.cam.getWorldDirection(new V3()); const L = this.map.lights.map(l => ({ l, d: Math.hypot(l.p[0] - c.x - f.x * 4, l.p[2] - c.z - f.z * 4) })).sort((a, b) => a.d - b.d).slice(0, 4); L.forEach(({ l }, i) => { U.uPlP.value[i].set(...l.p, l.r * 1.25); const k = col(l.c); U.uPlC.value[i].set(k.r, k.g, k.b).multiplyScalar(l.i * .22) }) }
  }
  rope(id, a, b, up = false) { let o = this.ropes.get(id); if (!o) { o = new THREE.Mesh(new THREE.CylinderGeometry(.018, .018, 1, 6), material('rubber#3a2418')); o.tip = item('g_plunger'); this.dyn.add(o, o.tip); this.ropes.set(id, o) } const d = new V3().subVectors(b, a); o.position.copy(a).addScaledVector(d, .5); o.scale.y = d.length(); o.quaternion.setFromUnitVectors(new V3(0, 1, 0), d.normalize()); o.tip.position.copy(b).addScaledVector(d, -.35); o.tip.quaternion.copy(o.quaternion); o.tip.scale.setScalar(.8); o.t = .12 }
  ropesTick(dt) { for (const [id, o] of this.ropes) if ((o.t -= dt) < 0) { o.removeFromParent(); o.tip.removeFromParent(); this.ropes.delete(id) } }

  // ---------------------------------------------------------------- draw
  reflect() {
    if (this.mirror == null || !this.rrt || (this.map.water.sea && this.q.refl < .5) || this.cam.position.y < this.mirror + .02) { U.uReflK.value = 0; return } if (this.view.water && !this.map.wet) { const w = this.map.water.rect, c = this.cam.position; if (Math.hypot(Math.max(0, Math.abs(c.x) - w[1]), Math.max(0, Math.abs(c.z) - w[3])) > 24) { U.uReflK.value = 0; return } }
    const c = this.cam, m = this.mcam, y = this.mirror; c.updateMatrixWorld(); m.matrixAutoUpdate = false; const F2 = new THREE.Matrix4().set(1, 0, 0, 0, 0, -1, 0, 2 * y, 0, 0, 1, 0, 0, 0, 0, 1), P = new THREE.Matrix4().makeScale(1, -1, 1); m.matrix.multiplyMatrices(F2, c.matrixWorld).multiply(P); m.matrix.decompose(m.position, m.quaternion, m.scale); m.updateMatrixWorld(true); m.matrixWorld.copy(m.matrix); m.matrixWorldInverse.copy(m.matrixWorld).invert(); m.projectionMatrix.copy(c.projectionMatrix)
    const pl = new THREE.Plane(new V3(0, 1, 0), -(y - .02)).applyMatrix4(m.matrixWorldInverse), cp = new THREE.Vector4(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant), e = m.projectionMatrix.elements, q = new THREE.Vector4((Math.sign(cp.x) + e[8]) / e[0], (Math.sign(cp.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); cp.multiplyScalar(2 / cp.dot(q)); e[2] = cp.x; e[6] = cp.y; e[10] = cp.z + 1; e[14] = cp.w; m.projectionMatrixInverse.copy(m.projectionMatrix).invert(); m.layers.set(0)
    U.uReflK.value = 0; U.uRefl.value = null; const wv = this.view.water; if (wv) wv.visible = false; this.vfx.mesh.visible = this.vfx.dm.visible = false; const su = this.r.shadowMap.autoUpdate; this.r.setRenderTarget(this.rrt); this.r.clear(); this.r.render(this.scene, m); this.r.shadowMap.autoUpdate = false; this.shadowSkip = su; if (wv) wv.visible = true; this.vfx.mesh.visible = this.vfx.dm.visible = true
    U.uReflM.value.multiplyMatrices(m.projectionMatrix, m.matrixWorldInverse); U.uRefl.value = this.rrt.texture; U.uReflK.value = 1
  }
  render(dt, vm) {
    const r = this.r; r.info.reset(); U.uT.value += dt; this.cam.layers.enable(1); this.cam.updateProjectionMatrix(); this.reflect(); r.setRenderTarget(this.post.rt); r.autoClear = true; r.render(this.scene, this.cam); r.shadowMap.autoUpdate = true
    if (vm) { this.vs.position.copy(this.cam.position); this.vs.quaternion.copy(this.cam.quaternion); this.vcam.position.copy(this.cam.position); this.vcam.quaternion.copy(this.cam.quaternion); this.vs.updateMatrixWorld(true); this.vcam.updateMatrixWorld(true); this.vsun.position.copy(U.uSunD.value).applyQuaternion(this.cam.quaternion.clone().invert()).multiplyScalar(5); this.vsun.intensity = this.sun.intensity * this.shadeK; r.autoClear = false; r.clearDepth(); r.render(this.vs, this.vcam); r.autoClear = true }
    this.post.fin.uniforms.time.value = U.uT.value; this.post.finish()
  }
}
const q1 = new Q(), ax = new V3()
const xyz = p => ({ x: p.x, y: p.y, z: p.z })
