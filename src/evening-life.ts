// What still moves in Yesterday: the light over the beacons, a swing nobody sits on, kettles, moths, and the letters people left. The land itself is in evening.ts.
import * as THREE from 'three';
import type { Game, Line, Structure } from './api';
import { itemMat, part, type Box } from './actors';
import { Cloud } from './ambience';
import { smooth } from './world';
import type { EveSpot } from './evening';

const TAU = Math.PI * 2, NEAR = 45, FAR = 450, BEAMS = 32, col = (h: string) => new THREE.Color(h);
const GOLD = col('#ffc24d'), PALE = col('#fff0c4'), ORANGE = col('#ff8a3a'), ROSE = col('#ff6a3a'), STEAM = col('#f2ece2'), SMOKE = col('#c9c2cc'), MOTH = [col('#e9dcc0'), col('#c9b08a'), col('#f4efe2')], FLY = [col('#ffd76a'), col('#ffb84a'), col('#ffeaa0')];

/* ---------- letters ---------- */
/** at: the scenes it belongs to. Nobody here knows what is coming. */
interface Letter { who: string; text: string[]; at?: string[] }
const LETTERS: Letter[] = [
  { who: 'A letter from the mayor', text: ['Brother, I sounded the horn at supper so that you would look up. Did you look up? I have bought one good candle and put it in the cupboard, for emergencies.', 'The cook asked what emergencies. I said, well, exactly. Come down on Sunday. There is pie. Osric.'] },
  { who: 'A letter from the Hollow Keep', text: ['Osric. I looked up. So did forty men, and one of them fell off the wall. He is fine.', 'I cannot come this Sunday, there is nobody else to take the gate. Next Sunday, on my word. I never left a post in my life and I will not start for a pie. Keep me a slice.'] },
  { who: 'A note on a laid table', at: ['supper', 'home', 'teahouse'], text: ['Torvald! Supper is in a BOWL. It is not a vessel, and you may not hold it up to the light. If you wipe your chair before you sit on it I will see it, and I will sing.', 'You are sitting next to me. I have arranged it. Bruna.'] },
  { who: 'A very clean letter', text: ['Dear Bruna. I have washed my hands twice and I am on my way. I have one stone left on the tray, a very small diamond. I shall cut it tomorrow, when my hands are steady.', 'They are always steady tomorrow. Torvald.'] },
  { who: 'A note under a cup', at: ['teahouse', 'home', 'washing'], text: ['Snail, your tea is poured. It has too much honey in it, as ordered. Leave the shells outside, all of them, even the one with the name.', 'You can show me where the sea has got to in the morning. Mama. (Nessa, if a neighbour is reading this. Hello, neighbour. Put it back.)'] },
  { who: 'A page from a harbour book', at: ['jetty', 'angler', 'boardwalk'], text: ['Evening. Wind: polite. Sea: wet. Fourteen ships out, thirteen home. The Marigold is down as "delayed". I leave the line open.', 'Fog bell still cracked. Will mend it tomorrow. Signed, Dov, harbour master, who has now got ink on his sandwich.'] },
  { who: 'A letter, folded small', at: ['jetty', 'boardwalk', 'teahouse', 'angler'], text: ['My love, the harbour master says you are only late. He wrote it down in his best hand, so it must be true. I have gone aboard the Marigold to wait, and put a lamp in the cabin window so you can tell her from the others.', 'The captain wants to sail with the tide. I told him the tide can have its tea first. I can wait. I am very good at it.'] },
  { who: 'A note held down by a teapot', at: ['mapmaker'], text: ['Please do not move the teapot. It is holding down the north. The map is finished except for one white patch the size of a thumb.', 'I will walk over and fill it in tomorrow, if the goose lets me have my shoes back. Idris.'] },
  { who: 'A note, slightly singed', text: ['Brannoc. Bank the fire before you go to bed, and do not hit anything after nine, the neighbours have started to hit back.', 'The hammer is yours from tomorrow. It was going to be a surprise. Act surprised. Your father.'] },
  { who: 'To the keeper on the hill', at: ['hut', 'beacon'], text: ['About the singing. The street has voted. Four of us would like you to stop. Five of us cannot sleep without it any more, so you win.', 'Could you learn a second song? No hurry. Thursday would be nice.'] },
  { who: 'A note beside two bowls', at: ['hut'], text: ['I came by with eggs, but you were halfway up the stairs, telling somebody about your day. I did not like to interrupt. You sounded happy.', 'The porridge had caught, so I took it off the fire. It is black underneath. I have set out two bowls, like you always do. I have stopped asking.'] },
  { who: 'Rules of the swing', at: ['swing', 'toys'], text: ['1. Everybody gets twenty. 2. Mina counts too slowly on purpose, so Mina does not count. 3. No jumping off. 4. Jumping off is allowed if nobody\'s mother is looking.', 'TOMORROW we find out if it goes all the way around.'] },
  { who: 'Notes for act two', at: ['stage'], text: ['The dragon must not wave to his mother. The moon must come up BEFORE the line about the moon. Somebody has sat on the sun, see to it.', 'Otherwise: marvellous. I cried, and I wrote the thing. Same time tomorrow, and bring the other boot.'] },
  { who: 'A list, in two handwritings', at: ['wedding'], text: ['Rings: blue jug. Speech: other coat. Uncle: nowhere near the punch. If it rains, we do it wet. Eleven o\'clock, and do NOT be early, it frightens the baker.', 'Underneath, smaller: I have been ready since Tuesday.'] },
  { who: 'Chalked on a slate', at: ['bakery'], text: ['Twelve loaves for the morning. I have baked thirteen. We have counted wrong on purpose every night since my grandmother, and somebody hungry always finds the mistake.', 'If that is you: it is the one on the left. Mind, it is hot.'] },
  { who: 'A note in the margin of a book', at: ['washing', 'mapmaker', 'toys'], text: ['I have stopped at chapter nineteen on purpose, so that there is something left for tomorrow. I think it was the sister.', 'If you read on without me, do not tell me. If it WAS the sister, you may cough.'] },
  { who: 'Found on the swept path', at: ['lane'], text: ['Swept the lane. Found one glove, left hand, green. It is on the gatepost. If you are missing a glove, or a hand, knock at number nine.', 'I will do the other end tomorrow. Leave the lamps on, will you? It looks so nice from the window.'] },
  { who: 'A sign on a counter', at: ['market'], text: ['Back shortly. Take what you need and put the coins in the jar. If the jar is full there is a second jar. If you have no coins, tell the melon a joke and we will call it even.', 'It has heard the one about the hen.'] },
  { who: 'Pinned to a pumpkin', at: ['garden'], text: ['One more night and she is ready. I have promised her first prize, so nobody laugh near her. The lamps are for the frost, and a little bit for company.', 'I have been gardening for forty years and I have never once got to the end of it. Isn\'t that lucky?'] },
  { who: 'A note by the door', text: ['I am only going down the road to see what everybody is looking at. Soup is on the stove. Leave the lamp in the window on for me.', 'I will be late. Only a little.'] },
];

