import type { Builder } from '../engine'
import { clascade } from './clascade'
import { contact } from './contact'
import { hero } from './hero'
import { mamdani } from './mamdani'
import { offhours } from './offhours'
import { queryforge } from './queryforge'
import { revenant } from './revenant'
import { story } from './story'
import { toolkit } from './toolkit'
import { wins } from './wins'

// In the order the ball meets them. Each one picks the ball up wherever the last one left it.
export const stations: Builder[] = [hero, story, mamdani, clascade, revenant, queryforge, wins, toolkit, offhours, contact]
