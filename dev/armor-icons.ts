// Contact sheet of the armour icons: every set in a row, at 2x and 5x of the usual icon scale, on the dark slot and on cream, then the empty slots.
// ?only=iron,fur  some sets, ?slot=head,feet  some pieces, ?one=1  only large on dark (add &cream=1 for cream), ?z=8  how large, ?cols=2  sets side by side, ?ui=1  small interface icons.
import { icon } from '../src/icons';
import { SET_IDS, SLOTS4, pieceId } from '../src/armor';

const Q = new URLSearchParams(location.search), only = Q.get('only')?.split(','), slots = SLOTS4.filter(s => !Q.get('slot') || Q.get('slot')!.split(',').includes(s)), z = Number(Q.get('z')) || 5;
const root = document.getElementById('g')!; root.style.gridTemplateColumns = `repeat(${Q.get('cols') ?? 1},max-content)`;
const row = (name: string, ids: string[]) => {
  const r = document.createElement('div'), b = document.createElement('b'); r.className = 'r'; b.textContent = name; r.append(b); const put = (k: number, cream: boolean) => { const s = document.createElement('div'); s.className = cream ? 's cream' : 's'; s.append(...ids.map(i => icon(i, k))); r.append(s); };
  if (Q.get('one')) put(z, !!Q.get('cream')); else { put(2, false); put(2, true); put(z, false); put(z, true); } root.append(r);
};
if (Q.get('ui')) row('ui', ['g_eye', 'g_eye_off', 'g_power', 'exit', 'settings', 'shield']);
else { for (const s of SET_IDS) if (!only || only.includes(s)) row(s, slots.map(q => pieceId(s, q))); if (!only || only.includes('empty')) row('empty', ['slot_head', 'slot_chest', 'slot_legs', 'slot_feet']); }
