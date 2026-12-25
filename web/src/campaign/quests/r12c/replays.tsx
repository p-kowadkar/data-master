import type scrolls from './scrolls.json';
import type { Replay } from '../../replay';
import { errata } from './Errata';
import { echoes } from './Market';
import './style.css';

export default {
  '12.7': echoes,
  '12.8': errata,
} satisfies Record<keyof typeof scrolls, Replay>;
