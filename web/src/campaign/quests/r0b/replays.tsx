import type scrolls from './scrolls.json';
import type { Replay } from '../../replay';
import { footnote } from './Footnote';
import { packhorse } from './Packhorse';
import { tripLogs } from './TripLogs';
import { wagon } from './Wagon';

export default {
  '0.4': footnote,
  '0.5a': tripLogs,
  '0.5': wagon,
  '0.6': packhorse,
} satisfies Record<keyof typeof scrolls, Replay>;
