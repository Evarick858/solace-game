// The loading cat. It is drawn by the small script at the top of index.html, so that it is there before the game is.
interface Cat { show(dark: boolean): void; hide(): void }
const cat = (window as unknown as { solaceCat?: Cat }).solaceCat;
/** dark = on a page of its own; otherwise over the fade that is already there */ export const catOn = (dark: boolean) => cat?.show(dark);
export const catOff = () => cat?.hide();
/** Leave this page for a fresh one; the cat is painted first, so nothing flashes in between. */
export function reload() { catOn(true); setTimeout(() => location.reload(), 60); }
