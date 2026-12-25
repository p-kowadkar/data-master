import type scrolls from './scrolls.json';
import type { Replay } from '../../kit';
import { guild } from './Guild';
import { iron } from './Iron';
import { ribbon } from './Ribbon';
import { statue } from './Statue';
import './style.css';

export default {
  '8.4': statue,
  '8.5': guild,
  '8.6': iron,
  '8.7': ribbon,
} satisfies Record<keyof typeof scrolls, Replay>;