/** When the lights go out. Later lines wait until it is close. */
const WORRY = [
  'That one blinked. ...Beacons do not blink. Do they?', 'There goes another. Maybe somebody is changing the wood. People change the wood.', 'I counted them when we got here. I am counting again. I do not like the new number.',
  'It is only the far ones. Far is good. I am a great friend of far.', 'They are not burning down. Look. They just stop.', 'That was three in a row. Tell me that was not in a row.', 'It is quiet over there now. Not sleeping quiet. The other one.',
  'I would like to go home. I know we only just sat down.', 'Stay close. Closer. I am only brave up to about here.', 'It is coming straight up the road, like somebody who knows the address.', 'That was the last hill before ours. Hold on to me. Please.',
];

/* ---------- the things themselves. Each faces +z at turn 0 ---------- */
const W1 = '#a5784e', W2 = '#8a6040', W3 = '#c59a68', DARK = '#5d4032', IRON = '#4a4656', CREAM = '#fff6e0', ROPE = '#d9c9a8';
const ball = (x: number, y: number, z: number, r: number, c: string, c2: string): Box[] => [[x - r, y - r * 0.68, z - r * 0.68, r * 2, r * 1.36, r * 1.36, c], [x - r * 0.68, y - r, z - r * 0.68, r * 1.36, r * 2, r * 1.36, c2], [x - r * 0.68, y - r * 0.68, z - r, r * 1.36, r * 1.36, r * 2, c]];
const bowl = (x: number, z: number, food: string): Box[] => [[x - 0.09, 0, z - 0.09, 0.18, 0.05, 0.18, '#8a6a9a'], [x - 0.12, 0.05, z - 0.12, 0.24, 0.07, 0.24, '#a98ab8'], [x - 0.09, 0.1, z - 0.09, 0.18, 0.035, 0.18, food]];
const plate = (x: number, z: number, k: number): Box[] => [[x - 0.1, 0, z - 0.1, 0.2, 0.025, 0.2, '#f4ead4'], [x - 0.065, 0.02, z - 0.065, 0.13, 0.03, 0.13, ['#d98a4a', '#b0584e', '#7fa35a'][k % 3]], [x + 0.12, 0, z - 0.08, 0.07, 0.11, 0.07, ['#3f9c94', '#d9654f', '#7d63b4'][k % 3]]];
const loaf = (x: number, z: number, y = 0): Box[] => [[x - 0.2, y, z - 0.11, 0.4, 0.13, 0.22, '#c98a46'], [x - 0.16, y + 0.12, z - 0.08, 0.32, 0.06, 0.16, '#e0a85e'], [x - 0.1, y + 0.17, z - 0.07, 0.04, 0.025, 0.14, '#f4d49a'], [x + 0.05, y + 0.17, z - 0.07, 0.04, 0.025, 0.14, '#f4d49a']];
type Kind = { /** one list of boxes per moving piece */ b: Box[][]; /** where pieces after the first turn */ at?: [number, number, number][]; shade?: boolean };
const KINDS: Record<string, Kind> = {
  letter: { b: [[[-0.17, 0, -0.12, 0.34, 0.02, 0.24, CREAM], [-0.17, 0.018, -0.12, 0.34, 0.008, 0.07, '#e6d6b4'], [-0.1, 0.02, 0, 0.2, 0.008, 0.02, '#8a7a8e'], [-0.1, 0.02, 0.05, 0.14, 0.008, 0.02, '#8a7a8e'], [-0.035, 0.018, -0.07, 0.07, 0.03, 0.07, '#c4453e']]] },
  keepsake: { b: [[[-0.27, 0, -0.19, 0.54, 0.26, 0.38, W2], [-0.29, 0, -0.21, 0.09, 0.27, 0.42, '#d9a84e'], [0.2, 0, -0.21, 0.09, 0.27, 0.42, '#d9a84e'], [-0.2, 0.255, -0.13, 0.4, 0.012, 0.26, '*#ffb648']], [[-0.28, 0, 0, 0.56, 0.1, 0.4, W1], [-0.22, 0.1, 0.05, 0.44, 0.05, 0.3, W3], [-0.29, 0, -0.01, 0.09, 0.13, 0.42, '#e8c06a'], [0.2, 0, -0.01, 0.09, 0.13, 0.42, '#e8c06a'], [-0.05, -0.08, 0.38, 0.1, 0.14, 0.04, '#ffe08a']]], at: [[0, 0.26, -0.2]], shade: true },
  swing: { b: [[[-0.47, -3.42, -0.02, 0.045, 3.42, 0.045, ROPE], [0.43, -3.42, -0.02, 0.045, 3.42, 0.045, ROPE], [-0.54, -3.46, -0.17, 1.08, 0.09, 0.34, W1], [-0.5, -3.38, -0.13, 1, 0.02, 0.26, W3], [-0.52, -0.07, -0.07, 0.13, 0.14, 0.14, DARK], [0.38, -0.07, -0.07, 0.13, 0.14, 0.14, DARK], [0.4, -2.1, -0.05, 0.1, 0.12, 0.1, '#d9654f'], [0.43, -2.34, -0.02, 0.05, 0.26, 0.02, '#d9654f']]], shade: true },
  kettle: { b: [[[-0.62, 0, 0.3, 0.06, 1.28, 0.06, DARK], [0.56, 0, 0.3, 0.06, 1.28, 0.06, DARK], [-0.03, 0, -0.56, 0.06, 1.28, 0.06, DARK], [-0.62, 1.24, 0.26, 1.24, 0.07, 0.1, W2], [-0.04, 1.24, -0.56, 0.08, 0.07, 0.86, W2], [-0.012, 0.95, -0.012, 0.024, 0.3, 0.024, IRON]], [[-0.18, -0.3, -0.18, 0.36, 0.25, 0.36, '#5f6e94'], [-0.14, -0.06, -0.14, 0.28, 0.06, 0.28, '#8494b8'], [-0.04, 0, -0.04, 0.08, 0.06, 0.08, '#ffce5c'], [0.16, -0.18, -0.05, 0.16, 0.08, 0.1, '#5f6e94'], [0.27, -0.16, -0.04, 0.07, 0.17, 0.08, '#8494b8']]], at: [[0, 0.96, 0]], shade: true },
  chair: { b: [[[-0.3, 0.02, -0.5, 0.06, 0.07, 1, DARK], [0.24, 0.02, -0.5, 0.06, 0.07, 1, DARK], [-0.3, 0.06, -0.62, 0.06, 0.07, 0.16, DARK], [0.24, 0.06, -0.62, 0.06, 0.07, 0.16, DARK], [-0.3, 0.06, 0.44, 0.06, 0.07, 0.16, DARK], [0.24, 0.06, 0.44, 0.06, 0.07, 0.16, DARK], [-0.29, 0.08, 0.2, 0.05, 0.62, 0.05, W2], [0.24, 0.08, 0.2, 0.05, 0.62, 0.05, W2], [-0.29, 0.08, -0.28, 0.05, 1.18, 0.05, W2], [0.24, 0.08, -0.28, 0.05, 1.18, 0.05, W2], [-0.3, 0.42, -0.27, 0.6, 0.07, 0.54, W1], [-0.25, 0.48, -0.22, 0.5, 0.06, 0.44, '#d9654f'], [-0.31, 0.68, -0.26, 0.07, 0.05, 0.54, W3], [0.24, 0.68, -0.26, 0.07, 0.05, 0.54, W3], [-0.28, 0.72, -0.27, 0.56, 0.1, 0.05, W3], [-0.28, 0.96, -0.27, 0.56, 0.1, 0.05, W3], [-0.28, 1.16, -0.28, 0.56, 0.12, 0.06, W1], [-0.33, 0.6, -0.31, 0.34, 0.62, 0.04, '#7fa39a'], [-0.33, 1.2, -0.31, 0.34, 0.05, 0.14, '#9cc0b4']]], shade: true },
  book: { b: [[[-0.25, 0, -0.17, 0.5, 0.02, 0.34, '#8a4a5a'], [-0.235, 0.02, -0.155, 0.225, 0.04, 0.31, '#f4ead4'], [0.01, 0.02, -0.155, 0.225, 0.04, 0.31, CREAM], [0.04, 0.06, -0.1, 0.16, 0.004, 0.02, '#9a8a94'], [0.04, 0.06, -0.04, 0.16, 0.004, 0.02, '#9a8a94'], [0.04, 0.06, 0.02, 0.12, 0.004, 0.02, '#9a8a94'], [-0.2, 0.06, -0.1, 0.16, 0.004, 0.02, '#9a8a94'], [-0.2, 0.06, -0.04, 0.16, 0.004, 0.02, '#9a8a94'], [-0.01, 0.055, 0.1, 0.03, 0.01, 0.16, '#d9654f']], [[0, 0, -0.15, 0.22, 0.012, 0.3, '#ffffff']]], at: [[0, 0.066, 0]] },
  places: { b: [[...plate(-0.3, 0.02, 0), ...plate(0.24, 0.04, 1), ...plate(0, -0.34, 2), ...plate(-0.04, 0.34, 1)]] },
  bowls: { b: [[...bowl(0, -0.3, '#f4e6cc'), ...bowl(0, 0.3, '#f4e6cc'), [0.05, 0.1, -0.34, 0.03, 0.03, 0.22, W3], [0.05, 0.1, 0.12, 0.03, 0.03, 0.22, W3], [0.22, 0, -0.02, 0.07, 0.18, 0.07, '#f4ead4'], [0.235, 0.18, -0.005, 0.04, 0.06, 0.04, '*#ffcf6a']]] },
  pot: { b: [[[-0.19, 0, -0.17, 0.38, 0.26, 0.34, '#b0483e'], [-0.21, 0.24, -0.19, 0.42, 0.04, 0.38, '#d9654f'], [-0.15, 0.27, -0.13, 0.3, 0.02, 0.26, '#e8b04a'], [-0.28, 0.16, -0.05, 0.1, 0.05, 0.1, IRON], [0.18, 0.16, -0.05, 0.1, 0.05, 0.1, IRON], [0.06, 0.22, -0.04, 0.04, 0.34, 0.04, W3]]] },
  bread: { b: [[...loaf(-0.14, -0.26), ...loaf(-0.12, 0.02), ...loaf(-0.14, 0.3), ...loaf(-0.1, -0.12, 0.17)]] },
  cake: { b: [[[-0.3, 0, -0.3, 0.6, 0.03, 0.6, '#d9c9a8'], [-0.24, 0.03, -0.24, 0.48, 0.2, 0.48, '#fff6f8'], [-0.25, 0.2, -0.25, 0.5, 0.04, 0.5, '#f0a0b0'], [-0.16, 0.24, -0.16, 0.32, 0.18, 0.32, '#fff6f8'], [-0.17, 0.39, -0.17, 0.34, 0.04, 0.34, '#f0a0b0'], [-0.09, 0.43, -0.09, 0.18, 0.15, 0.18, '#fff6f8'], [-0.07, 0.58, -0.02, 0.05, 0.1, 0.05, '#3b3a4c'], [0.02, 0.58, -0.02, 0.05, 0.1, 0.05, '#ffffff']]], shade: true },
  telescope: { b: [[[-0.04, 0, 0.3, 0.07, 1.06, 0.07, W2], [-0.34, 0, -0.24, 0.07, 1.06, 0.07, W2], [0.27, 0, -0.24, 0.07, 1.06, 0.07, W2], [-0.34, 0.5, -0.24, 0.68, 0.05, 0.05, DARK], [-0.13, 1.02, -0.13, 0.26, 0.1, 0.26, '#d9a84e']], [[-0.1, -0.1, -0.66, 0.2, 0.2, 0.5, '#8a5a3a'], [-0.14, -0.14, -0.2, 0.28, 0.28, 0.7, '#3f5f8a'], [-0.17, -0.17, 0.48, 0.34, 0.34, 0.16, '#e8b04a'], [-0.15, -0.15, -0.24, 0.3, 0.3, 0.08, '#e8b04a'], [-0.12, -0.12, 0.62, 0.24, 0.24, 0.03, '*#bfe6ff'], [-0.07, -0.07, -0.72, 0.14, 0.14, 0.08, IRON]]], at: [[0, 1.26, 0]], shade: true },
  snowman: { b: [[...ball(0, 0.52, 0, 0.62, '#eef3fb', '#ffffff'), ...ball(0, 1.32, 0, 0.44, '#eef3fb', '#ffffff'), [-0.05, 1.42, 0.42, 0.1, 0.1, 0.05, '#2c2a3a'], [-0.05, 1.14, 0.42, 0.1, 0.1, 0.05, '#2c2a3a'], [0.4, 1.34, -0.03, 0.62, 0.06, 0.06, DARK], [0.84, 1.36, -0.03, 0.06, 0.22, 0.06, DARK], [-0.36, 1.66, -0.32, 0.72, 0.13, 0.64, '#d9654f'], [0.18, 1.1, 0.34, 0.16, 0.6, 0.12, '#d9654f'], ...ball(1.5, 0.3, 0.9, 0.34, '#eef3fb', '#ffffff'), [1.9, 0.02, 1.3, 0.34, 0.09, 0.09, '#ff8a3c'], [2.2, 0.03, 1.32, 0.1, 0.05, 0.05, '#ffb070'], [1.1, 0, 1.6, 0.44, 0.06, 0.44, '#3b3a4c'], [1.18, 0.06, 1.68, 0.28, 0.26, 0.28, '#3b3a4c']]], shade: true },
  spade: { b: [[[-0.2, 0, -0.2, 0.34, 0.3, 0.34, '#3f9c94'], [-0.23, 0.28, -0.23, 0.4, 0.05, 0.4, '#68c4b8'], [0.34, 0.1, 0, 0.05, 0.6, 0.05, W3], [0.27, 0.68, 0, 0.19, 0.05, 0.05, W3], [0.28, -0.05, -0.01, 0.17, 0.22, 0.05, '#d9654f']]], shade: true },
  kite: { b: [[[-0.05, 0, -0.05, 0.1, 0.5, 0.1, DARK], [-0.09, 0.34, -0.09, 0.18, 0.1, 0.18, '#d9654f']], [[-0.012, -0.012, 0, 0.024, 0.024, 1, CREAM]], [[-0.1, 0.5, 0, 0.2, 0.24, 0.05, '#e8a040'], [-0.35, 0.22, 0, 0.7, 0.3, 0.05, '#d9654f'], [-0.55, -0.06, 0, 0.55, 0.3, 0.05, '#3f9c94'], [0, -0.06, 0, 0.55, 0.3, 0.05, '#e8a040'], [-0.35, -0.34, 0, 0.7, 0.3, 0.05, '#d9654f'], [-0.15, -0.6, 0, 0.3, 0.28, 0.05, '#3f9c94'], [-0.03, -1.1, 0, 0.06, 0.5, 0.03, CREAM], [-0.16, -0.86, 0, 0.32, 0.09, 0.04, '#e8a040'], [-0.13, -1.12, 0, 0.26, 0.09, 0.04, '#d9654f']]], at: [[0, 0.4, 0], [0, 6, 0]], shade: true },
  rod: { b: [[[-0.14, 0, -0.2, 0.28, 0.1, 0.28, DARK], [-0.03, 0.08, -0.16, 0.06, 0.3, 0.06, W2], [-0.025, 0.32, -0.14, 0.05, 0.1, 0.5, W3], [-0.022, 0.5, 0.3, 0.045, 0.08, 0.5, W3], [-0.02, 0.66, 0.74, 0.04, 0.07, 0.5, W3], [-0.016, 0.8, 1.18, 0.032, 0.05, 0.44, W1], [-0.06, 0.28, -0.1, 0.12, 0.12, 0.12, IRON], [-0.006, -0.2, 1.58, 0.012, 1.04, 0.012, CREAM]], [[-0.07, -0.03, -0.07, 0.14, 0.08, 0.14, CREAM], [-0.05, 0.05, -0.05, 0.1, 0.09, 0.1, '#e2483d']]], at: [[0, -0.2, 1.58]], shade: true },
  boat: { b: [[[-0.5, -0.12, -1.15, 1, 0.1, 2.1, DARK], [-0.34, -0.12, 0.95, 0.68, 0.12, 0.34, DARK], [-0.62, -0.06, -1.2, 0.12, 0.42, 2.2, W1], [0.5, -0.06, -1.2, 0.12, 0.42, 2.2, W1], [-0.65, 0.32, -1.22, 0.16, 0.07, 2.26, W3], [0.49, 0.32, -1.22, 0.16, 0.07, 2.26, W3], [-0.5, -0.06, -1.24, 1, 0.42, 0.12, W2], [-0.5, -0.04, 0.96, 0.14, 0.46, 0.36, W1], [0.36, -0.04, 0.96, 0.14, 0.46, 0.36, W1], [-0.36, -0.02, 1.28, 0.72, 0.5, 0.14, W2], [-0.12, 0, 1.4, 0.24, 0.62, 0.14, DARK], [-0.5, 0.16, -0.5, 1, 0.07, 0.28, W3], [-0.5, 0.16, 0.34, 1, 0.07, 0.28, W3], [-0.3, 0.22, -0.52, 0.5, 0.07, 0.34, '#7d63b4'], [0.3, 0.3, -0.9, 0.06, 0.06, 1.7, W3], [0.27, 0.27, -1.08, 0.12, 0.04, 0.34, W1], [-0.03, 0.5, 1.42, 0.06, 0.8, 0.06, DARK], [-0.03, 1.26, 1.16, 0.06, 0.05, 0.3, DARK], [-0.1, 0.86, 1.06, 0.2, 0.26, 0.2, '*#ffb648'], [-0.13, 1.12, 1.03, 0.26, 0.06, 0.26, IRON], [-0.11, 0.81, 1.05, 0.22, 0.05, 0.22, IRON]]], shade: true },
  float: { b: [[[-0.24, 0, -0.24, 0.48, 0.05, 0.48, W1], [-0.16, 0.05, -0.16, 0.32, 0.34, 0.32, '*#ffb85a'], [-0.18, 0.05, -0.18, 0.05, 0.38, 0.05, DARK], [0.13, 0.05, -0.18, 0.05, 0.38, 0.05, DARK], [-0.18, 0.05, 0.13, 0.05, 0.38, 0.05, DARK], [0.13, 0.05, 0.13, 0.05, 0.38, 0.05, DARK]]] },
  broom: { b: [[[-0.16, 0.02, -0.07, 0.32, 0.34, 0.14, '#e0b36a'], [-0.12, 0.34, -0.05, 0.24, 0.08, 0.1, '#b0483e'], [-0.03, 0.4, -0.03, 0.06, 1.1, 0.06, W2]]], shade: true },
  mask: { b: [[[-0.24, 0, -0.2, 0.48, 0.34, 0.4, '#5f9a5a'], [-0.18, 0.02, 0.18, 0.36, 0.2, 0.28, '#7fb873'], [-0.2, 0.3, 0.0, 0.13, 0.13, 0.14, '#ffe08a'], [0.07, 0.3, 0.0, 0.13, 0.13, 0.14, '#ffe08a'], [-0.15, 0.33, 0.13, 0.05, 0.07, 0.03, '#2c2a3a'], [0.11, 0.33, 0.13, 0.05, 0.07, 0.03, '#2c2a3a'], [-0.24, 0.32, -0.2, 0.1, 0.24, 0.1, CREAM], [0.14, 0.32, -0.2, 0.1, 0.24, 0.1, CREAM], [-0.14, -0.02, 0.42, 0.06, 0.07, 0.04, CREAM], [0.08, -0.02, 0.42, 0.06, 0.07, 0.04, CREAM]]], shade: true },
};

