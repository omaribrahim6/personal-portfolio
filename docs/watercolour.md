# Watercolour

Written 2026-12-23, for branch `t3/watercolor-nature-scroll-design`.

## The idea

The scroll is the water. The page is one sheet of cold pressed paper that never moves. Scrolling carries water downhill across it, from the snow on a summit to the sea, and each chapter is painted by what the water does on the way. At the end it evaporates and goes back to the top.

Each painting has exactly one scarlet thing in it. Links are underlined with one stroke of the same scarlet.

| Chapter | Painting | What the scroll does | The scarlet thing |
|---|---|---|---|
| Hello | Summit | The name is masking fluid: white paper the sky was painted around. It melts, runs down and becomes snow. | a hiker |
| Story | Range | One ridge for each role, as wide as the months it lasted. Each new one pushes the older ones back into the haze. | the hiker, further on |
| Mamdani | Puddle | One drop, one ring. Then five neighbours report it too and the rings meet. | the first report |
| Clascade | Cascade | Water comes down three pools a step at a time. | a maple leaf, which takes the whole scroll to reach the bottom |
| Revenant | Tree rings | The log is painted from the bark inward, back through the years to the one that was asked about. | that year's ring |
| QueryForge | Still pool | A question over the water, and the query as its reflection. | a canoe |
| Wins | Forest | A walk back through the year. Each tree stands in the season of its win, and its species says what kind of win. | a red maple |
| Toolkit | Creek | The creek comes over dry stones, and wet stones show their colour. | the stone you picked |
| Off hours | Lake | Photographs go down as wet paintings and dry into photographs. | a canoe that crosses the lake as you read |
| Contact | Sea | The sun sets into the water and runs. Night is painted around the words. | the sun |

Between paintings the paint does something it really does on paper: it runs off the bottom, blooms, is brushed over, crystallises around salt, soaks upward, or is taken by a wave (`PASSAGES` in `studio/compose.ts`).

## How it is built

**One canvas.** `Sheet.tsx` holds a single WebGL 2 canvas, fixed behind the page. `studio/painter.ts` draws the scene that is on screen, or two during a passage.

**Paint, not colour.** A scene's shader outputs how much light the paint absorbs in red, green and blue. Washes laid over each other add up, the way transparent paint does. `studio/compose.ts` turns the sum into light on paper: pigment settles in the pits, the sheet has relief, the pointer leaves water that lifts and carries the paint, and scrolling fast wets all of it.

**The words are real.** All text is HTML. Elements with `data-dry` are measured every frame and the paint keeps clear of them, as it would of masking fluid. Lettering that is part of a painting (`data-mask`) is drawn from the page's own text into a texture, and the HTML turns transparent once the painting is up.

**One clock.** `studio/timeline.ts` works out once a frame how far through each chapter the page is. Shaders and components read the same numbers, so names stay on their peaks and stones stay under their labels.

**Data in the pictures.** The range is computed from the dates in `app/content.ts`, the forest from the date and kind of each win, and the stones from the tools and their receipts. Changing the content repaints them.

**Baked masks.** The peak and the falls are height fields, lit once and flattened into brush facets by a Kuwahara filter. The trees are a few thousand dabs of a brush. The scripts in `scripts/paint/` make them. They hold light and shape only; the scenes choose the pigment.

The type is Alegreya and Alegreya Sans, which are drawn from a broad pen. As on a map, anything that is water is set in italic.

## Performance and access

- Measured 2026-12-23 on Intel Iris Xe at 1440x900, on 1x and 1.5x screens, scrolling the whole page in about 24 seconds: median and 95th percentile frame 17 ms in every chapter. Getting there took four changes: the creek bed is painted once and not every frame, photos are decoded in the background, the two paintings in a passage take turns, one a frame, and the canvas has a limit on its pixels. At a full 1.5x the passages stalled for up to 300 ms.
- The canvas has a budget of about two million pixels, whatever the screen, and gets fewer if the machine cannot keep up. It rests on alternate frames when nothing moves and stops when the tab is hidden. Shaders are compiled in the background, one scene at a time.
- With `prefers-reduced-motion` nothing drifts or smears, the wins are a grid instead of a sideways walk, and the paintings only follow the scroll position.
- Without WebGL 2 the page is ink on paper, with everything readable.
- There is a skip link, every control works from the keyboard, and a tree reached with Tab walks into view.
