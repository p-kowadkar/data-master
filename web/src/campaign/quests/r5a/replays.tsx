import type scrolls from './scrolls.json';
import type { Replay } from '../../kit';
import { blindfold } from './Blindfold';
import { floodedPress } from './FloodedPress';
import { priceOfInk } from './PriceOfInk';
import { vocabulary } from './Vocabulary';
import './style.css';

export default {
  '5.1': blindfold,
  '5.2': floodedPress,
  '5.3': vocabulary,
  '5.4': priceOfInk,
} satisfies Record<keyof typeof scrolls, Replay>;
