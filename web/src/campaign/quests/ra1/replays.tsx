import type scrolls from './scrolls.json';
import type { Replay } from '../../replay';
import { board } from './Board';
import { labyrinth } from './Labyrinth';
import { orders } from './Orders';
import { packing } from './Packing';
import { satchel } from './Satchel';
import { slips } from './Slips';
import './style.css';

export default {
  'A.1a': orders,
  'A.1': slips,
  'A.2a': packing,
  'A.2': satchel,
  'A.3': labyrinth,
  'A.4': board,
} satisfies Record<keyof typeof scrolls, Replay>;
