// Lobby server = introductions only. Once two browsers have met, everything goes over WebRTC data channels.
export const SERVER = (new URLSearchParams(location.search).get('server') || import.meta.env.VITE_LOBBY || 'https://unlicensed-goobers-lobby.robloxluauapi.workers.dev').replace(/\/$/, '')
const ICE = [{ urls: 'stun:stun.cloudflare.com:3478' }, { urls: 'stun:stun.l.google.com:19302' }]
const api = async (p, o) => { const r = await fetch(SERVER + p, { ...o, signal: AbortSignal.timeout(9000) }); if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || 'The lobby office is closed. Try again in a moment.'); return r.json() }
export const listLobbies = () => api('/lobbies')
export const createLobby = (name, priv) => api('/lobbies', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name, private: priv }) })
export const quickPlay = () => api('/quick', { method: 'POST' })
const LAN = new URLSearchParams(location.search).has('lan')

export class Net {
  constructor(h) { this.h = h; this.peers = new Map(); this.id = null; this.hostId = null; this.dead = false; this.stats = { rtt: 0, up: 0, down: 0 } }
  get isHost() { return this.id !== null && this.id === this.hostId }
  join(code, name) {
    this.code = code; return new Promise((ok, no) => {
      const ws = this.ws = new WebSocket(SERVER.replace(/^http/, 'ws') + '/ws/' + encodeURIComponent(code) + '?name=' + encodeURIComponent(name)); let got = false; const t = setTimeout(() => { if (!got) { this.close(); no(new Error('The lobby office did not pick up.')) } }, 10000)
      ws.onmessage = e => { let m; try { m = JSON.parse(e.data) } catch { return } if (m.t === 'welcome') { got = true; clearTimeout(t); this.id = m.id; this.hostId = m.host; this.meta = m.meta; this.members = new Map(m.members.map(x => [x.id, x.name])); ok(m); if (!this.isHost) this.dial() } else this.onSig(m) }
      ws.onclose = e => { clearTimeout(t); clearInterval(this.ka); if (!got) no(new Error(e.reason || (e.code === 4001 ? 'That lobby is full.' : 'That lobby does not exist any more.'))); else if (!this.dead) this.h.lobbyLost?.(e) }; this.ka = setInterval(() => { if (ws.readyState === 1) ws.send('ping') }, 25000)
    })
  }
  tell(m) { if (this.ws?.readyState === 1) this.ws.send(JSON.stringify(m)) }
  onSig(m) {
    if (m.t === 'sig') this.signal(m.from, m.d); else if (m.t === 'join') { this.members.set(m.id, m.name) } else if (m.t === 'leave') { this.members.delete(m.id); this.drop(m.id, true) } else if (m.t === 'host') { const was = this.hostId; this.hostId = m.id; for (const id of [...this.peers.keys()]) this.drop(id); this.h.hostChange?.(m.id, was); if (!this.isHost) this.dial() } else if (m.t === 'meta') this.meta = m.meta
  }
  peer(id) {
    this.drop(id); const pc = new RTCPeerConnection({ iceServers: LAN ? [] : ICE, bundlePolicy: 'max-bundle' }), p = { id, pc, q: [], open: false, sent: [] }; this.peers.set(id, p)
    pc.onicecandidate = e => { if (e.candidate) this.tell({ t: 'sig', to: id, d: { c: e.candidate.toJSON() } }) }; pc.onconnectionstatechange = () => { if (['failed', 'closed'].includes(pc.connectionState) && this.peers.get(id) === p) { this.drop(id, true); if (id === this.hostId && !this.dead) this.redial() } }; return p
  }
  wire(p, ch) {
    ch.binaryType = 'arraybuffer'; p[ch.label] = ch; ch.onopen = () => { if (p.r?.readyState === 'open' && p.u?.readyState === 'open' && !p.open) { p.open = true; clearTimeout(this.dt); this.tries = 0; this.h.open?.(p.id) } }; ch.onclose = () => { if (this.peers.get(p.id) === p) { this.drop(p.id, true); if (p.id === this.hostId && !this.dead) this.redial() } }
    ch.onmessage = e => { if (typeof e.data !== 'string' || e.data.length > 120000) return; this.stats.down += e.data.length; let m; try { m = JSON.parse(e.data) } catch { return } if (m.t === 'pi') { this.raw(p, 'u', { t: 'po', n: m.n }); return } if (m.t === 'po') { const r = performance.now() - m.n; p.rtt = p.rtt ? p.rtt * .8 + r * .2 : r; if (p.id === this.hostId) this.stats.rtt = p.rtt; return } this.h.msg?.(p.id, m) }
  }
  async dial() { // clients call the host
    clearTimeout(this.dt); if (this.isHost || this.dead) return; const p = this.peer(this.hostId); this.wire(p, p.pc.createDataChannel('r', { ordered: true })); this.wire(p, p.pc.createDataChannel('u', { ordered: false, maxRetransmits: 0 })); this.dt = setTimeout(() => { if (!p.open) this.redial() }, 9000); await p.pc.setLocalDescription(); this.tell({ t: 'sig', to: this.hostId, d: { s: p.pc.localDescription } })
  }
  redial() { this.tries = (this.tries || 0) + 1; if (this.tries > 3) { this.h.noRoute?.(); return } clearTimeout(this.dt); this.dt = setTimeout(() => this.dial(), 500 * this.tries) }
  async signal(from, d) {
    let p = this.peers.get(from); try {
      if (d.s) { if (d.s.type === 'offer') { if (!this.isHost) return; p = this.peer(from); p.pc.ondatachannel = e => this.wire(p, e.channel) } if (!p) return; await p.pc.setRemoteDescription(d.s); p.rd = true; if (d.s.type === 'offer') { await p.pc.setLocalDescription(); this.tell({ t: 'sig', to: from, d: { s: p.pc.localDescription } }) } for (const c of p.q.splice(0)) await p.pc.addIceCandidate(c) } else if (d.c && p) { if (p.rd) await p.pc.addIceCandidate(d.c); else p.q.push(d.c) }
    } catch (e) { console.warn('signal', e.message) }
  }
  raw(p, ch, m) { const c = p[ch]; if (c?.readyState !== 'open') return; if (ch === 'u' && c.bufferedAmount > 60000) return; const s = typeof m === 'string' ? m : JSON.stringify(m); this.stats.up += s.length; try { c.send(s) } catch { } }
  to(id, m, fast) { const p = this.peers.get(id); if (p?.open) this.raw(p, fast ? 'u' : 'r', m) }
  host(m, fast) { this.to(this.hostId, m, fast) }
  all(m, fast, except) { const s = JSON.stringify(m); for (const p of this.peers.values()) if (p.open && p.id !== except) this.raw(p, fast ? 'u' : 'r', s) }
  ping() { for (const p of this.peers.values()) if (p.open) this.raw(p, 'u', { t: 'pi', n: performance.now() }) }
  drop(id, tell) { const p = this.peers.get(id); if (!p) return; this.peers.delete(id); p.pc.onconnectionstatechange = null; for (const c of [p.r, p.u]) if (c) c.onclose = null; try { p.pc.close() } catch { } if (tell) this.h.gone?.(id) }
  close() { this.dead = true; clearTimeout(this.dt); clearInterval(this.ka); for (const id of [...this.peers.keys()]) this.drop(id); try { this.ws?.close(1000) } catch { } }
}
