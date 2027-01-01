// The studio intro (evarick-intro.js, by Evarick). Once per visit, before the title; a tap or a key skips it.
import './evarick-intro.js';

const play = (window as unknown as { evarickIntro?: (o?: { text?: string; volume?: number }) => Promise<void> }).evarickIntro, KEY = 'solace-intro';
/** true while it runs: the game keeps quiet */ export const intro = { on: false };
const seen = () => { try { return !!sessionStorage.getItem(KEY); } catch { return false; } };
/** called at once: is there an intro to come? The loading cat's dark page lies over the meadow until then, and again after it if the world is not ready. */
export function curtain() { if (!seen() && play) intro.on = true; }
export async function showIntro() {
  if (!intro.on) return; try { sessionStorage.setItem(KEY, '1'); } catch { /* then it plays again next time */ }
  try { await play!({ text: document.body.classList.contains('touch') ? 'TAP TO START' : 'PRESS ANY KEY', volume: 0.8 }); } catch { /* never in the way of the game */ }
  intro.on = false;
}
