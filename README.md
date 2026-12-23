# Portfolio

Omar Ibrahim's portfolio, built with Next.js and TypeScript. The page is one marble machine bolted to ten painted walls: a steel ball runs from the first letter of the name to the bottom, scrolling is the motor, and the whole thing exists to say hello. See [docs/machine.md](docs/machine.md) for the idea and how it is built.

A small 3D Omar lives in the corner and answers questions about the work: see [docs/mini-omar.md](docs/mini-omar.md).

## Tech Stack

- Next.js 16 (App Router)
- TypeScript
- Tailwind CSS
- three.js (the machine and mini Omar, both loaded after the page)
- Web Audio (every sound is synthesised)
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
- `app/components/wall/` — one component per chapter: the words, painted on their walls
- `app/components/machine/` — the machine: the ball's track, the parts, and one station per wall
- `app/components/mini/` and `app/api/ask/` — mini Omar, and the endpoint that answers for him
- `scripts/` — how his models and the letters of the name were made

## License

MIT
