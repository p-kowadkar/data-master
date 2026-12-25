import type scrolls from './scrolls.json';
import type { Replay } from '../../replay';
import { clause } from './Clause';
import { draft } from './Draft';
import { herald } from './Herald';
import { queue } from './Queue';
import { rush } from './Rush';
import './style.css';

export default {
  '7.5': queue,
  '7.6': draft,
  '7.7': herald,
  '7.8': clause,
  '7.9': rush,
} satisfies Record<keyof typeof scrolls, Replay>;
