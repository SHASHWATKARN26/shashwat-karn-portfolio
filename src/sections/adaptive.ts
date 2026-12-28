/* Corner 6 demo: a five-question adaptive test. Ability and difficulty share one scale, as in
   item response theory, and each answer moves the estimate. */
import { $, clamp } from '../lib/dom';
import { app, redrawScene } from '../app';

type Question = [difficulty: number, text: string, options: string[]];
const BANK: Question[] = [
  [-2, 'Which end of a stack do you remove from?', ['The top', 'The bottom', 'The middle', 'Either end']],
  [-1.5, 'Which structure serves items in the order they arrived?', ['Queue', 'Stack', 'Heap', 'Tree']],
  [-1, 'What does binary search need the data to be?', ['Sorted', 'Unique', 'Numeric', 'Linked']],
  [-.5, 'What is the average lookup time in a hash table?', ['O(1)', 'O(log n)', 'O(n)', 'O(n log n)']],
  [0, 'Which walk of a binary search tree visits keys in sorted order?', ['In-order', 'Pre-order', 'Post-order', 'Level-order']],
  [.5, 'What is quicksort’s worst case?', ['O(n²)', 'O(n log n)', 'O(n)', 'O(log n)']],
  [1, 'Shortest paths with negative edges but no negative cycle: which algorithm?', ['Bellman–Ford', 'Dijkstra', 'Prim', 'Kruskal']],
  [1.5, 'How long does it take to build a heap from n unsorted items?', ['O(n)', 'O(n log n)', 'O(log n)', 'O(n²)']],
  [2, 'Amortised cost of find in a disjoint set with path compression and union by rank?', ['O(α(n))', 'O(log n)', 'O(n)', 'O(√n)']],
  [2.5, 'Which finds strongly connected components in a single depth-first pass?', ['Tarjan’s', 'Kosaraju’s', 'Floyd–Warshall', 'Prim’s']],
];
const ROUNDS = 5;
const sig = (x: number) => 1 / (1 + Math.exp(-x));
const label = (b: number) => b < -.75 ? 'easy' : b < .75 ? 'medium' : 'hard';

export function initAdaptive(): void {
  let skill = 0, used = new Set<Question>(), now: Question | null = null;
  const why = $('#q-why');

  function meter(): number {
    const m = sig((skill - .8) * 1.25);
    app.demo.level = m * 10;
    redrawScene();
    $('#bubbles').innerHTML = [...Array(10)].map((_, i) => `<i style="--f:${clamp(m * 10 - i, 0, 1).toFixed(2)}"></i>`).join('');
    $('#bubbles').setAttribute('aria-label', `Estimated mastery ${Math.round(m * 100)}%`);
    $('#mastery').textContent = Math.round(m * 100) + '%';
    return m;
  }
  function ask(): void {
    const left = BANK.filter(q => !used.has(q));
    if (used.size >= ROUNDS || !left.length) {
      const m = meter();
      $('#q').textContent = m > .7 ? 'That clears the 70% target. Next on your roadmap: graphs, then a review in a week.'
        : m > .4 ? 'Nearly there. Your roadmap would start with heaps and graphs this week.'
        : 'Good to know early. Your roadmap would start with stacks, queues and searching.';
      $('#opts').innerHTML = '<button type="button" data-again>Take it again</button>';
      why.textContent = 'The real app has 138 questions on 23 topics and fits the plan to your weekly hours.';
      now = null;
      return;
    }
    now = left.reduce((a, b) => Math.abs(b[0] - skill) < Math.abs(a[0] - skill) ? b : a);
    used.add(now);
    $('#q').textContent = now[1];
    const order = now[2].map((t, i) => [t, i] as const).sort(() => Math.random() - .5);
    $('#opts').innerHTML = order.map(([t, i]) => `<button type="button" data-o="${i}">${t}</button>`).join('');
    if (used.size === 1) why.textContent = `Question 1 of ${ROUNDS}. It starts in the middle, then follows you.`;
  }
  function restart(): void { skill = 0; used = new Set(); meter(); ask(); }

  $('#opts').addEventListener('click', e => {
    const b = (e.target as Element).closest<HTMLButtonElement>('button');
    if (!b) return;
    if ('again' in b.dataset) { restart(); return; }
    if (!now) return;
    const ok = b.dataset.o === '0', p = .25 + .75 * sig((skill - now[0]) * 1.25);
    skill = clamp(skill + 1.9 * ((ok ? 1 : 0) - p), -2.6, 3);
    const right = now[2][0], verdict = ok ? 'Right' : `Not quite, it was ${right}`;
    meter(); ask();
    if (now) why.textContent = `${verdict}. Question ${used.size} of ${ROUNDS} is ${label(now[0])}, the closest match to your level now.`;
    else why.textContent = `${verdict}. ${why.textContent}`;
  });
  restart();
}
