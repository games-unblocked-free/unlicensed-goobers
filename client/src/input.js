import { save, store } from './save.js'
export const BINDS = { fwd: ['KeyW', 'Walk forwards'], back: ['KeyS', 'Walk backwards'], left: ['KeyA', 'Sidle left'], right: ['KeyD', 'Sidle right'], jump: ['Space', 'Jump'], crouch: ['ShiftLeft', 'Slide (while moving)'], reload: ['KeyR', 'Reload'], s1: ['Digit1', 'Primary'], s2: ['Digit2', 'Secondary'], s3: ['Digit3', 'Melee'], quick: ['KeyF', 'Quick melee'], last: ['KeyQ', 'Last weapon'], emote: ['KeyG', 'Dance'], score: ['Tab', 'Scoreboard'], chat: ['Enter', 'Chat'] }
export const keyOf = k => save.set.keys[k] || BINDS[k][0]
export const label = c => ({ ShiftLeft: 'L Shift', ShiftRight: 'R Shift', ControlLeft: 'L Ctrl', Space: 'Space', Mouse0: 'LMB', Mouse2: 'RMB', Mouse1: 'MMB' })[c] || c.replace(/^Key|^Digit/, '').replace('Arrow', '')
export class Input {
  constructor(el) {
    this.el = el; this.down = new Set(); this.yaw = 0; this.pitch = 0; this.dx = this.dy = 0; this.zoom = 1; this.slot = -1; this.on = false; this.locked = false; this.hooks = {}; this.tog = false; this.mdx = this.mdy = 0
    document.addEventListener('pointerlockchange', () => { this.locked = document.pointerLockElement === el; this.down.clear(); this.hooks.lock?.(this.locked) }); addEventListener('blur', () => this.down.clear()); addEventListener('contextmenu', e => { if (this.on) e.preventDefault() })
    document.addEventListener('mousemove', e => { if (!this.locked || !this.on) return; const mx = e.movementX, my = e.movementY; if (Math.abs(mx) > 600 || Math.abs(my) > 600) return; this.look(mx, my) })   // Chrome sometimes reports one absurd delta
    addEventListener('mousedown', e => { if (this.locked) this.press('Mouse' + e.button, e) }); addEventListener('mouseup', e => this.down.delete('Mouse' + e.button)); addEventListener('wheel', e => { if (this.locked && this.on) this.wheel = Math.sign(e.deltaY) }, { passive: true })
    addEventListener('keydown', e => { if (this.capture) { e.preventDefault(); const c = this.capture; this.capture = null; c(e.code); return } if (/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName)) return; if (this.on && (e.code === 'Tab' || e.code === 'Space' || (this.locked && !e.metaKey))) e.preventDefault(); if (!e.repeat) this.press(e.code, e) }); addEventListener('keyup', e => { this.down.delete(e.code); if (e.code === keyOf('score')) this.hooks.score?.(false) })
  }
  look(mx, my) { const s = .0021 * save.set.sens * (this.zoom > 1 ? save.set.adsSens / this.zoom : 1); this.yaw -= mx * s; this.pitch = Math.max(-1.54, Math.min(1.54, this.pitch - my * s * (save.set.invert ? -1 : 1))); this.mdx += mx * s; this.mdy += my * s }
  lock() { try { const p = this.el.requestPointerLock({ unadjustedMovement: true }); p?.catch?.(() => { try { this.el.requestPointerLock()?.catch?.(() => { }) } catch { } }) } catch { try { this.el.requestPointerLock() } catch { } } }
  unlock() { if (document.pointerLockElement) document.exitPointerLock() }
  press(c, e) { this.down.add(c); if (!this.on) return; const k = Object.keys(BINDS).find(b => keyOf(b) === c); if (c === 'Mouse2' && !save.set.holdAds) this.tog = !this.tog; if (k === 's1') this.slot = 0; else if (k === 's2') this.slot = 1; else if (k === 's3') this.slot = 2; else if (k) this.hooks[k]?.(true, e) }
  is(k) { return this.down.has(keyOf(k)) }
  /** what the simulation sees this tick */
  frame(p) {
    const act = this.on && (this.locked || this.bot); let slot = -1; if (this.slot >= 0) { if (this.slot !== p.slot) this.prevSlot = p.slot; slot = this.slot; this.slot = -1 } else if (this.wheel) { slot = (p.slot + this.wheel + 3) % 3; this.prevSlot = p.slot; this.wheel = 0 }
    if (!act) return { mx: 0, mz: 0, yaw: this.yaw, pitch: this.pitch, jump: false, crouch: false, fire: false, alt: false, reload: false, slot }
    return { mx: (this.is('right') ? 1 : 0) - (this.is('left') ? 1 : 0), mz: (this.is('fwd') ? 1 : 0) - (this.is('back') ? 1 : 0), yaw: this.yaw, pitch: this.pitch, jump: this.is('jump'), crouch: this.is('crouch') || this.down.has('ControlLeft'), fire: this.down.has('Mouse0'), alt: save.set.holdAds ? this.down.has('Mouse2') : this.tog, reload: this.is('reload'), slot }
  }
}
export function rebind(k, c) { for (const b in BINDS) if (b !== k && keyOf(b) === c) save.set.keys[b] = keyOf(k); save.set.keys[k] = c; store() }
