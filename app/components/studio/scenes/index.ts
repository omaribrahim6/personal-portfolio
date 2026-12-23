import type { Scene } from '../painter'
import range from './range'
import summit from './summit'

export const scenes = (): Scene[] => [summit(), range()]
