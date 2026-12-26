import type scrolls from './scrolls.json';
import type { Replay } from '../../replay';
import { song } from './DrownedSong';
import { find } from './Find';
import { painter } from './SnowPainter';
import { witness } from './Witness';
import './style.css';

export default {
  '10.4a': find,
  '10.4': witness,
  '10.5': painter,
  '10.6': song,
} satisfies Record<keyof typeof scrolls, Replay>;
