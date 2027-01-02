interface Cat { show(dark: boolean): void; hide(): void }
const cat = (window as unknown as { solaceCat?: Cat }).solaceCat;
export const catOn = (dark: boolean) => cat?.show(dark);
export const catOff = () => cat?.hide();
export function reload() { catOn(true); setTimeout(() => location.reload(), 60); }
