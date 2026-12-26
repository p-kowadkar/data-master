import type scrolls from './scrolls.json';
import type { Replay } from '../../replay';
import { grove } from './Grove';
import { proofLedger } from './ProofLedger';
import { proofPrice } from './ProofPrice';
import { scoutPay } from './ScoutPay';
import { scoutTrain } from './ScoutTrain';
import './style.css';

export default {
  '12.1a': proofPrice,
  '12.1': proofLedger,
  '12.2a': scoutTrain,
  '12.2': scoutPay,
  '12.3': grove,
} satisfies Record<keyof typeof scrolls, Replay>;
