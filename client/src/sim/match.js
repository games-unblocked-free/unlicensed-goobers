import { MODES, MAPS, MUTATORS, BOT_NAMES, BOT_FILL, pick, WEAPONS } from './defs.js'
import { World } from './world.js'
import { Bot } from './bots.js'
import { va } from './vec.js'
/** Host-side referee: fills bots, runs the clock, decides who won. */
export class Referee {
  constructor(w, nav, opt = {}) { this.w = w; this.nav = nav; this.bots = new Map(); this.skill = opt.skill ?? .55; this.fill = opt.fill ?? BOT_FILL; this.left = w.rules.time; this.over = false; this.botId = 900 }
  humans() { return [...this.w.players.values()].filter(p => !p.bot) }
  balance() { // returns ids added/removed
    const w = this.w, H = this.humans().length, B = [...w.players.values()].filter(p => p.bot), want = Math.max(0, this.fill - H), ch = []
    while (B.length > want) { const T = w.rules.teams ? this.big() : null, i = Math.max(0, B.findLastIndex(b => T == null || b.team === T)), b = B.splice(i, 1)[0]; this.bots.delete(b.id); w.ev({ e: 'left', i: b.id }); w.removePlayer(b.id); ch.push(b.id) }
    while (B.length < want) { const b = this.addBot(); B.push(b); ch.push(b.id) }
    return ch
  }
  big() { const n = [0, 0]; for (const p of this.w.players.values()) n[p.team]++; return n[0] === n[1] ? null : n[0] > n[1] ? 0 : 1 }
  team() { return this.w.rules.teams ? (this.big() === 0 ? 1 : 0) : 0 }
  addBot(o = {}) {
    const w = this.w, used = new Set([...w.players.values()].map(p => p.name)), name = pick(BOT_NAMES.filter(n => !used.has(n)), w.rnd) || 'Bot', id = this.botId++, r = w.rnd
    const cos = { skin: pick(SKINS, r), hat: r() < .6 ? pick(HATS, r) : '', face: r() < .3 ? pick(FACES, r) : '', death: pick(['rag', 'balloon', 'confetti', 'toast', 'files', 'drain', 'rocket'], r) }
    const p = w.addPlayer({ id, name, bot: true, team: o.team ?? this.team(), sim: true, cos }); const b = new Bot(w, this.nav, p, o.skill ?? Math.min(.95, Math.max(.2, this.skill + (r() - .5) * .3))); this.bots.set(id, b)
    if (w.mode === 'ctf') { const mates = [...this.bots.values()].filter(q => q !== b && q.p.team === p.team); b.role = mates.some(q => q.role === 'attack') ? (mates.some(q => q.role === 'guard') ? 'roam' : 'guard') : 'attack' }
    w.send({ e: 'join', p: info(p) }); w.emit({ e: 'join', p: info(p) }); return p
  }
  /** after a host change: give the existing bots new brains */
  adopt() { const w = this.w; for (const p of w.players.values()) if (p.bot) { const b = new Bot(w, this.nav, p, this.skill); b.yaw = p.yaw; this.bots.set(p.id, b); this.botId = Math.max(this.botId, p.id + 1) } }
  onEvent(e) { for (const b of this.bots.values()) b.onEvent(e) }
  inputs(dt, map) { for (const [id, b] of this.bots) map.set(id, b.update(dt)) }
  tick(dt) {
    const w = this.w; if (w.frozen || this.over) return
    this.left -= dt; for (const p of w.players.values()) if (!p.alive && w.t >= p.spawnAt) w.spawn(p)
    const g = w.rules.goal, top = w.rules.teams ? Math.max(...w.score) : Math.max(0, ...[...w.players.values()].map(p => p.k)); if (top >= g || this.left <= 0) this.over = true
  }
  result() {
    const w = this.w, P = [...w.players.values()].map(p => ({ id: p.id, name: p.name, bot: p.bot, team: p.team, k: p.k, d: p.d, cap: p.cap })).sort((a, b) => (b.k + b.cap * 5) - (a.k + a.cap * 5) || a.d - b.d); let win
    if (w.rules.teams) win = w.score[0] === w.score[1] ? 'tie' : w.score[0] > w.score[1] ? 0 : 1; else win = P[0]?.id
    return { mode: w.mode, score: w.score, win, P }
  }
}
export const SKINS = ['swamp', 'peach', 'blueberry', 'grape', 'mustard', 'bubblegum', 'tiger', 'cow', 'mint', 'bee', 'rind']
export const HATS = ['h_cone', 'h_beanie', 'h_top', 'h_sombrero', 'h_chef', 'h_party', 'h_duck', 'h_viking', 'h_tp', 'h_form', 'h_lamp', 'h_cowboy', 'h_pine', 'h_pirate', 'h_wizard']
export const FACES = ['f_shades', 'f_stache', 'f_monocle', 'f_clown', 'f_carrot', 'f_lips', 'f_3d', 'f_patch', 'f_mask']
export const info = p => ({ id: p.id, name: p.name, bot: p.bot, team: p.team, cos: p.cos, k: p.k, d: p.d, cap: p.cap })
