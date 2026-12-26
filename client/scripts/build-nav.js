// Turns each map's colliders into a multi-layer walk graph the bots can path over.
import R from '@dimforge/rapier3d-compat'
import fs from 'fs'
import { World } from '../src/sim/world.js'
import { MOVE, MAPS } from '../src/sim/defs.js'
await R.init()
const C = .6, dir = new URL('../public/models/', import.meta.url).pathname
for (const id of Object.keys(MAPS)) {
  if (process.argv[2] && !process.argv[2].split(',').includes(id)) continue
  const map = JSON.parse(fs.readFileSync(dir + id + '.json')), w = new World({ R, map: { ...map, props: [] }, mapId: id }), [bx, bz] = w.inner
  const nx = Math.floor(bx * 2 / C) + 1, nz = Math.floor(bz * 2 / C) + 1, nodes = [], at = new Map(), cap = new R.Capsule(.36, .33), rot = { x: 0, y: 0, z: 0, w: 1 }
  const free = p => !w.phys.intersectionWithShape({ x: p.x, y: p.y + .36 + .33 + .2, z: p.z }, rot, cap)
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
    const x = -bx + i * C, z = -bz + j * C; let y = 12, L = []
    for (let k = 0; k < 8 && y > -3; k++) { const h = w.ray({ x, y, z }, { x: 0, y: -1, z: 0 }, y + 4, false); if (!h) break; const g = y - h.t; if (h.t > .01 && h.n.y > .62 && free({ x, y: g, z }) && g < 7.5 && !(g > 4.95 && id === 'garden') && !(id === 'baths' && g > 4.6) && !(id === 'office' && g > 4.4) && !(id === 'pier' && (g > 5 || (g > 4.05 && Math.hypot(x, z) > 5)))) { L.push(nodes.length); nodes.push([x, g, z]) } y = g - .06; let s = 0; while (s++ < 60 && w.ray({ x, y, z }, { x: 0, y: -1, z: 0 }, .02, false)?.t === 0) y -= .1 }
    at.set(i + ',' + j, L)
  }
  const links = nodes.map(() => []), J = MOVE.jump ** 2 / 2 / MOVE.gravity * .88
  const clear = (a, b, hop) => { const y = Math.max(a[1], b[1]) + (hop ? .55 : .5), o = { x: a[0], y, z: a[2] }, d = { x: b[0] - a[0], y: 0, z: b[2] - a[2] }, l = Math.hypot(d.x, d.z); for (const e of [0, .6]) for (const s of [-.25, 0, .25]) { const q = { x: o.x - d.z / l * s, y: o.y + e, z: o.z + d.x / l * s }; if (w.ray(q, { x: d.x / l, y: 0, z: d.z / l }, l, false)) return false } return true }
  // drops need open air under the ledge and jumps need headroom, so nobody tries to path through a roof
  const shaft = (a, b) => { const lo = a[1] < b[1] ? a : b, hi = lo === a ? b : a, y = hi[1] + .5; return !w.ray({ x: lo[0], y, z: lo[2] }, { x: 0, y: -1, z: 0 }, y - lo[1] - .15, false) }
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) for (const a of at.get(i + ',' + j)) for (let r = 1; r <= 3; r++) for (let di = -r; di <= r; di++) for (let dj = -r; dj <= r; dj++) {
    if (Math.max(Math.abs(di), Math.abs(dj)) !== r) continue
    for (const b of at.get((i + di) + ',' + (j + dj)) || []) {
      const A = nodes[a], B = nodes[b], dy = B[1] - A[1], h = Math.hypot(di, dj) * C; let type = -1
      if (r === 1 && Math.abs(dy) <= .48 + (h > .7 ? .12 : 0)) type = 0
      else if (dy > .4 && dy < J && r <= 2) type = 1
      else if (dy < -.45 && dy > -6 && r <= 3) type = 2
      if (type < 0 || !clear(A, B, type === 1)) continue
      if (type && !shaft(A, B)) continue
      if (type && links[a].some(l => l[0] === b)) continue
      links[a].push([b, type, Math.round((h + (type === 1 ? 1.6 : type === 2 ? .8 : 0) + (map.water && !map.water.decor && A[1] < map.water.y ? .8 : 0)) * 100) / 100])
    }
  }
  const near = (p, dy = 1) => { let b = -1, d = 1.2; nodes.forEach((n, k) => { const q = Math.hypot(n[0] - p.x, n[2] - p.z) + Math.abs(n[1] - p.y) * .5; if (Math.abs(n[1] - p.y) < dy && q < d) { d = q; b = k } }); return b }
  let tl = 0
  for (const t of w.tramps) { // fly the arc, link the pad to where it lands
    const p = { ...t.p, y: t.p.y + .2 }, v = { ...t.v }, from = near(t.p); let land = -1
    for (let s = 0; s < 240; s++) { v.y -= MOVE.gravity / 60; p.x += v.x / 60; p.y += v.y / 60; p.z += v.z / 60; if (v.y < 0) { const h = w.ray({ x: p.x, y: p.y + .3, z: p.z }, { x: 0, y: -1, z: 0 }, .45, false); if (h) { land = near(p); break } } }
    // straight-up pads: steer to any high ledge within reach
    const outs = new Set(land >= 0 && land !== from ? [land] : []); const top = t.v.y ** 2 / 2 / MOVE.gravity + t.p.y - .3
    nodes.forEach((n, k) => { const d = Math.hypot(n[0] - t.p.x, n[2] - t.p.z); if (n[1] > t.p.y + 1.3 && n[1] < top && d < 4.2 && d > .9) outs.add(k) })
    let c = 0; for (const o of [...outs].sort((a, b) => Math.hypot(nodes[a][0] - t.p.x, nodes[a][2] - t.p.z) - Math.hypot(nodes[b][0] - t.p.x, nodes[b][2] - t.p.z)).slice(0, 6)) if (from >= 0) { links[from].push([o, 3, 2.5]); c++ } tl += c
  }
  // keep only what is reachable from a spawn and can get back
  const seed = near(w.map.spawns.map(s => ({ x: s.p[0], y: s.p[1], z: s.p[2] }))[0]), fl = (E) => { const s = new Set([seed]), q = [seed]; while (q.length) for (const l of E[q.pop()]) if (!s.has(l[0])) { s.add(l[0]); q.push(l[0]) } return s }
  const rev = nodes.map(() => []); links.forEach((L, a) => L.forEach(l => rev[l[0]].push([a]))); const f = fl(links), g = fl(rev), keep = [...f].filter(k => g.has(k)).sort((a, b) => a - b), re = new Map(keep.map((k, i) => [k, i]))
  const out = { c: C, n: keep.map(k => nodes[k].map(v => Math.round(v * 100) / 100)), l: keep.map(k => links[k].filter(l => re.has(l[0])).flatMap(l => [re.get(l[0]), l[1], l[2]])) }
  const bad = w.map.spawns.filter(s => { const k = near({ x: s.p[0], y: s.p[1], z: s.p[2] }); return k < 0 || !re.has(k) }).length, fb = Object.values(map.flags).filter(s => { const k = near({ x: s[0], y: s[1], z: s[2] }); return k < 0 || !re.has(k) }).length, pb = map.pickups.filter(s => { const k = near({ x: s[0], y: s[1], z: s[2] }); return k < 0 || !re.has(k) })
  fs.writeFileSync(dir + id + '.nav.json', JSON.stringify(out)); console.log(id, 'nodes', nodes.length, 'kept', keep.length, 'tramp links', tl, 'bad spawns', bad, 'bad flags', fb, 'bad food', JSON.stringify(pb), 'heights', [...new Set(out.n.map(n => Math.round(n[1])))].join())
}
