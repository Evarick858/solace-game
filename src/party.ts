// Playing together (6.15, the small version). One laptop runs the server window and keeps the world; everybody else is a guest.
// The devices find each other through the public PeerJS server and then talk directly (WebRTC). A guest builds the same land from the
// same seed, sends where it stands, and draws the others. Nobody can change the world yet.
import Peer, { type DataConnection } from 'peerjs';
import { Hero, type Act } from './actors';
import { ITEMS } from './items';
import { fixLook } from './looks';
import { SLOTS4, nothingOn } from './armor';
import type { ItemId, Look, Worn } from './api';
import type { PixelView } from './pixel';
import type * as THREE from 'three';

export const PROTO = 1, NEWEST = 13;
/** Tells each side how it looks from outside, so that two homes can find a direct way. There is no relay: PeerJS' own ones are gone (2027). A network that forbids direct ways needs one, and it is enough if the server has it. */
const ICE = { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] };
export interface Land { name: string; seed: number; gen: number; time: number; day: number }
export interface Ticket { code: string; name: string; look: Look; land: Land; at: [number, number, number, number] | null }
type Msg = { k: string } & Record<string, any>;

/** "lumi 4827", "LUMI4827" and "Lumi-4827" are the same code. */
export function cleanCode(s: string) { const m = /^([A-Z]{3,8})(\d{4})$/.exec(s.toUpperCase().replace(/[^A-Z0-9]/g, '')); return m ? `${m[1]}-${m[2]}` : ''; }
const addressOf = (code: string) => 'k7vq-' + code.toLowerCase(), hex = (n: number) => Array.from(crypto.getRandomValues(new Uint8Array(n)), b => b.toString(16).padStart(2, '0')).join('');
/** What this device shows a server to be known again: a different one for every code. */
function token(code: string) { const k = 'solace-guest-' + code; try { let t = localStorage.getItem(k); if (!t) localStorage.setItem(k, (t = hex(16))); return t; } catch { return hex(16); } }
export const lastGuest = () => { try { return JSON.parse(localStorage.getItem('solace-guest') || 'null') as { code: string; name: string; look: Look } | null; } catch { return null; } };
const fine = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x);
export const fixLand = (l: any): Land | null => l && Number.isInteger(l.seed) && l.seed > 0 && Number.isInteger(l.gen) && l.gen > 0 && fine(l.time) && fine(l.day) ? { name: String(l.name ?? '').slice(0, 28) || 'Our world', seed: l.seed, gen: l.gen, time: ((l.time % 1) + 1) % 1, day: Math.max(1, Math.floor(l.day)) } : null;

const WHY: Record<string, string> = {
  none: 'Nobody is home at that code. Is the server running on the laptop, and is the code right?', net: 'No internet, or the meeting place cannot be reached. Try again in a moment.', blocked: 'Found the server, but one of the two networks blocks the way. Try another Wi-Fi or mobile data.',
  deny: 'The owner of the world said no.', kick: 'The owner of the world sent you out.', full: 'The world is full: four players at most.', old: 'This game and the server are not the same version. Update both.', twice: 'You came in from another window.', bye: 'The server was switched off.',
};

