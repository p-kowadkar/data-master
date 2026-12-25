import type scrolls from './scrolls.json';
import type { Replay } from '../../replay';
import { grove } from './Grove';
import { proofLedger } from './ProofLedger';
import { scoutPay } from './ScoutPay';
import './style.css';

export default {
  '12.1': proofLedger,
  '12.2': scoutPay,
  '12.3': grove,
} satisfies Record<keyof typeof scrolls, Replay>;
