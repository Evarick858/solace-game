// Playing together. One laptop runs the server window and keeps the world; everybody else is a guest. The devices find each other through
// the public PeerJS server and then talk directly (WebRTC). Every guest builds the same land from the same seed, plays in it as if alone,
// and passes on what it changed: blocks and things at once (World.onOp), chests, gardens and beacons twice a second (share.ts), its own
// bag and progress every few seconds. 7.0: no monsters and animals yet, those come with 7.1.
import Peer, { type DataConnection } from 'peerjs';
import { Hero, type Act } from './actors';
import { ITEMS } from './items';
import { fixLook } from './looks';
import { SLOTS4, nothingOn } from './armor';
import { Share, mine, type Entry } from './share';
import type { ItemId, Look, Mode, SaveState, WeatherId, Worn } from './api';
import type { World, WorldOp } from './world';
import type { PixelView } from './pixel';
import type * as THREE from 'three';

export const PROTO = 3, NEWEST = 13;
/** Tells each side how it looks from outside, so that two homes can find a direct way. There is no relay: PeerJS' own ones are gone (2027). A network that forbids direct ways needs one, and it is enough if the server has it. */
const ICE = { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] };
export interface Land { name: string; seed: number; gen: number; time: number; day: number; /** which of the server's worlds */ id: string; flat: boolean }
export interface Ticket { code: string; name: string; look: Look; land: Land; at: [number, number, number, number] | null }
type Msg = { k: string } & Record<string, any>;
/** The world as the server hands it over at the door. */
export interface Welcome { id: number; land: Land; mode: Mode; op: boolean; me: Record<string, any> | null; at: Ticket['at']; edits: [number, number, number, number][]; props: [string, number, number, number, number][]; gone: [number, number][]; doc: Entry[]; weather: WeatherId; rules?: { keep?: boolean } }

/** "lumi 4827", "LUMI4827" and "Lumi-4827" are the same code. */
export function cleanCode(s: string) { const m = /^([A-Z]{3,8})(\d{4})$/.exec(s.toUpperCase().replace(/[^A-Z0-9]/g, '')); return m ? `${m[1]}-${m[2]}` : ''; }
const addressOf = (code: string) => 'k7vq-' + code.toLowerCase(), hex = (n: number) => Array.from(crypto.getRandomValues(new Uint8Array(n)), b => b.toString(16).padStart(2, '0')).join('');
/** What this device shows a server to be known again: a different one for every code. */
function token(code: string) { const k = 'solace-guest-' + code; try { let t = localStorage.getItem(k); if (!t) localStorage.setItem(k, (t = hex(16))); return t; } catch { return hex(16); } }
export const lastGuest = () => { try { return JSON.parse(localStorage.getItem('solace-guest') || 'null') as { code: string; name: string; look: Look } | null; } catch { return null; } };
const fine = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x);
export const fixLand = (l: any): Land | null => l && Number.isInteger(l.seed) && l.seed > 0 && Number.isInteger(l.gen) && l.gen > 0 && fine(l.time) && fine(l.day) ? { id: String(l.id ?? '').slice(0, 40), flat: !!l.flat, name: String(l.name ?? '').slice(0, 28) || 'Our world', seed: l.seed, gen: l.gen, time: ((l.time % 1) + 1) % 1, day: Math.max(1, Math.floor(l.day)) } : null;

const WHY: Record<string, string> = {
  none: 'Nobody is home at that code. Is the server running on the laptop, and is the code right?', net: 'No internet, or the meeting place cannot be reached. Try again in a moment.', blocked: 'Found the server, but one of the two networks blocks the way. Try another Wi-Fi or mobile data.',
  deny: 'The owner of the world said no.', kick: 'The owner of the world sent you out.', ban: 'The owner of the world does not want you back.', full: 'The world is full. Ask the owner for a chair.', old: 'This game and the server are not the same version. Update both.', twice: 'You came in from another window.', bye: 'The server was switched off.',
};

