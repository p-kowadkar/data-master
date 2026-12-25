import type scrolls from './scrolls.json';
import { Bars, Frame, answer, num, say, tone, unusable } from '../../kit';
import type { Replay, ReplayProps } from '../../kit';
import { firstLine } from './FirstLine';
import { headScores } from './HeadScores';
import { oath } from './OathScroll';
import './style.css';

function Crates(props: ReplayProps) {
  const { cases, checks, selected } = props;
  const [[untied, tied, width], wanted] = cases[selected] as [[number, number, number], number];
  const got = num(answer(checks?.[selected]));
  return <Frame {...props} label="Checkpoints" detail={([args]) => <>{say(Number(args[0]))} own<br />{say(Number(args[1]))} shared</>}
    keys="The pale mark is the true load.">
    <Bars label={'Own weights ' + say(untied * width) + ' bytes, shared weights ' + say(tied * width) + ' bytes. ' +
      (checks ? 'Your total is ' + (Number.isNaN(got) ? 'not a number' : say(got) + ' bytes') + '.' : 'Cast to see your total.')}
      rows={[
        { name: 'own', value: untied * width, tone: 'cool' },
        { name: 'shared, once', value: tied * width, tone: 'warm' },
        { name: 'your load', value: got, goal: wanted, tone: tone(checks?.[selected]) },
      ]} />
  </Frame>;
}

export default {
  '4.9a': headScores,
  '4.9': oath,
  '4.11': firstLine,
  '4.10': {
    score: 'loads are weighed right.',
    explain(index, cases, checks) {
      const [[untied, tied, width], wanted] = cases[index] as [[number, number, number], number];
      const problem = unusable(checks[index], value => !Number.isNaN(num(value)), 'a number of bytes');
      if (problem) return problem;
      const truth = say(untied) + ' own weights plus ' + say(tied) + ' shared ones, at ' + say(width) + ' bytes each, is ' + say(wanted) + ' bytes.';
      return checks[index].ok ? truth : truth + ' Your spell says ' + say(num(checks[index].value)) + '.';
    },
    View: Crates,
  },
} satisfies Record<keyof typeof scrolls, Replay>;
