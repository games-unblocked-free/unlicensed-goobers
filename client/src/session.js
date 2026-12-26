import R from '@dimforge/rapier3d-compat'
import { World } from './sim/world.js'
import { Nav } from './sim/nav.js'
import { Referee, info } from './sim/match.js'
import { MAPS, MODES, MUTATORS, WEAPONS, MAX_PLAYERS, pick } from './sim/defs.js'
import { va, ar, ard, dist } from './sim/vec.js'
import { A, loadMap } from './gfx/assets.js'
import { cleanCos, cosmetics, save } from './save.js'
import { Net } from './net.js'
const now = () => performance.now() / 1000, MK = Object.keys(MAPS), GK = Object.keys(MODES), UK = Object.keys(MUTATORS), VOTE = 15, RES = 12
const OK = new Set('fire proj pend stick claim boom phit yoink throw peel slip heal eat jump land slide tramp ungrap splash rl draw swing thwack clang emote strike'.split(' '))
const sane = (v, d = 0) => v == null || typeof v === 'boolean' || (typeof v === 'number' ? Number.isFinite(v) && Math.abs(v) < 1e5 : typeof v === 'string' ? v.length < 48 : d < 4 && (Array.isArray(v) ? v.length < 90 && v.every(x => sane(x, d + 1)) : typeof v === 'object' && Object.keys(v).length < 16 && Object.values(v).every(x => sane(x, d + 1))))
const cleanName = s => String(s ?? '').replace(/[\u0000-\u001f\u200b-\u206f<>]/g, '').trim().slice(0, 16) || 'Goober'

/** A lobby, from everybody's point of view. The host runs the vote, the clock and the bots; everyone runs their own legs. */
export class Session {
  constructor(ui) { this.ui = ui; this.id = 1; this.roster = new Map(); this.phase = { ph: 'none' }; this.w = null; this.inp = new Map(); this.off = new Map(); this.votes = new Map(); this.sendT = 0; this.solo = true; this.acc = 0; this.lastMap = null; this.rate = new Map(); this.chatN = 0 }
  get host() { return this.solo || this.net.isHost }
  me() { return { id: this.id, name: cleanName(save.name), cos: cosmetics() } }
  startSolo(opt = {}) { this.solo = true; this.opt = opt; this.roster.set(this.id, this.me()); opt.map ? this.startRound(opt.map, opt.mode, opt.mut || 'none') : this.startVote() }
  async startOnline(code) {
    this.solo = false; const net = this.net = new Net({
      open: id => { if (this.host) return; net.host({ t: 'hi', ...this.me() }); this.heard = now(); this.ui.linked?.() }, msg: (id, m) => { try { this.onMsg(id, m) } catch (e) { console.warn('bad message', m?.t, e) } }, gone: id => this.onGone(id),
      hostChange: id => this.onHostChange(id), noRoute: () => { this.net.tell({ t: 'lost' }); this.ui.fatal('Your network and the host\'s network refuse to talk to each other. Try another lobby, or turn off any VPN.') }, lobbyLost: e => { if (e.code === 4002 || !this.net.peers.size) this.ui.fatal(e.reason || 'The connection to the lobby was lost.') },
    }); await net.join(code, cleanName(save.name)); this.id = net.id; this.roster.set(this.id, this.me()); if (net.isHost) this.startVote(); else this.ui.phase({ ph: 'wait' }); this.pi = setInterval(() => net.ping(), 1500)
  }
  leave() { clearInterval(this.pi); this.net?.close(); this.kill(); this.phase = { ph: 'none' }; this.left = true }
  kill() { this.w?.dispose(); this.w = null; this.ref = null; this.inp.clear(); this.off.clear() }

