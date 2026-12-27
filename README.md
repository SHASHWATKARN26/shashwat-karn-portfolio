# Shashwat Karn — portfolio

One lap of a night circuit. The track is Yas Marina, traced from a real Formula 1 pole lap, and every turn is a project you can use on the page.

## The experience

- **Opening titles.** Five pairs of red lights come on one by one and go out. Skippable with any key or the Skip button; a returning visitor in the same session gets a quick fade instead.
- **The drive.** Scrolling drives the camera along the circuit in WebGL. Between turns it is a low chase camera; at each turn it lifts and swings wide like a crane shot.
- **Scene changes.** A broadcast-style lower third names each turn as it arrives, with the visitor's split time. Jumping from the circuit map (or keys 1 to 9, 0 for the grid) closes angled panels over the frame, cuts the camera, and opens on the new turn.
- **The ending.** The camera rises over the whole circuit with the visitor's racing line lit in red, a chequered flag waves, the end credits roll, and "Rewind and go again" spools the tape back to the grid and runs the lights again.
- **Live demos.** A replay of both pole laps from real car data, statistics on the visitor's own scroll speed, the AI routing of the F1 Statistics Analyzer, the mutation optimizer, certified recourse across twenty worlds, and an adaptive test.
- **Accessibility.** With reduced motion on, there is no intro, no camera drive and no animation; every demo still works. Without WebGL the page falls back to a gradient backdrop.

## Stack

Next.js 16 (App Router, static output), React 19, TypeScript, three.js with React Three Fiber, Lenis for smooth scrolling. No CSS framework: one stylesheet in `src/app/globals.css`.

## Run it locally

Needs Node.js 20.9 or newer.

```bash
npm install
npm run dev
```

Then open http://localhost:3000. For a production build:

```bash
npm run build
npm start
```

## Deploy

Vercel detects Next.js and needs no settings: import the repository and deploy. Security headers are set in `next.config.ts`.

## Where things are

- `src/data/content.ts`: every word the site says about Shashwat (projects, jobs, skills, links, credits). Edit content here.
- `src/data/poleLaps.ts`: the two Abu Dhabi 2026 pole laps from OpenF1.
- `src/components/Experience.tsx`: the scroll engine, cuts, jumps and rewind.
- `src/components/Scene.tsx`: the WebGL circuit and camera rig.
- `src/components/Intro.tsx`, `Cuts.tsx`, `Hud.tsx`, `Sections.tsx`, `Chapter.tsx`: the titles, scene changes, HUD and sections.
- `src/components/demos/`: the six live demos.

Timing and car data from [OpenF1](https://openf1.org/). An unofficial student project, not associated with Formula 1.
