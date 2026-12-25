import type scrolls from './scrolls.json';
import type { Replay } from '../../kit';
import { broadside } from './Broadside';
import { crumbs } from './Crumbs';
import { dam } from './Dam';
import { presses } from './Presses';
import { tide } from './Tide';
import './style.css';

export default {
  '5.5': broadside,
  '5.6': presses,
  '5.7a': dam,
  '5.7': tide,
  '5.8': crumbs,
} satisfies Record<keyof typeof scrolls, Replay>;
