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
    hint: 'Keep print and both parentheses. Replace just spark with demon destructo. Keep the space between the words.',
    insight: 'Python calls quoted text a string. print sends its contents to the screen. Your wand listens to that output.',
    victory: 'The demon bursts into sparks! A little girl peeks out of the inn. “There’s another one by the well. It keeps changing color!”',
    next: 'Run to the well',
  },
  {
    id: 'echo', name: 'The changing curse', foe: 'Echo Imp', skill: 'Variables',
    setup: 'rune = "frost"', starter: 'print("rune")',
    example: 'print(rune)',
    hint: 'Quotes mean “say these exact letters”. Take the quotes off rune so Python looks up the word stored inside.',
    insight: 'A variable is a name for a value. The same print(rune) spoke frost, ember and mist as the imp changed.',
    victory: 'Frost! Ember! Mist! The imp runs out of disguises and drops a silver bell. It rings three times. Three pairs of eyes open.',
    next: 'Face the swarm',
  },
  {
    id: 'swarm', name: 'The bell summons', foe: 'Imp Swarm', skill: 'Loops',
    setup: 'count = 3', starter: 'for i in range(2):\n    print("spark")',
    example: 'for i in range(count):\n    print("spark")',
    hint: 'For three imps, range(3) gives 0, 1, 2. But the next wave changes size. Put the variable count where the number goes.',
    insight: 'A for loop runs its indented code once per item. range(count) gives exactly count numbers, starting at zero.',
    victory: 'The last imp vanishes down the well. The bell pulls a hidden chain and a staircase unfolds beneath your boots.',
    next: 'Descend the stairs',
  },
  {
    id: 'floor', name: 'The burning stair', foe: 'Fire Ward', skill: 'Conditions',
    setup: 'heat = 7', starter: 'if heat > 5:\n    print("jump")\nelse:\n    print("walk")',
    example: 'if heat >= 5:\n    print("jump")\nelse:\n    print("walk")',
    hint: 'At exactly 5, the step burns too. Use >= to include equality. The else branch runs when the test is false.',
    insight: 'The boundary matters. 5 > 5 is false, but 5 >= 5 is true. Testing exactly 5 revealed the trap.',
    victory: 'You clear the burning stair. A voice rolls through the vault. “So you can follow a rule. What if I hide it?”',
    next: 'Confront Traptrix',
  },
  {
    id: 'ward', name: 'The trap general', foe: 'Traptrix', skill: 'Neural networks',
    starter: '', example: '',
    hint: 'Matching gems are safe. Exactly one lit gem means a trap. Try two hidden neurons, then use Inside the ward to see what they learned.',
    insight: 'This pattern is called XOR. A hidden layer can combine nonlinear features. We trained on four examples, then checked four new brightness pairs. That small test is evidence for this bridge only.',
    victory: 'Traptrix’s armor cracks. The stolen bell rings across Emberfall, and every door in the village opens. The innkeeper has saved you a seat.',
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
  return 'At heat ' + values.heat + ' we need to ' + target + '. ' +
    (values.heat === 5 ? 'The trap starts at 5. Does > include 5 itself?' : 'Check which branch runs for this heat.');
}

const KEY = 'aiatlas:emberfall:v1';
export function loadJourney() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    return {
      cleared: Number.isInteger(saved.cleared) ? Math.min(quests.length, Math.max(0, saved.cleared)) : 0,
      wisp: saved.wisp === true,
      sound: saved.sound !== false,
    };
  } catch {
    return { cleared: 0, wisp: false, sound: true };
  }
}

export function saveJourney(journey: ReturnType<typeof loadJourney>) {
  try { localStorage.setItem(KEY, JSON.stringify(journey)); } catch { /* Private mode can be memory-only. */ }
}
