# The machine

Branch: `t3/insane-portfolio-redesign`

The whole page is one marble machine, bolted to ten painted walls. A steel ball is let go at the first letter of the name and runs to the bottom of the page. Scrolling is the motor: scroll back and everything runs in reverse. What it is for is saying hello. At the end the ball lands on a plunger, the word HELLO stands up, and the email address is underneath.

| Wall | What the ball does there |
| --- | --- |
| Hello, tomato | Bounces across OMAR, along a rail under the introduction, off a bumper and back over IBRAHIM. Every letter is on springs and has a note. |
| Story, green | Rolls down a ramp for each of the eleven roles. The sleepers under a ramp are months, and the tall ones are the months he was there. Each plate is knocked as the ball leaves. |
| Mamdani, yellow | Finds the pothole. Every house throws in a report, they pour down one funnel, and one work order comes out. A road crew fills the hole. |
| Clascade, sky | Lands on each slide of a deck, which swings up into a step while the picture on it stands up. |
| Revenant, plum | Goes through a filing cabinet, out of sight. You follow it by the drawers it nudges. The last one has the answer in it. |
| QueryForge, bone | Turns the slats of a billboard: along the top from the question to SQL, back along the bottom from SQL to the answer. |
| Wins, cobalt | Plays twelve tuned bars, one per win, and lights a lamp for each. A drum counter keeps score. |
| Toolkit, pink | Falls through a board of thirty-six pegs, one per tool. The receipt follows it until you press a peg yourself. |
| Off hours, mint | Turns a turntable of outfits, crosses a podium, sets off a camera flash, goes through a safe and is kicked into a net. |
| Contact, tomato | Plunger, HELLO, a pipe, and a pit of 110 loose balls the pointer can push around. |

## How it is built

**The words are the page.** Everything readable is ordinary HTML in `app/components/wall/`, one component per chapter, painted flat on its wall. `app/content.ts` is still the only place that says anything about Omar.

**The machine is one three.js scene laid exactly over it** (`app/components/machine/`). One unit is one CSS pixel at the surface of the wall, so a part can be bolted to a word. The canvas is part of the page and is moved along with it, so it scrolls natively with the text. The wall in the scene draws nothing except the shadows that fall on it, which is how real shadows land on real text. The eye moves with the pointer while the wall stays still, so everything that stands off the wall leans.

- `track.ts` is the ball's whole journey as a function of time: hops with real gravity, rolls along rails. `survey()` works out which moment belongs to which scroll position so that the ball stays in the window, and `mark()` runs something whenever the ball passes a moment, in either direction.
- `stations/` has one file per wall. A station finds its places on the page by `data-m`, adds its stretch of track, and builds what stands round it. Mechanisms are functions of time, which is why they run backwards, and springs are for being hit.
- `engine.ts` measures the page, builds the stations, runs the loop, and stops when nothing is moving. It rebuilds when the page changes size.
- `kit.ts` is paint, metal, screws, boxes, gears and letters. Parts that never move are merged. `fittings.ts` is rails, pipes and bumpers. `marbles.ts` is the physics for loose balls. `ball.ts` is the chrome, which reflects the colour of the wall it is passing. `sound.ts` synthesises every sound, and is silent until the switch at the top is used.
- `letters.json` is the outlines of the letters in the name and in HELLO, taken from Gasoek One by `scripts/bake-letters.mjs`.

**Adding a role or a win** needs nothing but the entry in `app/content.ts`: the ramps and bars are measured from the page.

## Motion, performance, access

- With `prefers-reduced-motion` the ball is simply where the scroll says it is, springs and loose balls hold still, and the view does not lean.
- Without WebGL the page is painted walls with flat letters, and everything that only makes sense with the machine running is left out (`.machine-only`).
- three.js is fetched after the words are on screen. Shaders are compiled before the machine is shown, and while nobody is scrolling the rest of the page is put on the graphics card a screen at a time. If frames keep coming late, it draws fewer pixels.
- The canvas is hidden from assistive technology. Every control is a real button or link.

## History

- 2026-12-22: replaced the night walk described in [dreamscape.md](dreamscape.md). The content, the small Omar, his answers, his models and the photographs carried over. Framer Motion was no longer used and left the site, so its peg in the toolkit has no receipt.
- 2026-12-22: the ball pit ran at a few frames a second at first. Waking the loop from inside a frame started a second loop, and every ball added doubled them again. `wake()` now does nothing while a frame is running.
- 2026-12-22: drawing was then the limit, at 350,000 to 700,000 triangles a frame. Loose balls and drawers that are out of sight are no longer drawn, and small rounded boxes have fewer facets: 56,000 to 207,000. On Intel Iris Xe at 1440x900, over the middle of the page, late frames went from 69% to 0.4%.
- 2026-12-23: the red went from `#ef3b1d` to `#dc3216` so that white text on it passes WCAG AA (4.66 to 1, from 3.63).
- 2026-12-23: resting balls no longer sink through the floor of the pit. The floor was only checked for the ones still moving, and their neighbours pushed the rest down.
