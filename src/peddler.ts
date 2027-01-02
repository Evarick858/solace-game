// Tally, who sells maps. She walks from settlement to settlement, and hers are the only maps that show where the three great places lie: a circle on the big map, a few words about the land inside it, and the rest is walking.
import * as THREE from 'three';
import type { Chart, Game, ItemId, Offer, Structure, StructureKind } from './api';
import { Folk, emoteShape, roomNear, type Look, type Mover } from './npcs';
import { LAIR_TEXT } from './story';
import { BIOME_NAME, SEA, hash } from './world';

type Use = { label: string; go: () => void } | null;
const COMPASS = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];
export const wayTo = (x: number, z: number, X: number, Z: number) => COMPASS[(Math.round(Math.atan2(X - x, -(Z - z)) / 0.7854) + 8) % 8];
const LORDS: Record<string, { kind: 'keep' | 'galleon' | 'nest'; boss: string; price: Partial<Record<ItemId, number>> }> = {
  map_keep: { kind: 'keep', boss: 'warden', price: { coin: 45, feather: 5, hide: 4 } }, map_galleon: { kind: 'galleon', boss: 'widow', price: { coin: 75, silk: 6, crystal_shard: 4 } }, map_nest: { kind: 'nest', boss: 'dragon', price: { coin: 110, map_scrap: 1, stardust: 2 } },
};
const LOOK: Look = { race: 'human', skin: '#a8704c', hair: '#4b2f25', style: 'long', top: '#4f7a5a', pants: '#5a4a3a', accent: '#d8573f', cape: '#3f5f6a', hat: 'wide', hatC: '#c9a86a', hold: 'staff', scarf: '#d8573f',
  extra: [[-0.3, 0.02, -0.5, 0.6, 0.56, 0.24, '#8a5f43'], [-0.26, 0.5, -0.48, 0.12, 0.52, 0.12, '#f0e2c0'], [-0.1, 0.54, -0.46, 0.12, 0.62, 0.12, '#e0cfa0'], [0.07, 0.5, -0.49, 0.12, 0.46, 0.12, '#f6ecd0'], [0.2, 0.52, -0.45, 0.1, 0.56, 0.1, '#d8c090'], [-0.26, 0.94, -0.49, 0.13, 0.06, 0.13, '#d8573f'], [0.07, 0.9, -0.5, 0.13, 0.06, 0.13, '#3f7fd0'], [-0.34, 0.24, -0.52, 0.68, 0.08, 0.28, '#5a3f3a']] };
const HELLO = ['Nine hundred and twelve steps since breakfast. Hello.', 'You again! I drew you last week. You are this little dot.', 'Mind the wet ink. That hill is not finished.', 'I do not get lost. I get thorough.', 'Rain is good for maps. It tells you which ones were lying.'];
const ABOUT = ['I walk until the land stops making sense, and then I draw that part.', 'The big three? I have stood outside all of them. Outside is the correct side.', 'I never draw the exact spot. Once I did, and somebody walked there with their eyes on the paper, and fell in it.', 'There are doors out there with no house behind them. I knocked on one. Somebody had left the soup on.'];

export class Peddler {
  private rig: Folk | null = null; private at: Structure | null = null; private pos = new THREE.Vector3(); private look = 0; private mark: THREE.Mesh | null = null; private body: Mover = { pose: 'read', speed: 0, phase: 0, t: 0, headYaw: 0, wave: 0 }; private busy = false; private reading: ItemId[] = []; private told = 0; private inside = '';
  constructor(private g: Game) { g.on(e => { if (e.k === 'gain' && /^map_(keep|galleon|nest|far|door)$/.test(e.id)) for (let i = 0; i < e.n; i++) this.reading.push(e.id); }); }
  /** unroll a map that is still in the bag */ read(id: ItemId) { if (!this.busy && !this.reading.length) this.reading.push(id); }
  /** maps that were bought just before the game was closed */ private bag = false; private left() { this.bag = true; for (const s of this.g.save.inv.slots) if (s && /^map_(keep|galleon|nest|far|door)$/.test(s.id)) for (let i = 0; i < s.n; i++) this.reading.push(s.id); }
  get charts(): Chart[] { return (this.g.save.charts ??= []); }
  info() { return this.rig ? { id: 'tally', name: 'Tally', x: this.pos.x, y: this.pos.y, z: this.pos.z } : null; }

