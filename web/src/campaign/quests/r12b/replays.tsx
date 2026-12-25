import type scrolls from './scrolls.json';
import type { Replay } from '../../kit';
import { isle } from './ClocklessIsland';
import { ropes } from './GuardedWeights';
import { race } from './LongRace';
import { shelves } from './MemoryShelves';
import './style.css';

export default {
  '12.4': isle,
  '12.5': race,
  '12.6a': ropes,
  '12.6': shelves,
} satisfies Record<keyof typeof scrolls, Replay>;
