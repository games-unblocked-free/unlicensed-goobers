import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { clone as skclone } from 'three/examples/jsm/utils/SkeletonUtils.js'
import { dress, material } from './mats.js'
import { WEAPONS } from '../sim/defs.js'
const B = import.meta.env.BASE_URL + 'models/', gl = new GLTFLoader()
export const A = { w: {}, items: {}, maps: {} }
// Blender writes an all-white COLOR_0 next to the real mask when a mesh was joined
const load = async n => { const g = await gl.loadAsync(B + n + '.glb'); g.scene.traverse(m => { const a = m.geometry?.attributes; if (a?.color_1) { a.color = a.color_1; m.geometry.deleteAttribute('color_1') } }); return g }
export async function loadCore(tick = () => {}) {
  const jobs = [load('goober').then(g => { A.goober = g.scene }), load('fparm').then(g => { A.fist = g.scene.getObjectByName('fist'); A.forearm = g.scene.getObjectByName('forearm') }), load('items').then(g => { for (const c of [...g.scene.children]) { c.position.set(0, 0, 0); dress(c, { ao: true }); A.items[c.name] = c } }), ...Object.keys(WEAPONS).map(id => load('w_' + id).then(g => { const r = g.scene.getObjectByName(id) || g.scene; dress(r, { ao: true }); r.position.set(0, 0, 0); A.w[id] = r }))]
  let n = 0; await Promise.all(jobs.map(j => j.then(() => tick(++n / jobs.length))))
}
export async function loadMap(id) {
  if (A.maps[id]) return A.maps[id]
  const [g, json, nav, lm] = await Promise.all([load(id), fetch(B + id + '.json').then(r => r.json()), fetch(B + id + '.nav.json').then(r => r.json()), new THREE.TextureLoader().loadAsync(B + id + '_lm.webp')])
  lm.flipY = false; lm.channel = 1; lm.anisotropy = 4; return A.maps[id] = { scene: g.scene, json, nav, lm }
}
export const goober = () => skclone(A.goober)
export const weapon = id => A.w[id].clone(true)
export const item = id => A.items[id].clone(true)
export function teamItem(id, mat) { const o = item(id); o.traverse(n => { if (n.isMesh && n.material.name?.startsWith('team')) n.material = mat }); return o }
export const part = (o, n) => o.getObjectByName(n)
