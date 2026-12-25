import type scrolls from './scrolls.json';
import type { Replay } from '../../kit';
import { dryDock } from './DryDock';
import { lostMinute } from './LostMinute';
import { priceLine } from './PriceLine';
import { voiceRuns } from './VoiceRuns';
import './style.css';

export default {
  'A.8': lostMinute,
  'A.9a': voiceRuns,
  'A.9': priceLine,
  'A.10': dryDock,
} satisfies Record<keyof typeof scrolls, Replay>;