interface Thing { key: string; type: string; s: Structure; x: number; y: number; z: number; yaw: number; o: THREE.Group | null; /** its own clock; stands still once the dark has passed over it */ t: number; run: number; d: number; a: number; v: number; seed: number }
interface Fire { s: Structure; y: number; d: number; /** seconds since it went out; 0 = burning */ out: number; seed: number }
interface Fly { x: number; y: number; z: number; t: number; life: number; a: number; c: number }

/** a shaft without top or bottom, bright at the foot, in hard steps */
function shaft(): THREE.BufferGeometry {
  const N = 14, p: number[] = [], c: number[] = [], F = [[-0.5, 0.5, 0.5, 0.5], [0.5, 0.5, 0.5, -0.5], [0.5, -0.5, -0.5, -0.5], [-0.5, -0.5, -0.5, 0.5]];
  for (let i = 0; i < N; i++) { const a = i / N, b = (i + 1) / N, k = (1 - a) ** 1.6; for (const [x0, z0, x1, z1] of F) for (const [x, y, z] of [[x0, a, z0], [x1, a, z1], [x1, b, z1], [x0, a, z0], [x1, b, z1], [x0, b, z0]]) { p.push(x, y, z); c.push(k, k, k); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); return g;
}

export class EveningLife {
  private t = 0; private scan = 0; private things = new Map<string, Thing>(); private list: Thing[] = []; private pools: Record<string, THREE.Group[]> = {}; private geos: Record<string, THREE.Mesh[]> = {};
  private fires = new Map<string, Fire>(); private burning: Fire[] = []; private ring = 0; private seat = ''; private worry = 0; private talkT = 0; private hush = 0;
  private beam: THREE.InstancedMesh; private core: THREE.InstancedMesh; private glow: Cloud; private halo: Cloud; private mist: Cloud; private wings: Cloud; private clouds: Cloud[]; private flies: Fly[] = []; private open = new Map<string, number>(); private on = false;
  constructor(private g: Game, private h: { /** a keepsake box was opened */ keepsake(id: string, x: number, y: number, z: number): void }) {
    const geo = shaft(), make = (r: number, gr: number, b: number) => { const m = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: new THREE.Color(r, gr, b) }), BEAMS); m.frustumCulled = false; m.renderOrder = 4; m.count = 0; m.visible = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); g.scene.add(m); return m; };
    this.beam = make(0.36, 0.17, 0.05); this.core = make(0.72, 0.5, 0.26); this.glow = new Cloud(g.scene, 'glow', 260); this.halo = new Cloud(g.scene, 'halo', 130); this.mist = new Cloud(g.scene, 'mist', 90); this.wings = new Cloud(g.scene, 'flat', 90); this.clouds = [this.glow, this.halo, this.mist, this.wings];
  }

  /** Every frame while the hero is in Yesterday. front = how far from the hero lamps still burn. */
  update(dt: number, front: number): void {
    if (!(dt >= 0)) return; const g = this.g, p = g.hero.pos; this.on = true; this.t += dt; this.talkT -= dt; this.hush -= dt; if (Number.isNaN(front)) front = Infinity;
    this.search(p.x, p.z, front); if ((this.scan -= dt) <= 0) { this.scan = 0.4; this.gather(p.x, p.z); }
    for (const c of this.clouds) c.begin(); this.pillars(dt, front); this.move(dt, front); this.fly(dt, front); for (const c of this.clouds) c.end();
  }
  /** The hero left: nothing of it stays on screen, and every beacon burns again next time. */
  clear(): void {
    if (!this.on) return; this.on = false; for (const q of this.things.values()) this.put(q); this.things.clear(); this.list.length = 0; this.fires.clear(); this.burning.length = 0; this.flies.length = 0; this.open.clear(); this.ring = 0; this.seat = ''; this.scan = 0; this.worry = 0; this.talkT = 0;
    for (const c of this.clouds) { c.begin(); c.end(); } for (const m of [this.beam, this.core]) { m.count = 0; m.visible = false; }
  }

  /* ---------- the beacons on the horizon ---------- */
  /** Asks for a few cells each frame, in rings around the hero, so a walk never costs more than a moment. */
  private search(x: number, z: number, front: number) {
    const e = this.g.world.eve, [a, b] = e.cellOf(x, z), key = a + ',' + b; if (key !== this.seat) { this.seat = key; this.ring = 0; }
    for (let n = 0; n < 2 && this.ring < 9; n++, this.ring++) { const r = this.ring; for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i += Math.abs(j) === r ? 1 : Math.max(1, r * 2)) { const q = e.cell(a + i, b + j); if (q && q.scene === 'beacon' && !this.fires.has(q.s.id)) this.fires.set(q.s.id, { s: q.s, y: q.s.y + q.flame, d: 0, /* out of sight, out already */ out: Math.hypot(q.s.x - x, q.s.z - z) > front ? 99 : 0, seed: (q.k % 97) * 0.37 }); } }
  }
  private pillars(dt: number, front: number) {
    const p = this.g.hero.pos, l = this.burning; l.length = 0; let low = false;
    for (const [k, f] of this.fires) {
      f.d = Math.hypot(f.s.x - p.x, f.s.z - p.z); if (f.d > FAR + 130) { this.fires.delete(k); continue; }
      if (front === Infinity) f.out = 0; else if (f.out > 0) f.out += dt; else if (front < f.d) { f.out = 0.001; if (f.d < FAR) { low = true; this.fall(front); } }
      if (f.d < FAR && f.out < 2.4) l.push(f);
    }
    if (low && this.hush <= 0) { this.hush = 0.9; this.g.sfx('soul', 0.28 + 0.5 * smooth(FAR, 40, front)); if (front < 150) this.g.sfx('fx:dark_step', 0.5); }
    l.sort((a, b) => a.d - b.d); const n = Math.min(BEAMS, l.length), A = this.beam.instanceMatrix.array as Float32Array, C = this.core.instanceMatrix.array as Float32Array;
    for (let i = 0; i < n; i++) {
      const f = l[i], t = this.t + f.seed, u = f.out / 1.9, live = f.out === 0, fl = 1 + Math.sin(t * 7) * 0.05 + Math.sin(t * 12.7) * 0.03, edge = smooth(FAR, FAR - 50, f.d); // a far one grows out of the haze
      const w = live ? fl * edge : u < 0.16 ? 1 + u * 7 : Math.max(0, 1 - (u - 0.16) / 0.84) ** 2 * 2, h = (62 + f.d * 0.16) * (live ? 1 : u < 0.16 ? 1 : Math.max(0, 1 - (u - 0.16) / 0.84) ** 3), wide = Math.max(1.5, f.d * 0.013) * w;
      this.set(A, i, f.s.x, f.y, f.s.z, wide, h); this.set(C, i, f.s.x, f.y, f.s.z, Math.max(0.5, f.d * 0.0052) * w, h * 0.86);
      const r = Math.max(4.5, f.d * 0.07) * (live ? fl : w), y = f.y + Math.min(3, f.d * 0.012); if (r > 0.05) { this.halo.add(f.s.x, y, f.s.z, r, r, r, ORANGE, 0.34 * edge); this.halo.add(f.s.x, y, f.s.z, r * 0.45, r * 0.45, r * 0.45, GOLD, 0.6 * edge); }
      if (f.d > 70) { const s = Math.max(0.7, f.d * 0.008) * (live ? 1 : w * 0.7); if (s > 0.05) this.glow.add(f.s.x, f.y + s * 0.3, f.s.z, s, s, s, PALE, 1.1, t * 0.3); }
      else if (live) this.flame(f, t); else if (Math.random() < dt * 30) this.g.bits.spark(f.s.x, f.y + 0.4, f.s.z, Math.random() * 2 - 1, 1.5, Math.random() * 2 - 1, '#8a6ab8', 0.9, 0.1, 5);
    }
    for (const m of [this.beam, this.core]) { m.count = n; m.visible = n > 0; const a = m.instanceMatrix; a.clearUpdateRanges(); a.addUpdateRange(0, n * 16); a.needsUpdate = true; }
  }
  private set(a: Float32Array, i: number, x: number, y: number, z: number, w: number, h: number) { const j = i * 16; a.fill(0, j, j + 16); a[j] = w; a[j + 5] = h; a[j + 10] = w; a[j + 12] = x; a[j + 13] = y; a[j + 14] = z; a[j + 15] = 1; }
  /** blocky fire, leaning with the wind towards the tip */
  private flame(f: Fire, t: number) {
    const { x, z } = f.s, fl = (n: number) => 1 + Math.sin(t * 9 + n * 2.1) * 0.13 + Math.sin(t * 15.3 + n) * 0.08, tier = (h: number, w: number, d: number, c: THREE.Color, n: number) => this.glow.add(x + Math.sin(t * 6 + n) * 0.06 * h, f.y + h, z - Math.sin(t * 5 + n) * 0.05 * h, w * fl(n), d, w * fl(n + 3), c, 1.1, t * 0.5 + n * 0.35);
    tier(0.12, 1.05, 0.4, ROSE, 1); tier(0.5, 0.9, 0.5, ORANGE, 2); tier(0.62, 0.62, 0.6, GOLD, 3); tier(1.05, 0.52, 0.5, GOLD, 4); tier(0.72, 0.36, 0.9, PALE, 5); tier(1.5, 0.3, 0.44, ORANGE, 6); tier(1.9, 0.16, 0.3, ROSE, 7);
    for (let i = 0; i < 6; i++) { const u = (t * 0.4 + i * 0.37) % 1, a = i * 2.4 + t * 0.6, s = 0.15 * (1 - u); this.glow.add(x + Math.sin(a) * (0.3 + u * 0.6), f.y + 1 + u * 4, z + Math.cos(a) * (0.3 + u * 0.6), s, s, s, i % 3 ? GOLD : PALE, 1.1, a); }
  }
  /** One of them has just gone out. */
  private fall(front: number) {
    if (this.talkT > 0 || this.worry >= WORRY.length || this.g.ui.open) return; const n = WORRY.length, near = Math.floor(smooth(FAR, 50, front) * (n - 1)); if (this.worry > near + 3) return; // the worst lines wait until it is close
    this.worry = Math.max(this.worry, near - 1); this.talkT = 25; this.g.say('Lumi: ' + WORRY[this.worry++], 5); this.g.sfx('lumi', 0.4);
  }

  /* ---------- things near the hero ---------- */
  private gather(x: number, z: number) {
    const w = this.g.world, near = w.eve.around(x, z, NEAR);
    for (const s of near) { const l = s.spots; for (let i = 0; i < l.length; i++) { const q = l[i] as EveSpot, key = s.id + '#' + i; if (this.things.has(key) || Math.hypot(q.x - x, q.z - z) > NEAR) continue; const seed = ((q.x * 7.3 + q.z * 3.1) % 50 + 50) % 50; this.things.set(key, { key, type: q.type, s, x: q.x, y: q.y, z: q.z, yaw: (q.rot ?? 0) * Math.PI / 2, o: null, t: seed, run: 1, d: 0, a: 0, v: 0, seed }); } }
    for (const [k, q] of this.things) { q.d = Math.hypot(q.x - x, q.z - z); if (q.d > NEAR + 6) { this.put(q); this.things.delete(k); } else if (!q.o && KINDS[q.type]) this.take(q); }
    this.list = [...this.things.values()].sort((a, b) => a.d - b.d);
  }
  private take(q: Thing) {
    const K = KINDS[q.type], free = this.pools[q.type]; let o = free?.pop(); if (!o) { const src = (this.geos[q.type] ??= K.b.map(b => { const m = part(b, itemMat); m.castShadow = !!K.shade; return m; })); o = new THREE.Group(); src.forEach((m, i) => { const c = m.clone(); if (i) c.position.set(...K.at![i - 1]); o!.add(c); }); o.rotation.order = 'YXZ'; }
    o.position.set(q.x, q.y, q.z); o.rotation.set(0, q.yaw + (q.type === 'letter' ? Math.sin(q.seed) * 0.6 : q.type === 'broom' ? 0.5 : 0), 0); o.visible = true; q.o = o; this.g.scene.add(o); if (q.type === 'keepsake') o.children[1].rotation.x = this.opened(q.s) ? -1.9 : 0; if (q.type === 'broom') o.rotation.z = 0.16;
  }
  private put(q: Thing) { if (!q.o) return; this.g.scene.remove(q.o); (this.pools[q.type] ??= []).push(q.o); q.o = null; }
  private opened(s: Structure) { return !!this.g.save.flags['keep:' + s.id]; }
  private read(s: Structure) { return !!this.g.save.flags['page:' + s.id]; }

  /** rising puffs. n of them, r wide, going up h */
  private steam(x: number, y: number, z: number, t: number, n: number, r: number, h: number, c = STEAM) { for (let i = 0; i < n; i++) { const u = (t * 0.34 + i / n) % 1, s = r * (0.35 + u * 1.1) * Math.min(1, u * 5, (1 - u) * 2.4); if (s > 0.02) this.mist.add(x + Math.sin(t * 0.9 + i * 2.3 + u * 3) * 0.12 * (0.3 + u) + u * u * h * 0.22, y + u * h, z + Math.cos(t * 0.7 + i) * 0.08, s, s, s, c); } }
  private move(dt: number, front: number) {
    const p = this.g.hero.pos; let lamps = 0;
    for (const q of this.list) {
      q.d = Math.hypot(q.x - p.x, q.z - p.z); const on = q.d < front; q.run += ((on ? 1 : 0) - q.run) * Math.min(1, dt * 1.4); const run = q.run; q.t += dt * run; const t = q.t, o = q.o;
      switch (q.type) {
        case 'swing': { // a real pendulum with somebody's push in it. Stand beside it and it runs out, as if they had just hopped off
          const want = on ? (q.d < 2.6 ? 0.04 : 0.42 + Math.sin(t * 0.21) * 0.1) : 0; q.a += (want - q.a) * Math.min(1, dt * (want < q.a ? 0.5 : 0.35)); q.v += dt * 1.72; if (o) { o.rotation.x = Math.sin(q.v) * q.a; o.rotation.z = Math.sin(q.v * 0.5 + 1) * q.a * 0.05; } break; }
        case 'chair': if (o) { const a = Math.sin(t * 1.9) * 0.13 * (0.75 + 0.25 * Math.sin(t * 0.3)) * run; o.rotation.x = a; o.position.y = q.y + Math.abs(a) * 0.12; } break;
        case 'book': if (o) { const u = (t * 0.19) % 1, k = u < 0.2 ? smooth(0, 0.2, u) : 0, m = o.children[1]; m.rotation.z = k * Math.PI; m.visible = k > 0.01 && k < 0.99; } break; // one page, now and then
        case 'kettle': if (o) { const b = o.children[1]; b.rotation.z = Math.sin(t * 23) * 0.018 * run; b.rotation.y = 0.6 + Math.sin(t * 0.5) * 0.1; } if (run > 0.3) this.steam(q.x, q.y + 1.05, q.z, t, 5, 0.42, 1.9); break;
        case 'pot': if (run > 0.3) this.steam(q.x, q.y + 0.3, q.z, t, 3, 0.3, 1); break;
        case 'bowls': if (run > 0.3) this.steam(q.x, q.y + 0.12, q.z, t, 3, 0.22, 0.7); break;
        case 'bread': if (run > 0.3) this.steam(q.x, q.y + 0.25, q.z, t * 0.8, 2, 0.26, 0.9); break;
        case 'oven': if (run > 0.3) { this.steam(q.x + Math.sin(q.yaw) * 0.5, q.y + 0.1, q.z + Math.cos(q.yaw) * 0.5, t, 3, 0.34, 1.5); this.halo.add(q.x + Math.sin(q.yaw) * 0.55, q.y - 0.3, q.z + Math.cos(q.yaw) * 0.55, 1.5, 1.5, 1.5, ORANGE, 0.3 + Math.sin(t * 8) * 0.03); } break;
        case 'smoke': if (run > 0.3) this.steam(q.x, q.y + 0.1, q.z, t * 0.55, 6, 0.85, 4.6, SMOKE); break;
        case 'telescope': if (o) { const b = o.children[1]; b.rotation.order = 'YXZ'; b.rotation.y = Math.sin(t * 0.13) * 0.9; b.rotation.x = -0.62 - Math.sin(t * 0.09 + 1) * 0.22; } break; // still looking for something
        case 'boat': if (o) { o.position.y = q.y + Math.sin(t * 1.1) * 0.05 * run; o.rotation.z = Math.sin(t * 0.9 + 1) * 0.06 * run; o.rotation.x = Math.sin(t * 0.7) * 0.03 * run; if (run > 0.2) this.halo.add(q.x + Math.sin(q.yaw) * 1.16, q.y + 1, q.z + Math.cos(q.yaw) * 1.16, 2.2, 2.2, 2.2, GOLD, 0.34 * run); } break;
        case 'float': if (o) { o.position.set(q.x + Math.sin(t * 0.23) * 0.7, q.y + Math.sin(t * 1.3) * 0.04, q.z + Math.cos(t * 0.19) * 0.7); o.rotation.y = t * 0.2; if (run > 0.2) this.halo.add(o.position.x, q.y + 0.25, o.position.z, 1.8, 1.8, 1.8, ORANGE, 0.42 * run * (1 + Math.sin(t * 9) * 0.08)); } break;
        case 'rod': if (o) { const k = (t * 0.11) % 1, dip = k > 0.86 ? Math.abs(Math.sin((k - 0.86) * 90)) * 0.1 : 0; o.children[1].position.y = -0.24 + Math.sin(t * 1.6) * 0.025 - dip; } break;
        case 'kite': if (o) { const x = Math.sin(t * 0.43) * 1.6 + 1.5, y = 5.6 + Math.sin(t * 0.7) * 0.5, z = Math.cos(t * 0.31) * 1.2 - 1.6, k = o.children[2], l = o.children[1], r = 0.35 + 0.65 * run, d = Math.hypot(x, y * r - 0.4, z); k.position.set(x, y * r, z); k.rotation.set(0.35, Math.sin(t * 0.5) * 0.3, Math.sin(t * 1.3) * 0.16); l.rotation.order = 'YXZ'; l.rotation.set(-Math.asin((y * r - 0.4) / d), Math.atan2(x, z), 0); l.scale.z = d; } break; // the string is tied to nothing much
        case 'letter': if (q.d < 24 && !this.read(q.s)) { const k = 0.5 + 0.5 * Math.sin(t * 2.2); this.halo.add(q.x, q.y + 0.1, q.z, 0.9, 0.9, 0.9, PALE, 0.16 + k * 0.14); const u = (t * 0.45) % 1, s = 0.07 * Math.sin(u * Math.PI); this.glow.add(q.x + Math.sin(t * 2) * 0.16, q.y + 0.12 + u * 0.7, q.z + Math.cos(t * 2) * 0.16, s, s, s, PALE, 1, t); } break;
        case 'keepsake': { const m = this.opened(q.s), a = m ? Math.min(1, (this.open.get(q.key) ?? 1) + dt * 2.2) : 0; if (m) this.open.set(q.key, a); if (o) o.children[1].rotation.x = -1.9 * (a < 1 ? 1 - Math.cos(a * 4.7) * (1 - a) : 1) * (m ? 1 : 0); if (!m && q.d < 30) { const k = 0.5 + 0.5 * Math.sin(t * 1.7); this.halo.add(q.x, q.y + 0.28, q.z, 1.25, 1.25, 1.25, GOLD, 0.2 + k * 0.14); } break; }
        case 'lamp': if (on && q.d < 24 && lamps < 9) { lamps++; this.moths(q, t); } break;
      }
    }
  }
  private moths(q: Thing, t: number) {
    const n = 1 + Math.floor(q.seed) % 3; for (let i = 0; i < n; i++) {
      const a = t * (1.7 + i * 0.5) + i * 2.1, r = 0.55 + 0.25 * Math.sin(t * 2.3 + i * 4), x = q.x + Math.sin(a) * r + Math.sin(t * 7 + i) * 0.07, z = q.z + Math.cos(a * 1.13) * r, y = q.y + 0.2 + Math.sin(t * 3.1 + i * 1.7) * 0.3, f = Math.sin(t * 27 + i) * 0.9, c = MOTH[(Math.floor(q.seed) + i) % 3];
      this.wings.add(x + Math.cos(a) * 0.05, y, z - Math.sin(a) * 0.05, 0.11, 0.025, 0.1, c, 1.25, a, 0, f); this.wings.add(x - Math.cos(a) * 0.05, y, z + Math.sin(a) * 0.05, 0.11, 0.025, 0.1, c, 1.25, a, 0, -f);
    }
  }
  /** Warm fireflies over the grass, a few more than there should be. */
  private fly(dt: number, front: number) {
    const g = this.g, p = g.hero.pos, w = g.world, most = front < 8 ? 0 : 30;
    if (this.flies.length < most && Math.random() < dt * 14) { const a = Math.random() * TAU, r = 3 + Math.random() * 17, x = p.x + Math.sin(a) * r, z = p.z + Math.cos(a) * r, y = w.floorAt(x, p.y + 5, z); if (r < front && Math.abs(y - p.y) < 6) this.flies.push({ x, y: y + 0.4 + Math.random() * 1.8, z, t: 0, life: 5 + Math.random() * 6, a: Math.random() * TAU, c: Math.floor(Math.random() * 3) }); }
    for (let i = this.flies.length - 1; i >= 0; i--) {
      const f = this.flies[i], d = Math.hypot(f.x - p.x, f.z - p.z); f.t += dt; if (f.t > f.life || d > 26) { this.flies[i] = this.flies[this.flies.length - 1]; this.flies.pop(); continue; } if (d > front) f.life = Math.min(f.life, f.t + 0.7);
      f.a += Math.sin(f.t * 1.3 + f.c) * dt * 2; f.x += Math.sin(f.a) * dt * 0.45; f.z += Math.cos(f.a) * dt * 0.45; f.y += Math.sin(f.t * 1.9 + f.a) * dt * 0.2; const k = Math.min(1, f.t * 1.5, (f.life - f.t) * 1.5) * Math.max(0, 0.35 + 0.65 * Math.sin(f.t * 2.4 + f.c * 2)); if (k < 0.04) continue;
      const s = 0.055 + 0.035 * k; this.glow.add(f.x, f.y, f.z, s, s, s, FLY[f.c], 0.7 + k * 0.6, f.a); this.halo.add(f.x, f.y, f.z, 0.62, 0.62, 0.62, FLY[f.c], 0.34 * k);
    }
  }

  /* ---------- things to press F at ---------- */
  find(): { label: string; go: () => void } | null {
    if (!this.on) return null; const p = this.g.hero.pos; let best: Thing | null = null, bd = 9;
    for (const q of this.list) { const box = q.type === 'keepsake'; if (!box && q.type !== 'letter' || Math.abs(q.y - p.y) > 2.2 || box && this.opened(q.s)) continue; const d = Math.hypot(q.x - p.x, q.z - p.z); if (d > (box ? 1.9 : this.read(q.s) ? 1.15 : 2)) continue; if (d < bd) { bd = d; best = q; } } // a letter that was read lets you sit down beside it
    if (!best) return null; const q = best; return q.type === 'letter' ? { label: 'Read the letter', go: () => this.page(q) } : { label: 'Open the keepsake', go: () => this.unlock(q) };
  }
  /** Which letter lies here: the one it was the first time, else one that fits the place, and best one not read yet. */
  private pick(s: Structure): number {
    const f = this.g.save.flags, was = f['page:' + s.id]; if (was && LETTERS[was - 1]) return was - 1; const e = this.g.world.eve, scene = e.sceneOf(s), n = LETTERS.length, from = Math.abs(Math.round(s.x * 3 + s.z * 7)) % n; let best = from, bc = -1;
    for (let i = 0; i < n; i++) { const k = (from + i) % n, L = LETTERS[k], fits = L.at?.includes(scene) ? 2 : L.at ? 0 : 1, c = (f['letter:' + k] ? 0 : 4) + fits; if (c > bc) { bc = c; best = k; } } return best;
  }
  private page(q: Thing) {
    const g = this.g, f = g.save.flags, k = this.pick(q.s), L = LETTERS[k], isNew = !f['letter:' + k], n = LETTERS.reduce((a, _l, i) => a + (f['letter:' + i] ? 1 : 0), 0); g.sfx('click'); f['page:' + q.s.id] = k + 1; f['letter:' + k] = (f['letter:' + k] ?? 0) + 1; if (isNew) g.xp(8);
    void g.ui.talk(L.text.map((text): Line => ({ who: L.who, text }))).then(() => { if (!isNew || !this.on || g.creative) return; const s = n === 0 ? 'The ink is still wet. ...Hello? Is anybody here?' : n === 4 ? 'Everybody has something planned for tomorrow. Have you noticed?' : n === 9 ? 'Nobody says goodbye in any of these. I keep looking for it.' : ''; if (s) g.say('Lumi: ' + s, 5); });
  }
  private unlock(q: Thing) {
    const g = this.g; if (this.opened(q.s)) return; g.save.flags['keep:' + q.s.id] = 1; this.open.set(q.key, 0); g.sfx('chest', 0.8, q.x, q.z); g.bits.sparkle(q.x, q.y + 0.4, q.z, ['#ffffff', '#ffe9a8', '#ffce5c'], 26, 3, -2); this.h.keepsake(q.s.id, q.x, q.y, q.z);
  }
}