  /* ---------- where she is today ---------- */
  /** In the first village every other day without fail; anywhere else when the dice say so. */
  private here(s: Structure) { const d = this.g.day; return s.id === 'village:0,0' ? d % 2 === 1 : hash(d, Math.floor(s.x) + Math.floor(s.z), 83) < 0.5; }
  private settle() {
    const g = this.g, p = g.hero.pos, s = g.world.structures(p.x, p.z, 60).find(q => (q.kind === 'village' || q.kind === 'kingdom') && Math.hypot(q.x - p.x, q.z - p.z) < q.r + 34 && g.dark(q.x, q.z) < 0.4) ?? null, on = s && this.here(s) ? s : null;
    if (s && !on && g.save.quest >= 7 && g.save.flags['tally:out'] !== g.day && Math.hypot(s.x - p.x, s.z - p.z) < 16 && !g.ui.open) { g.save.flags['tally:out'] = g.day; g.say('Lumi: No map seller today. She is out counting steps. Tomorrow, maybe.', 4); }
    if (on === this.at) return; this.leave(); if (!on) return;
    const a0 = hash(g.day, Math.floor(on.x), 84) * 6.283, mid = on.kind === 'kingdom' ? on.spots.find(q => q.type === 'stall') ?? on : on; let spot: [number, number, number] | null = null;
    for (let k = 0; k < 24 && !spot; k++) { const a = a0 + k * 2.4, r = 4.5 + k * 0.35, q = roomNear(g.world, mid.x + Math.sin(a) * r, mid.y, mid.z + Math.cos(a) * r, 2); if (q && !g.npcs.list().some(n => Math.hypot(n.x - q[0], n.z - q[2]) < 1.6) && [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([u, v]) => roomNear(g.world, q[0] + u, q[1], q[2] + v, 0)).length > 2) spot = q; }
    if (!spot) return; this.at = on; this.pos.set(...spot); this.rig = new Folk(LOOK); this.rig.root.position.copy(this.pos); this.rig.body.rotation.y = a0; g.scene.add(this.rig.root);
    this.mark = new THREE.Mesh(emoteShape('quest'), new THREE.MeshBasicMaterial({ vertexColors: true, depthTest: false })); this.mark.renderOrder = 8; this.mark.rotation.order = 'YXZ'; this.mark.visible = false; g.scene.add(this.mark); if (g.save.flags['tally:hi'] !== g.day) { g.save.flags['tally:hi'] = g.day; g.ui.toast('Tally, the map seller, is here today', 'map_far'); }
  }
  leave() { if (this.rig) { this.g.scene.remove(this.rig.root); this.rig.dispose(); this.rig = null; } if (this.mark) { this.g.scene.remove(this.mark); (this.mark.material as THREE.Material).dispose(); this.mark = null; } this.at = null; }

  update(dt: number) {
    const g = this.g, p = g.hero.pos; if (!this.bag) this.left(); if ((this.look -= dt) <= 0) { this.look = 1; if (!this.busy) this.settle(); this.follow(); } if (this.reading.length && !g.ui.open && !this.busy) void this.unroll(this.reading.shift()!);
    if (this.rig) this.pose(dt, Math.hypot(p.x - this.pos.x, p.z - this.pos.z) < 5);
  }
  private pose(dt: number, near: boolean) {
    const r = this.rig!, p = this.g.hero.pos, b = this.body; b.t += dt; b.wave = Math.max(0, b.wave - dt); b.pose = this.busy ? 'talk' : near ? 'idle' : 'read'; if (near) { const to = Math.atan2(p.x - this.pos.x, p.z - this.pos.z) - r.body.rotation.y; r.body.rotation.y += Math.atan2(Math.sin(to), Math.cos(to)) * Math.min(1, dt * 5); } r.pose(dt, b);
    const m = this.mark!; m.visible = !this.busy && !this.g.save.flags['met:tally']; if (m.visible) { m.position.set(this.pos.x, this.pos.y + r.height + 0.26 + Math.sin(b.t * 3) * 0.05, this.pos.z); m.rotation.set(-this.g.view.pitch, this.g.view.yaw, 0); m.scale.setScalar(1.3); }
  }
  find(): Use { const p = this.g.hero.pos; return this.rig && Math.hypot(this.pos.x - p.x, this.pos.z - p.z) < 2.2 && Math.abs(this.pos.y - p.y) < 2.5 ? { label: 'Talk to Tally', go: () => void this.talk() } : null; }

