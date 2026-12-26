import { DurableObject } from 'cloudflare:workers'
/**
 * Unlicensed Goobers lobby office.
 * Lists lobbies, lets people in, and passes WebRTC introductions between them. It never sees gameplay.
 */
const MAX = 8, CORS = { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET,POST,OPTIONS', 'access-control-allow-headers': 'content-type', 'access-control-max-age': '86400', 'cache-control': 'no-store' }
const json = (b, s = 200) => Response.json(b, { status: s, headers: CORS }), ALPHA = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'
const clean = (s, n) => String(s ?? '').replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2060-\u206f<>]/g, '').trim().slice(0, n)
const code = () => [...crypto.getRandomValues(new Uint8Array(5))].map(b => ALPHA[b % ALPHA.length]).join('')
const dir = env => env.DIRECTORY.get(env.DIRECTORY.idFromName('main')), room = (env, c) => env.LOBBY.get(env.LOBBY.idFromName(c))

export default {
  async fetch(req, env) {
    const u = new URL(req.url), p = u.pathname; if (req.method === 'OPTIONS') return new Response(null, { headers: CORS })
    try {
      const ip = req.headers.get('cf-connecting-ip') || 'local'
      if (p === '/' || p === '/health') return json({ ok: true, name: 'Unlicensed Goobers lobby office' })
      if (p === '/lobbies' && req.method === 'GET') return json({ lobbies: await dir(env).list() })
      if (p === '/lobbies' && req.method === 'POST') {
        const b = await req.json().catch(() => ({})); if (!await dir(env).allow(ip)) return json({ error: 'You are opening lobbies faster than we can stamp them. Wait a minute.' }, 429)
        const c = code(); await room(env, c).setup({ code: c, name: clean(b.name, 28) || 'Unnamed Incident', priv: !!b.private }); return json({ code: c })
      }
      if (p === '/quick' && req.method === 'POST') {
        const best = await dir(env).best(); if (best) return json({ code: best }); if (!await dir(env).allow(ip)) return json({ error: 'Too many new lobbies. Wait a minute.' }, 429)
        const c = code(); await room(env, c).setup({ code: c, name: 'Public Disturbance ' + c.slice(0, 2), priv: false }); return json({ code: c })
      }
      const m = p.match(/^\/ws\/([A-Za-z0-9]{5})$/)
      if (m) { if (req.headers.get('upgrade') !== 'websocket') return json({ error: 'Expected a WebSocket.' }, 426); return room(env, m[1].toUpperCase()).fetch(req) }
      return json({ error: 'Wrong counter. Take a number.' }, 404)
    } catch (e) { return json({ error: 'The lobby office tripped over something.' }, 500) }
  },
}

/** One row per open lobby. Rows expire if the lobby stops checking in. */
export class Directory extends DurableObject {
  constructor(s, e) { super(s, e); this.sql = s.storage.sql; this.sql.exec('CREATE TABLE IF NOT EXISTS l (code TEXT PRIMARY KEY, name TEXT, n INTEGER, info TEXT, priv INTEGER, at INTEGER)'); this.hits = new Map() }
  allow(ip) { const t = Date.now(), a = (this.hits.get(ip) || []).filter(x => t - x < 60000); if (a.length >= 8) return false; a.push(t); this.hits.set(ip, a); if (this.hits.size > 5000) this.hits.clear(); return true }
  put(r) { this.sql.exec('INSERT OR REPLACE INTO l VALUES (?,?,?,?,?,?)', r.code, r.name, r.n, JSON.stringify(r.info || {}), r.priv ? 1 : 0, Date.now()) }
  del(c) { this.sql.exec('DELETE FROM l WHERE code=?', c) }
  rows() { this.sql.exec('DELETE FROM l WHERE at<?', Date.now() - 200000); return this.sql.exec('SELECT * FROM l WHERE priv=0 AND n>0 ORDER BY n DESC, at DESC LIMIT 60').toArray() }
  list() { return this.rows().map(r => ({ code: r.code, name: r.name, n: r.n, max: MAX, ...JSON.parse(r.info) })) }
  best() { return this.rows().find(r => r.n < MAX)?.code || null }
}

