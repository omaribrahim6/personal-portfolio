import type { Scene } from '../painter'
import cascade from './cascade'
import creek from './creek'
import forest from './forest'
import lake from './lake'
import pool from './pool'
import puddle from './puddle'
import range from './range'
import rings from './rings'
import sea from './sea'
import summit from './summit'

export const scenes = (): Scene[] => [summit(), range(), puddle(), cascade(), rings(), pool(), forest(), creek(), lake(), sea()]