  /* ---------- what she says and sells ---------- */
  private async talk() {
    if (this.busy) return; const g = this.g, f = g.save.flags; this.busy = true; g.hero.yaw = Math.atan2(this.pos.x - g.hero.pos.x, this.pos.z - g.hero.pos.z); this.body.wave = 1.4; let on = true, t0 = performance.now(); const live = (t: number) => { if (!on || !this.rig) return; this.pose(Math.min(0.05, Math.max(0, (t - t0) / 1000)), true); t0 = t; requestAnimationFrame(live); }; requestAnimationFrame(live); // the world stands still during a talk, she does not
    const say = (text: string[], choices?: string[]) => g.ui.talk(text.map((t, i) => ({ who: 'Tally', portrait: 'tally', text: t, choices: i === text.length - 1 ? choices : undefined }))); let shop = false;
    try {
      const first = !f['met:tally'], pick = ['Show me the maps', 'Tell me about the road', 'Another time'];
      let k = await say(first ? ['Stop. Do not step back. ...Good. You were about to be lost, and I had just got you right.', 'Tally. I count steps, and I sell what comes of it. Three places out there have no road, no sign and no survivors who can draw. Except me.', 'I do not take only coin. Bring me odd things from far away. Then I know you can walk.'] : [HELLO[Math.floor(Math.random() * HELLO.length)]], pick); f['met:tally'] = 1;
      while (k === 1) k = await say([ABOUT[this.told++ % ABOUT.length]], pick); shop = k === 0;
    } finally { on = false; this.busy = false; } g.emit({ k: 'talk', npc: 'tally' }); if (shop) g.ui.trade('Tally', this.offers());
  }
  private offers(): Offer[] {
    const g = this.g, has = (k: string) => this.charts.some(c => c.k === k), l: Offer[] = [], wild = g.world.gen > 10 && !g.world.flat;
    for (const [id, L] of Object.entries(LORDS)) { const s = this.place(L.kind); if (s && !has(L.kind) && !g.save.bosses.includes(L.boss as never) && !g.save.seen.includes(s.id)) l.push({ give: L.price, get: id as ItemId, n: 1 }); }
    if (this.odd()) l.push({ give: { coin: 25, feather: 3 }, get: 'map_far', n: 1 }); if (wild ? !has('door') : !g.count('lone_door')) l.push(wild ? { give: { coin: 20 }, get: 'map_door', n: 1 } : { give: { coin: 60, light_shard: 4 }, get: 'lone_door', n: 1 });
    if (this.graves && !has('grave') && !g.save.log['land:grave']) l.push({ give: { coin: 18, bone: 4 }, get: 'map_grave', n: 1 });
    l.push({ give: { coin: 35 }, get: 'dream_candle', n: 1 }, { give: { moonfluff: 1 }, get: 'coin', n: 9 }, { give: { crystal_shard: 2 }, get: 'coin', n: 11 }, { give: { yesterlight: 3 }, get: 'coin', n: 7 }); return l;
  }
  private get graves() { return this.g.world.grave; }
  private place(k: StructureKind) { return this.g.world.landmarks().find(s => s.kind === k) ?? null; }
  /** the nearest strange place nobody has told the hero about */
  private odd(): Structure | null {
    const g = this.g, p = this.pos, skip = new Set<string>(['beacon', 'village', 'kingdom', 'keep', 'galleon', 'nest', 'cavemouth', 'camp']), had = new Set(this.charts.map(c => c.id)); for (const r of [1200, 2200, 3400]) { const s = g.world.structures(p.x, p.z, r).find(q => !skip.has(q.kind) && !g.save.seen.includes(q.id) && !had.has(q.id) && Math.hypot(q.x - p.x, q.z - p.z) > 90); if (s) return s; } return null;
  }