/** One wire to the server. Calls back with messages, and with an end that says why. */
class Wire {
  private peer: Peer; private c: DataConnection | null = null; private over = false; private late = 0; private buf = ''; private beat = 0; /** last sign of life */ heard = performance.now();
  constructor(private t: { code: string; name: string; look: Look }, public got: (m: Msg) => void, public end: (why: string) => void, /** only asks to be let in, does not walk in yet */ peek = false) {
    this.peer = new Peer(hex(12), { config: ICE, debug: 0 }); this.late = window.setTimeout(() => this.stop('net'), 15000);
    this.peer.on('open', () => {
      if (this.c || this.over) return; const c = (this.c = this.peer.connect(addressOf(t.code), { reliable: true, serialization: 'json' })); clearTimeout(this.late); this.late = window.setTimeout(() => this.stop('blocked'), 25000);
      c.on('open', () => { clearTimeout(this.late); this.heard = performance.now(); this.send({ k: 'hi', v: PROTO, token: token(t.code), name: t.name, look: t.look, peek }); this.beat = window.setInterval(() => this.send({ k: 'ping' }), 4000); });
      c.on('data', d => { this.heard = performance.now(); this.hear(d as Msg); }); c.on('close', () => this.stop('lost')); c.on('error', () => this.stop('lost'));
    });
    this.peer.on('error', e => { const k = (e as { type?: string }).type; if (k === 'peer-unavailable') this.stop('none'); else if (!this.c?.open) this.stop('net'); });
  }
  private hear(m: Msg) {
    if (this.over || !m || typeof m !== 'object') return;
    if (m.k === '+') { this.buf += m.s; if (!m.e) return; const all = this.buf; this.buf = ''; try { m = JSON.parse(all); } catch { this.stop('lost'); return; } }
    if (m.k === 'no') this.stop(m.why in WHY ? m.why : 'deny'); else this.got(m);
  }
  /** One message carries 16 KB at most: longer ones go in pieces. */
  send(m: Msg) { if (this.c?.open) try { const t = JSON.stringify(m); if (t.length < 4000) this.c.send(m); else for (let i = 0; i < t.length; i += 4000) this.c.send({ k: '+', s: t.slice(i, i + 4000), e: i + 4000 >= t.length ? 1 : 0 }); } catch { /* the end will be told */ } }
  /** bytes waiting: a slow line gets fewer messages, not older ones */ get behind() { return this.c?.dataChannel?.bufferedAmount ?? 0; }
  stop(why = '') { if (this.over) return; this.over = true; clearTimeout(this.late); clearInterval(this.beat); setTimeout(() => this.peer.destroy(), 250); if (why) this.end(why); }
}

/** From the title screen: knock, wait to be let in, and learn which land to grow. */
export function knock(t: { code: string; name: string; look: Look }, say: (s: string) => void): { done: Promise<Ticket | null>; cancel: () => void } {
  let cancel = () => {}; say('Looking for the server...');
  const done = new Promise<Ticket | null>(res => {
    const w = new Wire(t, m => { if (m.k === 'wait') say('Knocked. Now the owner has to let you in on the laptop.'); else if (m.k === 'ok') { const land = fixLand(m.land); w.stop(); if (!land || land.gen > NEWEST) { say(WHY.old); res(null); return; } try { localStorage.setItem('solace-guest', JSON.stringify(t)); } catch { /* asked again next time */ } const a = m.at; res({ ...t, land, at: Array.isArray(a) && a.length === 4 && a.every(fine) ? a as Ticket['at'] : null }); } }, why => { say(WHY[why] ?? 'The line broke. Try again.'); res(null); }, true);
    cancel = () => { w.stop(); res(null); };
  });
  return { done, cancel: () => cancel() };
}

