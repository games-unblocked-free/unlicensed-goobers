import * as THREE from 'three'
const B = import.meta.env.BASE_URL, C = THREE.ShaderChunk
export const loader = new THREE.TextureLoader()
export const U = { // shared by every material: one write per frame updates the lot
  uT: { value: 0 }, uSunD: { value: new THREE.Vector3(0, 1, 0) }, uSunC: { value: new THREE.Color(1, 1, 1) }, uFogC: { value: new THREE.Color(.5, .5, .5) }, uFog: { value: new THREE.Vector4(.01, .1, 0, .5) },
  uNoise: { value: null }, uCaus: { value: null }, uRip: { value: null }, uWat: { value: new THREE.Vector4(-99, 0, 0, 0) }, uRefl: { value: null }, uReflM: { value: new THREE.Matrix4() }, uReflK: { value: 0 }, uAmb: { value: new THREE.Vector4(0, 0, 0, 1) },
  uFlP: { value: [0, 1, 2, 3].map(() => new THREE.Vector4(0, -99, 0, 1)) }, uFlC: { value: [0, 1, 2, 3].map(() => new THREE.Vector3()) },
  uPlP: { value: [0, 1, 2, 3].map(() => new THREE.Vector4(0, -99, 0, 1)) }, uPlC: { value: [0, 1, 2, 3].map(() => new THREE.Vector3()) },
}
const texs = new Map(), pend = []
export function tex(name, srgb, clamp) {
  if (texs.has(name)) return texs.get(name)
  const t = loader.load(B + 'tex/' + name + '.webp', () => done()); let done; pend.push(new Promise(r => { done = r; setTimeout(r, 15000) }))
  if (!clamp) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 6; t.flipY = false; if (srgb) t.colorSpace = THREE.SRGBColorSpace; texs.set(name, t); return t
}
export const texturesReady = () => Promise.all(pend.splice(0))
export function initShared() { U.uNoise.value = tex('noise'); U.uCaus.value = tex('caustics'); U.uRip.value = tex('ripple_n') }

