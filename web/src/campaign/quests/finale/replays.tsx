import type scrolls from './scrolls.json';
import type { Replay } from '../../replay';
import { harbor } from './Harbor';
import { notes } from './NoteLine';
import { shelf } from './PageShelf';
import { tickets } from './TicketBook';
import './style.css';

export default {
  'capstone-1': notes,
  'capstone-2': tickets,
  capstone: shelf,
  'ferry-return': harbor,
} satisfies Record<keyof typeof scrolls, Replay>;
