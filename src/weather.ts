// Which weather belongs where and when, and what it does to a traveller. Numbers only; ambience.ts draws it, sound.ts lets it howl.
import type { WeatherId } from './api';
import type { Biome } from './world';
import type { SeasonId } from './seasons';

export const WEATHERS: WeatherId[] = ['clear', 'rain', 'storm', 'fog', 'wind', 'snowfall', 'blizzard', 'hail', 'sandstorm', 'heat', 'petals', 'spores', 'ashfall', 'aurora', 'starshower', 'rainbow'];
type Odds = Partial<Record<WeatherId, number>>;
const CALM = 7; // how often nothing at all happens, against the numbers below
const LAND: Record<Biome, Odds> = {
  meadow: { rain: 3, storm: 1.2, fog: 1, wind: 2 }, forest: { rain: 3, storm: 1, fog: 2, wind: 1.2 }, blossom: { petals: 4, rain: 2, fog: 1, wind: 1 }, desert: { sandstorm: 3, heat: 3.5, wind: 2 }, snow: { snowfall: 6, blizzard: 2, wind: 1, fog: 1, aurora: 3 },
  jungle: { rain: 7, storm: 2.5, fog: 4 }, marsh: { fog: 7, rain: 4, storm: 1, spores: 1.5 }, savanna: { heat: 4, storm: 2, wind: 2.5 }, glowwood: { spores: 7, fog: 2, rain: 1.5, petals: 0.5 }, crystal: { aurora: 6, wind: 4, hail: 1.5, snowfall: 1 }, ash: { ashfall: 8, wind: 1, storm: 0.8, heat: 1 }, grave: { fog: 9, rain: 1.6, storm: 1, wind: 1.2 },
};
const YEAR: Record<SeasonId, Odds> = { // multiplies the land's own habits
  spring: { rain: 1.2, petals: 1.5, storm: 0.7, heat: 0.5, hail: 0.5 }, summer: { rain: 0.6, storm: 1.7, fog: 0.3, heat: 1.6, petals: 0.3, wind: 0.7 }, autumn: { rain: 1.2, fog: 1.8, wind: 2, petals: 0.2, heat: 0.4 }, winter: { rain: 0, storm: 0, petals: 0, heat: 0.2, snowfall: 1.6, blizzard: 1.6, sandstorm: 0.6, fog: 0.8 }, starveil: { rain: 0.4, storm: 0.3, fog: 0.4, wind: 0.6 },
};
const EXTRA: Record<SeasonId, Odds> = { spring: { petals: 2.5 }, summer: { heat: 1.6, hail: 0.5 }, autumn: { hail: 0.4 }, winter: { snowfall: 6, blizzard: 1.6 }, starveil: { petals: 0.6 } }; // for lands with ordinary seasons
const MILD: Partial<Record<Biome, number>> = { meadow: 1, forest: 1, blossom: 1, marsh: 0.8 }, COLD: Partial<Record<Biome, number>> = { snow: 1, crystal: 0.6 }, WARM: Partial<Record<Biome, number>> = { desert: 1, jungle: 1, ash: 1, savanna: 0.7 };
const DAY = new Set<WeatherId>(['heat', 'petals', 'rainbow']), NIGHT = new Set<WeatherId>(['aurora', 'starshower']), HARSH = new Set<WeatherId>(['storm', 'blizzard', 'hail', 'sandstorm']);

/** How likely this weather is here and now; 0 = never. */
export function odds(w: WeatherId, b: Biome, s: SeasonId, night: number, gentle = false): number {
  if (w === 'clear') return CALM; if ((DAY.has(w) && night > 0.5) || (NIGHT.has(w) && night < 0.5) || (gentle && HARSH.has(w))) return 0;
  if (s === 'starveil' && night > 0.5) return w === 'aurora' ? 100 : w === 'starshower' ? 90 : 0;
  const m = MILD[b] ?? 0, warm = WARM[b] ?? 0, k = b === 'jungle' && s === 'winter' && (w === 'rain' || w === 'storm') ? 0.8 : YEAR[s][w] ?? 1; return (LAND[b][w] ?? 0) * k * (w === 'snowfall' || w === 'blizzard' ? 1 - warm : 1) + (EXTRA[s][w] ?? 0) * m;
}
export function pickWeather(b: Biome, s: SeasonId, night: number, gentle = false): WeatherId {
  let sum = 0; for (const w of WEATHERS) sum += odds(w, b, s, night, gentle); if (s === 'starveil' && night > 0.5) sum -= CALM;
  let r = Math.random() * sum; for (const w of WEATHERS) { if (w === 'clear' && s === 'starveil' && night > 0.5) continue; if ((r -= odds(w, b, s, night, gentle)) < 0) return w; } return 'clear';
}
/** The same cloud over another land: rain turns to snow in the cold and to dust in the dry. */
export function localWeather(w: WeatherId, b: Biome, s: SeasonId, night: number): WeatherId {
  if (w === 'clear' || w === 'rainbow') return w; if ((DAY.has(w) && night > 0.55) || (NIGHT.has(w) && night < 0.3)) return 'clear'; if (odds(w, b, s, Math.round(night)) > 0) return w;
  const cold = (COLD[b] ?? 0) > 0.5 || (s === 'winter' && (MILD[b] ?? 0) > 0) || (s === 'winter' && b === 'glowwood'), wild = w === 'storm' || w === 'blizzard' || w === 'sandstorm' || w === 'hail', wet = w === 'rain' || w === 'snowfall' || wild || w === 'fog';
  if (!wet) return 'clear'; if (cold) return wild ? 'blizzard' : w === 'fog' ? 'fog' : 'snowfall'; if (b === 'desert') return wild ? 'sandstorm' : 'clear'; if (b === 'ash') return 'ashfall'; if (b === 'savanna') return wild ? 'storm' : 'wind'; return wild ? 'storm' : w === 'fog' ? 'fog' : 'rain';
}

export interface Effect { /** x how far creatures notice the hero */ sight: number; /** x walking speed of the hero */ speed: number; /** 0..1, for a freezing meter; fur or a fire helps */ cold: number; /** x growing speed of the garden */ crops: number }
const FX: Partial<Record<WeatherId, [number, number, number, number]>> = { rain: [0.9, 1, 0.05, 1.3], storm: [0.8, 0.97, 0.12, 1.2], fog: [0.55, 1, 0, 1], wind: [1, 0.98, 0.05, 1], snowfall: [0.85, 0.97, 0.4, 0.8], blizzard: [0.5, 0.88, 1, 0.5], hail: [0.85, 0.96, 0.3, 0.8], sandstorm: [0.55, 0.9, 0, 0.8], heat: [1, 0.97, 0, 0.85], petals: [1, 1.02, 0, 1.15], spores: [0.9, 1, 0, 1.1], ashfall: [0.8, 0.98, 0, 1.1], aurora: [1, 1, 0.1, 1.2], starshower: [1.05, 1.03, 0, 1.4], rainbow: [1, 1.03, 0, 1.25] };
/** Small, gentle modifiers. Pass the year too and winter nights bite a little by themselves. */
export function weatherEffect(w: WeatherId, gale: number, when?: { /** 0..1 */ winter: number; night: number }): Effect {
  const f = FX[w] ?? [1, 1, 0, 1], g = Math.max(0, Math.min(1, gale)), k = (v: number) => 1 + (v - 1) * g; return { sight: k(f[0]), speed: k(f[1]), cold: Math.min(1, Math.max(f[2] * g, 0) + (when ? when.winter * when.night * 0.35 : 0)), crops: k(f[3]) };
}
