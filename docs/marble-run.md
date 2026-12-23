# The marble run

The page is a wall and the portfolio is a marble run bolted to it. Every chapter is one wall in one flat colour with the words painted on it. Over the words lies a single WebGL canvas: 3D letters, rails, beams and small machines, lit by one sun, whose shadows fall across the real text. One ball starts at the top and falls the length of the page, and scrolling is what moves it.

| Chapter | Wall | What the ball does |
| --- | --- | --- |
| Hello | tomato | Bounces over OMAR a letter at a time, runs back along IBRAHIM, waits at a gate. The first scroll opens it |
| Story | pink | Switchbacks past eleven roles, pushing through a dated sign for each |
| Work | marigold, green, lilac, cobalt | Works one machine per project: a street whose pothole is reported and filled, a deck of slides that swing out into stairs, drawers joined by a thread, a split-flap board that turns a question into SQL |
| Wins | plum | Rings a brass gong for each |
| Tools | mint | Plays them like a xylophone. Pressing one prints a receipt: where it was used |
| Off hours | sky | Rolls along seven shelves, each with a small Omar on it, and he notices |
| Contact | tomato | Runs under LET'S TALK and lands in a cup |

## How it is built

**The words come first.** Everything in `app/chapters/` is ordinary HTML and CSS, and works without the machine. Anything the machine has to line up with carries a `data-m` name. Text that becomes 3D carries `data-m-word`: it stays in the page, for search and screen readers, and is made transparent once its letters are standing.

**The machine** (`app/machine/core/engine.ts`) measures those elements and builds the set in the same coordinates: x from the middle of the window, y down the page, one unit to a CSS pixel on the wall. The canvas is a piece of the page and travels with it, a little taller than the window, so nothing slips against the text when a frame is late. When the page changes size, everything is measured and built again.

**A set** (`app/machine/sets/`) is one function per chapter. It bolts things down with `m.solid()`, adds moving parts with `m.part()`, animates them with springs, and says where the ball goes next with `m.track`. Triggers on the track fire as the ball passes, in both directions, so scrolling up undoes what scrolling down did.

**The ball** has a pace of its own (`track.ts`): the scroll position says where it should be, a speed limit keeps it from teleporting where the track is long, and it catches up rather than jumps.

**The light** (`shader.ts`) is all in one file. The sun's shadow map is laid out on the wall and stores how far each blocker stands from it, which is enough to make a shadow sharp where a thing touches the wall and soft where it stands away. A second small map darkens the corners where things meet the wall. The wall's own shader only darkens or lifts what is under it, so the page's colours stay CSS colours. The sun leans toward the pointer.

**The letters** are cut from the same font as the page. `scripts/make-glyphs.mjs` writes the outlines of Dela Gothic One to `app/machine/glyphs.json`.

**The sound** (`sound.ts`) is synthesized, off by default, and switched on from the sign at the top.

**The content** lives in `app/content.ts`. Components only decide how it is shown.

## Motion, performance, access

- With `prefers-reduced-motion` there is no opening, no swaying and no confetti. The set is built and lit, and the ball is simply wherever the scroll puts it.
- Without WebGL 2 nothing is downloaded and the page is the flat, painted version of itself.
- No frame is drawn while nothing moves. A device that cannot keep up gets fewer pixels, not fewer frames.
- The canvas is decorative and hidden from assistive technology. Headings, links, the menu, the receipts and the photo viewer are real elements and work from the keyboard.

## History

- 2026-12-22, branch `t3/bold-portfolio-design-overhaul`: replaced the dreamscape, a dusk-to-dawn walk through seven painted landscapes. That design, its painters and its sky are in git before this date. The words in `app/content.ts` were kept as they were, except the menu's "Toolkit", which became "Tools".
