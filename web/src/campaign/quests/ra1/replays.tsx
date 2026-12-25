import type scrolls from './scrolls.json';
import type { Replay } from '../../replay';
import { board } from './Board';
import { labyrinth } from './Labyrinth';
import { satchel } from './Satchel';
import { slips } from './Slips';
import './style.css';

export default {
  'A.1': slips,
  'A.2': satchel,
  'A.3': labyrinth,
  'A.4': board,
} satisfies Record<keyof typeof scrolls, Replay>;
