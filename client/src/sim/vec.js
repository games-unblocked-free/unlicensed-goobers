export const v3 = (x = 0, y = 0, z = 0) => ({ x, y, z })
export const add = (a, b, s = 1) => ({ x: a.x + b.x * s, y: a.y + b.y * s, z: a.z + b.z * s })
export const sub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z })
export const mul = (a, s) => ({ x: a.x * s, y: a.y * s, z: a.z * s })
export const dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z
export const cross = (a, b) => ({ x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x })
export const len = a => Math.hypot(a.x, a.y, a.z)
export const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)
export const hdist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
export const norm = a => { const l = len(a) || 1; return { x: a.x / l, y: a.y / l, z: a.z / l } }
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v
export const lerp = (a, b, t) => a + (b - a) * t
export const lerpV = (a, b, t) => ({ x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t), z: lerp(a.z, b.z, t) })
export const wrap = a => { a = (a + Math.PI) % (Math.PI * 2); if (a < 0) a += Math.PI * 2; return a - Math.PI }
// yaw 0 looks at -Z, positive yaw turns left (three.js convention)
export const dirOf = (yaw, pitch) => { const c = Math.cos(pitch); return { x: -Math.sin(yaw) * c, y: Math.sin(pitch), z: -Math.cos(yaw) * c } }
export const yawTo = (a, b) => Math.atan2(-(b.x - a.x), -(b.z - a.z))
export const pitchTo = (a, b) => Math.atan2(b.y - a.y, Math.hypot(b.x - a.x, b.z - a.z))
export function spreadDir(d, s, r = Math.random) {
  if (!s) return d
  const a = r() * Math.PI * 2, m = Math.sqrt(r()) * s, up = Math.abs(d.y) > .95 ? v3(1, 0, 0) : v3(0, 1, 0)
  const X = norm(cross(d, up)), Y = cross(X, d)
  return norm(add(add(d, X, Math.cos(a) * m), Y, Math.sin(a) * m))
}
export const ar = v => [Math.round(v.x * 100) / 100, Math.round(v.y * 100) / 100, Math.round(v.z * 100) / 100]
export const ard = v => [Math.round(v.x * 1e4) / 1e4, Math.round(v.y * 1e4) / 1e4, Math.round(v.z * 1e4) / 1e4]
export const va = a => ({ x: a[0], y: a[1], z: a[2] })
export function raySphere(o, d, c, r) {
  const m = sub(o, c), b = dot(m, d), q = dot(m, m) - r * r
  if (q > 0 && b > 0) return -1
  const D = b * b - q; if (D < 0) return -1
  return Math.max(0, -b - Math.sqrt(D))
}
export function rayCapsuleY(o, d, x, z, y0, y1, r) { // vertical capsule, segment y0..y1
  const ox = o.x - x, oz = o.z - z, a = d.x * d.x + d.z * d.z
  let best = -1
  if (a > 1e-9) {
    const b = ox * d.x + oz * d.z, c = ox * ox + oz * oz - r * r, D = b * b - a * c
    if (D >= 0) { const t = (-b - Math.sqrt(D)) / a, y = o.y + d.y * t; if (t >= 0 && y >= y0 && y <= y1) best = t; else if (c < 0 && o.y >= y0 && o.y <= y1) best = 0 }
  }
  for (const y of [y0, y1]) { const t = raySphere(o, d, { x, y, z }, r); if (t >= 0 && (best < 0 || t < best)) best = t }
  return best
}
