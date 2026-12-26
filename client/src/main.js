import '@fontsource/bowlby-one/latin-400.css'
import '@fontsource/special-elite/latin-400.css'
import '@fontsource-variable/archivo/wdth.css'
import './ui/style.css'
import R from '@dimforge/rapier3d-compat'
import { initShared, texturesReady } from './gfx/mats.js'
import * as THREE from 'three'
import { loadCore, loadMap, A } from './gfx/assets.js'
import { Bot } from './sim/bots.js'
import { Nav } from './sim/nav.js'
import { audio } from './audio.js'
import { Game } from './game.js'
import { Hud } from './ui/hud.js'
import { App } from './ui/app.js'
import { save, flush } from './save.js'
const $ = s => document.querySelector(s), hud = new Hud($('#hud'))
let game; try { game = new Game($('#c'), hud) } catch (e) { $('#ui').innerHTML = '<div class="wait err"><b>No 3D here</b><p>Your browser could not start WebGL 2. Turn on hardware acceleration in its settings, or try another browser.</p></div>'; throw e }
const app = new App(game, $('#ui'), hud), q = new URLSearchParams(location.search); app.quick = q.has('quick'); window.__goobers = { game, app, save, audio, loadMap, A, THREE, Bot, Nav }
addEventListener('resize', () => game.stage.resize()); addEventListener('pointerdown', () => audio.resume())
if (matchMedia('(pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches) document.body.classList.add('touch')
initShared(); const P = [0, 0, 0]
app.boot(async tick => { const T = () => tick(P[0] * .4 + P[1] * .35 + P[2] * .25); await Promise.all([R.init(), loadCore(k => { P[0] = k; T() }), audio.load(k => { P[1] = k; T() }).catch(e => console.warn('sound', e)), loadMap('garden').then(() => { P[2] = 1; T() }), document.fonts.ready]); await texturesReady() }).catch(e => { console.error(e); app.fatal('Something fell over while loading. Refresh the page to try again.') })

// ---- fixed 60 Hz simulation, free-running picture
const DT = 1 / 60; let last = performance.now(), acc = 0
function sim(dt) { acc = Math.min(acc + dt, .25); while (acc >= DT) { acc -= DT; if (app.sess) app.sess.tick(DT, p => game.input.frame(p)); if (app.mw && game.w === app.mw) app.mt(DT) } }
let bg = false; function loop(t) { requestAnimationFrame(loop); if (bg || window.__hold) return; let dt = Math.min(.1, (t - last) / 1000); last = t; if (dt <= 0) return; if (game.hitstop > 0) { game.hitstop -= dt } sim(dt); game.frame(dt, acc / DT); app.frame(dt) }
requestAnimationFrame(loop); let owe = 0; window.__step = (n = 1, dt = DT, draw = true) => { for (let i = 0; i < n; i++) sim(dt); owe += n * dt; app.frame(n * dt); if (draw) { game.frame(Math.min(owe, .1), 1); owe = 0 } }
// a hidden host must keep the round going, and timers inside a worker are not throttled
const tk = new Worker(URL.createObjectURL(new Blob(['let i;onmessage=e=>{clearInterval(i);if(e.data)i=setInterval(()=>postMessage(0),16)}'], { type: 'text/javascript' }))); tk.onmessage = () => { if (!bg) return; const t = performance.now(); sim((t - last) / 1000); last = t }
document.addEventListener('visibilitychange', () => { bg = document.hidden; last = performance.now(); tk.postMessage(bg); if (bg) flush() })
