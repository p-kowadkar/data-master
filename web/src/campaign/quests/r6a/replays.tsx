import type scrolls from './scrolls.json';
import type { Replay } from '../../replay';
import { council } from './Council';
import { court } from './Court';
import { herald } from './Herald';
import { mirror } from './Mirror';
import { reward } from './Reward';
import { stair } from './Stair';
import './style.css';

export default {
  '6.1': herald,
  '6.2': court,
  '6.3': stair,
  '6.4': council,
  '6.5': mirror,
  '6.6': reward,
} satisfies Record<keyof typeof scrolls, Replay>;
