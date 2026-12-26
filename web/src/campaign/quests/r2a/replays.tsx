import type scrolls from './scrolls.json';
import type { Replay } from '../../kit';
import { almanac } from './FrostAlmanac';
import { hedge } from './HedgeRounds';
import { chime } from './HiddenNotes';
import { snowfield } from './SnowSpread';
import { trim } from './Trim';
import './style.css';

export default {
  '2.1': almanac,
  '2.2': chime,
  '2.3': snowfield,
  '2.4a': trim,
  '2.4': hedge,
} satisfies Record<keyof typeof scrolls, Replay>;
