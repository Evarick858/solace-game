// What every moment in the game sounds like. Names are what the game asks for, clips are recordings in the pack.
/** one recording inside a cue */
export interface Layer { /** name in the pack; takes #1.. are found by themselves */ clip: string; db?: number; /** seconds after the cue starts */ at?: number; /** 0..1, how often it is there at all */ chance?: number; /** random pitch, in semitones either way */ vary?: number; /** fixed pitch in semitones */ pitch?: number; /** random loudness, dB either way */ loose?: number; /** Hz */ hp?: number; lp?: number }
export interface Cue {
  layers: Layer[]; db?: number;
  /** 1 footsteps .. 3 ordinary .. 6 a lord's roar: who gives way when it is crowded */ rank?: number;
  /** seconds before the same cue may sound again */ gap?: number; /** how many at once */ most?: number;
  /** how much of it reaches the room, dB (default -14) */ wet?: number; /** pushes music and nature down: dB, seconds held, seconds to come back */ duck?: [number, number, number];
}
import { NATURE } from './cues-nature'; import { ACTION } from './cues-action';
export const CUES: Record<string, Cue> = { ...NATURE, ...ACTION };
/** small moments that borrow a neighbour's voice */
export const SAME: Record<string, string> = { dragon_tired: 'dragon_hurt', dragon_gust_rim: 'dragon_gust_hit', dragon_burn: 'dragon_strafe_hit', dark_dash: 'dark_swarm', dark_tired: 'dark_hurt', dark_eclipse_bite: 'dark_bite_hit' };
/** the cue for a name, or null */
export const cueOf = (n: string): Cue | null => CUES[n] ?? CUES[SAME[n]] ?? null;
