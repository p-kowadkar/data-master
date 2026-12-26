import type scrolls from './scrolls.json';
import type { Replay } from '../../kit';
import { inspector } from './Inspector';
import { levers } from './Levers';
import { porter } from './Porter';
import { signalBox } from './SignalBox';
import './style.css';

export default {
  '9.4a': levers,
  '9.4': signalBox,
  '9.5': inspector,
  '9.6': porter,
} satisfies Record<keyof typeof scrolls, Replay>;
