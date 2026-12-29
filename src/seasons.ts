// The year of Solace: four seasons everybody knows and one that only exists here. Pure numbers, no drawing: pixel.ts tints the land, ambience.ts brings the weather.
import { clamp } from './world';

export type SeasonId = 'spring' | 'summer' | 'autumn' | 'winter' | 'starveil';
export interface Season { id: SeasonId; name: string; days: number; /** Lumi, on the first morning */ line: string; /** x growing speed of the garden */ grow: number; /** pocket icon */ icon: string }
export const SEASONS: Season[] = [
  { id: 'spring', name: 'Bloomtide', days: 4, line: 'Lumi: Everything is waking up. I can hear the seeds arguing about who goes first.', grow: 1.35, icon: 's_spring' },
  { id: 'summer', name: 'High Sun', days: 4, line: 'Lumi: High Sun! The days are long and the stones are warm. I am mostly butter.', grow: 1.15, icon: 's_summer' },
  { id: 'autumn', name: 'Amberfall', days: 4, line: 'Lumi: The trees are letting go. They do it every year and still make a show of it.', grow: 1, icon: 's_autumn' },
  { id: 'winter', name: 'The Long White', days: 4, line: 'Lumi: Snow! It is like fog that has made up its mind. Stay close to fires.', grow: 0.35, icon: 's_winter' },
  { id: 'starveil', name: 'Starveil', days: 2, line: 'Lumi: ...Oh. It is Starveil. Two nights when the sky comes down to look at US. Look up. Look UP.', grow: 1.8, icon: 's_starveil' },
];
export const YEAR = SEASONS.reduce((a, s) => a + s.days, 0);
export interface When { s: Season; i: number; /** days into the season, with the hour as a fraction */ into: number; left: number; year: number }
/** day counts from 1; time is 0..1 within the day */
export function seasonAt(day: number, time = 0): When { let d = (((day - 1) % YEAR) + YEAR) % YEAR; for (let i = 0; i < SEASONS.length; i++) { const s = SEASONS[i]; if (d < s.days) return { s, i, into: d + time, left: s.days - d, year: 1 + Math.floor((day - 1) / YEAR) }; d -= s.days; } return { s: SEASONS[0], i: 0, into: 0, left: 4, year: 1 }; }
/** How much of each season is in the air right now: they fade into each other over the last half day. Sums to 1. */
export function blend(day: number, time: number): Record<SeasonId, number> {
  const w = seasonAt(day, time), out = { spring: 0, summer: 0, autumn: 0, winter: 0, starveil: 0 }, k = clamp((w.into - (w.s.days - 0.5)) / 0.5, 0, 1); out[w.s.id] = 1 - k; out[SEASONS[(w.i + 1) % SEASONS.length].id] += k; return out;
}

/** Longer days in summer, shorter ones in winter: add this to the height of the sun (sin, -1..1). */
export const dayTilt = (s: Record<SeasonId, number>): number => s.summer * 0.13 + s.spring * 0.03 - s.autumn * 0.04 - s.winter * 0.14 - s.starveil * 0.08;
