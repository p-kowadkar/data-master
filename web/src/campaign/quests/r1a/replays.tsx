import type scrolls from './scrolls.json';
import type { Replay } from '../../kit';
import { siren } from './SirenCoin';
import { lake } from './SlopingLake';
import { gate } from './VectorGate';
import './style.css';

export default {
  '1.1': gate,
  '1.2': lake,
  '1.3': siren,
} satisfies Record<keyof typeof scrolls, Replay>;
