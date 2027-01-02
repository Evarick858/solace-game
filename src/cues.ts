export interface Layer { clip: string; db?: number; at?: number; chance?: number; vary?: number; pitch?: number; loose?: number; hp?: number; lp?: number }
export interface Cue {
  layers: Layer[]; db?: number;
  rank?: number;
  gap?: number; most?: number;
  wet?: number; duck?: [number, number, number];
}
import { NATURE } from './cues-nature'; import { ACTION } from './cues-action';
export const CUES: Record<string, Cue> = { ...NATURE, ...ACTION };
export const SAME: Record<string, string> = { dragon_tired: 'dragon_hurt', dragon_gust_rim: 'dragon_gust_hit', dragon_burn: 'dragon_strafe_hit', dark_dash: 'dark_swarm', dark_tired: 'dark_hurt', dark_eclipse_bite: 'dark_bite_hit' };
export const cueOf = (n: string): Cue | null => CUES[n] ?? CUES[SAME[n]] ?? null;
