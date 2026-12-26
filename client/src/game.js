import * as THREE from 'three'
import { Stage, QUALITY } from './gfx/stage.js'
import { Avatar, lerp, clamp } from './gfx/avatar.js'
import { ViewModel } from './gfx/viewmodel.js'
import { F } from './gfx/vfx.js'
import { A } from './gfx/assets.js'
import { audio } from './audio.js'
import { Input, keyOf } from './input.js'
import { save, store, count, cosmetics } from './save.js'
import { WEAPONS, TEAMS, MODES, HP } from './sim/defs.js'
import { va, wrap, dirOf } from './sim/vec.js'
const V3 = THREE.Vector3, R = Math.random, TC = TEAMS.map(t => new THREE.Color(t.c)), RED = new THREE.Color('#ff3a2a'), up = (p, y) => ({ x: p.x, y: p.y + y, z: p.z })
const MELEE = ['trout', 'mallet', 'plunger', 'pan', 'baguette'], BOOM = ['bass', 'potato', 'barrel']
const VOICE = { hurt: ['v_hurt1', 'v_hurt2', 'v_hurt3'], die: ['v_die1', 'v_die2', 'v_die3'], cute: ['v_cute1', 'v_cute2', 'v_cute3'] }
const any = a => a[(R() * a.length) | 0]
/** Turns simulation events into light, noise and paperwork. */
export class Game {
  constructor(canvas, hud) {
    this.hud = hud; this.stage = new Stage(canvas); this.vfx = this.stage.vfx; this.input = new Input(canvas); this.av = new Map(); this.vm = new ViewModel(this.stage, (k, v) => this.vmSound(k, v)); this.vm.root.visible = false; this.cam = this.stage.cam; this.trauma = 0; this.eyeH = 1.27; this.fov = save.set.fov; this.t = 0; this.alpha = 1; this.punch = 0; this.dm = new V3(); this.camP = new V3(); this.multi = 0; this.multiT = -9; this.fx = { vfx: this.vfx, sfx: (k, p, v) => audio.play(k, { p, v }), groundY: p => this.ground(p) }; this.applySettings()
    const h = this.input.hooks; h.emote = () => this.emote(); h.quick = () => { const p = this.me; if (p && p.slot !== 2) { this.back = p.slot; this.input.slot = 2; this.input.down.add('Mouse0'); setTimeout(() => this.input.down.delete('Mouse0'), 330); setTimeout(() => { if (this.me === p && p.slot === 2) this.input.slot = this.back }, 620) } }; h.last = () => { this.input.slot = this.input.prevSlot ?? 1 }
  }
  applySettings() { const s = save.set; let q = s.quality; if (q === 'auto') { const gl = this.stage.r.getContext(), d = gl.getExtension('WEBGL_debug_renderer_info'), n = d ? gl.getParameter(d.UNMASKED_RENDERER_WEBGL) : ''; q = /swiftshader|llvmpipe|basic render/i.test(n) ? 'potato' : /intel|mali|adreno|powervr/i.test(n) && !/arc/i.test(n) ? 'low' : /apple|radeon.*graphics|vega/i.test(n) ? 'medium' : 'high' } this.qid = q; this.stage.setQuality(q); audio.setVol({ master: s.master, sfx: s.sfx, music: s.music }); this.vm.setSkin(save.eq.skin) }
  get me() { return this.w?.players.get(this.w.me) }
  async prepare(map) { this.clearWorld(); this.stage.setMap(map); audio.space(map); await new Promise(r => setTimeout(r, 0)); try { await this.stage.r.compileAsync(this.stage.scene, this.cam) } catch { } }
  clearWorld() { for (const a of this.av.values()) a.dispose({ ...this.w, dead: true }); this.av.clear(); this.w = null; this.stage.clearDyn(); this.vfx.clear(); this.vm.root.visible = false; this.killer = null }
  world(w) { this.clearWorld(); this.w = w; this.stage.setWorld(w); this.vm.setSkin(save.eq.skin); this.vm.id = null; this.streakBest = 0; this.multi = 0; this.hurtK = 0 }
  emote() { const p = this.me; if (!p?.alive || this.w.frozen && !this.menu) { if (!p?.alive) return } if (p.emoteT > this.w.t) return; p.emoteT = this.w.t + 1; this.w.ev({ e: 'emote', i: p.id, id: save.eq.emote }); this.unlock(count('emote')) }
  unlock(L) { for (const u of L) { this.hud.award(u); audio.play('buy', { v: .8 }) } }
  avatar(p) { let a = this.av.get(p.id); if (!a) { a = new Avatar(this.stage.scene, p); this.av.set(p.id, a) } return a }
  ground(p) { const a = this.av.get(p.id); if (p.ground) return a.gy = p.pos.y; if ((a.gt = (a.gt || 0) + 1) % 5 === 0 || a.gy === undefined) { const h = this.w.ray(up(p.pos, .3), { x: 0, y: -1, z: 0 }, 8, false); a.gy = h ? p.pos.y + .3 - h.t : p.pos.y - 9 } return a.gy }
  vmSound(k, v = .7) { if (k.startsWith('draw_')) { const id = k.slice(5); audio.play({ quack: 'rack', toaster: 'lever', swapper: 'bolt', bass: 'splat', gumball: 'beads', yoinker: 'lever', pistol: 'slide', banana: 'lever', bubble: 'gulp', bighead: 'inflate', potato: 'splat', trout: 'splat', mallet: 'boing', plunger: 'plunge', pan: 'pan2', baguette: 'crunch' }[id], { v: .32 }) } else audio.play(k, { v }) }
  sayVoice(a, p, v = .8) { audio.play(any(VOICE[a]), { p: up(p.pos, 1), v, r: (this.w.scale < 1 ? 1.35 : 1) * (.88 + (p.id * 37 % 10) * .035), g: 'voice' }) }

