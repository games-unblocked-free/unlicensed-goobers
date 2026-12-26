import * as THREE from 'three'
const VS = 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}'
const mk = (fs, u) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: 'varying vec2 v;' + fs, uniforms: u, depthTest: false, depthWrite: false, toneMapped: false })
/** HDR scene -> bloom pyramid -> ACES filmic, grade, vignette, dither */
export class Post {
  constructor(r) {
    this.r = r; this.q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.q.frustumCulled = false; this.s = new THREE.Scene(); this.s.add(this.q); this.c = new THREE.Camera(); this.levels = 5; this.mips = []
    this.bright = mk('uniform sampler2D t;uniform vec2 px;void main(){vec3 c=vec3(0.);for(int i=0;i<4;i++){vec2 o=vec2(i%2==0?-1.:1.,i<2?-1.:1.);vec3 s=min(texture2D(t,v+o*px).rgb,vec3(24.));c+=s/(1.+max(s.r,max(s.g,s.b))*.25);}c*=.25;float l=max(c.r,max(c.g,c.b));gl_FragColor=vec4(c*smoothstep(1.05,2.4,l),1.);}', { t: { value: null }, px: { value: new THREE.Vector2() } })
    this.down = mk('uniform sampler2D t;uniform vec2 px;void main(){vec3 c=texture2D(t,v).rgb*4.;c+=texture2D(t,v+px).rgb+texture2D(t,v-px).rgb+texture2D(t,v+vec2(px.x,-px.y)).rgb+texture2D(t,v+vec2(-px.x,px.y)).rgb;gl_FragColor=vec4(c/8.,1.);}', { t: { value: null }, px: { value: new THREE.Vector2() } })
    this.up = mk('uniform sampler2D t;uniform vec2 px;uniform float k;void main(){vec3 c=texture2D(t,v+vec2(px.x*2.,0.)).rgb+texture2D(t,v-vec2(px.x*2.,0.)).rgb+texture2D(t,v+vec2(0.,px.y*2.)).rgb+texture2D(t,v-vec2(0.,px.y*2.)).rgb+2.*(texture2D(t,v+px).rgb+texture2D(t,v-px).rgb+texture2D(t,v+vec2(px.x,-px.y)).rgb+texture2D(t,v+vec2(-px.x,px.y)).rgb);gl_FragColor=vec4(c/12.*k,1.);}', { t: { value: null }, px: { value: new THREE.Vector2() }, k: { value: 1 } }); this.up.blending = THREE.AdditiveBlending; this.up.transparent = true
    this.fin = mk(`uniform sampler2D t,b;uniform float ex,bl,hurt,low,time,ab,flash,water;uniform vec3 tint;uniform vec2 px;
      vec3 aces(vec3 c){const mat3 A=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777),B=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602);c=A*c;c=(c*(c+.0245786)-.000090537)/(c*(.983729*c+.4329510)+.238081);return clamp(B*c,0.,1.);}
      float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
      void main(){vec2 u=v,d=v-.5;float r2=dot(d,d);u+=water*vec2(sin(v.y*22.+time*3.),cos(v.x*18.+time*2.6))*.0025;float a=ab*(.4+r2*4.);
        vec3 c=a>.0001?vec3(texture2D(t,u+d*a).r,texture2D(t,u).g,texture2D(t,u-d*a).b):texture2D(t,u).rgb;
        c+=texture2D(b,u).rgb*bl;c*=ex;c=aces(c*tint*.92);
        float l=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(l),c,1.10-low*.75);c=mix(c,c*c*(3.-2.*c),.18);                       // a touch of saturation and contrast
        c*=1.-r2*.62;float e=smoothstep(.12,.62,r2*1.35);c=mix(c,vec3(.55,.02,.02),e*(hurt+low*(.35+.15*sin(time*5.))));c=mix(c,vec3(1.),flash);
        c=mix(12.92*c,1.055*pow(max(c,vec3(1e-5)),vec3(1./2.4))-.055,step(.0031308,c));c+=(h(v+fract(time))-.5)/200.;gl_FragColor=vec4(c,1.);}`,
      { t: { value: null }, b: { value: null }, ex: { value: 1 }, bl: { value: .75 }, hurt: { value: 0 }, low: { value: 0 }, time: { value: 0 }, ab: { value: 0 }, flash: { value: 0 }, water: { value: 0 }, tint: { value: new THREE.Vector3(1, 1, 1) }, px: { value: new THREE.Vector2() } })
  }
  size(w, h, samples, bloom) {
    this.rt?.dispose(); this.mips.forEach(m => m.dispose()); this.mips = []; const o = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false }
    this.rt = new THREE.WebGLRenderTarget(w, h, { ...o, samples, depthBuffer: true }); this.bloom = bloom; let a = w, b = h; if (bloom) for (let i = 0; i < this.levels; i++) { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); this.mips.push(new THREE.WebGLRenderTarget(a, b, { ...o, depthBuffer: false })) }
  }
  pass(m, to) { this.q.material = m; this.r.setRenderTarget(to); this.r.render(this.s, this.c) }
  finish(out = null) {
    const { bright, down, up, fin, mips } = this, L = mips.length
    if (L) {
      bright.uniforms.t.value = this.rt.texture; bright.uniforms.px.value.set(1 / this.rt.width, 1 / this.rt.height); this.pass(bright, mips[0])
      for (let i = 1; i < L; i++) { down.uniforms.t.value = mips[i - 1].texture; down.uniforms.px.value.set(1 / mips[i - 1].width, 1 / mips[i - 1].height); this.pass(down, mips[i]) }
      const ac = this.r.autoClear; this.r.autoClear = false; for (let i = L - 1; i > 0; i--) { up.uniforms.t.value = mips[i].texture; up.uniforms.px.value.set(1 / mips[i].width, 1 / mips[i].height); up.uniforms.k.value = .85; this.pass(up, mips[i - 1]) } this.r.autoClear = ac
    }
    fin.uniforms.t.value = this.rt.texture; fin.uniforms.b.value = L ? mips[0].texture : null; fin.uniforms.bl.value = L ? .55 : 0; this.pass(fin, out)
  }
}