export const FOG_GLSL = `
uniform float uT;uniform vec3 uSunD,uSunC,uFogC;uniform vec4 uFog;uniform sampler2D uNoise;
vec3 applyFog(vec3 c,vec3 wp){
  vec3 rd=wp-cameraPosition;float L=length(rd);rd/=max(L,1e-4);
  float h=uFog.y,f=uFog.x*exp(-h*(cameraPosition.y-uFog.z));
  float od=f*(abs(rd.y)>1e-3?(1.-exp(-h*rd.y*L))/(h*rd.y):L);                       // exponential height fog, integrated along the ray
  float n=texture2D(uNoise,wp.xz*.035+vec2(uT*.012,uT*.007)).r+texture2D(uNoise,wp.zy*.05-uT*.01).g-1.;
  float a=1.-exp(-max(0.,od)*(1.+n*.9));
  float s=max(dot(rd,uSunD),0.);vec3 fc=uFogC+uSunC*uFog.w*(pow(s,8.)*.5+pow(s,2.)*.10);
  return mix(c,fc,clamp(a,0.,.92));
}`
const VARY = `varying vec3 vWP;varying vec3 vBP;\n`
const LM = C.lights_fragment_maps.replace('lightMapTexel.rgb * lightMapIntensity', 'mix( vec3( dot( lightMapTexel.rgb * lightMapTexel.rgb, vec3( .3, .59, .11 ) ) ), lightMapTexel.rgb * lightMapTexel.rgb, uAmb.w ) * lightMapIntensity + uAmb.rgb').replace('irradiance += getIBLIrradiance( geometryNormal );', '')
/** opt: lm, water(receives caustics), wet(planar reflection in puddles), skin, wrap, tri */
export function patch(m, o = {}) {
  m.fog = false
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U, o.u || {})
    s.vertexShader = VARY + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvBP=position;' + (o.sway ? `{vec4 q=vec4(position,1.);
      #ifdef USE_INSTANCING
      q=instanceMatrix*q;
      #endif
      float w=${o.sway};transformed.x+=sin(uT*1.7+q.x*.6+q.z*.8)*w;transformed.z+=cos(uT*1.3+q.x*.7)*w;}` : '')).replace('#include <fog_vertex>', `vec4 wp_=vec4(transformed,1.);
      #ifdef USE_INSTANCING
      wp_=instanceMatrix*wp_;
      #endif
      vWP=(modelMatrix*wp_).xyz;`)
    if (o.sway) s.vertexShader = 'uniform float uT;\n' + s.vertexShader
    let f = s.fragmentShader
    f = f.replace('void main() {', `${VARY}${FOG_GLSL}
      uniform vec4 uFlP[4];uniform vec3 uFlC[4];uniform vec4 uPlP[4];uniform vec3 uPlC[4];uniform vec4 uWat;uniform sampler2D uCaus,uRefl,uRip;uniform mat4 uReflM;uniform float uReflK;uniform vec4 uAmb;
      ${o.pars || ''}
      vec3 ptl(vec4 p,vec3 c,vec3 N){vec3 d=p.xyz-vWP;float l=length(d);float a=max(0.,1.-l/p.w);return c*a*a*(max(0.,dot(N,d/l))*.85+.15);}
      void main() {`)
    if (o.lm) f = f.replace('#include <lights_fragment_maps>', LM)
    if (o.wrap) f = f.replace('#include <lights_physical_pars_fragment>', C.lights_physical_pars_fragment.replace('vec3 irradiance = dotNL * directLight.color;', `float wr=${o.wrap};float rawNL=dot(geometryNormal,directLight.direction);vec3 irradiance=mix(vec3(saturate(rawNL)),pow(vec3(saturate((rawNL+wr)/(1.+wr))),vec3(1.,1.5,1.8)),.8)*directLight.color;`).replace('irradiance * specularBRDF', 'dotNL * directLight.color * specularBRDF'))
    for (const [a, b] of o.rep || []) f = f.replace(a, b)
    if (o.wet) f = f.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal=normalize(mix(normal,nonPerturbedNormal,1.-smoothstep(.12,.5,roughnessFactor)));')
    if (!o.noaa) f = f.replace('#include <lights_physical_fragment>', '{vec3 dN=fwidth(normal);roughnessFactor=min(1.,sqrt(roughnessFactor*roughnessFactor+min(.5,dot(dN,dN)*.6)));}\n#include <lights_physical_fragment>')
    f = f.replace('#include <opaque_fragment>', `
      vec3 wN=transformNormalByInverseViewMatrix(normal,viewMatrix);vec3 dyn=vec3(0.);for(int i=0;i<4;i++)dyn+=ptl(uFlP[i],uFlC[i],wN);
      ${o.lm ? '' : 'for(int i=0;i<4;i++)dyn+=ptl(uPlP[i],uPlC[i],wN);'}
      outgoingLight+=dyn*diffuseColor.rgb*(1.-metalness*.6);
      ${o.water ? `if(vWP.y<uWat.x+2.6&&abs(vWP.x)<uWat.y+3.&&abs(vWP.z)<uWat.z+3.){                    // caustics: strong under water, a shimmer above it
        vec2 q=vWP.xz*.22+vWP.y*.11;float ca=min(texture2D(uCaus,q+vec2(uT*.035,uT*.02)).r,texture2D(uCaus,q*1.13+vec2(-uT*.03,uT*.027)+.4).r);
        float under=step(vWP.y,uWat.x);outgoingLight+=diffuseColor.rgb*(uSunC*.55+vec3(.1,.25,.27))*ca*ca*mix(1.4*max(0.,1.-(vWP.y-uWat.x)/2.6),9.,under);outgoingLight=mix(outgoingLight,outgoingLight*vec3(.42,.86,.88),under*clamp((uWat.x-vWP.y)*1.3,0.,1.));}` : ''}
      ${o.wet ? `{float pud=1.-smoothstep(.10,.42,roughnessFactor);if(uReflK>0.&&pud>.01&&wN.y>.7){vec4 rp=uReflM*vec4(vWP,1.);vec3 V=normalize(cameraPosition-vWP);float fr=.05+.95*pow(1.-max(0.,V.y),5.);vec2 rn=(texture2D(uRip,vWP.xz*.2+uT*.02).xy-.5)*.02;outgoingLight+=texture2D(uRefl,rp.xy/rp.w*.5+.5+rn).rgb*pud*clamp(fr*1.6+.10,0.,1.)*uReflK;}}` : ''}
      ${o.out || ''}
      #include <opaque_fragment>`).replace('#include <fog_fragment>', o.nofog ? '' : 'gl_FragColor.rgb=applyFog(gl_FragColor.rgb,vWP);')
    s.fragmentShader = f; o.onShader?.(s)
  }
  m.customProgramCacheKey = () => (o.key || '') + [o.lm, o.water, o.wet, o.wrap, o.sway, o.nofog, o.out?.length].join('|'); return m
}

