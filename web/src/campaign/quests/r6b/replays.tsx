import type scrolls from './scrolls.json';
import type { Replay } from '../../kit';
import { audition } from './Audition';
import { charter } from './Charter';
import { town } from './City';
import { crowd } from './Crowd';
import { twins } from './Judges';
import { medal } from './Medal';
import { scrollsPair } from './TwoScrolls';
import './style.css';

export default {
  '6.7': charter,
  '6.8': scrollsPair,
  '6.9': audition,
  '6.10': medal,
  '6.11': twins,
  '6.12a': crowd,
  '6.12': town,
} satisfies Record<keyof typeof scrolls, Replay>;
