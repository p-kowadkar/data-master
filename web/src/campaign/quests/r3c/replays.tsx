import type scrolls from './scrolls.json';
import type { Replay } from '../../kit';
import { dialect } from './LostDialect';
import { watch } from './NightWatch';
import { tracks } from './TracksWall';
import './style.css';

export default {
  '3.9': tracks,
  '3.10': watch,
  '3.11': dialect,
} satisfies Record<keyof typeof scrolls, Replay>;