/** One wire to the server. Calls back with messages, and with an end that says why. */
class Wire {
  private peer: Peer; private c: DataConnection | null = null; private over = false; private late = 0; /** only asks to be let in, does not walk in yet */ peek = false; /** last sign of life */ heard = performance.now();
  constructor(private t: { code: string; name: string; look: Look }, private got: (m: Msg) => void, private end: (why: string) => void) {
    this.peer = new Peer(hex(12), { config: ICE, debug: 0 }); this.late = window.setTimeout(() => this.stop('net'), 15000);
    this.peer.on('open', () => {
      if (this.c || this.over) return; const c = (this.c = this.peer.connect(addressOf(t.code), { reliable: true, serialization: 'json' })); clearTimeout(this.late); this.late = window.setTimeout(() => this.stop('blocked'), 25000);
      c.on('open', () => { clearTimeout(this.late); this.heard = performance.now(); this.send({ k: 'hi', v: PROTO, token: token(t.code), name: t.name, look: t.look, peek: this.peek }); });
      c.on('data', d => { this.heard = performance.now(); if (this.over || !d || typeof d !== 'object') return; const m = d as Msg; if (m.k === 'no') this.stop(m.why in WHY ? m.why : 'deny'); else this.got(m); }); c.on('close', () => this.stop('lost')); c.on('error', () => this.stop('lost'));
    });
    this.peer.on('error', e => { const k = (e as { type?: string }).type; if (k === 'peer-unavailable') this.stop('none'); else if (!this.c?.open) this.stop('net'); });
  }
  send(m: Msg) { if (this.c?.open) try { this.c.send(m); } catch { /* the end will be told */ } }
  /** bytes waiting: a slow line gets fewer messages, not older ones */ get behind() { return this.c?.dataChannel?.bufferedAmount ?? 0; }
  stop(why = '') { if (this.over) return; this.over = true; clearTimeout(this.late); setTimeout(() => this.peer.destroy(), 120); if (why) this.end(why); }
}

/** From the title screen: knock, wait to be let in, and learn which land to grow. */
export function knock(t: { code: string; name: string; look: Look }, say: (s: string) => void): { done: Promise<Ticket | null>; cancel: () => void } {
  let cancel = () => {}; say('Looking for the server...');
  const done = new Promise<Ticket | null>(res => {
    const w = new Wire(t, m => { if (m.k === 'wait') say('Knocked. Now the owner has to let you in on the laptop.'); else if (m.k === 'ok') { const land = fixLand(m.land); w.stop(); if (!land || land.gen > NEWEST) { say(WHY.old); res(null); return; } try { localStorage.setItem('solace-guest', JSON.stringify(t)); } catch { /* asked again next time */ } const a = m.at; res({ ...t, land, at: Array.isArray(a) && a.length === 4 && a.every(fine) ? a as Ticket['at'] : null }); } }, why => { say(WHY[why] ?? 'The line broke. Try again.'); res(null); });
    w.peek = true; cancel = () => { w.stop(); res(null); };
  });
  return { done, cancel: () => cancel() };
}

const PAST = 160; // the others are drawn this many ms ago, so that there is always a next step to walk to
interface Shot { t: number; x: number; y: number; z: number; yaw: number; sp: number; fl: number }
class Friend {
  hero: Hero; tag: HTMLElement; private shots: Shot[] = []; private held = ''; private act = -1;
  constructor(readonly id: number, readonly name: string, look: unknown, scene: THREE.Scene, box: HTMLElement) {
    this.hero = new Hero(fixLook(look), false); this.hero.root.visible = false; scene.add(this.hero.root);
    this.tag = document.createElement('div'); this.tag.className = 'ptag'; this.tag.textContent = name; box.append(this.tag);
  }
  get here() { return this.shots.length > 0; }
  put(a: unknown[]) {
    const [, x, y, z, yaw, sp, fl, held, worn, n, act, secs] = a as any[]; if (![x, y, z, yaw, sp, fl].every(fine)) return; const h = this.hero, l = this.shots, was = l[l.length - 1];
    if (was && Math.hypot(was.x - x, was.y - y, was.z - z) > 12) l.length = 0; if (!l.length) { h.pos.set(x, y, z); h.visY = y; h.yaw = yaw; }
    l.push({ t: performance.now(), x, y, z, yaw, sp, fl }); if (l.length > 30) l.shift();
    if (held !== this.held) { this.held = held; h.equip(typeof held === 'string' && Object.hasOwn(ITEMS, held) ? { id: held as ItemId, n: 1 } : null); }
    const w: Worn = nothingOn(); if (Array.isArray(worn)) SLOTS4.forEach((s, i) => { const q = worn[i]; if (typeof q === 'string' && Object.hasOwn(ITEMS, q)) w[s] = q as never; }); h.setArmor(w);
    if (fine(n) && n !== this.act) { if (this.act >= 0 && typeof act === 'string') h.play(act as Act, Math.min(3, Math.max(0.1, fine(secs) ? secs : 0.3))); this.act = n; }
  }
  update(dt: number, time: number) {
    const l = this.shots, h = this.hero, t = performance.now() - PAST; if (!l.length) return; while (l.length > 2 && l[1].t <= t) l.shift();
    const a = l[0], b = l[1] ?? a, k = b.t > a.t ? Math.min(1, Math.max(0, (t - a.t) / (b.t - a.t))) : 1; let d = b.yaw - a.yaw; d = Math.atan2(Math.sin(d), Math.cos(d));
    h.pos.set(a.x + (b.x - a.x) * k, a.y + (b.y - a.y) * k, a.z + (b.z - a.z) * k); h.yaw = a.yaw + d * k; h.speed = a.sp + (b.sp - a.sp) * k; const f = b.fl; h.grounded = !!(f & 1); h.swimming = !!(f & 2); h.gliding = !!(f & 4); h.sprinting = !!(f & 8);
    try { h.animate(dt, time); } catch { h.cancel(); } h.root.visible = true;
  }
  gone(scene: THREE.Scene) { scene.remove(this.hero.root); this.tag.remove(); this.hero.root.traverse(o => (o as THREE.Mesh).geometry?.dispose?.()); }
}