/** Through the door: the whole world comes over. What arrives after it waits until the game is ready. */
export interface Inside { wire: Wire; first: Welcome; late: Msg[] }
export function walkIn(t: Ticket): Promise<Inside | string> {
  return new Promise(res => { const late: Msg[] = []; let first: Welcome | null = null; const wire: Wire = new Wire(t, m => { if (first) late.push(m); else if (m.k === 'ok') { first = m as unknown as Welcome; if (!fixLand(first.land) || first.land.gen > NEWEST) { wire.stop(); res(WHY.old); } else res({ wire, first, late }); } }, why => res(WHY[why] ?? 'The line broke. Try again.')); });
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

export interface PartyHost {
  hero: Hero; view: PixelView; scene: THREE.Scene; world: World; save: SaveState; held: () => string; worn: () => Worn; toast: (s: string) => void; hidden: () => boolean; playing: () => boolean;
  sky: (time: number, day: number, rate?: number) => void; weather: (w: WeatherId) => void; /** put hero, clock and bag into the save */ store: () => void;
  /** the line came back: take over the world as it is now */ restore: (w: Welcome) => void; /** things changed that somebody has to draw anew */ changed: (keys: string[]) => void; /** a beacon somebody else lit */ lit: (id: string, who: string) => void;
  /** an order of the owner */ act: (m: Msg) => string | void; /** come in again, as another kind of player or into a new world */ again: () => void; morning: () => void; keeper: (on: boolean) => void; sfx: (n: 'click' | 'deny' | 'lumi') => void;
}
/** Inside the world. Comes back by itself when the line breaks; until then the game stands still. */
export class Party {
  private wire: Wire | null; private friends = new Map<number, Friend>(); private box = document.createElement('div'); private note = document.createElement('div'); private lines = document.createElement('div'); private field = document.createElement('input'); private bubble = document.createElement('button');
  private next = 0; private tries = 0; private again = 0; private acts = 0; private act = ''; private secs = 0.3; on = true; private since = performance.now(); private shut = false;
  private ops: WorldOp[] = []; private share: Share; private lookIn = 0; private mineIn = 0; private slowIn = 0; private told = ''; private keep = false; private locks = new Set<string>(); private holding = ''; private opened = false; private holdIn = 0; private ask: { key: string; go: () => void } | null = null; inBed = false;
  constructor(private t: Ticket, private h: PartyHost, inside: Inside) {
    this.box.id = 'party'; this.note.className = 'pnote'; this.note.setAttribute('role', 'status'); this.note.hidden = true; this.lines.className = 'plines'; this.lines.setAttribute('role', 'log'); this.field.className = 'psay'; this.field.maxLength = 200; this.field.hidden = true; this.field.autocomplete = 'off'; this.field.spellcheck = false; this.field.enterKeyHint = 'send'; this.field.placeholder = 'Say something'; this.field.ariaLabel = 'Say something to everybody'; this.bubble.className = 'pbub'; this.bubble.type = 'button'; this.bubble.textContent = 'Chat'; this.bubble.onclick = () => this.talk();
    this.field.addEventListener('keydown', e => { e.stopPropagation(); if (e.code === 'Escape') this.hush(); else if (e.key === 'Enter') { const t = this.field.value.trim(); this.hush(); if (t) this.wire?.send({ k: 'say', t }); } }); this.field.addEventListener('keyup', e => e.stopPropagation()); this.field.addEventListener('blur', () => this.hush());
    this.box.append(this.lines, this.field, this.bubble, this.note); document.body.append(this.box); const play = h.hero.play.bind(h.hero); h.hero.play = (a, s) => { this.acts++; this.act = a; this.secs = s; play(a, s); };
    h.world.onOp = o => { this.ops.push(o); }; this.share = new Share(h.save); this.share.settle();
    addEventListener('pagehide', () => this.leave()); document.addEventListener('visibilitychange', () => { if (document.hidden) this.flush(); else if (!this.on && !this.shut) { this.tries = 0; this.open(); } });
    this.keepBag = !!inside.first.rules?.keep; this.wire = inside.wire; this.tie(inside.wire); for (const m of inside.late) this.got(m);
  }
  /** rule of the owner: nothing is lost by falling */ keepBag = false;
  get size() { return this.friends.size + 1; }
  /* ---------- the line ---------- */
  private tie(w: Wire) { w.got = m => { if (this.wire === w) this.got(m); }; w.end = why => { if (this.wire === w) this.broken(why); }; }
  private open() { clearTimeout(this.again); this.wire?.stop(); this.say(this.tries ? 'Line lost. Coming back...' : 'Joining...'); const w = new Wire(this.t, () => {}, () => {}); this.wire = w; this.tie(w); }
  private broken(why: string) {
    this.on = false; this.keep = false; this.h.keeper(false); this.locks.clear(); this.holding = ''; this.ask = null; this.inBed = false; this.clear(); if (this.shut) return; if (['deny', 'kick', 'ban', 'full', 'old', 'twice'].includes(why)) { this.shut = true; this.say(WHY[why] + ' Open the menu to go back to the title.'); this.h.sfx('deny'); return; }
    this.tries++; this.say(why === 'none' || why === 'bye' ? 'The server is off. Waiting for it...' : why === 'blocked' ? WHY.blocked : 'Line lost. Coming back...'); this.again = window.setTimeout(() => this.open(), Math.min(15000, 1500 * this.tries));
  }
  private say(s: string) { this.note.textContent = s; this.note.hidden = !s; }
  private clear() { for (const f of this.friends.values()) f.gone(this.h.scene); this.friends.clear(); }
  private got(m: Msg) {
    if (m.k === 'wait') this.say('Waiting for the owner to let you in...');
    else if (m.k === 'ok') {
      const l = fixLand(m.land); if (!l) return; if (l.id !== this.t.land.id || l.seed !== this.t.land.seed || l.gen !== this.t.land.gen || m.mode !== this.h.save.mode) { this.shut = true; this.on = false; this.wire?.stop(); this.h.again(); return; }
      this.keepBag = !!m.rules?.keep; this.ops.length = 0; this.h.restore(m as unknown as Welcome); this.share.settle(); this.told = ''; this.on = true; this.tries = 0; this.since = performance.now(); this.say(''); this.h.sky(l.time, l.day);
    } else if (m.k === 'sky' && fine(m.time) && fine(m.day)) { this.h.sky(m.time, m.day, fine(m.rate) ? m.rate : 1); if (typeof m.weather === 'string') this.h.weather(m.weather as WeatherId); }
    else if (m.k === 'at' && Array.isArray(m.a)) this.friends.get(m.a[0])?.put(m.a);
    else if (m.k === 'ops' && Array.isArray(m.l)) { for (const o of m.l as WorldOp[]) this.h.world.carry(o); this.h.changed(['w']); }
    else if (m.k === 'set' && Array.isArray(m.l)) { const l = m.l as Entry[], fresh = l.filter(([k, v]) => k.startsWith('L:') && v !== null && !this.h.save.lit.includes(k.slice(2))); this.share.take(l); this.h.changed(l.map(q => q[0])); for (const [k] of fresh) this.h.lit(k.slice(2), String(m.who ?? 'Somebody')); }
    else if (m.k === 'who' && Array.isArray(m.l)) {
      const stay = new Set<number>(); for (const q of m.l.slice(0, 8)) { if (!fine(q?.id)) continue; stay.add(q.id); if (this.friends.has(q.id)) continue; const f = new Friend(q.id, String(q.name ?? '').slice(0, 16) || 'Somebody', q.look, this.h.scene, this.box); this.friends.set(q.id, f); this.line('', performance.now() - this.since < 1500 ? `${f.name} is here` : `${f.name} joined`); }
      for (const [id, f] of this.friends) if (!stay.has(id)) { f.gone(this.h.scene); this.friends.delete(id); this.line('', `${f.name} left`); }
    } else if (m.k === 'rules') this.keepBag = !!m.keep; else if (m.k === 'keep') { this.keep = !!m.on; this.h.keeper(this.keep); } else if (m.k === 'locks' && Array.isArray(m.l)) this.locks = new Set(m.l);
    else if (m.k === 'held') { const a = this.ask; this.ask = null; if (!a || a.key !== m.key) { if (m.ok) this.wire?.send({ k: 'free', key: m.key }); } else if (!m.ok) { this.h.sfx('deny'); this.h.toast('Somebody else has it open'); } else { this.holding = a.key; this.opened = false; this.holdIn = 3; a.go(); } }
    else if (m.k === 'chat') this.line(String(m.who ?? ''), String(m.t ?? '')); else if (m.k === 'morning') { if (this.inBed) { this.inBed = false; this.h.morning(); } }
    else if (m.k === 'do') { const no = this.h.act(m); if (no) this.wire?.send({ k: 'oops', t: no }); } else if (m.k === 'again') { this.flush(); this.shut = true; this.on = false; setTimeout(() => { this.wire?.stop(); this.h.again(); }, 350); }
  }
  /* ---------- what is passed on ---------- */
  /** Everything that changed here goes out now, in an order nobody can trip over: world, shared things, own bag. */
  flush() {
    if (!this.on || !this.wire) return; if (this.ops.length) { for (let i = 0; i < this.ops.length; i += 3000) this.wire.send({ k: 'ops', l: this.ops.slice(i, i + 3000) }); this.ops = []; } const l = this.share.changes(); if (l.length) this.wire.send({ k: 'set', l });
    if (!this.h.playing()) return; this.h.store(); const me = mine(this.h.save), t = JSON.stringify(me); if (t !== this.told) { this.told = t; this.wire.send({ k: 'me', me }); }
  }
  /** Only one pair of hands in a chest. Calls back once it is ours, with everything in it as it is now. */
  hold(key: string, go: () => void) { if (!this.on) return; if (this.holding === key) { go(); return; } this.flush(); this.ask = { key, go }; this.wire!.send({ k: 'hold', key }); }
  /** somebody else has this chest open */ locked(key: string) { return this.locks.has(key) && this.holding !== key; }
  bed(on: boolean) { if (this.inBed === on) return; this.inBed = on; this.wire?.send({ k: 'bed', on: on ? 1 : 0 }); }
  /* ---------- talking ---------- */
  talk(first = '') { if (!this.on) return; this.field.hidden = false; this.field.value = first; this.box.classList.add('talking'); this.field.focus({ preventScroll: true }); }
  private hush() { if (this.field.hidden) return; this.field.hidden = true; this.field.value = ''; this.box.classList.remove('talking'); this.field.blur(); }
  line(who: string, text: string) { const p = document.createElement('p'); if (who) { const b = document.createElement('b'); b.textContent = who; p.append(b, ' '); } p.append(text.slice(0, 400)); this.lines.append(p); while (this.lines.children.length > 8) this.lines.firstChild!.remove(); setTimeout(() => p.classList.add('old'), 9000); }
  /* ---------- every frame, also while a window is open ---------- */
  update(dt: number, time: number) {
    const n = performance.now(), h = this.h.hero; for (const f of this.friends.values()) f.update(dt, time); this.tags();
    if (this.on && this.wire && n - this.wire.heard > 15000) { const w = this.wire; this.wire = null; w.stop(); this.broken('lost'); return; } if (!this.on || !this.wire) return;
    const open = this.h.hidden(); if (this.holding) { if (open) this.opened = true; else if (this.opened || (this.holdIn -= dt) < 0) { const key = this.holding; this.holding = ''; this.flush(); this.wire.send({ k: 'free', key }); } }
    if ((this.mineIn -= dt) <= 0) { this.mineIn = 6; this.lookIn = 0.5; this.flush(); } else if ((this.lookIn -= dt) <= 0) { this.lookIn = 0.5; if (this.ops.length) { this.wire.send({ k: 'ops', l: this.ops }); this.ops = []; } const l = this.share.changes(); if (l.length) this.wire.send({ k: 'set', l }); }
    if (this.keep && (this.slowIn -= dt) <= 0) { this.slowIn = 20; const l = this.share.slow(); if (l.length) this.wire.send({ k: 'set', l }); }
    if (n < this.next || !this.h.playing()) return; this.next = n + 80; if (this.ops.length) { this.wire.send({ k: 'ops', l: this.ops }); this.ops = []; } if (this.wire.behind > 20000) return; const r = (v: number) => Math.round(v * 100) / 100, w = this.h.worn();
    this.wire.send({ k: 'at', a: [r(h.pos.x), r(h.pos.y), r(h.pos.z), r(Math.atan2(Math.sin(h.yaw), Math.cos(h.yaw))), r(h.speed), (h.grounded ? 1 : 0) | (h.swimming ? 2 : 0) | (h.gliding ? 4 : 0) | (h.sprinting ? 8 : 0), this.h.held(), SLOTS4.map(s => w[s] ?? ''), this.acts, this.act, r(this.secs)] });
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
  leave() { if (this.shut) return; this.flush(); this.shut = true; this.on = false; clearTimeout(this.again); this.wire?.send({ k: 'bye' }); this.wire?.stop(); }
}
