<div align="center">

# Shashwat Karn: portfolio

**My portfolio as one lap of a 3D circuit. Scroll to drive, stop at a corner, try the project.**

[![Animated map of the circuit: cars lap ten numbered stops, and each stop's name appears as the lead car passes](docs/lap.svg)](https://shashwat-karn.vercel.app)

**[Drive the lap](https://shashwat-karn.vercel.app)** · [Tour](#take-the-tour) · [Controls](#controls) · [Architecture](#architecture) · [Run it](#run-it-locally) · [LinkedIn](https://www.linkedin.com/in/karnshashwat/) · [Email](mailto:shashwat.karn@icloud.com)

</div>

Built with **TypeScript** and **Vite**. There is no UI framework, no 3D library and no runtime npm package: the circuit is a hand-written WebGL2 renderer.

## Pick your line

| You're here for | Go straight to |
| --- | --- |
| The short version | Open the [site](https://shashwat-karn.vercel.app) and press **30-second version** |
| Client work | [AI Legal Assistant](https://shashwat-karn.vercel.app/#legal-assistant), live for an advocate at the Patna High Court |
| Research | [Causal recourse](https://shashwat-karn.vercel.app/#recourse-research), a manuscript for IEEE Access |
| Compilers | [Mutation Optimizer](https://shashwat-karn.vercel.app/#code-optimizer), which tests every rewrite it makes |
| Formula 1 | [A real pole lap](https://shashwat-karn.vercel.app/#real-lap), replayed from timing data |
| Graphics code | [Architecture](#architecture), then [`renderer.ts`](src/world/renderer.ts) |

## Take the tour

Click a picture to open that corner on the live site. Open **Pit notes** for the details.

<table>
<tr>
<td width="50%" valign="top">
<a href="https://shashwat-karn.vercel.app"><img src="docs/start-line.jpg" alt="The start line, with Shashwat Karn's name and portrait in front of the circuit at dusk"></a>
<p><kbd>0</kbd> <b>Start line</b><br>Scroll away from the grid, or let autopilot drive.</p>
</td>
<td width="50%" valign="top">
<a href="https://shashwat-karn.vercel.app/#real-lap"><img src="docs/pole-lap.jpg" alt="Two cars on a map of Yas Marina with their speed traces"></a>
<p><kbd>1</kbd> <b>A real pole lap</b><br>Release Hadjar and Antonelli from one line and watch the gap open.</p>
<details><summary>Pit notes</summary><br>
Abu Dhabi qualifying, 5 December 2026. Timing and car data come from <a href="https://openf1.org/">OpenF1</a>, sampled about four times a second, so positions between samples are estimated.
</details>
</td>
</tr>
<tr>
<td valign="top">
<a href="https://shashwat-karn.vercel.app/#lap-statistics"><img src="docs/f1-probability.jpg" alt="A chart of the visitor's scroll speed with its mean, deviation, skewness and kurtosis"></a>
<p><kbd>2</kbd> <b>F1 Probability and Statistics</b><br>Run the project's statistics on your own scrolling.</p>
<details><summary>Pit notes</summary><br>
Fits four distributions to real race data from 2018 to 2025: normal for lap times, binomial for podiums, Poisson for pit stops and exponential for the gaps between failures.<br><br>
<b>Stack:</b> Python, FastAPI, pandas, SciPy, scikit-learn, React, Plotly.js<br>
<b>Team:</b> built with Aryan Anand<br>
<a href="https://github.com/SHASHWATKARN26/F1_PROBABILITY">Read the code</a>
</details>
</td>
<td valign="top">
<a href="https://shashwat-karn.vercel.app/#driver-comparison"><img src="docs/f1-analyzer.jpg" alt="Three sample questions above a four-step route that ends at an AI model"></a>
<p><kbd>3</kbd> <b>F1 Statistics Analyzer</b><br>Ask a question and see how far it travels before it needs an AI model.</p>
<details><summary>Pit notes</summary><br>
Compares two drivers or constructors over a season. Repeat questions come from a cache, and the API key never reaches the browser.<br><br>
<b>Stack:</b> React 19, Recharts, Node.js, Express 5, Jolpica F1 API<br>
<b>Team:</b> built with Aryan Anand<br>
<a href="https://github.com/SHASHWATKARN26/F1VITE">Read the code</a>
</details>
</td>
</tr>
<tr>
<td valign="top">
<a href="https://shashwat-karn.vercel.app/#code-optimizer"><img src="docs/mutation-optimizer.jpg" alt="A small program beside its nine compiled steps"></a>
<p><kbd>4</kbd> <b>Mutation Optimizer</b><br>Edit a program and watch each rewrite get tested.</p>
<details><summary>Pit notes</summary><br>
Tries a change, runs it against the original and drops it if the output differs. In the saved benchmark, 252 of 252 programs matched the original on stored inputs, and weighted cost fell by 30.83% on average. That is evidence, not proof, that the programs are equivalent.<br><br>
<b>Stack:</b> Python<br>
<b>Team:</b> four people, for the Compiler Design lab<br>
<a href="https://github.com/SHASHWATKARN26/mutation-optimizer">Read the code</a>
</details>
</td>
<td valign="top">
<a href="https://shashwat-karn.vercel.app/#recourse-research"><img src="docs/recourse.jpg" alt="A slider for cutting card debt above tiles that show where the plan works"></a>
<p><kbd>5</kbd> <b>Causal recourse research</b><br>Move a plan and count the worlds where it works.</p>
<details><summary>Pit notes</summary><br>
When a model turns down a loan, does the advice it gives still work once other things change too? This work tests each plan across many plausible versions of cause and effect. The demo uses made-up numbers; the study covers three public datasets and 240 completed runs.<br><br>
<b>Role:</b> second of six authors, manuscript for IEEE Access, 2026<br>
<a href="https://github.com/rishbCLN/cac-blackbox-to-action">Read the code and paper</a>
</details>
</td>
</tr>
<tr>
<td valign="top">
<a href="https://shashwat-karn.vercel.app/#legal-assistant"><img src="docs/legal-assistant.jpg" alt="The advocate's website in a panel, beside a 3D courthouse"></a>
<p><kbd>6</kbd> <b>AI Legal Assistant</b><br>A live client site whose chatbot answers in English or Hindi.</p>
<details><summary>Pit notes</summary><br>
Answers general questions about Indian law and passes specific cases to the chamber.<br><br>
<b>Stack:</b> HTML, CSS, JavaScript, Node.js serverless, Netlify, OpenRouter<br>
<a href="https://drbidhuranjan.netlify.app/">Visit the site</a> · <a href="https://github.com/SHASHWATKARN26/advocate-website">Read the code</a>
</details>
</td>
<td valign="top">
<a href="https://shashwat-karn.vercel.app/#placement-tracker"><img src="docs/placement-tracker.jpg" alt="An adaptive test question beside a trackside board of lit bulbs"></a>
<p><kbd>7</kbd> <b>Placement Preparation Tracker</b><br>Answer five questions and watch it find your level.</p>
<details><summary>Pit notes</summary><br>
Puts your ability and each question's difficulty on one scale, and updates both after every answer. The study plan never schedules a topic before its prerequisites.<br><br>
<b>Stack:</b> HTML, CSS, JavaScript, Node.js, SQLite<br>
<a href="https://github.com/SHASHWATKARN26/placement-preparation-tracker">Read the code</a>
</details>
</td>
</tr>
</table>

The lap ends with [experience and skills](https://shashwat-karn.vercel.app/#pit-lane) <kbd>8</kbd>, the [highlight reel](https://shashwat-karn.vercel.app/#highlights) <kbd>9</kbd> and the [finish line](https://shashwat-karn.vercel.app/#finish), which shows your lap time.

## Controls

| Do this | To |
| --- | --- |
| Scroll | Drive; your scroll speed is the car's speed |
| <kbd>1</kbd> to <kbd>9</kbd> | Jump to a stop |
| <kbd>0</kbd> | Go back to the start |
| Drag the scene with a mouse | Look around |
| Click a dot on the circuit map | Go to that stop |
| Press **Autopilot** | Be driven round, with a pause at each corner; scroll to take over |

## Architecture

Scrolling is the clock. `engine.ts` turns the scroll position into a point on the lap, and the camera, car and on-screen display all follow from it.

```mermaid
flowchart TB
    visitor(["Visitor<br/>scroll, keys, mouse"])
    data[("lap-data.ts<br/>two real laps")]
    engine["<b>engine.ts</b><br/>lap position, camera, autopilot"]
    sections["<b>sections/</b><br/>demos, reel, contact"]
    hud["Circuit map<br/>and speed"]
    renderer["<b>renderer.ts</b><br/>track, cars, crowd, lighting"]
    panels["Project<br/>panels"]
    canvas["WebGL2 canvas"]

    visitor --> engine
    visitor --> sections
    data --> sections
    engine --> hud
    engine -->|"position, speed"| renderer
    sections -->|"demo values"| renderer
    sections --> panels
    renderer --> canvas

    classDef logic fill:#2f4a8a,stroke:#7ea4ff,color:#ffffff
    classDef world fill:#a8321f,stroke:#ff8a78,color:#ffffff
    classDef out fill:#1d5c4d,stroke:#5fdcbf,color:#ffffff
    class engine,sections logic
    class renderer world
    class hud,panels,canvas out
```

Blue is page logic, red is the 3D world and green is what you see. The page and the renderer meet only at the typed `World` interface in [`types.ts`](src/world/types.ts), and the demos pass their values through [`app.ts`](src/app.ts).

<details>
<summary><b>What happens in one frame</b></summary>
<br>

```mermaid
sequenceDiagram
    actor V as Visitor
    participant E as engine.ts
    participant S as sections/
    participant R as renderer.ts
    V->>E: scrolls
    loop Every frame
        E->>E: smooth the scroll, find the point on the lap
        E->>S: pass speed samples, advance the replay and reel
        S-->>R: demo values move the trackside props
        E->>R: set position, speed and camera, then render
        R-->>V: draws the circuit
        E-->>V: updates the map and speed
    end
```

</details>

<details>
<summary><b>Design decisions</b></summary>
<br>

- **The demos reach the track.** Each demo writes to a small shared object, `WorldDemo`, and 3D props beside the road react. Answer a question at stop 7 and the bulbs on the board change.
- **The racing line is computed.** 18 control points become a 1,400-point track, and the line is then relaxed inside its edges until it runs smoothly. The animated map at the top of this page is drawn from the same geometry.
- **Slow machines get fewer pixels.** If frames take too long, the engine lowers the render resolution in steps.
- **One file isn't type-checked yet.** `renderer.ts` is a direct port of the original `world.js`, so it carries `// @ts-nocheck`. The page uses it only through the typed `World` interface.

</details>

<details>
<summary><b>File map</b></summary>
<br>

```
index.html              all the content: hero, corners, finish, 30-second version
public/                 images the site serves
docs/                   images for this README
src/
├── main.ts             entry point: builds the world, wires each corner, starts the lap
├── app.ts              shared state: reduced motion, the world, its demo props
├── engine.ts           scroll to lap position, camera, HUD, autopilot, frame loop
├── mouse.ts            cursor light, panel tilt and gentle zoom
├── world/
│   ├── renderer.ts     the WebGL2 circuit, cars, crowd, lighting, post-processing
│   └── types.ts        the typed interface between the renderer and the page
├── sections/           one module each: pole, stats, routing, optimizer,
│                       recourse, adaptive, reel, contact
├── data/lap-data.ts    the two Abu Dhabi qualifying laps
├── lib/dom.ts          small DOM and maths helpers
└── styles/             base, chrome (header and HUD), hero, panels, corners
```

</details>

## Run it locally

You need Node.js 20.19 or newer on version 20, or 22.12 or newer.

```bash
git clone https://github.com/SHASHWATKARN26/shashwat-karn-portfolio.git
cd shashwat-karn-portfolio
npm install
npm run dev
```

Then open http://localhost:5173.

| Command | What it does |
| --- | --- |
| `npm run dev` | Starts the development server |
| `npm run build` | Type-checks, then builds to `dist/`; stops on a type error |
| `npm run preview` | Serves the production build locally |
| `npm run typecheck` | Type-checks without building |

The site is deployed on Vercel. `vercel.json` sets the build command, the output folder and three security headers, so importing the repository needs no extra setup.

## Accessibility

- **Reduced motion:** with `prefers-reduced-motion`, nothing animates by itself, scrolling isn't smoothed and the cursor effects are off. A "Turn on motion" button brings motion back.
- **No WebGL2:** the page falls back to a plain gradient, and every panel stays readable and usable.

---

An unofficial student project, not associated with Formula 1.
