// A* over the prebuilt walk graph, with a binary heap and line-of-walk smoothing.
export class Nav {
  constructor(d) {
    this.n = d.n; this.c = d.c; const N = d.n.length; this.l = d.l; this.g = new Float32Array(N); this.from = new Int32Array(N); this.ft = new Int8Array(N); this.st = new Int32Array(N); this.run = 0; this.heat = new Float32Array(N)
    this.grid = new Map(); d.n.forEach((p, i) => { const k = this.key(p[0], p[2]); this.grid.has(k) ? this.grid.get(k).push(i) : this.grid.set(k, [i]) })
  }
  key(x, z) { return Math.round(x / 1.2) * 1000 + Math.round(z / 1.2) }
  near(p, up = 1.2) {
    let b = -1, bd = 1e9; const X = Math.round(p.x / 1.2), Z = Math.round(p.z / 1.2)
    for (let r = 0; r < 4 && b < 0; r++) for (let i = -r - 1; i <= r + 1; i++) for (let j = -r - 1; j <= r + 1; j++) for (const k of this.grid.get((X + i) * 1000 + Z + j) || []) { const n = this.n[k], dy = p.y - n[1]; if (dy < -up) continue; const d = Math.hypot(n[0] - p.x, n[2] - p.z) + Math.abs(dy) * 1.2; if (d < bd) { bd = d; b = k } }
    return b
  }
  pos(i) { const n = this.n[i]; return { x: n[0], y: n[1], z: n[2] } }
  path(a, b, max = 6000) {
    if (a < 0 || b < 0) return null; if (a === b) return [{ i: b, t: 0 }]
    const { n, l, g, from, ft, st } = this, run = ++this.run, T = n[b], H = [], hv = []
    const h = i => Math.hypot(n[i][0] - T[0], n[i][2] - T[2]) + Math.abs(n[i][1] - T[1]) * .3
    const push = (i, f) => { let k = H.length; H.push(i); hv.push(f); while (k) { const p = (k - 1) >> 1; if (hv[p] <= f) break; H[k] = H[p]; hv[k] = hv[p]; k = p } H[k] = i; hv[k] = f }
    const pop = () => { const r = H[0], i = H.pop(), f = hv.pop(), N = H.length; if (N) { let k = 0; for (; ;) { let c = 2 * k + 1; if (c >= N) break; if (c + 1 < N && hv[c + 1] < hv[c]) c++; if (hv[c] >= f) break; H[k] = H[c]; hv[k] = hv[c]; k = c } H[k] = i; hv[k] = f } return r }
    g[a] = 0; st[a] = run; from[a] = -1; push(a, h(a)); let c = 0
    while (H.length && c++ < max) {
      const i = pop(); if (i === b) { const r = []; let k = b; while (k >= 0) { r.push({ i: k, t: ft[k] }); k = from[k] } r.reverse(); r[0].t = 0; return r }
      const L = l[i], gi = g[i]; for (let q = 0; q < L.length; q += 3) { const j = L[q], ng = gi + L[q + 2] + this.heat[j]; if (st[j] !== run || ng < g[j] - 1e-4) { st[j] = run; g[j] = ng; from[j] = i; ft[j] = L[q + 1]; push(j, ng + h(j)) } }
    }
    return null
  }
  walkable(a, b) { // can we walk the straight line between two nodes?
    let i = a; const B = this.n[b]; for (let s = 0; s < 40; s++) { if (i === b) return true; const A = this.n[i], dx = B[0] - A[0], dz = B[2] - A[2], d = Math.hypot(dx, dz); let best = -1, bs = .72; const L = this.l[i]; for (let q = 0; q < L.length; q += 3) { if (L[q + 1]) continue; const n = this.n[L[q]], c = ((n[0] - A[0]) * dx + (n[2] - A[2]) * dz) / (Math.hypot(n[0] - A[0], n[2] - A[2]) * d); if (c > bs) { bs = c; best = L[q] } } if (best < 0) return false; i = best } return false
  }
  random(r = Math.random) { return (r() * this.n.length) | 0 }
}
