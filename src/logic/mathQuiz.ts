// The addition quiz that wins Super Shadehog: small sums a 5-year-old can count out, each answered
// by tapping one of three numbers. The question generator is ported from VanMon's Gold Kid quiz
// (its src/logic/mathQuiz.ts). The answering rules are VanStick Pro's own: three right answers win,
// and a wrong answer shows the right one and then asks a new question.

/** Random number in [0, 1). Passed in so tests (and replays) are predictable. */
export type Rng = () => number;

export const QUIZ_LENGTH = 3;
export const MAX_SUM = 10;
/** Wrong choices are this close to the answer, so they look like real guesses. */
const NEAR = 3;

export interface MathProblem {
  a: number;
  b: number;
  answer: number;
  /** Three different numbers, one of them the answer, in random order. */
  choices: number[];
}

function roll(rng: Rng): number {
  const r = rng();
  if (!(r >= 0 && r < 1)) throw new RangeError(`rng must return a number in [0, 1), got ${r}`);
  return r;
}

/** Removes and returns a random item. */
function take<T>(items: T[], rng: Rng): T {
  return items.splice(Math.floor(roll(rng) * items.length), 1)[0];
}

function shuffle<T>(items: T[], rng: Rng): T[] {
  const left = [...items];
  const out: T[] = [];
  while (left.length > 0) out.push(take(left, rng));
  return out;
}

/**
 * The answer plus two near guesses. Where the answer lands (smallest, middle or biggest of the
 * three) is balanced so no "always tap the ..." habit wins more than about a third of the time:
 * 10 can only be the biggest and 9 (with 10 shown) is made the middle, so the other totals lean
 * slightly toward smallest.
 */
function choicesFor(answer: number, rng: Rng): number[] {
  const below: number[] = [];
  const above: number[] = [];
  for (let n = Math.max(0, answer - NEAR); n < answer; n++) below.push(n);
  for (let n = answer + 1; n <= Math.min(MAX_SUM, answer + NEAR); n++) above.push(n);
  let guessesBelow: number;
  if (above.length === 0) guessesBelow = 2;
  else if (above.length === 1) guessesBelow = 1;
  else {
    // weights for 0, 1 or 2 guesses below the answer (answer smallest, middle, biggest)
    const r = roll(rng) * 7;
    guessesBelow = r < 3 ? 0 : r < 5 ? 1 : 2;
  }
  const guesses: number[] = [];
  for (let i = 0; i < guessesBelow; i++) guesses.push(take(below, rng));
  while (guesses.length < 2) guesses.push(take(above, rng));
  return shuffle([answer, ...guesses], rng);
}

/** 3 + 4 and 4 + 3 count as the same question. */
function sameQuestion(p: Pick<MathProblem, 'a' | 'b'>, a: number, b: number): boolean {
  return (p.a === a && p.b === b) || (p.a === b && p.b === a);
}

/**
 * One sum a + b (a, b at least 1, a + b at most 10) that is not among `asked`. The total is picked
 * first, evenly, so big totals (which have the most pairs) don't crowd out small ones and "tap the
 * biggest number" isn't a winning habit. When every question has been asked, any may come again
 * except the one asked last, so the same question never comes twice in a row.
 */
export function makeProblem(rng: Rng, asked: readonly Pick<MathProblem, 'a' | 'b'>[] = []): MathProblem {
  const pairsByTotal = (skip: readonly Pick<MathProblem, 'a' | 'b'>[]) => {
    const byTotal = new Map<number, [number, number][]>();
    for (let a = 1; a < MAX_SUM; a++) {
      for (let b = 1; a + b <= MAX_SUM; b++) {
        if (skip.some((p) => sameQuestion(p, a, b))) continue;
        byTotal.set(a + b, [...(byTotal.get(a + b) ?? []), [a, b]]);
      }
    }
    return byTotal;
  };
  let byTotal = pairsByTotal(asked);
  if (byTotal.size === 0) byTotal = pairsByTotal(asked.slice(-1));
  const total = take([...byTotal.keys()], rng);
  const [a, b] = take(byTotal.get(total)!, rng);
  return { a, b, answer: total, choices: choicesFor(total, rng) };
}

/** Three different sums. */
export function makeQuiz(rng: Rng): MathProblem[] {
  const quiz: MathProblem[] = [];
  for (let i = 0; i < QUIZ_LENGTH; i++) quiz.push(makeProblem(rng, quiz));
  return quiz;
}

export interface QuizState {
  /** The question on screen now. */
  problem: MathProblem;
  /** Right answers so far. Three finish the quiz. */
  right: number;
  /** Every question shown so far, so none comes twice. */
  asked: MathProblem[];
  /** What the last tap answered: the screen shows and reads this question's answer. */
  last: { correct: boolean; problem: MathProblem } | null;
  done: boolean;
}

export function startQuiz(rng: Rng): QuizState {
  const problem = makeProblem(rng);
  return { problem, right: 0, asked: [problem], last: null, done: false };
}

/**
 * The child taps a number. A right answer counts, and the third right answer finishes the quiz.
 * A wrong answer keeps the count: `last` holds the question so its answer can be shown and read,
 * and a new question is asked. Returns a new state; taps after the quiz is done change nothing.
 */
export function answerQuiz(state: QuizState, choice: number, rng: Rng): QuizState {
  if (state.done) return state;
  const correct = choice === state.problem.answer;
  const right = state.right + (correct ? 1 : 0);
  const last = { correct, problem: state.problem };
  if (right >= QUIZ_LENGTH) return { ...state, right, last, done: true };
  const problem = makeProblem(rng, state.asked);
  return { problem, right, asked: [...state.asked, problem], last, done: false };
}
