import type scrolls from './scrolls.json';
import type { Replay } from '../../replay';
import { express } from './Express';
import { shelf } from './Shelf';
import { slips } from './Slips';
import { torn } from './Torn';
import './style.css';

export default {
  '9.1': slips,
  '9.2': shelf,
  '9.3a': torn,
  '9.3': express,
} satisfies Record<keyof typeof scrolls, Replay>;
