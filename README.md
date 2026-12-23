# Portfolio

Omar Ibrahim's portfolio, built with Next.js and TypeScript. The page is a painted wall with a marble run bolted to it: scrolling drops one ball through every chapter, and the 3D set throws its shadows across the text. See [docs/marble-run.md](docs/marble-run.md) for the idea and how it is built.

A small 3D Omar lives in the corner and answers questions about the work: see [docs/mini-omar.md](docs/mini-omar.md).

## Tech Stack

- Next.js 16 (App Router)
- TypeScript
- Tailwind CSS
- three.js with hand-written shaders (loaded after the text) and synthesized sound
- The Gemini API (mini Omar's answers)

## Getting Started

Install dependencies and run the development server:

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

Mini Omar's answers need a key in `.env.local`. Without it the site runs and he says he is offline.

```bash
GEMINI_API_KEY=...
```

To check a production build:

```bash
npm run lint
npm run build
npm run start
```

## Where things are

- `app/content.ts` — everything the site says: roles, projects, wins, tools, links
- `app/chapters/` — one component per chapter, plus the shell and the sign at the top
- `app/machine/core/` — the engine: light, ball, track, letters, sound
- `app/machine/sets/` — what is bolted to the wall in each chapter
- `app/components/mini/` and `app/api/ask/` — mini Omar, and the endpoint that answers for him
- `scripts/` — how the models, photos and letter outlines were made

## License

MIT
