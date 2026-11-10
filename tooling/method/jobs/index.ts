// The ten jobs, in the order docs/method/jobs.md presents them.
import type { Job } from '../types.ts'
import { ask } from './ask.ts'
import { focus } from './focus.ts'
import { inform } from './inform.ts'
import { manipulate } from './manipulate.ts'
import { offer } from './offer.ts'
import { orient } from './orient.ts'
import { permit } from './permit.ts'
import { present } from './present.ts'
import { reveal } from './reveal.ts'
import { wait } from './wait.ts'

export const jobs: readonly Job[] = [present, ask, offer, orient, focus, inform, manipulate, reveal, wait, permit]
