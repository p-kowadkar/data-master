import type scrolls from './scrolls.json';
import type { Replay } from '../../kit';
import { choir } from './Choir';
import { nursery } from './Nursery';
import { torches } from './Torches';
import './style.css';

export default {
  '3.4': nursery,
  '3.5': choir,
  '3.6': torches,
} satisfies Record<keyof typeof scrolls, Replay>;
