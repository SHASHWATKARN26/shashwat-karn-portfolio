/* State shared across the page: motion preference, the 3D world and its demo props. */
import type { World, WorldDemo } from './world/types';
import { store } from './lib/dom';

export const app = {
  /** Reduced motion: no smoothing, no autoplay, no idle laps. */
  calm: matchMedia('(prefers-reduced-motion: reduce)').matches && store.get('motion') !== 'on',
  world: null as World | null,
  /** Values the trackside props read. Replaced by the world's own object when WebGL is available. */
  demo: { bars: [], gates: [], plates: 0, ask: 0, level: 0, lapse: 0 } as WorldDemo,
  /** Frames still to render while the page is calm. */
  needs: 2,
  /** Clock time the start lights began, or -9 once the intro is skipped. */
  introAt: null as number | null,
};

export function motionOn(): void {
  app.calm = false;
  store.set('motion', 'on');
  document.documentElement.classList.remove('calm');
  app.introAt = -9;
}

/** Ask the renderer for a few more frames after a demo changes the scene. */
export const redrawScene = (frames = 40): void => { app.needs = frames; };
