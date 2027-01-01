// Footsteps, water, thunder and every animal.
import type { Cue, Layer } from './cues';
const step = (clip: string, db = 0): Cue => ({ layers: [{ clip, vary: 0.7, loose: 1.5 }], db, rank: 1, gap: 0.08, most: 3, wet: -19 });
const one = (clip: string, rest: Partial<Cue> = {}, l: Partial<Layer> = {}): Cue => ({ layers: [{ clip, ...l }], ...rest });
/** big throats go deeper into the distance, little feet and shells stay where they are */
const FAR = new Set(['wolf', 'elephant', 'lion', 'moose', 'owl', 'veilcalf', 'glassstag', 'driftjelly', 'cloudram', 'ostrich']), DRY = new Set(['crab', 'rabbit', 'hedgehog', 'snake', 'turtle', 'tortoise', 'lampsnail', 'glowbeetle', 'lanternmoth', 'tumbletuft', 'kettleback', 'cindernewt']);
/** every id of fauna.ts (not imported: that would drag the models in here) */
const IDS = 'sheep chicken rabbit fox deer frog crab penguin camel cow pig goat duck goose horse boar wolf bear polarbear moose squirrel hedgehog badger beaver turtle tortoise toad snake parrot toucan monkey tapir elephant lion zebra giraffe rhino ostrich flamingo heron seal walrus otter owl moonhare emberfox gardenback cloudram lanternmoth glassstag driftjelly trufflecap veilcalf cindernewt humbear twogoose tumbletuft barkhind lampsnail glowbeetle wickbird kettleback'.split(' ');
const beast = (id: string): Cue => one('beast/' + id, { db: 3, rank: 4 /* so a first call waits for its clip instead of being dropped */, gap: 0.9, most: 2, wet: FAR.has(id) ? -8 : DRY.has(id) ? -20 : -14 }, { vary: 0.8, loose: 1.5 });
export const NATURE: Record<string, Cue> = {
  step_grass: step('step_grass'), step_stone: step('step_stone', -0.5), step_sand: step('step_sand', 0.5), step_snow: step('step_snow', -1), step_wood: step('step_wood', -0.5),
  gallop: one('gallop', { db: 2, rank: 2, gap: 0.05, most: 4, wet: -18 }, { vary: 1, loose: 2 }), wings: one('wings', { rank: 2, gap: 0.1, most: 3, wet: -16 }, { vary: 1.5 }),
  splash: one('splash', { db: 2, rank: 2, most: 3, wet: -15 }, { vary: 1.8, loose: 2 }),
  bird: { layers: [{ clip: 'wings', vary: 1.5 }, { clip: 'alarm', at: 0.06, db: -3, chance: 0.6, vary: 1.2, loose: 2 }], db: 2, rank: 2, gap: 0.2, most: 2, wet: -12 },
  /** a small flock on the ground talks, nobody flies */ chirp: one('alarm', { db: -4, rank: 1, gap: 0.5, most: 2, wet: -14 }, { vary: 1.2, loose: 2 }),
  /** the autumn wedge, all of it */ geese: one('geese', { db: -1, rank: 4 /* waits for its clip */, gap: 8, most: 1, wet: -6 }, { vary: 0.5 }),
  sheep: one('beast/sheep', { db: 1, rank: 4, gap: 0.3, most: 3 }, { vary: 1 }),
  thunder: one('thunder/near', { db: -6, rank: 5, gap: 0.4, most: 2, wet: -9, duck: [-4, 0.8, 3] }, { vary: 1.2, loose: 0.8 }), /** behind the hills: no crack, only the roll */ thunder_far: one('thunder/mid', { db: -1, rank: 4, gap: 1, most: 2, wet: -8 }, { vary: 1.5 }),
  ...Object.fromEntries(IDS.map(id => ['beast:' + id, beast(id)]))
};
