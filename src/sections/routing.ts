/* Corner 2 demo: how far a question travels in the F1 Statistics Analyzer before a model is called. */
import { $, $$ } from '../lib/dom';
import { app } from '../app';

/** A question and the last check it needs: 0 off-topic, 1 loaded data, 3 the model. */
const QA: [string, 0 | 1 | 3][] = [['What is a good biryani recipe?', 0], ['Who leads the driver standings?', 1], ['Why does an undercut work?', 3]];
const ANSWERS = [
  'Stopped at the first check, so no model is called.',
  'Answered from the standings already on the page. Faster, free, and nothing can be made up.',
  'Asked before, so the saved answer comes back. No second model call.',
  'Only now does it call the model, through the server. The answer is saved for next time.',
];

export function initRouting(): void {
  const asked = new Set<string>();
  let calls = 0, timers: number[] = [];
  $('#asks').innerHTML = QA.map(([q], i) => `<button type="button" data-q="${i}">${q}</button>`).join('');
  $('#asks').addEventListener('click', e => {
    const b = (e.target as Element).closest<HTMLButtonElement>('button');
    if (!b) return;
    const [q, lvl] = QA[Number(b.dataset.q)];
    const end = lvl === 3 && asked.has(q) ? 2 : lvl;
    timers.forEach(clearTimeout); timers = [];
    const steps = $$('#route li');
    steps.forEach(l => { l.className = ''; });
    $('#answer').textContent = 'Checking…';
    app.demo.ask = 1;
    for (let i = 0; i <= end; i++) timers.push(window.setTimeout(() => {
      steps[i].className = i === end ? 'stop-here' : 'pass';
      if (i !== end) return;
      if (end === 3) { calls++; asked.add(q); }
      $('#answer').textContent = `${ANSWERS[end]} Model calls so far: ${calls}.`;
    }, app.calm ? 0 : i * 420));
  });
}
