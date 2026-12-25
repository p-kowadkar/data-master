import type scrolls from './scrolls.json';
import type { Replay } from '../../replay';
import { foldedRoad } from './FoldedRoad';
import { lanterns } from './LanternArray';
import { familiar } from './TinFamiliar';
import './style.css';

export default {
  '0.1': lanterns,
  '0.2': familiar,
  '0.3': foldedRoad,
} satisfies Record<keyof typeof scrolls, Replay>;