  // ---------------------------------------------------------------- phases (host)
  cast(m, x) { this.net?.all(m, false, x) }
  set(p, d) { this.phase = { ...p, end: now() + d }; this.ui.phase(this.phase) }
  startVote() { this.kill(); this.votes.clear(); this.bv = []; const n = Math.max(0, 6 - this.roster.size); for (let i = 0; i < n; i++) this.bv.push([pick(MK), pick(GK), 2 + Math.random() * 9]); this.set({ ph: 'vote' }, VOTE); this.cast(this.voteMsg()); this.tell('vote') }
  voteMsg() { return { t: 'ph', ph: 'vote', l: this.phase.end - now(), v: this.tally() } }
  tally() { const m = Object.fromEntries(MK.map(k => [k, 0])), g = Object.fromEntries(GK.map(k => [k, 0])); const T = VOTE - (this.phase.end - now()); for (const [id, [a, b]] of this.votes) if (this.roster.has(id)) { if (a) m[a]++; if (b) g[b]++ } for (const [a, b, t] of this.bv || []) if (T > t) { m[a]++; g[b]++ } return { m, g } }
  vote(m, g) { this.myVote = [m, g]; if (this.host) { this.votes.set(this.id, [m, g]); this.pushVote() } else this.net.host({ t: 'v', m, g }) }
  pushVote() { const v = this.tally(); this.ui.votes(v); this.cast({ t: 'vt', v }); if (this.phase.ph === 'vote' && [...this.roster.keys()].every(id => { const q = this.votes.get(id); return q && q[0] && q[1] }) && this.phase.end - now() > 3.2) { this.phase.end = now() + 3; for (const b of this.bv) b[2] = 0; this.ui.phase(this.phase); this.cast(this.voteMsg()) } }
  closeVote() { const { m, g } = this.tally(), top = o => { const x = Math.max(...Object.values(o)); return pick(Object.keys(o).filter(k => o[k] === x)) }; this.rn = (this.rn || 0) + 1; this.startRound(top(m), top(g), this.rn > 1 && Math.random() < .5 ? pick(UK.slice(1)) : 'none') }
  async startRound(map, mode, mut) {
    this.kill(); this.set({ ph: 'load', map, mode, mut }, 20); this.cast({ t: 'ph', ph: 'load', map, mode, mut, l: 20 }); this.tell('playing', map, mode); this.ready = new Set(); const L = this.loadN = (this.loadN || 0) + 1; await loadMap(map); if (L !== this.loadN || this.left) return; await this.ui.prepare(map); if (L !== this.loadN || this.left) return
    const ids = [...this.roster.values()].sort(() => Math.random() - .5), teams = MODES[mode].teams; this.make({ map, mode, mut, host: true, ps: ids.map((p, i) => ({ ...p, bot: false, team: teams ? i % 2 : 0 })) }); this.ref = new Referee(this.w, new Nav(A.maps[map].nav), { skill: this.opt?.skill ?? .55, fill: this.opt?.fill ?? 6 }); this.ref.balance()
    const go = () => { if (L !== this.loadN || this.left) return; clearTimeout(this.goT); for (const p of this.w.players.values()) this.w.spawn(p); this.set({ ph: 'play', map, mode, mut, count: 1 }, 3.6); this.cast({ t: 'ph', ph: 'play', map, mode, mut, count: 1, l: 3.6, w: this.dump() }) }; this.go = go; this.checkReady(); this.goT = setTimeout(go, this.net?.peers.size ? 12000 : 0)
  }
  checkReady() { if (this.phase.ph === 'load' && this.go && this.ready && this.w && [...this.net?.peers.values() || []].every(p => !p.open || this.ready.has(p.id) || !this.roster.has(p.id))) { const g = this.go; this.go = null; g() } }
  tell(phase, map, mode) { if (this.net?.isHost) this.net.tell({ t: 'info', phase, map, mode }) }
  /** build a world; used for hosting, joining late and taking over */
  make({ map, mode, mut, host, ps, dump }) {
    this.w?.dispose(); const w = this.w = new World({ R, map: A.maps[map].json, mapId: map, mode, mutator: mut, host, emit: e => { this.ref?.onEvent(e); this.ui.event(e, w) }, send: (e, only) => this.sendEv(e, only) }); w.me = this.id; if (dump) w.t = dump.t; for (const p of ps) w.addPlayer({ ...p, sim: p.id === this.id || (host && p.bot) }); w.delay = p => host ? .075 : .1; this.off.clear(); this.ui.world(w); return w
  }
  sendEv(e, only) { if (this.solo) return; if (this.host) this.net.all({ t: 'e', e }); else if (!only || e.e === 'claim') this.net.host({ t: 'e', e }) }
  /** everything a newcomer needs */
  dump() {
    const w = this.w, T = w.t; return { t: T, left: this.ref.left, score: w.score, frozen: w.frozen, pr: [...w.props.values()].map(o => { const c = o.body.translation(), q = o.body.rotation(); return [o.id, o.t, ...ar(c), ...ard(q), rq(q.w), o.holder ?? -1] }), pl: [...w.peels.values()].map(q => [q.k, ...ar(q.p), q.by]), pk: w.pickups.map(p => p.up ? 1 : 0), fl: w.flags?.map(f => ({ by: f.by, p: ar(f.p), w: f.away })),
      ps: [...w.players.values()].map(p => ({ ...info(p), st: p.streak, a: p.alive ? 1 : 0, hp: p.hp, l: p.load, p: ar(p.pos), y: p.yaw, am: p.ammo, s: p.slot, sp: p.spawnAt - T })) }
  }
  restore(m) {
    const d = m.w; const w = this.make({ map: m.map, mode: m.mode, mut: m.mut, host: false, ps: d.ps.map(p => ({ id: p.id, name: cleanName(p.name), bot: !!p.bot, team: p.team ? 1 : 0, cos: cleanCos(p.cos) })), dump: d }); for (const id of [...w.props.keys()]) w.delProp(id); for (const [id, t, x, y, z, qx, qy, qz, qw, h] of d.pr) { const o = w.addProp(id, t, { x, y, z }, 0); o.body.setRotation({ x: qx, y: qy, z: qz, w: qw }, true); o.n.q = { x: qx, y: qy, z: qz, w: qw }; o.holder = h >= 0 ? h : null } for (const [k, x, y, z, by] of d.pl) w.peels.set(k, { k, p: { x, y, z }, by, t: w.t }); d.pk.forEach((u, i) => { w.pickups[i].up = !!u }); d.fl?.forEach((f, i) => { Object.assign(w.flags[i], { by: f.by, p: va(f.p), away: f.w, t: w.t }) }); w.score = d.score; w.frozen = d.frozen; this.leftT = d.left
    for (const q of d.ps) { const p = w.players.get(q.id); Object.assign(p, { k: q.k, d: q.d, cap: q.cap, streak: q.st, load: q.l, ammo: q.am || p.ammo, slot: q.s, hp: q.hp, alive: !!q.a, pos: va(q.p), yaw: q.y, spawnAt: w.t + q.sp }); if (p.alive) { w.sync(p); if (p.sim) { p.turned = p.yaw; p.spawnN = (p.spawnN || 0) + 1; this.ui.event({ e: 'spawn', i: p.id, p: q.p, y: q.y, l: q.l, quiet: 1 }, w) } } } return w
  }