  // ---------------------------------------------------------------- events
  event(e, w) {
    if (w !== this.w) return; const P = w.players, p = P.get(e.i), me = this.me, mine = p && p === me, fx = this.vfx, S = (k, pos, o = {}) => audio.play(k, { p: pos, ...o }), H = this.hud
    switch (e.e) {
      case 'fire': {
        if (!p) return; const W = WEAPONS[e.w], id = e.w; const mz = mine ? (this.vm.fire(id, p.shots), this.vm.muzzle()) : this.muzzleOf(p); if (mine) { this.trauma = Math.min(1, this.trauma + W.shake * .30); this.punch += W.kick; const k = W.kick * (p.ads ? .55 : .8); this.input.pitch = Math.min(1.54, this.input.pitch + k * .55); this.input.yaw += (R() - .5) * k * .5; H.shot() }
        S(W.snd, mine ? null : mz, { v: mine ? .75 : 1.15, near: 4.5, far: 70, j: .05, gap: .02 }); if (id === 'quack' && p.shots % 10 === 0) S('ar_quack', mine ? null : mz, { v: .9 }); if (id === 'gumball' && p.shots % 6 === 0) S('gum2', mine ? null : mz, { v: .4 }); if (mine && !['bubble', 'gumball', 'potato'].includes(id)) setTimeout(() => S('shell', null, { v: .16, j: .2 }), 330)
        const beam = id === 'bighead', sw = id === 'swapper'; if (!['bubble', 'potato', 'gumball'].includes(id)) { fx.flash(mz, beam ? [1, .3, 1] : sw ? [.3, 1, 1] : [1, .7, .35], W.pellets ? 11 : 6, 5, .07); if (!mine) { fx.add({ ...xyz(mz), s: .28, f: any([F.muzzle, F.muzzle2, F.muzzle3]), add: 1, life: .05, r: R() * 6, cr: beam ? 4 : 7, cg: beam ? 1 : 4.5, cb: beam ? 5 : 2 }); } fx.smoke(mz, W.pellets ? 4 : 1, .28, .6, .5, .7, .3) } if (id === 'bass') fx.smoke(mz, 7, .5, .75, .6, .8, 1.5)
        const o = w.eye(p); for (const r of e.r || []) {
          let from = mz, start = o; const mark = r.length % 3 ? r[r.length - 1] : 0, n = (r.length - (mark ? 1 : 0)) / 3
          for (let i = 0; i < n; i++) {
            const a = { x: r[i * 3], y: r[i * 3 + 1], z: r[i * 3 + 2] }, L = Math.hypot(a.x - from.x, a.y - from.y, a.z - from.z)
            if (beam) { fx.beam(from, a, .09, [3, .5, 3.4], .13, F.streak); fx.beam(from, a, .03, [6, 4, 6], .1, F.light) } else if (sw) { fx.beam(from, a, .07, [.6, 4, 5], .34, F.zap); fx.beam(from, a, .05, [2, 7, 8], .16, F.light) }
            else if (R() < .8) { const d = Math.min(L, 5 + R() * 6), k = Math.max(0, Math.min(1 - d / L, R() * .4)); fx.beam(mix(from, a, k), mix(from, a, Math.min(1, k + d / L)), W.pellets ? .018 : .022, W.pellets ? [4, 2.4, 1] : [5, 3.6, 1.6], .06, F.light) }
            if (mark && i === n - 1) this.mark(start, a, mark, id); else if (i < n - 1) fx.sparks(a, 3); from = start = a
          }
        }
        break
      }
      case 'proj': if (p) { const v = va(e.o); if (e.t === 'bubble' || e.t === 'gum') { if (!mine) S(WEAPONS[e.w].snd, v, { v: .8 }) } if (e.b) S('pan', v) } break
      case 'pend': { const q = va(e.p); if (e.t === 'bubble') { S('bubble_pop', q, { v: .7 }); fx.burst(q, 7, () => ({ s: .025, f: F.dot, life: .35, g: 7, cr: .8, cg: 1, cb: 1.2 }), 2.4, .5); fx.add({ ...q, s: .2, s1: .4, f: F.ring, life: .14, a: .7, cr: .9, cg: 1, cb: 1.2 }) } else if (e.t === 'gum') fx.burst(q, 3, () => ({ s: .02, f: F.dot, life: .3, g: 9, cr: 1, cg: .5, cb: .6 }), 2, 1); break }
      case 'bounce': if (e.s > 5) S(e.t === 'gum' ? 'gum2' : e.t === 'duck' ? 'ar_quack' : 'splat', e.p, { v: e.t === 'gum' ? .3 : .6, gap: .05 }); break
      case 'stick': if (e.v != null) { const v = P.get(e.v); if (v) { S('splat', v.pos); if (v === me) { H.toast('You have a hot potato. Touch somebody.', 1.6); audio.play('ann_hurry', { g: 'voice' }) } } } break
      case 'boom': { const q = va(e.p), c = e.w === 'quack' ? [1, .85, .25] : e.w === 'bass' ? [.5, .8, 1] : e.w === 'potato' ? [1, .6, .3] : [1, .5, .18]; fx.boom(q, e.r, c); S(e.r > 3 ? any(['boom', 'boom2']) : 'boom2', q, { v: e.r > 3 ? 1.5 : .9, near: 6, far: 80 }); if (e.w === 'quack') { fx.feathers(q, 12); S('ar_quack', q) } if (e.w === 'bass') { fx.goo(q, [.6, .7, .75], 12); S('splat', q) } if (e.w === 'potato') fx.burst(q, 12, () => ({ s: .05, f: F.dirt, life: .9, g: 13, cr: .85, cg: .7, cb: .35 }), 6, 3); const h = w.ray(up(q, .2), { x: 0, y: -1, z: 0 }, 1.6, false); if (h) fx.decal({ x: q.x, y: q.y + .2 - h.t, z: q.z }, h.n, e.r * .85, F.scorch2); const d = this.cam.position.distanceTo(q); this.trauma = Math.min(1, this.trauma + clamp(1 - d / 14, 0, 1) * .8); if (w.map.water && !w.map.water.decor && Math.abs(q.y - w.map.water.y) < 1) this.stage.ripple(q.x, q.z, 1.6); break }
      case 'dmg': {
        const v = P.get(e.v), a = P.get(e.a); if (!v) break; const at = { x: v.pos.x, y: v.pos.y + (e.h ? 1.15 : .75) * w.scale, z: v.pos.z }; if (v === me) { H.hurt(e.d); this.trauma = Math.min(1, this.trauma + .12 + e.d / 160); this.hurtK = Math.min(1, (this.hurtK || 0) * .6 + .12 + e.d / 130); if (a && a !== v) H.dir(a.pos); S('hit', null, { v: .7, r: .8 }); if (e.d > 20) this.sayVoice('hurt', v, .7) } else { fx.goo(at, SKG[v.cos?.skin] || [.4, .8, .3], e.d > 25 ? 10 : 5); if (e.d > 18 && R() < .7) this.sayVoice('hurt', v, .7) }
        if (a === me && v !== me) { H.hit(e.d, e.h && !MELEE.includes(e.w)); S(e.h ? 'crit' : 'hit', null, { v: e.h ? .6 : .5, j: .03 }); this.dealt = (this.dealt || 0) + e.d } if (e.s === 'inflate') S('inflate', at, { v: .8, r: 1 + v.big * .3 }); if (e.s === 'float') S('bubble', at, { v: .5, r: 1.5 }); if (e.s === 'squash') { S('mallet', at); fx.stars(up(at, .5)) } break
      }
      case 'kill': this.onKill(e, w, P.get(e.v), P.get(e.a), me); break
      case 'spawn': { if (!p) break; const q = va(e.p); if (!e.quiet && !mine) { fx.add({ ...up(q, .8), s: .3, s1: 1.8, f: F.ring, add: 1, life: .4, cr: 1.5, cg: 2.2, cb: 1 }); fx.smoke(up(q, .4), 6, .7, .9, .8, .8); fx.stars(up(q, 1), 5) } if (mine) { this.input.yaw = e.y; this.input.pitch = 0; this.input.slot = -1; this.killer = null; this.hud.spawned(p); audio.play('spawn', { v: .5 }); this.third = false } else S('spawn', q, { v: .4 }); break }
      case 'swap': { const a = P.get(e.a), b = P.get(e.b); for (const q of [va(e.pa), va(e.pb)]) { fx.flash(up(q, 1), [.3, 1, 1], 16, 7, .2); fx.add({ ...up(q, .8), s: .2, s1: 1.7, f: F.twirl, add: 1, life: .45, vr: 12, cr: 1, cg: 4, cb: 5 }); fx.burst(up(q, .8), 14, () => ({ s: .09, f: F.zap2, add: 1, life: .35, cr: 1, cg: 4, cb: 5 }), 4) ; S('yoink_pull', q, { v: .9, r: 1.3 }) } if (a === me || b === me) { this.flashK = .5; this.post.ab.value = .03; H.toast(a === me ? 'Switcheroo!' : 'You have been switcherooed.', 1.1); if (a === me) this.unlock(count('swap')) } break }
      case 'swing': if (!p) break; S(e.x === 'spin' ? 'swing2' : e.x === 'grapple' ? 'plunge' : any(['swing', 'swing2']), mine ? null : p.pos, { v: .6 }); if (e.x === 'spin') { S('slap', p.pos, { v: .5 }); setTimeout(() => S('swing2', p.pos, { v: .5 }), 250) } if (e.x === 'bonk') { S('mallet', p.pos, { v: 1.1 }); const g = { ...p.pos }; fx.add({ ...up(g, .08), s: .4, s1: 2.6, f: F.ring, add: 1, life: .3, cr: 2, cg: 1.6, cb: .8 }); fx.smoke(up(g, .1), 9, .8, .7, .4, .9, 3); if (mine) this.trauma = .6 } if (e.x === 'grapple' && e.p) { p.grapV = va(e.p); p.grapShow = w.t + .3; S('plunge', p.grapV) } break
      case 'thwack': { const q = va(e.p); if (e.x) { S(e.w === 'pan' ? 'pan2' : e.w === 'mallet' ? 'mallet' : e.w === 'trout' ? 'slap' : 'thud', q, { v: .6 }); fx.impact(q, { x: 0, y: .3, z: 0 }) } else { S(WEAPONS[e.w].snd, q, { v: 1.1 }); fx.add({ ...q, s: .2, s1: .8, f: F.star, add: 1, life: .12, r: R() * 6, cr: 5, cg: 4, cb: 2 }); fx.stars(q, 5); if (mine) { this.trauma = Math.min(1, this.trauma + .4); this.hitstop = .05 } if (e.w === 'baguette') fx.burst(q, 10, () => ({ s: .03, f: F.dirt, life: .6, g: 12, cr: .9, cg: .65, cb: .3 }), 3, 1.5); if (e.w === 'trout') fx.splash(q, .5) } break }
      case 'clang': { const q = va(e.p); S(any(['pan', 'pan2']), q, { v: 1 }); fx.sparks(q, 14); fx.add({ ...q, s: .15, s1: .6, f: F.star2, add: 1, life: .1, cr: 6, cg: 5, cb: 3 }); break }
      case 'hold': { if (p) { S(e.n == null ? 'yoink_throw' : 'yoink_pull', mine ? null : p.pos, { v: .6 }); if (mine && e.n != null) this.vm.kick.v += 1 } break }
      case 'toss': S('yoink_throw', p?.pos, { v: 1 }); if (mine) { this.vm.fire('yoinker', 0); this.trauma += .2 } break
      case 'splat': { const q = va(e.p); S('splat', q, { v: 1.2 }); fx.goo(q, [.95, .12, .14], 26); fx.burst(q, 10, () => ({ s: .07, f: F.dirt, life: .9, g: 13, cr: .2, cg: .55, cb: .16 }), 4, 3); break }
      case 'peel': break
      case 'slip': { if (p) { S('slip', p.pos, { v: 1 }); if (mine) H.toast('Banana. Classic.', 1); fx.stars(up(p.pos, 1.2), 4) } break }
      case 'food': { if (p) { S('eat', mine ? null : p.pos, { v: .8 }); if (R() < .4) S('burp', p.pos, { v: .7 }); fx.burst(up(p.pos, .9), 7, () => ({ s: .09, f: F.heart, life: .8, vy: 1.4, cr: 1.4, cg: .3, cb: .4 }), 1.2, 1); if (mine) { H.healed(); this.unlock(count('food')) } } break }
      case 'eat': if (p) { S(any(['crunch', 'crunch2']), mine ? null : p.pos, { v: .9 }); if (mine) { this.vm.eat(); H.healed() } } break
      case 'jump': S('jump', mine ? null : p.pos, { v: mine ? .22 : .35 }); break
      case 'land': S('land', mine ? null : p.pos, { v: Math.min(1, e.v / 16) * .7 }); if (e.v > 12) fx.smoke(up(p.pos, .1), 5, .5, .7, .3, .6, 1.6); break
      case 'slide': S('slip', mine ? null : p.pos, { v: .25, r: .8 }); break
      case 'step': { if (!p) break; const wet = p.wet, s = wet ? 'splash' : w.map.surface === 'grass' ? any(['step_g1', 'step_g2']) : any(['step1', 'step2']); S(s, mine ? null : p.pos, { v: (wet ? .25 : mine ? .16 : .5), far: 22, near: 2.4 }); if (wet) { this.stage.ripple(p.pos.x, p.pos.z, .8) } break }
      case 'splash': { const q = va(e.p); S('splash', q, { v: .8 }); fx.splash(q, 1); this.stage.ripple(q.x, q.z, 1.5); break }
      case 'tramp': { S('boing', mine ? null : p.pos, { v: .8 }); if (mine) this.unlock(count('tramp')); fx.add({ ...up(p.pos, .2), s: .4, s1: 1.3, f: F.ring, life: .3, a: .8, cr: 1, cg: .5, cb: .8 }); break }
      case 'emote': { const a = p && this.av.get(p.id); if (a) { a.emote = { id: e.id, t: a.t, d: 2.6 }; if (mine) this.third = this.t + 2.6; this.sayVoice('cute', p, .9); if (R() < .3) S('v_laugh', p.pos, { v: .7, g: 'voice' }) } break }
      case 'dry': if (mine) audio.play('dry', { v: .6 }); break
      case 'nope': S('gong', P.get(e.i)?.pos, { v: .15, r: 2 }); break
      case 'flag': this.onFlag(e, w, me); break
      case 'go': H.go(); audio.play('ann_begin', { g: 'voice' }); audio.play('gong', { v: .35 }); break
      case 'over': { audio.play('gong', { v: .8 }); audio.play('ann_time', { g: 'voice' }); H.over(); this.slow = 1; break }
      case 'join': if (!w.frozen || !e.p.bot) H.feedLine([['', e.p.name + ' filled in the wrong form and is now here']]); break
      case 'left': { const q = P.get(e.i); if (q) H.feedLine([['', q.name + ' went home']]); const a = this.av.get(e.i); if (a) { a.dispose(w); this.av.delete(e.i) } break }
    }
  }
  get post() { return this.stage.post.fin.uniforms }
  onKill(e, w, v, a, me) {
    if (!v) return; const av = this.avatar(v); if (v !== me || true) av.die(w, v, e, this.fx); this.hud.kill(e, w, v, a, me); this.sayVoice('die', v, 1); this.vfx.goo(up(v.pos, .8), SKG[v.cos?.skin] || [.4, .8, .3], 16); if (R() < .25) audio.play(any(['burp', 'ribbit', 'moo']), { p: v.pos, v: .5 })
    if (v === me) { this.killer = a && a !== v ? a : null; this.deadT = 0; this.unlock([...count('death'), ...(e.w === 'fall' ? count('fall') : [])]); this.deadAt = new V3(v.pos.x, v.pos.y, v.pos.z); audio.play('fall', { v: .3 }) }
    if (a === me && v !== me) {
      audio.play('killding', { v: .7, j: 0, r: 1 + Math.min(5, a.streak) * .06 }); const L = count('kill'); if (e.h && !MELEE.includes(e.w)) L.push(...count('head')); if (MELEE.includes(e.w)) L.push(...count('melee')); if (e.w === 'yoinker') L.push(...count('throw')); if (BOOM.includes(e.w)) L.push(...count('duck')); L.push(...count('best', a.streak, true)); if (v.slipT > w.t - 2.5) L.push(...count('slip'))
      this.multi = w.t - this.multiT < 4.5 ? this.multi + 1 : 1; this.multiT = w.t; if (this.multi === 2) { audio.play('ann_multi', { g: 'voice' }); L.push(...count('multi')) } else if (this.multi === 3) audio.play('ann_combo', { g: 'voice' }); else if (this.multi > 3) audio.play('ann_breaker', { g: 'voice' }); if (a.streak === 5) audio.play('ann_flawless', { g: 'voice' }); this.unlock(L)
    }
  }
  onFlag(e, w, me) { const H = this.hud, p = w.players.get(e.i), own = me && me.team === e.n, T = TEAMS[e.n].name; if (e.m === 'take') { audio.play(own ? 'flag_lost' : 'flag', { v: .8 }); H.banner(own ? 'They have our pants' : p === me ? 'You have their pants' : 'We have their pants', own ? 1 : 0, `${p?.name || 'Somebody'} took the ${T} pants`) } else if (e.m === 'cap') { audio.play('cheer', { v: .8 }); audio.play(own ? 'flag_lost' : 'coin', { v: .7 }); H.banner(own ? 'Pants gone forever' : 'Pants secured', own ? 1 : 0, `${p?.name} brought the ${T} pants home`); this.vfx.confetti(up(va(e.p), 1.2), 60, 7); if (p) this.vfx.confetti(up(p.pos, 1.4), 50, 7); if (p === me) this.unlock(count('cap')) } else if (e.m === 'ret') { audio.play('flag', { v: .5, r: 1.3 }); H.feedLine([['', `${T} pants are back on the line`]]) } else H.feedLine([['', `${T} pants are on the floor`]]) }
  mark(from, a, kind, id) { const w = this.w, d = { x: a.x - from.x, y: a.y - from.y, z: a.z - from.z }, l = Math.hypot(d.x, d.y, d.z) || 1; d.x /= l; d.y /= l; d.z /= l; const h = w.ray({ x: a.x - d.x * .15, y: a.y - d.y * .15, z: a.z - d.z * .15 }, d, .5, kind === 2); if (!h) return; this.vfx.impact(a, h.n); if (kind === 1 && !h.prop) this.vfx.decal(a, h.n, id === 'swapper' ? .3 : id === 'toaster' ? .10 : .13, F.scorch, [.03, .025, .02]); audio.play(kind === 2 ? 'imp_wood' : this.w.map.surface === 'grass' && h.n.y > .7 ? 'imp_soft' : any(['imp_stone', 'imp_stone', 'imp_metal']), { p: a, v: .35, far: 26, gap: .04 }); if (id === 'toaster') this.vfx.burst(a, 3, () => ({ s: .03, f: F.dirt, life: .5, g: 12, cr: .8, cg: .55, cb: .25 }), 3, 1); if (this.w.map.water && !this.w.map.water.decor) { const W = this.w.map.water; if (a.y < W.y && from.y > W.y) { const k = (from.y - W.y) / (from.y - a.y), q = mix(from, a, k); this.vfx.splash(q, .35); this.stage.ripple(q.x, q.z, .7) } } }
  muzzleOf(p) { const a = this.av.get(p.id), m = a?.cur?.getObjectByName('muzzle'); if (m && a.g.visible) return m.getWorldPosition(new V3()); const o = this.w.eye(p), d = dirOf(p.yaw, p.pitch); return new V3(o.x + d.x * .7, o.y - .3 + d.y * .7, o.z + d.z * .7) }

