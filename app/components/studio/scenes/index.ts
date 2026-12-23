import type { Scene } from '../painter'
import cascade from './cascade'
import pool from './pool'
import puddle from './puddle'
import range from './range'
import rings from './rings'
import summit from './summit'

export const scenes = (): Scene[] => [summit(), range(), puddle(), cascade(), rings(), pool()]
