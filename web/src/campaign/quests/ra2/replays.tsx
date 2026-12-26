import type scrolls from './scrolls.json';
import type { Replay } from '../../replay';
import { office } from './Claims';
import { port } from './ForeignPort';
import { yards } from './Shipyards';
import { stamp } from './Stamp';
import './style.css';

export default {
  'A.5a': office,
  'A.5': yards,
  'A.6': port,
  'A.7': stamp,
} satisfies Record<keyof typeof scrolls, Replay>;
