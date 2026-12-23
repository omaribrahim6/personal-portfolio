// Turns the letters the machine is built out of into plain outlines, so the site can extrude them
// without shipping a font parser. Run it only if the display face or the words change:
//
//   npm i --no-save opentype.js@1.3.4
//   node scripts/bake-letters.mjs GasoekOne.ttf
//
// Gasoek One is on Google Fonts under the SIL Open Font License.
import { writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'

const opentype = createRequire(process.env.OPENTYPE_FROM ?? import.meta.url)('opentype.js')
const LETTERS = 'OMARIBHEL0123456789'
const font = opentype.loadSync(process.argv[2])
const em = font.unitsPerEm
const round = value => Math.round((value / em) * 1e4) / 1e4

const glyphs = {}
for (const letter of LETTERS) {
  const glyph = font.charToGlyph(letter)
  // Each command is [type, ...coordinates] in ems, y up from the baseline.
  const commands = glyph.path.commands.map(c => {
    if (c.type === 'Z') return ['Z']
    if (c.type === 'Q') return ['Q', c.x1, c.y1, c.x, c.y].map((v, i) => (i ? round(v) : v))
    if (c.type === 'C') return ['C', c.x1, c.y1, c.x2, c.y2, c.x, c.y].map((v, i) => (i ? round(v) : v))
    return [c.type, round(c.x), round(c.y)]
  })
  glyphs[letter] = { width: round(glyph.advanceWidth), path: commands }
}
const out = new URL('../app/components/machine/letters.json', import.meta.url)
writeFileSync(out, JSON.stringify({ ascent: round(font.ascender), descent: round(font.descender), glyphs }))
for (const [k, g] of Object.entries(glyphs)) {
  const ys = g.path.flatMap(c => c.slice(1).filter((_, i) => i % 2))
  const xs = g.path.flatMap(c => c.slice(1).filter((_, i) => !(i % 2)))
  console.log(k, g.width, 'x', Math.min(...xs), Math.max(...xs), 'y', Math.min(...ys), Math.max(...ys), g.path.length)
}