/** One lobby: who is here, who is host, and a relay for connection offers. Hibernates while people play. */
export class Lobby extends DurableObject {
  constructor(s, e) { super(s, e); this.rate = new Map(); this.lost = new Map(); s.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong')); s.blockConcurrencyWhile(async () => { this.meta = await s.storage.get('meta'); this.host = await s.storage.get('host') ?? null; this.next = await s.storage.get('next') ?? 1 }) }
  async setup(m) { if (this.meta) return; this.meta = { ...m, info: {} }; await this.ctx.storage.put('meta', this.meta); await this.ctx.storage.setAlarm(Date.now() + 60000) }
  live() { return this.ctx.getWebSockets().filter(w => w.readyState === 1).map(w => ({ w, a: w.deserializeAttachment() })).filter(x => x.a).sort((a, b) => a.a.id - b.a.id) }
  async fetch(req) {
    const [c, s] = Object.values(new WebSocketPair()), no = (k, r) => { s.accept(); s.close(k, r); return new Response(null, { status: 101, webSocket: c }) }
    if (!this.meta) return no(4004, 'That lobby does not exist any more.'); const L = this.live(); if (L.length >= MAX) return no(4001, 'That lobby is full.')
    const id = this.next++, name = clean(new URL(req.url).searchParams.get('name'), 16) || 'Goober'; this.ctx.acceptWebSocket(s); s.serializeAttachment({ id, name }); if (this.host === null || !L.some(x => x.a.id === this.host)) this.host = id
    await this.ctx.storage.put({ next: this.next, host: this.host }); this.send(s, { t: 'welcome', id, host: this.host, meta: this.pub(), members: [...L.map(x => x.a), { id, name }] }); for (const x of L) this.send(x.w, { t: 'join', id, name }); await this.report(L.length + 1); return new Response(null, { status: 101, webSocket: c })
  }
  pub() { return { code: this.meta.code, name: this.meta.name, priv: this.meta.priv } }
  send(w, m) { try { w.send(JSON.stringify(m)) } catch { } }
  async webSocketMessage(ws, d) {
    if (typeof d !== 'string' || d.length > 20000) return ws.close(1009, 'Too long.'); const a = ws.deserializeAttachment(); if (!a) return; const t = Date.now(), r = this.rate.get(a.id) || { t, n: 0 }; if (t - r.t > 10000) { r.t = t; r.n = 0 } if (++r.n > 200) return ws.close(1008, 'Slow down.'); this.rate.set(a.id, r)
    let m; try { m = JSON.parse(d) } catch { return } if (!m || typeof m !== 'object') return
    if (m.t === 'sig') { const to = this.live().find(x => x.a.id === m.to); if (to && (a.id === this.host || m.to === this.host)) this.send(to.w, { t: 'sig', from: a.id, d: m.d }) }
    else if (m.t === 'info' && a.id === this.host) { this.meta.info = { map: clean(m.map, 12), mode: clean(m.mode, 6), phase: clean(m.phase, 10) }; await this.ctx.storage.put('meta', this.meta); await this.report() }
    else if (m.t === 'lost' && a.id !== this.host) { // people who cannot hear the host any more; if most agree, somebody else takes over
      this.lost.set(a.id, t); const L = this.live(), v = L.filter(x => x.a.id !== this.host && t - (this.lost.get(x.a.id) || 0) < 8000).length; if (v * 2 > L.length - 1) { this.lost.clear(); const h = L.find(x => x.a.id === this.host); if (h) { h.w.serializeAttachment(null); try { h.w.close(4002, 'Connection to the other players was lost.') } catch { } await this.left(h.a.id) } }
    }
  }
  async webSocketClose(ws) { const a = ws.deserializeAttachment(); if (!a) return; ws.serializeAttachment(null); try { ws.close() } catch { } await this.left(a.id) }
  async webSocketError(ws) { return this.webSocketClose(ws) }
  async left(id) { this.rate.delete(id); const L = this.live().filter(x => x.a.id !== id); for (const x of L) this.send(x.w, { t: 'leave', id }); if (!L.length) return this.shut(); if (id === this.host) { this.host = L[0].a.id; await this.ctx.storage.put('host', this.host); for (const x of L) this.send(x.w, { t: 'host', id: this.host }) } await this.report(L.length) }
  async report(n = this.live().length) { if (this.meta) await dir(this.env).put({ code: this.meta.code, name: this.meta.name, priv: this.meta.priv, info: this.meta.info, n }) }
  async shut() { if (this.meta) await dir(this.env).del(this.meta.code); this.meta = undefined; this.host = null; await this.ctx.storage.deleteAlarm(); await this.ctx.storage.deleteAll() }
  async alarm() { const n = this.live().length; if (!n) return this.shut(); await this.report(n); await this.ctx.storage.setAlarm(Date.now() + 60000) }
}
