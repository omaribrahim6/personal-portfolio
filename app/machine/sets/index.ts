import type { SetBuilder } from '../core/engine'
import { contact } from './contact'
import { hero } from './hero'
import { offhours } from './offhours'
import { story } from './story'
import { toolkit } from './toolkit'
import { wins } from './wins'
import { work } from './work'

/** The chapters, in the order the ball meets them. */
export const sets: SetBuilder[] = [hero, story, ...work, wins, toolkit, offhours, contact]
