import type scrolls from './scrolls.json';
import type { Replay } from '../../replay';
import { armor } from './BorrowedArmor';
import { feather } from './FeatherScale';
import { lantern } from './PupilTome';
import { pages } from './SoftPages';
import './style.css';

export default {
  '8.1': feather,
  '8.2': armor,
  '8.3a': pages,
  '8.3': lantern,
} satisfies Record<keyof typeof scrolls, Replay>;
