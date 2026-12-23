# Portfolio

Omar Ibrahim's portfolio, built with Next.js and TypeScript. The page is one sheet of watercolour paper, and scrolling carries the water down it: from snow on a summit to the sea, through ten paintings. See [docs/watercolour.md](docs/watercolour.md) for the idea and how it is built.

The version before it, a night walk from dusk to dawn, is described in [docs/dreamscape.md](docs/dreamscape.md), and its small 3D Omar in [docs/mini-omar.md](docs/mini-omar.md). Their code is still here, but no page uses it except `/lab`.

## Tech Stack

- Next.js 16 (App Router)
- TypeScript
- Tailwind CSS
- WebGL 2, with hand-written shaders and no library

## Getting Started

Install dependencies and run the development server:

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

To check a production build:

```bash
npm run lint
npm run build
npm run start
```

## Where things are

- `app/content.ts` — everything the site says: roles, projects, wins, tools, links
- `app/components/` — one component per chapter: `Summit`, `Range`, `Works`, `Forest`, `Creek`, `Lake`, `Sea`, with `Header` and the `Sheet` they are on
- `app/components/studio/` — the painting: the scroll timeline, the paint and paper, and one shader per scene in `scenes/`
- `public/paint/` and `scripts/paint/` — the masks the paintings use, and how they were made
- `app/content/`, `app/card/` — the tools from the videos, and where the NFC card lands

## License

MIT
