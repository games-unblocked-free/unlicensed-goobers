// Bots fight bots with no graphics. Used to balance the weapons and catch crashes.  node scripts/sim.js [minutes] [skill]
import R from '@dimforge/rapier3d-compat'
import fs from 'fs'
import { World } from '../src/sim/world.js'
import { Nav } from '../src/sim/nav.js'
import { Referee } from '../src/sim/match.js'
import { WEAPONS, MODES } from '../src/sim/defs.js'
await R.init(); const min = +process.argv[2] || 2, skill = +process.argv[3] || .6, only = process.argv[4]
const dir = new URL('../public/models/', import.meta.url).pathname, S = {}, life = {}, tot = { stuck: 0 }
for (const w in WEAPONS) S[w] = { k: 0, dmg: 0, hold: 0 }
const muts = ['none', 'none', 'moon', 'heads', 'soap', 'espresso', 'tiny']; let mi = +process.argv[5] || 0
for (const id of ['baths', 'garden', 'diner']) { if (only && only !== id) continue; for (const mode of Object.keys(MODES)) {
  const map = JSON.parse(fs.readFileSync(dir + id + '.json')), nav = new Nav(JSON.parse(fs.readFileSync(dir + id + '.nav.json'))); let ref, sw = 0, falls = 0, slips = 0, foods = 0, tr = 0, props = 0, caps = 0, wr = 0
  const mut = muts[mi++ % 7], w = new World({ R, map, mapId: id, mode, mutator: mut, emit: e => { ref?.onEvent(e); if (e.e === 'kill') { if (e.w === 'fall') falls++; else if (S[e.w]) S[e.w].k++ } if (e.e === 'dmg' && S[e.w]) S[e.w].dmg += e.d; if (e.e === 'swap') sw++; if (e.e === 'slip') slips++; if (e.e === 'food') foods++; if (e.e === 'tramp') tr++; if (e.e === 'toss') props++; if (e.m === 'cap') caps++ } })
  ref = new Referee(w, nav, { skill, fill: 6 }); ref.balance(); for (const p of w.players.values()) w.spawn(p); w.frozen = false; ref.left = 1e9
  const inp = new Map(), t0 = performance.now(), last = new Map(); let k = 0, still = 0, n = 0, worst = 0
  for (let i = 0; i < min * 3600; i++) { const a = performance.now(); ref.inputs(1 / 60, inp); w.step(1 / 60, inp); ref.over = false; ref.tick(1 / 60); worst = Math.max(worst, performance.now() - a); for (const p of w.players.values()) if (p.alive) S[p.load[p.slot]].hold += 1 / 60; if (i % 120 === 0) for (const p of w.players.values()) { const l = last.get(p.id); if (l && p.alive && l.life === p.d) { n++; if (Math.hypot(l.x - p.pos.x, l.z - p.pos.z) < .5) still++ } last.set(p.id, { ...p.pos, life: p.d }) } }
  const ms = performance.now() - t0; for (const p of w.players.values()) k += p.k
  console.log(id.padEnd(7), mode, mut.padEnd(8), 'kills/min', (k / min).toFixed(1), 'idle%', (still / n * 100).toFixed(1), 'falls', falls, 'swaps', sw, 'slips', slips, 'food', foods, 'tramps', tr, 'throws', props, 'caps', caps, 'ms/tick', (ms / min / 3600).toFixed(3), 'worst', worst.toFixed(1)); w.dispose()
} }
console.log('weapon     kills  dmg/s held'); for (const [w, s] of Object.entries(S).sort((a, b) => WEAPONS[a[0]].slot - WEAPONS[b[0]].slot || b[1].dmg / b[1].hold - a[1].dmg / a[1].hold)) console.log(w.padEnd(10), String(s.k).padStart(4), (s.dmg / s.hold).toFixed(1).padStart(8), s.hold.toFixed(0).padStart(6))
