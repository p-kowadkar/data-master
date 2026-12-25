import type scrolls from './scrolls.json';
import type { Replay } from '../../kit';
import { filmStrip } from './FilmStrip';
import { gate } from './Gate';
import { slowSelf } from './SlowSelf';
import './style.css';

export default {
  '10.7': filmStrip,
  '10.8': gate,
  '10.9': slowSelf,
} satisfies Record<keyof typeof scrolls, Replay>;
