// Puts one recording into the sound pack, or takes the place of the one that is there.  node scripts/add-clip.mjs music/intro file.ogg seconds
import { readFileSync, writeFileSync } from 'node:fs';
const [name, file, secs] = process.argv.slice(2), at = new URL('../public/audio/solace.pack', import.meta.url), raw = readFileSync(at), n = raw.readUInt32LE(4), index = JSON.parse(raw.subarray(8, 8 + n).toString()), base = 8 + n, clips = [], next = {}; let o = 0;
index[name] = null; for (const [k, e] of Object.entries(index)) { const b = e ? raw.subarray(base + e[0], base + e[0] + e[1]) : readFileSync(file); next[k] = [o, b.length, e ? e[2] : Number(secs)]; clips.push(b); o += b.length; }
const head = Buffer.from(JSON.stringify(next)), top = Buffer.alloc(8); raw.copy(top, 0, 0, 4); top.writeUInt32LE(head.length, 4); writeFileSync(at, Buffer.concat([top, head, ...clips])); console.log(name, next[name], 'pack', Math.round((8 + head.length + o) / 1024) + ' KB');