  // ---------------------------------------------------------------- per frame
  frame(dt, alpha) {
    this.t += dt; const w = this.w, me = this.me, st = this.stage, U = this.post, cam = this.cam; if (w) { if (me?.turned !== null && me?.turned !== undefined) { this.input.yaw = me.turned; me.turned = null } if (this.menu) { this.isThird = true; this.menu(dt) } else this.view(dt, w, me, alpha) }
    const vm = !!(me?.alive && !this.isThird && !this.menu); this.vm.root.visible = vm; if (vm) { this.vm.update(dt, me, w, { dx: clampL(this.input.mdx), dy: clampL(this.input.mdy) }); me.landV = 0 } this.input.mdx = this.input.mdy = 0
    if (w) {
      for (const p of w.players.values()) { const a = this.avatar(p); const fr = me && !this.menu && w.rules.teams && p.team === me.team; const rc = w.rules.teams ? TC[p.team] : RED; a.skin.userData.u.uRim.value.copy(rc).multiplyScalar(p === me ? .1 : w.rules.teams ? 1.15 : .22); const pos = p.pos; if (p.sim && p.prev && alpha < 1) p.pos = mix(p.prev, pos, alpha); a.update(dt, p, w, { ...this.fx, hide: p === me && !this.isThird && !this.menu }); if (p.grapOn || p.grap || p.grapShow > w.t) { const f = p === me && !this.isThird ? cam.localToWorld(new V3(.2, -.25, -.5)) : new V3(p.pos.x, p.pos.y + .8, p.pos.z); if (p.grapV) st.rope(p.id, f, new V3(p.grapV.x, p.grapV.y, p.grapV.z)) } if (p.spinT > w.t && R() < .6) { const q = R() * 6.28; this.vfx.add({ x: p.pos.x + Math.cos(q) * 1.7, y: p.pos.y + .8, z: p.pos.z + Math.sin(q) * 1.7, s: .3, f: F.slash, add: .7, life: .15, r: q, cr: 1, cg: 1.5, cb: 1.8 }) } if (p.slide && p.ground && R() < .5) this.vfx.smoke(up(p.pos, .08), 1, .35, .75, .3, .5, .4); if (p.wet && Math.hypot(p.vel.x, p.vel.z) > 3 && R() < .25) this.vfx.splash({ x: p.pos.x, y: w.map.water.y, z: p.pos.z }, .3); p.pos = pos }
      st.sync(dt, w, me, { third: this.isThird }); st.ropesTick(dt)
      const hp = me?.alive ? me.hp : HP; U.low.value = lerp(U.low.value, me?.alive ? clamp(1 - hp / 32, 0, 1) : 0, .1); U.hurt.value = this.hurtK = Math.max(0, (this.hurtK || 0) - dt * 1.9); U.ab.value *= Math.exp(-dt * 6); U.flash.value = this.flashK = Math.max(0, (this.flashK || 0) - dt * 2.2); const W = w.map.water; U.water.value = W && !W.decor && cam.position.y < W.y + .03 && Math.abs(cam.position.x) < W.rect[1] ? 1 : 0
    } else { U.low.value = U.hurt.value = U.flash.value = U.water.value = 0 }
    const c = cam.position; audio.listen(c, cam.rotation.y, cam.rotation.x); this.vfx.update(dt, c); st.adapt(dt); st.render(dt, vm)
  }
  view(dt, w, me, alpha) {
    const cam = this.cam; this.trauma = Math.max(0, this.trauma - dt * 1.9); const sh = this.trauma ** 2 * save.set.shake, n = (a, b) => Math.sin(this.t * a + b) * Math.sin(this.t * a * 1.37 + b * 2); this.isThird = false
    if (me?.alive) {
      const W = WEAPONS[me.load[me.slot]], e = me.prev && alpha < 1 ? mix(me.prev, me.pos, alpha) : me.pos; this.eyeH = lerp(this.eyeH, (me.slide ? .78 : 1.27) * w.scale, 1 - Math.exp(-dt * 16)); this.punch *= Math.exp(-dt * 11); const z = me.ads ? W.zoom : 1; this.zm = lerp(this.zm || 1, z, 1 - Math.exp(-dt * (W.scope ? 26 : 15))); this.input.zoom = this.zm > 1.02 ? this.zm : 1; const sp = Math.hypot(me.vel.x, me.vel.z); this.fovK = lerp(this.fovK || 0, clamp((sp - 8) / 8, 0, 1), 1 - Math.exp(-dt * 6)); const F0 = vfov(save.set.fov, cam.aspect); cam.fov = 2 * Math.atan(Math.tan((F0 + this.fovK * 6) * Math.PI / 360) / this.zm) * 180 / Math.PI
      const step = this.smY = this.smY === undefined || Math.abs(this.smY - e.y) > 1.2 || !me.ground ? e.y : lerp(this.smY, e.y, 1 - Math.exp(-dt * 22)); this.third = this.third && this.third > this.t && Math.hypot(me.vel.x, me.vel.z) < 1 && w.t - (me.fireT || -9) > .4 ? this.third : false
      if (this.third) { this.isThird = true; const a = this.input.yaw + Math.PI * .85, o = new V3(e.x + Math.sin(a) * 2.6, e.y + 1.5, e.z + Math.cos(a) * 2.6), c = { x: e.x, y: e.y + 1.0, z: e.z }, d = o.clone().sub(c), L = d.length(); d.divideScalar(L); const h = w.ray(c, d, L, false); cam.position.copy(c).addScaledVector(d, h ? Math.max(.4, h.t - .2) : L); cam.lookAt(c.x, c.y - .15, c.z); return }
      cam.position.set(e.x, step + this.eyeH, e.z); const slip = me.slipT > w.t ? Math.sin((me.slipT - w.t) * 6.6) * .5 : 0, roll = -(me.vel.x * Math.cos(me.yaw) - me.vel.z * Math.sin(me.yaw)) * .0022; this.rl = lerp(this.rl || 0, roll + slip + (me.slide ? .035 : 0), 1 - Math.exp(-dt * 10)); cam.rotation.set(clamp(this.input.pitch + this.punch * .35 + n(41, 0) * sh * .05 + (me.squashT > w.t ? -.1 : 0), -1.56, 1.56), this.input.yaw + n(37, 2) * sh * .05, this.rl + n(33, 4) * sh * .06); if (me.squashT > w.t) cam.position.y = lerp(cam.position.y, e.y + .45, .8)
    } else if (me && this.deadAt) { // death camera: watch your own body, then whoever did it
      this.isThird = true; this.deadT += dt; const a = this.av.get(me.id), hb = a?.rag?.B?.hips?.b.translation(), o = a?.rag?.obj?.position, body = hb ? new V3(hb.x, hb.y, hb.z) : o ? o.clone() : a?.g.visible ? a.g.position.clone().add(new V3(0, .7, 0)) : this.deadAt.clone().add(new V3(0, .7, 0)); this.dm.copy(this.deadT < dt * 1.5 ? body : this.dm.lerp(body, 1 - Math.exp(-dt * 8))); const K = this.killer; let yaw = this.input.yaw; const dir = new V3(Math.sin(yaw), .55, Math.cos(yaw)).normalize(), dist = 1.2 + 2.6 * Math.min(1, this.deadT * 2), h = w.ray(this.dm, dir, dist, false); cam.position.copy(this.dm).addScaledVector(dir, h ? Math.max(.3, h.t - .2) : dist); const look = this.dm.clone(); if (K?.alive && this.deadT > 1) look.lerp(new V3(K.pos.x, K.pos.y + 1, K.pos.z), clamp((this.deadT - 1) * 1.6, 0, .9)); cam.fov = vfov(save.set.fov, cam.aspect) * .85; cam.lookAt(look)
    } else { const a = this.t * .06; cam.position.set(Math.sin(a) * 15, 8.5, Math.cos(a) * 11); cam.fov = 60; cam.lookAt(0, 1.2, 0) }
  }
}
const SKG = { swamp: [.32, .6, .2], peach: [1, .55, .4], blueberry: [.25, .4, .85], grape: [.5, .25, .75], mustard: [.9, .7, .12], bubblegum: [1, .42, .7], tiger: [1, .5, .12], cow: [.95, .92, .9], toxic: [.75, 1, .1], lava: [1, .35, .08], galaxy: [.3, .25, .8], gold: [1, .75, .2] }
const mix = (a, b, k) => ({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, z: a.z + (b.z - a.z) * k }), xyz = p => ({ x: p.x, y: p.y, z: p.z }), clampL = v => clamp(v, -.12, .12)
const vfov = (h, a) => 2 * Math.atan(Math.tan(h * Math.PI / 360) / Math.max(1.2, a)) * 180 / Math.PI