// ---------------------------------------------------------------- 'tex#rrggbb' -> PBR
const T = { // name: [texture, roughness, metalness, normalScale, extra]
  tile: ['tile', 1, 1, 1], mosaic: ['mosaic', 1, 1, 1], plaster: ['plaster', 1, 1, 1], brick: ['brick', 1, 1, 1], wood: ['wood', 1, 0, .7], concrete: ['concrete', 1, 1, 1], metal: ['metal', 1, 1, .8], grass: ['grass', 2, 0, .7], dirt: ['dirt', 1.2, 0, 1], stone: ['stone', 1, 1, 1], asphalt: ['asphalt', 1, 1, 1], checker: ['checker', 1, 1, 1], hedge: ['hedge', 3, 0, .7], roof: ['roof', 1, 1, 1], fabric: ['fabric', 1, 1, 1], cardboard: ['cardboard', 1, 1, 1],
  paint: ['polymer', 1, 0, .45], polymer: ['polymer', 1, 0, .7], rubber: ['polymer', .62, 0, .25], gunmetal: ['gunmetal', 1, 1, .5], chrome: ['gunmetal', .55, 1.05, .3], plastic: ['polymer', .5, 0, .2], potato: ['hide', 1.6, 0, 1], bread: ['hide', 1.7, 0, 1.2], toast: ['hide', 1.8, 0, 1.4], straw: ['fabric', .9, 0, 1.5], bone: ['hide', .8, 0, .4], banana: ['hide', 1, 0, .5], leaf: ['hide', 1.2, 0, .6], fish: ['hide', .55, 0, 1.2], sausage: ['hide', .55, 0, .6], team: ['fabric', 1, 0, 1], bark: ['wood', 1, 0, 1], hair: ['fabric', .7, 0, 1],
}
const PAINT = {
  melon: 'float ml=sin(atan(vBP.x,vBP.y)*9.+sin(vBP.z*22.)*.5);diffuseColor.rgb*=mix(.35,1.25,smoothstep(-.2,.3,ml));',
  swirl: 'vec3 sp=normalize(vBP);float sw=sin(sp.x*5.+sin(sp.y*4.+sp.z*3.)*2.4)*sin(sp.z*4.+sin(sp.x*5.)*1.7);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.95,.12,.62),smoothstep(.12,.55,sw));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.10,.75,1.),smoothstep(.2,.7,-sw)*.8);',
}
const cache = new Map(), col = h => new THREE.Color('#' + h)
export function material(name, o = {}) {
  const key = name + JSON.stringify(o); if (cache.has(key) && !o.lightMap) return cache.get(key)
  const [t, hex = 'ffffff'] = name.split('#'), c = col(hex); let m
  if (t === 'glow') m = patch2(new THREE.MeshBasicMaterial({ color: c.clone().multiplyScalar(o.glow || 3.2) }))
  else if (t === 'glass' || t === 'glass2') m = patch(new THREE.MeshStandardMaterial({ color: c, roughness: .04, metalness: t === 'glass2' ? .6 : 0, transparent: t === 'glass' && hex !== '1a2430' && hex !== '26324a', opacity: .30, depthWrite: t !== 'glass', envMapIntensity: 2 }))
  else if (T[t]) {
    const [n, r, me, ns] = T[t]; if (n === 'wood') c.lerp(new THREE.Color(1, .93, .82), .55).multiplyScalar(1.35); m = new THREE.MeshStandardMaterial({ color: c, map: tex(n + '_a', true), normalMap: tex(n + '_n'), roughnessMap: tex(n + '_r'), roughness: r, metalness: me })
    if (me) m.metalnessMap = m.roughnessMap; m.normalScale.set(ns * .5, -ns * .5); if (o.ao) m.vertexColors = true
    if (o.lightMap) { m.aoMap = m.roughnessMap; m.aoMapIntensity = .9 }
  } else { const R = { candy: .16, ceramic: .22, eyeblk: .05, eyewht: .12, tooth: .25, dark: .5, egg: .3, ice: .08, melon: .3, swirl: .10, honey: .12 }; m = new THREE.MeshStandardMaterial({ color: c, roughness: R[t] ?? .5, metalness: 0 }); if (o.ao) m.vertexColors = true; if (t === 'ice') { m.transparent = true; m.opacity = .6 } }
  if (t !== 'glow' && !t.startsWith('glass')) {
    if (o.lightMap) { m.lightMap = o.lightMap; m.lightMapIntensity = o.lmK; m.envMapIntensity = (o.env ?? .8) * (['grass', 'hedge', 'dirt', 'leaf', 'plaster', 'paint', 'fabric'].includes(t) ? .35 : 1) }
    const sss = ['leaf', 'banana', 'hedge', 'grass', 'honey'].includes(t)
    patch(m, { lm: !!o.lightMap, water: o.water, wet: o.wet && t === 'asphalt', wrap: sss ? '.45' : undefined, key: PAINT[t] ? t : '', rep: PAINT[t] ? [['#include <color_fragment>', '#include <color_fragment>\n' + PAINT[t]]] : [] })
  }
  m.name = name; if (!o.lightMap) cache.set(key, m); return m
}
export function patch2(m) { m.fog = false; m.onBeforeCompile = s => { Object.assign(s.uniforms, U); s.vertexShader = VARY + s.vertexShader.replace('#include <fog_vertex>', 'vBP=position;vWP=(modelMatrix*vec4(transformed,1.)).xyz;'); s.fragmentShader = s.fragmentShader.replace('void main() {', VARY + FOG_GLSL + 'void main() {').replace('#include <fog_fragment>', 'gl_FragColor.rgb=mix(gl_FragColor.rgb,applyFog(gl_FragColor.rgb,vWP),.6);') }; m.customProgramCacheKey = () => 'glow'; return m }
/** swap the placeholder materials in a loaded GLB for real ones */
export function dress(root, o = {}) { root.traverse(n => { if (!n.isMesh) return; n.material = Array.isArray(n.material) ? n.material.map(q => material(q.name, o)) : material(n.material.name, o); n.castShadow = o.shadow !== false && !n.material.transparent; n.receiveShadow = true }); return root }

