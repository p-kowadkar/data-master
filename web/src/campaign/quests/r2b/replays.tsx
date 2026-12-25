import type scrolls from './scrolls.json';
import type { Replay } from '../../replay';
import { almanac } from './Almanac';
import { blankets } from './Blankets';
import { jury } from './Jury';
import { arrowGaits, strideTrails } from './Wool';
import './style.css';

export default {
  '2.5': almanac,
  '2.6': blankets,
  '2.7': jury,
  '2.8a': strideTrails,
  '2.8': arrowGaits,
} satisfies Record<keyof typeof scrolls, Replay>;
