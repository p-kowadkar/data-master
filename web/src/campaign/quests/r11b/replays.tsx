import type scrolls from './scrolls.json';
import type { Replay } from '../../kit';
import { chain } from './Chain';
import { hill } from './Hill';
import { letter } from './Letter';
import './style.css';

export default {
  '11.4': chain,
  '11.5a': letter,
  '11.5': hill,
} satisfies Record<keyof typeof scrolls, Replay>;
