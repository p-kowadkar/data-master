import type scrolls from './scrolls.json';
import type { Replay } from '../../replay';
import { echoes } from './EchoRing';
import { procession } from './Procession';
import { toll } from './TollCuts';
import './style.css';

export default {
  '4.1': toll,
  '4.2': echoes,
  '4.3': procession,
} satisfies Record<keyof typeof scrolls, Replay>;
