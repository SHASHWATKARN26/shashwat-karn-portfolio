/* Small DOM and maths helpers shared by every module. */

export const $ = <T extends Element = HTMLElement>(selector: string): T => {
  const el = document.querySelector<T>(selector);
  if (!el) throw new Error(`Missing element: ${selector}`);
  return el;
};
export const $$ = <T extends Element = HTMLElement>(selector: string): T[] => [...document.querySelectorAll<T>(selector)];

export const clamp = (v: number, a: number, b: number): number => Math.min(b, Math.max(a, v));
export const mean = (a: readonly number[]): number => a.reduce((s, v) => s + v, 0) / a.length;

/** localStorage that never throws (private mode, blocked storage). */
export const store = {
  get(key: string): string | null { try { return localStorage.getItem(key); } catch { return null; } },
  set(key: string, value: string): void { try { localStorage.setItem(key, value); } catch { /* storage unavailable */ } },
};

/** Format seconds as m:ss.s */
export const lapClock = (s: number): string => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, '0')}`;