// ---------------------------------------------------------------- goober hide: subsurface wrap, fresnel rim, procedural patterns
export const SKIN = {
  swamp: { n: 'Swamp Classic', a: '#4f9434', b: '#d6d98a', c: '#2f6a2a', p: 0, cost: 0 }, peach: { n: 'Peachy', a: '#f0916a', b: '#ffe0bd', c: '#d9603f', p: 0, cost: 0 }, blueberry: { n: 'Blueberry', a: '#3c62c9', b: '#b9d4ff', c: '#22337e', p: 1, cost: 150 }, grape: { n: 'Grape', a: '#7b3fb8', b: '#e6c3ff', c: '#4b1f80', p: 1, cost: 150 },
  mustard: { n: 'Mustard', a: '#e0ab1c', b: '#fff0b0', c: '#a86a10', p: 0, cost: 150 }, bubblegum: { n: 'Bubblegum', a: '#ff6fb5', b: '#ffe0f0', c: '#fff4fa', p: 1, cost: 250 }, tiger: { n: 'Budget Tiger', a: '#f07a1c', b: '#fff0d8', c: '#22130c', p: 2, cost: 350 }, cow: { n: 'Undercover Cow', a: '#f2eee6', b: '#ffc9c9', c: '#1b1614', p: 3, cost: 350 },
  mint: { n: 'Mint Chip', a: '#7fdcb8', b: '#f4fff2', c: '#4a2a1c', p: 1, cost: 250 }, bee: { n: 'Not A Bee', a: '#f5bd18', b: '#fff2c0', c: '#1b1512', p: 2, cost: 350 }, rind: { n: 'Suspicious Melon', a: '#3f9a3a', b: '#ff6f7d', c: '#17502a', p: 7, cost: 400 },
  toxic: { n: 'Do Not Lick', a: '#c5ff1f', b: '#1c1c22', c: '#1c1c22', p: 1, cost: 450 }, lava: { n: 'Lava Lamp', a: '#38140e', b: '#ff7a1f', c: '#ff5a12', p: 4, cost: 700 }, galaxy: { n: 'Space Lint', a: '#141338', b: '#7a5cff', c: '#6fe0ff', p: 5, cost: 900 }, gold: { n: 'Tax Bracket', a: '#e8b030', b: '#fff0b0', c: '#ffd766', p: 6, cost: 1500 },
  static: { n: 'No Signal', a: '#2c2f36', b: '#c9ced6', c: '#e8f2ff', p: 9, cost: 800 }, oil: { n: 'Petrol Station Puddle', a: '#3a2a60', b: '#2b2540', c: '#ffffff', p: 8, cost: 1100 },
}
const PAT = `
uniform vec3 uCa,uCb,uCc,uRim;uniform float uPat,uHurt,uProt,uWetK;uniform sampler2D uHide;
float nz(vec3 p){return texture2D(uNoise,p.xy*.9+p.z*.37).r*.5+texture2D(uNoise,p.zy*.9+p.x*.51).g*.5;}
vec4 tri(vec3 p,vec3 n){vec3 w=pow(abs(n),vec3(4.));w/=w.x+w.y+w.z;return texture2D(uHide,p.yz)*w.x+texture2D(uHide,p.xz)*w.y+texture2D(uHide,p.xy)*w.z;}`
export function skinMaterial(id, fp = false) {
  const S = SKIN[id] || SKIN.swamp, u = { uCa: { value: new THREE.Color(S.a) }, uCb: { value: new THREE.Color(S.b) }, uCc: { value: new THREE.Color(S.c) }, uPat: { value: S.p }, uRim: { value: new THREE.Color(0, 0, 0) }, uHurt: { value: 0 }, uProt: { value: 0 }, uWetK: { value: 0 }, uHide: { value: tex('hide_a') } }
  const m = new THREE.MeshStandardMaterial({ roughness: S.p === 6 ? .25 : S.p === 8 ? .2 : .48, metalness: S.p === 6 ? .85 : S.p === 8 ? .55 : 0, vertexColors: true, envMapIntensity: 1.6 })
  patch(m, {
    u, wrap: '.55', key: fp ? 'skinf' : 'skin', pars: PAT, rep: [['#include <color_fragment>', `
      vec3 mk=${fp ? 'vec3(0.,.22,vColor.b)' : 'vColor.rgb'};vec3 bp=vBP*${fp ? '5.' : '1.'};vec3 bn=normalize(cross(dFdx(vBP),dFdy(vBP)));float hd=tri(bp*2.6,bn).r;
      vec3 k=uCa;float n1=nz(bp*.8),n2=nz(bp*2.2+3.);
      if(uPat>.5&&uPat<1.5)k=mix(k,uCc,smoothstep(.56,.62,nz(bp*1.7)));
      else if(uPat>1.5&&uPat<2.5){float st=sin(bp.y*34.+sin(bp.x*9.)*1.6+n1*7.+abs(bp.x)*8.);k=mix(k,uCc,smoothstep(.45,.62,st));}
      else if(uPat>2.5&&uPat<3.5)k=mix(k,uCc,smoothstep(.50,.525,nz(bp*.62+1.7)));
      else if(uPat>3.5&&uPat<5.5)k=mix(k,k*1.6,n1);
      else if(uPat>6.5&&uPat<7.5)k=mix(k,uCc,smoothstep(-.1,.35,sin(atan(bp.x,bp.z)*9.+n1*7.+sin(bp.y*24.)*.5)));
      else if(uPat>7.5&&uPat<8.5)k=.12+.88*pow(.5+.5*cos(6.283*(bp.y*1.1+n1*1.9+bp.x*.5+uT*.05+vec3(0.,.33,.67))),vec3(1.4));
      else if(uPat>8.5)k=mix(k,uCc,step(.5,fract(sin(dot(floor(bp*46.)+floor(uT*14.),vec3(12.98,78.23,37.7)))*43758.5))*.75)*(.8+.2*sin(bp.y*90.-uT*9.));
      else k=mix(k,uCc,smoothstep(.45,.85,n1)*.55);
      k=mix(k,uCb,mk.r*.92);k*=mix(.78,1.12,hd)*mix(.9,1.06,n2);k*=mix(.42,1.,mk.b);
      k=mix(k,k*vec3(1.25,.72,.66)+vec3(.05,0.,0.),mk.g*.30);                                  // thin bits show some blood
      diffuseColor.rgb=mix(k,vec3(1.,.12,.08),uHurt*.65);`],
    ['#include <roughnessmap_fragment>', 'float roughnessFactor=roughness*mix(1.25,.82,hd);roughnessFactor=mix(roughnessFactor,.12,uWetK);'],
    ['#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      {vec3 dpx=dFdx(-vViewPosition),dpy=dFdy(-vViewPosition);float hx=dFdx(hd),hy=dFdy(hd);vec3 r1=cross(dpy,normal),r2=cross(normal,dpx);float dt=dot(dpx,r1);normal=normalize(abs(dt)*normal-sign(dt)*(hx*r1+hy*r2)*${fp ? '.012' : '.02'});}`]],
    out: `{vec3 V=normalize(cameraPosition-vWP);float fr=pow(1.-saturate(dot(wN,V)),3.);float bl=pow(saturate(dot(V,-uSunD)),3.)*vColor.g;
      outgoingLight+=diffuseColor.rgb*vec3(1.,.45,.3)*uSunC*bl*.35;outgoingLight+=(uFogC*.35+uRim)*fr*mix(.4,1.,vColor.b);
      if(uPat>3.5&&uPat<4.5){float g=smoothstep(.54,.66,nz(vBP*1.3+vec3(0.,-uT*.05,0.)));outgoingLight+=uCc*g*2.4;}
      if(uPat>4.5&&uPat<5.5){float g=pow(nz(vBP*9.),26.)*160000.;outgoingLight+=uCc*min(g,3.)+uCb*smoothstep(.45,.8,nz(vBP*.7+uT*.01))*.35;}
      outgoingLight=mix(outgoingLight,outgoingLight+vec3(.4,.9,1.)*(.25+fr),uProt);}`,
  }); m.userData.u = u; return m
}
let eyeT; export function eyeMaterial() {
  if (!eyeT) { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); g.fillStyle = '#f7f2e6'; g.fillRect(0, 0, 256, 256); g.strokeStyle = 'rgba(200,40,40,.35)'; g.lineWidth = 1.5; for (let i = 0; i < 16; i++) { const a = i * .39; g.beginPath(); g.moveTo(128 + Math.cos(a) * 126, 128 + Math.sin(a) * 126); g.quadraticCurveTo(128 + Math.cos(a + .15) * 105, 128 + Math.sin(a + .1) * 105, 128 + Math.cos(a) * 82, 128 + Math.sin(a) * 82); g.stroke() } let q = g.createRadialGradient(128, 128, 10, 128, 128, 58); q.addColorStop(0, '#3a1d08'); q.addColorStop(.6, '#c46a16'); q.addColorStop(1, '#4a2408'); g.fillStyle = q; g.beginPath(); g.arc(128, 128, 56, 0, 7); g.fill(); g.fillStyle = '#080506'; g.beginPath(); g.arc(128, 128, 32, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(110, 106, 10, 0, 7); g.fill(); eyeT = new THREE.CanvasTexture(c); eyeT.colorSpace = THREE.SRGBColorSpace; eyeT.flipY = false }
  return patch(new THREE.MeshStandardMaterial({ map: eyeT, roughness: .06, envMapIntensity: 1.5 }), { key: 'eye' })
}
