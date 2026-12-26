import type scrolls from './scrolls.json';
import type { Replay } from '../../replay';
import { choirs } from './Choirs';
import { chimes } from './Chimes';
import { hunt } from './Hunt';
import { mural } from './Mural';
import { retrieval } from './Retrieval';
import { train } from './Train';
import './style.css';

export default {
  '10.1': chimes,
  '10.2a': hunt,
  '10.2': mural,
  '10.3a': choirs,
  '10.3b': train,
  '10.3': retrieval,
} satisfies Record<keyof typeof scrolls, Replay>;
