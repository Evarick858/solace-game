// What every weapon IS: its class, its tier and its colours. Icons, held models and effects all read from here, so they can never disagree again.
import { TIER_KEY } from './api';
import type { WeaponClass } from './api';

const CLASSES: WeaponClass[] = ['sword', 'dagger', 'axe', 'spear', 'bow', 'pick', 'hoe', 'sickle'];
/** The four Extreme weapons of the first Solace, tier 6. The class only says how the rest of the game treats them; extreme.ts moves them. */
export const EXTREME = { heatstrike: 'axe', skyreach: 'spear', ashura: 'dagger', dawnpiercer: 'bow' } as const;
export type ExtremeId = keyof typeof EXTREME;
export const isExtreme = (id: string | undefined | null): id is ExtremeId => !!id && Object.prototype.hasOwnProperty.call(EXTREME, id);
const LEGEND = new Set(['shadowbane', 'widow_cutlass']);
export function weaponClass(id: string): WeaponClass | null { if (isExtreme(id)) return EXTREME[id]; if (LEGEND.has(id)) return 'sword'; const k = id.slice(0, id.indexOf('_')) as WeaponClass; return CLASSES.includes(k) && weaponTier(id) ? k : null; }
export function weaponTier(id: string): number { return isExtreme(id) ? 6 : LEGEND.has(id) ? 5 : Math.max(0, (TIER_KEY as readonly string[]).indexOf(id.slice(id.indexOf('_') + 1))); }

export interface ArmTheme {
  /** the material, dark to light: outline shade, shadow, body, light, highlight */ metal: readonly [string, string, string, string, string];
  /** guard, pommel, bands: shadow, body, light */ trim: readonly [string, string, string];
  /** handle: shadow, body, light */ grip: readonly [string, string, string];
  /** the part that shines (gems, veins, runes) */ glow: string;
  /** effect colours, dark tail to white core: goes straight into Vfx as a palette */ fx: readonly [string, string, string, string, string];
}
export const THEME: Record<string, ArmTheme> = {
  stone: { metal: ['#3d4152', '#666b7d', '#949aac', '#c6cbd8', '#e8ebf2'], trim: ['#7a5136', '#a97a59', '#d0a27c'], grip: ['#5b3a29', '#7a5136', '#9a6b48'], glow: '#c6cbd8', fx: ['#2c2f3c', '#5f6476', '#9aa0b2', '#d3d7e2', '#ffffff'] },
  copper: { metal: ['#6e3322', '#a8583a', '#e8955f', '#ffc08e', '#ffe6cc'], trim: ['#8a5a1e', '#c98a2e', '#ffce5c'], grip: ['#43291f', '#643f2d', '#8a5a40'], glow: '#ffb27a', fx: ['#4a1a10', '#a8482a', '#f08a4a', '#ffc592', '#fff6e8'] },
  iron: { metal: ['#4c566c', '#7f8aa0', '#c3ccda', '#eaf0f8', '#ffffff'], trim: ['#a8741e', '#e0a63a', '#ffdc7a'], grip: ['#26304c', '#3b4a72', '#5a6e9e'], glow: '#cfe6ff', fx: ['#26344f', '#5b7fb0', '#a9cdf2', '#e2f1ff', '#ffffff'] },
  obsidian: { metal: ['#120c22', '#2c1f52', '#4d3890', '#8a68ea', '#cdb4ff'], trim: ['#3a2a6a', '#6a4cc4', '#a88bff'], grip: ['#1c1420', '#33222e', '#4e3444'], glow: '#b48cff', fx: ['#0d0720', '#3a1f86', '#7a4ae6', '#bb98ff', '#f6eeff'] },
  diamond: { metal: ['#14587a', '#2a9cbc', '#6fe8f0', '#c2fbff', '#ffffff'], trim: ['#b0781e', '#f0b43a', '#ffe28a'], grip: ['#17264a', '#26407a', '#4468b0'], glow: '#ff8ad8', fx: ['#0c3a5c', '#1f8fc0', '#5fe4f4', '#c4fbff', '#ffffff'] },
  shadowbane: { metal: ['#050308', '#0f0b18', '#241a38', '#4a3470', '#8a5ad8'], trim: ['#0d0a14', '#1f1730', '#3a2a58'], grip: ['#1a0f28', '#2f1c48', '#4c2f70'], glow: '#a45cff', fx: ['#05020c', '#2a0f5e', '#6a2fd8', '#b98aff', '#fff0ff'] },
  widow_cutlass: { metal: ['#1f4a54', '#4a7e88', '#8fbcc2', '#c4ecec', '#f2fffc'], trim: ['#a8741e', '#e0a63a', '#ffdc7a'], grip: ['#2a1824', '#4a2a3a', '#6e4256'], glow: '#4df0c8', fx: ['#062a38', '#127a80', '#35d0b4', '#9ffbe4', '#f4fffb'] },
  heatstrike: { metal: ['#18121a', '#30262e', '#524650', '#86707a', '#e8b8a0'], trim: ['#7a2a0e', '#c9531a', '#ff8a3a'], grip: ['#2f2014', '#5a3f27', '#80603c'], glow: '#ffb03a', fx: ['#3a0a06', '#b0280e', '#ff7a1e', '#ffd05a', '#fffbe0'] },
  skyreach: { metal: ['#0a1420', '#16283a', '#2c4a64', '#5b98c2', '#b8e4f8'], trim: ['#2a6a90', '#66b4dc', '#c8f0ff'], grip: ['#0c1420', '#1a2636', '#30445c'], glow: '#a6e8ff', fx: ['#081a30', '#26588a', '#58b0e0', '#b4ecff', '#ffffff'] },
  ashura: { metal: ['#0e0618', '#26104a', '#4c1d8c', '#8336d6', '#c98aff'], trim: ['#211c2c', '#48405c', '#7f7498'], grip: ['#0d0a14', '#201930', '#382b52'], glow: '#b44dff', fx: ['#10031f', '#43108a', '#8a22ea', '#bb55ff', '#f4dcff'] },
  dawnpiercer: { metal: ['#8a5a1e', '#d09a3c', '#ffdc86', '#fff3c4', '#ffffff'], trim: ['#b06a5a', '#f0a08a', '#ffd6c4'], grip: ['#5a4a6a', '#8a7a9e', '#bcaed0'], glow: '#fff2a8', fx: ['#7a3a10', '#e08a2a', '#ffd36b', '#fff2b8', '#ffffff'] },
};
/** The colours of any weapon id. */
export const themeOf = (id: string): ArmTheme => THEME[id] || THEME[TIER_KEY[weaponTier(id)] || 'stone'] || THEME.stone;
