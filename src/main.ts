/* Entry point: build the world, wire up every corner, then start the lap. */
import './styles/base.css';
import './styles/chrome.css';
import './styles/hero.css';
import './styles/panels.css';
import './styles/corners.css';
import { app } from './app';
import { $ } from './lib/dom';
import { createWorld } from './world/renderer';
import { startEngine } from './engine';
import { initMouse } from './mouse';
import { initPole } from './sections/pole';
import { initStats } from './sections/stats';
import { initRouting } from './sections/routing';
import { initOptimizer } from './sections/optimizer';
import { initRecourse } from './sections/recourse';
import { initAdaptive } from './sections/adaptive';
import { initReel } from './sections/reel';
import { initContact } from './sections/contact';

const root = document.documentElement;
root.classList.add('js');

try { app.world = createWorld($<HTMLCanvasElement>('#world')); } catch (e) { console.error(e); }
if (app.world) app.demo = app.world.demo; else root.classList.add('nogl');

initPole();
initStats();
initRouting();
initOptimizer();
initRecourse();
initAdaptive();
initReel();
initContact();
startEngine(app.world);
initMouse();
