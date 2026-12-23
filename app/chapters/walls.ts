/** Each wall's colour, and the colour it is where the sun does not reach. The page and the light both read these. */
export const walls = {
  home: { wall: '#f4512c', shade: '#a8200f' },
  about: { wall: '#f7a9c9', shade: '#b8487c' },
  mamdani: { wall: '#f9b72e', shade: '#b86a08' },
  clascade: { wall: '#17694c', shade: '#06301f' },
  revenant: { wall: '#b9a4f4', shade: '#6a4cc4' },
  queryforge: { wall: '#2740d6', shade: '#101b7c' },
  awards: { wall: '#4c0f2e', shade: '#1f0312' },
  skills: { wall: '#bfe6d3', shade: '#62a98c' },
  interests: { wall: '#86ccf4', shade: '#3a82bd' },
  contact: { wall: '#f4512c', shade: '#a8200f' },
} as const

export type Wall = keyof typeof walls
export const wall = (name: Wall) => ({ 'data-wall': walls[name].wall, 'data-shade': walls[name].shade, style: { backgroundColor: walls[name].wall } })