export interface PartyHost { hero: Hero; view: PixelView; scene: THREE.Scene; held: () => string; worn: () => Worn; sky: (time: number, day: number) => void; toast: (s: string) => void; lost: (why: string) => void; hidden: () => boolean }
/** Inside the world: where everybody is. Comes back by itself when the line breaks. */
export class Party {
  private wire: Wire | null = null; private friends = new Map<number, Friend>(); private box = document.createElement('div'); private note = document.createElement('div'); private next = 0; private tries = 0; private again = 0; private acts = 0; private lastSwing = 1; private act = ''; private secs = 0.3; on = false; private since = performance.now(); private shut = false;
  constructor(private t: Ticket, private h: PartyHost) {
    this.box.id = 'party'; this.note.className = 'pnote'; this.note.setAttribute('role', 'status'); this.box.append(this.note); document.body.append(this.box); const play = h.hero.play.bind(h.hero); h.hero.play = (a, s) => { this.acts++; this.act = a; this.secs = s; play(a, s); };
    addEventListener('pagehide', () => this.leave()); document.addEventListener('visibilitychange', () => { if (!document.hidden && !this.on && !this.shut) { this.tries = 0; this.open(); } }); this.open();
  }
  get size() { return this.friends.size + 1; }
  private open() {
    clearTimeout(this.again); this.wire?.stop(); this.say(this.tries ? 'Line lost. Coming back...' : 'Joining...');
    const w: Wire = (this.wire = new Wire(this.t, m => { if (this.wire === w) this.got(m); }, why => { if (this.wire === w) this.broken(why); }));
  }
  private broken(why: string) {
    this.on = false; this.clear(); if (this.shut) return; if (['deny', 'kick', 'full', 'old', 'twice'].includes(why)) { this.shut = true; this.say(WHY[why]); this.h.lost(WHY[why]); return; }
    this.tries++; this.say(why === 'none' || why === 'bye' ? 'The server is off. Waiting for it...' : why === 'blocked' ? WHY.blocked : 'Line lost. Coming back...'); this.again = window.setTimeout(() => this.open(), Math.min(15000, 1500 * this.tries));
  }
  private say(s: string) { this.note.textContent = s; this.note.hidden = !s; }
  private clear() { for (const f of this.friends.values()) f.gone(this.h.scene); this.friends.clear(); }
  private got(m: Msg) {
    if (m.k === 'wait') this.say('Waiting for the owner to let you in...');
    else if (m.k === 'ok') { const l = fixLand(m.land); if (!l || l.seed !== this.t.land.seed || l.gen !== this.t.land.gen) { this.shut = true; this.wire?.stop(); this.h.lost('This is another world now. Go back to the title and join again.'); return; } this.on = true; this.tries = 0; this.since = performance.now(); this.say(''); this.h.sky(l.time, l.day); }
    else if (m.k === 'sky' && fine(m.time) && fine(m.day)) this.h.sky(m.time, m.day);
    else if (m.k === 'who' && Array.isArray(m.l)) {
      const stay = new Set<number>(); for (const q of m.l.slice(0, 8)) { if (!fine(q?.id)) continue; stay.add(q.id); if (this.friends.has(q.id)) continue; const f = new Friend(q.id, String(q.name ?? '').slice(0, 16) || 'Somebody', q.look, this.h.scene, this.box); this.friends.set(q.id, f); this.h.toast(performance.now() - this.since < 1500 ? `${f.name} is here` : `${f.name} joined`); }
      for (const [id, f] of this.friends) if (!stay.has(id)) { f.gone(this.h.scene); this.friends.delete(id); this.h.toast(`${f.name} left`); }
    } else if (m.k === 'at' && Array.isArray(m.a)) this.friends.get(m.a[0])?.put(m.a);
  }
  /** every frame, also while a window is open */
  update(dt: number, time: number) {
    const n = performance.now(), h = this.h.hero; for (const f of this.friends.values()) f.update(dt, time); this.tags();
    if (this.on && this.wire && n - this.wire.heard > 12000) { const w = this.wire; this.wire = null; w.stop(); this.broken('lost'); return; }
    if (!this.on || n < this.next || (this.wire?.behind ?? 0) > 20000) return; this.next = n + 80; const r = (v: number) => Math.round(v * 100) / 100, w = this.h.worn();
    this.wire!.send({ k: 'at', a: [r(h.pos.x), r(h.pos.y), r(h.pos.z), r(Math.atan2(Math.sin(h.yaw), Math.cos(h.yaw))), r(h.speed), (h.grounded ? 1 : 0) | (h.swimming ? 2 : 0) | (h.gliding ? 4 : 0) | (h.sprinting ? 8 : 0), this.h.held(), SLOTS4.map(s => w[s] ?? ''), this.acts, this.act, r(this.secs)] });
  }
  /** Names over the heads; whoever is out of sight is named at the edge of the screen, with the distance. */
  private tags() {
    this.box.classList.toggle('off', this.h.hidden()); const me = this.h.hero.pos;
    for (const f of this.friends.values()) {
      const s = f.tag; if (!f.here) { s.style.display = 'none'; continue; } const p = f.hero.pos, d = Math.hypot(p.x - me.x, p.y - me.y, p.z - me.z); let [x, y] = this.h.view.project(p.x, f.hero.visY + 1.75, p.z);
      const W = innerWidth, H = innerHeight, out = x < 50 || x > W - 50 || y < 30 || y > H - 40 || !Number.isFinite(x + y); if (out) { let a = x - W / 2, b = y - H / 2; if (!Number.isFinite(a + b) || (!a && !b)) { a = 0; b = -1; } const k = Math.min((W / 2 - 80) / Math.max(1e-3, Math.abs(a)), (H / 2 - 70) / Math.max(1e-3, Math.abs(b))); x = W / 2 + a * k; y = H / 2 + b * k; }
      s.style.display = ''; s.classList.toggle('far', out); const label = out || d > 24 ? `${f.name}, ${Math.round(d)} m` : f.name; if (s.textContent !== label) s.textContent = label; s.style.transform = `translate(${Math.round(x)}px,${Math.round(y)}px) translate(-50%,-100%)`;
    }
  }
  leave() { if (this.shut && !this.on) return; this.shut = true; this.on = false; clearTimeout(this.again); this.wire?.send({ k: 'bye' }); this.wire?.stop(); }
}
