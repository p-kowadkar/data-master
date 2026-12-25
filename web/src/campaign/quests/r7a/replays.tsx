import type scrolls from './scrolls.json';
import type { Replay } from '../../replay';
import { lock } from './BrassLock';
import { belly, reuse } from './Devourer';
import { dice } from './DiceKeeper';
import { hall } from './TiledHall';
import './style.css';

export default {
  '7.1': dice,
  '7.2': lock,
  '7.3a': reuse,
  '7.3': belly,
  '7.4': hall,
} satisfies Record<keyof typeof scrolls, Replay>;