  // ---------------------------------------------------------------- messages
  onMsg(from, m) {
    if (!m || typeof m !== 'object') return; this.heard = now(); if (this.host) return this.asHost(from, m); if (from !== this.net.hostId) return
    if (m.t === 'ph') this.onPhase(m); else if (m.t === 'e') { const w = this.w; if (!w) return; const e = m.e; if (e.e === 'join') { if (!w.players.has(e.p.id)) w.addPlayer({ ...e.p, name: cleanName(e.p.name), cos: cleanCos(e.p.cos), sim: false }); this.ui.event(e, w) } else if (e.e === 'left') { this.ui.event(e, w); w.removePlayer(e.i) } else { if (e.e === 'spawn' || e.e === 'swap') this.warp(e); w.apply(e) } }
    else if (m.t === 's') this.onSnap(m); else if (m.t === 'vt') this.ui.votes(m.v); else if (m.t === 'ro') { this.roster = new Map(m.r.map(p => [p.id, p])); this.ui.roster?.() } else if (m.t === 'c') this.ui.chat(cleanName(m.n), String(m.x).slice(0, 120))
  }
  async onPhase(m) {
    const p = { ph: m.ph, map: m.map, mode: m.mode, mut: m.mut, count: m.count, res: m.res, end: now() + m.l }; if (m.ph === 'vote') { this.kill(); this.phase = p; this.ui.phase(p); this.ui.votes(m.v); return } if (m.ph === 'load') { this.kill(); this.phase = p; this.ui.phase(p); const L = this.loadN = (this.loadN || 0) + 1; await loadMap(m.map); await this.ui.prepare(m.map); if (L !== this.loadN || this.left) return; this.prepped = m.map; this.net.host({ t: 'rdy' }); return }
    if (m.ph === 'play') { const L = this.loadN = (this.loadN || 0) + 1, t0 = now(); if (!A.maps[m.map] || this.prepped !== m.map) { this.phase = { ...p, ph: 'load' }; this.ui.phase(this.phase); await loadMap(m.map); await this.ui.prepare(m.map); this.prepped = m.map; if (L !== this.loadN || this.left) return; if (now() - t0 > .6) { this.net.host({ t: 'sync' }); return } } this.restore(m); this.phase = p; this.ui.phase(p); return } this.phase = p; this.ui.phase(p); if (m.ph === 'res' && this.w) this.w.frozen = true
  }
  asHost(from, m) {
    if (!sane(m)) return; const r = this.rate.get(from) || { t: now(), n: 0, bad: 0 }; if (now() - r.t > 1) { r.t = now(); r.n = 0 } if (++r.n > 260) return; this.rate.set(from, r); const w = this.w, p = w?.players.get(from)
    if (m.t === 'hi') { const q = { id: from, name: cleanName(m.name), cos: cleanCos(m.cos) }; this.roster.set(from, q); this.cast({ t: 'ro', r: [...this.roster.values()] }); this.welcome(from) } else if (m.t === 'sync') this.welcome(from); else if (m.t === 'rdy') { this.ready?.add(from); this.checkReady() } else if (m.t === 'v') { if ((!m.m || MAPS[m.m]) && (!m.g || MODES[m.g])) { this.votes.set(from, [m.m, m.g]); this.pushVote() } }
    else if (m.t === 'p' && p && Array.isArray(m.a) && m.a[0] === from) { // movement sample, with a sanity check on teleporting
      const q = { x: m.a[1], y: m.a[2], z: m.a[3] }, L = p.buf[p.buf.length - 1]; if (p.warpT > w.t && dist(q, p.pos) > 5) return; if (L && dist(L.p, q) > 9 && ++r.bad < 12) return; r.bad = 0; w.recv(m.a, this.when(from, m.n)) } else if (m.t === 'e' && w && p && m.e) this.peerEv(from, p, m.e)
    else if (m.t === 'c') { const x = String(m.x).replace(/[\u0000-\u001f]/g, '').slice(0, 120); if (r.ct > now() - .6 || !x) return; r.ct = now(); const n = this.roster.get(from)?.name || 'Goober'; this.ui.chat(n, x); this.cast({ t: 'c', n, x }) }
  }
  peerEv(from, p, e) {
    const w = this.w; if (!OK.has(e.e) || (w.frozen && !['draw', 'emote', 'rl', 'jump', 'land'].includes(e.e))) return; const refl = (e.e === 'claim' && e.w === 'pan' && e.v === from) || (e.e === 'proj' && e.b) || e.e === 'clang' || e.e === 'pend' || e.e === 'stick'; if (e.i !== undefined && e.i !== from && !refl) return
    if (e.w !== undefined && !WEAPONS[e.w]) return; if (e.e === 'claim' && e.i === from && !['quack', 'potato', 'bass', 'bubble', 'gumball', 'bees', 'bowling'].includes(e.w) && !p.load.includes(e.w)) return
    if (e.e === 'heal') { if (e.i !== from || e.d !== 28 || p.load[2] !== 'baguette' || p.healT > w.t) return; p.healT = w.t + 1.4 } if (e.e === 'boom' && !(e.r <= 4.2)) return; if (e.e === 'phit' && (!Array.isArray(e.m) || Math.hypot(...e.m) > 90)) return
    w.apply(e); if (!['claim', 'phit', 'yoink', 'throw'].includes(e.e)) this.net.all({ t: 'e', e }, false, from)
  }
  welcome(id) {
    const w = this.w; if (this.phase.ph === 'play' || (this.phase.ph === 'res' && w)) { if (!w.players.has(id)) { const q = this.roster.get(id), B = this.ref.big(), team = w.rules.teams ? (this.humanLess() ?? this.ref.team()) : 0, p = w.addPlayer({ ...q, bot: false, team, sim: false }); this.net.all({ t: 'e', e: { e: 'join', p: info(p) } }, false, id); this.ui.event({ e: 'join', p: info(p) }, w); this.ref.balance(); if (this.phase.ph === 'play') w.spawn(p) } const P = this.phase; this.net.to(id, { t: 'ph', ph: 'play', map: P.map, mode: P.mode, mut: P.mut, count: w.frozen ? 1 : 0, l: Math.max(0, P.end - now()), w: this.dump() }); if (P.ph === 'res') this.net.to(id, { t: 'ph', ph: 'res', res: P.res, map: P.map, mode: P.mode, l: P.end - now() }) }
    else if (this.phase.ph === 'load') this.net.to(id, { t: 'ph', ph: 'load', map: this.phase.map, mode: this.phase.mode, mut: this.phase.mut, l: 10 }); else this.net.to(id, this.voteMsg())
  }
  humanLess() { const n = [0, 0]; for (const p of this.w.players.values()) if (!p.bot) n[p.team]++; return n[0] === n[1] ? null : n[0] < n[1] ? 0 : 1 }
  onGone(id) { this.rate.delete(id); this.off.delete(id); if (!this.host) return; const q = this.roster.get(id); if (!q) return; this.roster.delete(id); this.votes.delete(id); this.cast({ t: 'ro', r: [...this.roster.values()] }); const w = this.w; if (w?.players.has(id)) { w.ev({ e: 'left', i: id }); w.removePlayer(id); if (this.phase.ph === 'play') { this.ref.balance(); for (const p of w.players.values()) if (!p.alive && p.bot && p.spawnAt === 0) p.spawnAt = w.t + .5 } } this.checkReady() }
  /** the old host left: if it is now me, pick up exactly where they stopped */
  onHostChange(id) {
    this.ui.toast(id === this.id ? 'The host left. You are in charge now. Please do not let it go to your head.' : 'The host left. Finding the new one.'); this.off.clear(); if (id !== this.id) { this.moving = now(); return } const w = this.w, P = this.phase; for (const k of [...this.roster.keys()]) if (k !== this.id) this.roster.delete(k); this.roster.set(this.id, this.me()); this.votes.clear(); this.bv = []
    if (P.ph === 'play' && w) { w.promote(this.id); this.ref = new Referee(w, new Nav(A.maps[P.map].nav), { skill: .55 }); this.ref.left = Math.max(5, this.leftT ?? 120); this.ref.adopt(); this.orphan = now() + 7 } else if (P.ph === 'vote') this.set({ ph: 'vote' }, Math.max(4, P.end - now())); else this.startVote(); this.tell(P.ph === 'play' ? 'playing' : 'vote', P.map, P.mode)
  }

