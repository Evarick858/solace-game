import './evarick-intro.js';

const play = (window as unknown as { evarickIntro?: (o?: { text?: string; volume?: number }) => Promise<void> }).evarickIntro, KEY = 'solace-intro';
export const intro = { on: false };
const seen = () => { try { return !!sessionStorage.getItem(KEY); } catch { return false; } };
export function curtain() { if (!seen() && play) intro.on = true; }
export async function showIntro() {
  if (!intro.on) return; try { sessionStorage.setItem(KEY, '1'); } catch { }
  try { await play!({ text: document.body.classList.contains('touch') ? 'TAP TO START' : 'PRESS ANY KEY', volume: 0.8 }); } catch { }
  intro.on = false;
}