  /* ---------- reading a map ---------- */
  /** The land in words: what lies inside the circle, and what is different to every side of it. */
  private words(x: number, z: number): string {
    const w = this.g.world, land = (X: number, Z: number) => (w.sea(X, Z) > 0.4 && w.genHeight(Math.floor(X), Math.floor(Z)) <= SEA ? 'the Long Water' : BIOME_NAME[w.biome(Math.floor(X), Math.floor(Z))]), own = land(x, z), by = new Map<string, string[]>();
    for (const [n, a, b] of [['north', 0, -1], ['east', 1, 0], ['south', 0, 1], ['west', -1, 0]] as const) { const o = land(x + a * 420, z + b * 420); if (o !== own) by.set(o, [...(by.get(o) ?? []), n]); } const sides = [...by].map(([l, n]) => `${l} to the ${n.join(' and ')}`); return own + (sides.length ? ', with ' + sides.join(', ') : ', as far as you can see') + '.';
  }
  private async unroll(id: ItemId) {
    const g = this.g, w = g.world, p = g.hero.pos, L = LORDS[id]; if (!g.creative && !g.take(id, 1)) return; const back = (give: Partial<Record<ItemId, number>>) => { for (const [k, n] of Object.entries(give)) g.give(k as ItemId, n!, true); }, lumi = (l: string[]) => g.ui.talk(l.map(text => ({ who: 'Lumi', portrait: 'lumi', text })));
    let c: Chart | null = null, lines: string[] = [];
    if (L) { const s = this.place(L.kind); if (!s || this.charts.some(q => q.k === L.kind)) { back(L.price); return; }
      const a = hash(w.seed, L.kind.length, 85) * 6.283, d = 60 + hash(w.seed, L.kind.length, 86) * 110, x = Math.round(s.x + Math.sin(a) * d), z = Math.round(s.z + Math.cos(a) * d); c = { k: L.kind, x, z, r: 260, id: s.id, name: s.name, note: this.words(s.x, s.z), icon: L.kind }; lines = [...LAIR_TEXT[L.kind]!.lumi, `She drew a circle, ${wayTo(p.x, p.z, x, z)} of here, about ${Math.round(Math.hypot(x - p.x, z - p.z) / 100) * 100} steps. It is on our map now. We have to find the rest ourselves.`];
    } else if (id === 'map_far') { const s = this.odd(); if (!s) { back({ coin: 25, feather: 3 }); return; } c = { k: 'far', x: Math.round(s.x), z: Math.round(s.z), r: 0, id: s.id, name: s.name, note: this.words(s.x, s.z), icon: s.kind };
    } else if (id === 'map_grave') { const G = this.graves; if (!G || this.charts.some(q => q.k === 'grave')) { back({ coin: 18, bone: 4 }); return; } c = { k: 'grave', x: G[0], z: G[1], r: G[2], id: 'land:grave', name: BIOME_NAME.grave, note: 'Fog, old roads, red flowers. Day or night makes no difference.', icon: 'map_grave' }; lines = ['She gave me this one with two fingers. There is a black line all the way round it.', 'It says: they are slow. It says it twice. Underneath, smaller, it says: there are a lot of them.'];
    } else { const d = this.door(p.x, p.z); if (!d || this.charts.some(q => q.k === 'door')) { back({ coin: 20 }); return; } c = { k: 'door', x: d.x, z: d.z, r: 0, id: `door:${d.x},${d.z}`, name: 'A door with no house', note: this.words(d.x, d.z), icon: 'lone_door' }; lines = ['A door. Just a door, in a field. She drew it with a little light coming out of it.', 'I want to look at it. I do not want to look at it. Let us go and look at it.']; }
    this.charts.push(c); g.sfx('quest'); if (lines.length) await lumi(lines); g.ui.toast(`On your map: ${c.name}`, id); if (!lines.length) g.say(`Lumi: ${c.name}. ${Math.round(Math.hypot(c.x - p.x, c.z - p.z) / 10) * 10} steps, ${wayTo(p.x, p.z, c.x, c.z)}. I like the sound of it.`, 6);
  }
  /** the closest wild door not seen yet */
  private door(x: number, z: number) { const l = this.g.world.doors(x - 2600, z - 2600, x + 2600, z + 2600).filter(d => !this.g.save.flags[`door:${d.x},${d.z}`]).sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z)); return l[0] ?? null; }
  /** A map is done once its place has been found. Stepping into the circle is worth a word. */
  private follow() {
    const g = this.g, p = g.hero.pos; for (const c of [...this.charts]) {
      const d = Math.hypot(c.x - p.x, c.z - p.z), found = c.k === 'grave' ? g.world.biome(Math.floor(p.x), Math.floor(p.z)) === 'grave' : c.k === 'door' ? d < 9 : g.save.seen.includes(c.id) || (c.k !== 'far' && g.save.bosses.includes(LORDS['map_' + c.k].boss as never)); if (c.k === 'door' && found) g.save.flags[c.id] = 1;
      if (found) { this.charts.splice(this.charts.indexOf(c), 1); if (this.inside === c.id) this.inside = ''; g.xp(40); continue; } if (!c.r) continue;
      if (d < c.r && this.inside !== c.id && !g.ui.open) { this.inside = c.id; g.sfx('lumi', 0.5); g.say(`Lumi: We are inside the circle. ${c.name} is somewhere around here. Look for what does not belong.`, 6); } else if (d > c.r + 60 && this.inside === c.id) this.inside = '';
    }
  }
}