  // ---------------------------------------------------------------- clocks and snapshots
  when(src, t) { const s = this.w.t - t, o = this.off.get(src); const v = o === undefined || Math.abs(o - s) > 1 ? s : Math.min(o + .0006, s); this.off.set(src, v); return t + v }
  warp(e) { for (const i of e.e === 'spawn' ? [e.i] : [e.a, e.b]) { const p = this.w.players.get(i); if (p) p.warpT = this.w.t + .35 } }
  onSnap(m) {
    const w = this.w; if (!w || this.phase.ph === 'load') return; const T = this.when('h', m.n); if (m.l !== undefined) this.leftT = m.l
    for (const a of m.p) { const p = w.players.get(a[0]); if (!p) continue; if (p.alive) p.hp = a[12]; if (p.sim || !p.alive) continue; if (p.warpT > w.t && dist({ x: a[1], y: a[2], z: a[3] }, p.pos) > 5) continue; const t = T - a[11], L = p.buf[p.buf.length - 1]; if (L && t <= L.t) continue; w.recv(a, t) } for (const o of m.o || []) { const q = w.props.get(o[0]); if (q) { q.n.p = { x: o[1], y: o[2], z: o[3] }; q.n.q = { x: o[4], y: o[5], z: o[6], w: o[7] } } }
  }
  snap() {
    const w = this.w, p = []; for (const q of w.players.values()) { if (!q.alive) continue; const b = q.sim ? null : q.buf[q.buf.length - 1], hp = Math.round(q.hp); if (b) p.push([q.id, ...ar(b.p), rq(b.yaw), rq(b.pitch), ...ar(b.v), b.f, b.s, Math.max(0, rq(w.t - b.t)), hp]); else p.push([...w.pack(q), 0, hp]) } const o = []; this.sn = (this.sn || 0) + 1; for (const q of w.props.values()) if (!q.body.isSleeping() || (this.sn + q.id) % 40 === 0) { const c = q.body.translation(), r = q.body.rotation(); o.push([q.id, ...ar(c), ...ard(r), rq(r.w)]) } const m = { t: 's', n: rq(w.t), p, o }; if (this.sn % 10 === 0) m.l = Math.round(this.ref.left * 10) / 10; this.net.all(m, true)
  }
  /** one fixed 60 Hz tick */
  tick(dt, input) {
    const P = this.phase, left = P.end - now(), w = this.w; if (this.host) {
      if (P.ph === 'vote') { const v = JSON.stringify(this.tally()); if (v !== this.lv) { this.lv = v; this.ui.votes(this.tally()); this.cast({ t: 'vt', v: this.tally() }) } if (left <= 0) this.closeVote() } else if (P.ph === 'res' && left <= 0) { this.opt?.map ? this.startRound(this.opt.map, this.opt.mode, this.opt.mut || 'none') : this.startVote() }
      if (P.ph === 'play' && w) { if (w.frozen && left <= 0) { w.frozen = false; w.ev({ e: 'go' }) } this.ref.inputs(dt, this.inp); this.ref.tick(dt); if (this.orphan && now() > this.orphan) { this.orphan = 0; for (const p of [...w.players.values()]) if (!p.bot && !this.roster.has(p.id)) { w.ev({ e: 'left', i: p.id }); w.removePlayer(p.id) } this.ref.balance() } if (this.ref.over && !this.ending) { this.ending = 1; w.ev({ e: 'over' }); w.frozen = true; setTimeout(() => { this.ending = 0; if (this.w !== w || !this.host) return; const res = this.ref.result(); this.set({ ph: 'res', res, map: P.map, mode: P.mode }, RES); this.cast({ t: 'ph', ph: 'res', res, map: P.map, mode: P.mode, l: RES }) }, 1700) } }
    } else { if (!w && P.ph !== 'load') { } if (this.heard && now() - this.heard > 5 && !this.moving) { this.heard = now(); this.net.tell({ t: 'lost' }) } if (this.moving && now() - this.moving > 6) this.moving = 0 }
    if (!w || P.ph === 'load') return; const me = w.players.get(this.id); if (me) this.inp.set(this.id, input(me)); w.step(dt, this.inp); if (!this.host && this.leftT > 0 && !w.frozen) this.leftT -= dt
    if (!this.solo) { this.sendT += dt; if (this.host) { if (this.sendT >= .05) { this.sendT -= .05; this.snap() } } else if (this.sendT >= 1 / 30) { this.sendT -= 1 / 30; if (me?.alive) this.net.host({ t: 'p', n: rq(w.t), a: w.pack(me) }, true) } }
  }
  timeLeft() { return this.host ? this.ref?.left ?? 0 : this.leftT ?? 0 }
  say(x) { x = String(x).trim().slice(0, 120); if (!x || this.solo) return this.solo && x && this.ui.chat(cleanName(save.name), x); if (this.host) { const n = cleanName(save.name); this.ui.chat(n, x); this.cast({ t: 'c', n, x }) } else this.net.host({ t: 'c', x }) }
}
const rq = v => Math.round(v * 1e3) / 1e3
