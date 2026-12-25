import type scrolls from './scrolls.json';
import type { Replay } from '../../kit';
import { barkTree } from './BarkTree';
import { ratePlan } from './RatePlan';
import { suns } from './Suns';
import { tideWinch } from './TideWinch';
import './style.css';

export default {
  '1.4': barkTree,
  '1.5a': ratePlan,
  '1.5': tideWinch,
  '1.6': suns,
} satisfies Record<keyof typeof scrolls, Replay>;
