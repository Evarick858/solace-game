// Who is who among the lords of the Dark.
import { Boss } from './boss';
import { Dark } from './dark';
import { Dragon } from './dragon';
import { Warden } from './warden';
import { Widow } from './widow';
import type { Enemies } from './enemies';
import type { BossId } from './api';

export { Boss };
export function makeBoss(id: BossId, E: Enemies, x: number, y: number, z: number): Boss { return id === 'warden' ? new Warden(E, x, y, z) : id === 'widow' ? new Widow(E, x, y, z) : id === 'dark' ? new Dark(E, x, y, z) : new Dragon(E, x, y, z); }
