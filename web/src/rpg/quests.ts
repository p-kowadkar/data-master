import type { Reading, Spell } from './magic';

export type Quest = {
  id: Spell | 'ward';
  name: string;
  foe: string;
  skill: string;
  setup?: string;
  starter: string;
  example: string;
  hint: string;
  insight: string;
  victory: string;
  next: string;
};

export const quests: Quest[] = [
  {
    id: 'demon', name: 'The first spell', foe: 'Lesser Demon', skill: 'Printing text',
    starter: 'print("spark")',
    example: 'print("demon destructo")',
    hint: 'Keep `print`, the brackets and the quotes. Change only the word spark to demon destructo, with one space in the middle.',
    insight: 'Text inside quotes is called a string. `print` shows it on the screen, and your wand says whatever `print` shows.',
    victory: 'The demon bursts into sparks! A little girl peeks out of the inn. “There’s another one by the well. It keeps changing color!”',
    next: 'Run to the well',
  },
  {
    id: 'echo', name: 'The changing curse', foe: 'Echo Imp', skill: 'Variables',
    setup: 'rune = "frost"', starter: 'print("rune")',
    example: 'print(rune)',
    hint: 'Quotes mean “say these exact letters”. Take the quotes off `rune`, and Python says the word stored inside it.',
    insight: 'A name that holds a value is called a variable. You wrote `print(rune)` once, and it said frost, ember and mist as the value changed.',
    victory: 'Frost! Ember! Mist! The imp runs out of disguises and drops a silver bell. It rings three times. Three pairs of eyes open.',
    next: 'Face the swarm',
  },
  {
    id: 'swarm', name: 'The bell summons', foe: 'Imp Swarm', skill: 'Loops',
    setup: 'count = 3', starter: 'for i in range(2):\n    print("spark")',
    example: 'for i in range(count):\n    print("spark")',
    hint: '`range(3)` repeats 3 times, but the next wave has a different size. Put `count` where the number is.',
    insight: 'A `for` loop runs the lines under it once for each item. `range(3)` gives three items: 0, 1 and 2. Python starts counting at 0.',
    victory: 'The last imp vanishes down the well. The bell pulls a hidden chain and a staircase unfolds beneath your boots.',
    next: 'Descend the stairs',
  },
  {
    id: 'floor', name: 'The burning stair', foe: 'Fire Ward', skill: 'Conditions',
    setup: 'heat = 7', starter: 'if heat > 5:\n    print("jump")\nelse:\n    print("walk")',
    example: 'if heat >= 5:\n    print("jump")\nelse:\n    print("walk")',
    hint: 'A step at exactly 5 burns too. `>` means “more than 5”, so it misses that step. `>=` means “5 or more”.',
    insight: 'Most mistakes hide right at the edge. `5 > 5` is false, but `5 >= 5` is true. So always test the exact number where the rule changes.',
    victory: 'You clear the burning stair. A voice rolls through the vault. “So you can follow a rule. What if I hide it?”',
    next: 'Confront Traptrix',
  },
  {
    id: 'ward', name: 'The bridge of traps', foe: 'Traptrix', skill: 'Neural networks',
    starter: '', example: '',
    hint: 'If both gems look the same, the stone is safe. If only one is lit, it is a trap. Try two hidden neurons, then open Inside the ward to see what each one learned.',
    insight: '“Exactly one is lit” is a famous pattern called XOR. One neuron can’t learn it, because no single straight line splits safe stones from traps. Two hidden neurons each draw a line, and together they get it right. We tested on only four new pairs of gems, so we trust this ward on this bridge and nowhere else.',
    victory: 'You step off the last stone. Traptrix turns around slowly. “So a machine crossed my bridge,” he says. “Now let’s see what you know.”',
    next: 'Fight Traptrix',
  },
  {
    id: 'duel', name: 'The trap general', foe: 'Traptrix', skill: 'Everything so far',
    setup: 'count = 4   limit = 2', starter: 'for i in range(3):\n    if i > limit:\n        print("jump")\n    else:\n        print("walk")',
    example: 'for i in range(count):\n    if i >= limit:\n        print("jump")\n    else:\n        print("walk")',
    hint: '',
    insight: 'You put four ideas into one spell. A loop took every step, a question chose what to do, two variables held the numbers, and `print` said it.',
    victory: 'Traptrix’s armor cracks, and he falls into the dark. The stolen bell rings across Emberfall, and every door opens. The innkeeper has saved you a seat.',
    next: 'Return to Emberfall',
  },
];

export function explain(quest: Spell, readings: Reading[]) {
  const { values, spoken, target } = readings[readings.length - 1];
  if (spoken === target) return '';
  if (!spoken) return 'I heard silence. Use print to say the spell out loud. Quoted words on their own won’t make a sound.';
  if (quest === 'demon') {
    if (spoken === 'spark') return 'A spark singed its eyebrows! Now replace spark with demon destructo inside the quotes.';
    if (spoken.trim().toLowerCase() === target) return 'So close! Use lowercase letters and no extra spaces or blank lines.';
    return 'The demon heard you, but the incantation has to be exactly demon destructo. Check the spelling and the space.';
  }
  if (quest === 'echo') return spoken === 'rune'
    ? 'You said the word rune. Drop its quotes to say the value it holds instead.'
    : 'The imp changed! This time rune holds ' + values.rune + '. Let Python look it up each time.';
  if (quest === 'swarm') return spoken.split('\n').every(s => s === 'spark')
    ? 'You cast ' + spoken.split('\n').length + ' sparks at ' + values.count + ' imps. Make range follow count as the swarm changes.'
    : 'Cast just spark on each line. The loop handles how many times.';
  if (quest === 'duel') {
    const said = spoken.split('\n');
    if (said.length !== values.count) return 'There are ' + values.count + ' steps, and your spell spoke ' + said.length + ' times.';
    const slip = target.split('\n').findIndex((word, i) => word !== said[i]);
    return 'Step ' + slip + ' has heat ' + slip + '. Steps burn at ' + values.limit + ' or more, and your spell said ' + said[slip] + '.';
  }
  return 'At heat ' + values.heat + ' we need to ' + target + '. ' +
    (values.heat === 5 ? 'The trap starts at 5. Does > include 5 itself?' : 'Check which branch runs for this heat.');
}
