import { describe, expect, it } from 'vitest';
import { QUIZ_LENGTH, answerQuiz, makeProblem, makeQuiz, startQuiz, type MathProblem, type QuizState } from './mathQuiz';
import { nextRandom } from './rng';

/** A generator that gives the same numbers every run for the same seed. */
function seeded(seed: number): () => number {
  let s = seed;
  return () => {
    const r = nextRandom(s);
    s = r.seed;
    return r.value;
  };
}

const key = (p: MathProblem) => `${Math.min(p.a, p.b)}+${Math.max(p.a, p.b)}`;
const wrongChoice = (p: MathProblem) => p.choices.find((c) => c !== p.answer)!;

function checkProblem(p: MathProblem): void {
  expect(p.a).toBeGreaterThanOrEqual(1);
  expect(p.b).toBeGreaterThanOrEqual(1);
  expect(p.answer).toBe(p.a + p.b);
  expect(p.answer).toBeLessThanOrEqual(10);
  expect(p.choices).toHaveLength(3);
  expect(new Set(p.choices).size).toBe(3);
  expect(p.choices).toContain(p.answer);
  for (const c of p.choices) {
    expect(Number.isInteger(c)).toBe(true);
    expect(c).toBeGreaterThanOrEqual(0);
    expect(c).toBeLessThanOrEqual(10);
  }
}

describe('the question generator', () => {
  it('asks three different sums up to 10, each with three different choices that include the answer', () => {
    expect(QUIZ_LENGTH).toBe(3);
    for (let seed = 1; seed <= 1000; seed++) {
      const quiz = makeQuiz(seeded(seed));
      expect(quiz).toHaveLength(3);
      // 3 + 4 and 4 + 3 count as the same question
      expect(new Set(quiz.map(key)).size, `seed ${seed}`).toBe(3);
      quiz.forEach(checkProblem);
    }
  });

  it('uses every sum and puts the answer in every button position', () => {
    const sums = new Set<string>();
    const slots = [0, 0, 0];
    let total = 0;
    for (let seed = 1; seed <= 1000; seed++) {
      for (const p of makeQuiz(seeded(seed))) {
        sums.add(`${p.a}+${p.b}`);
        slots[p.choices.indexOf(p.answer)]++;
        total++;
      }
    }
    expect(sums.size).toBe(45); // a, b from 1 up with a + b at most 10
    for (const n of slots) expect(n / total).toBeGreaterThan(0.28);
  });

  it('does not let "always tap the biggest, middle or smallest number" win much more than a third of the time', () => {
    const wins = [0, 0, 0];
    let total = 0;
    for (let seed = 1; seed <= 1000; seed++) {
      for (const p of makeQuiz(seeded(seed))) {
        const sorted = [...p.choices].sort((x, y) => x - y);
        wins[sorted.indexOf(p.answer)]++;
        total++;
      }
    }
    for (const n of wins) expect(n / total).toBeLessThan(0.45);
  });

  it('gives the same quiz for the same random numbers', () => {
    expect(makeQuiz(seeded(9))).toEqual(makeQuiz(seeded(9)));
    expect(makeQuiz(seeded(9))).not.toEqual(makeQuiz(seeded(10)));
  });

  it('makes a new question that has not been asked yet', () => {
    for (let seed = 1; seed <= 200; seed++) {
      const rng = seeded(seed);
      const asked: MathProblem[] = [];
      // 25 different questions exist (3 + 4 and 4 + 3 are the same one)
      for (let i = 0; i < 25; i++) {
        const p = makeProblem(rng, asked);
        checkProblem(p);
        expect(asked.map(key)).not.toContain(key(p));
        asked.push(p);
      }
    }
  });

  it('starts over rather than getting stuck when every question has been asked', () => {
    const rng = seeded(3);
    const asked: MathProblem[] = [];
    for (let i = 0; i < 25; i++) asked.push(makeProblem(rng, asked));
    checkProblem(makeProblem(rng, asked));
  });

  it('never asks the same question twice in a row, even after every question has been asked', () => {
    for (let seed = 1; seed <= 40; seed++) {
      const rng = seeded(seed);
      const asked: MathProblem[] = [];
      for (let i = 0; i < 25; i++) asked.push(makeProblem(rng, asked));
      for (let i = 0; i < 30; i++) {
        const next = makeProblem(rng, asked);
        expect(key(next), `seed ${seed}, question ${26 + i}`).not.toBe(key(asked[asked.length - 1]));
        asked.push(next);
      }
    }
  });

  it('refuses random numbers outside [0, 1)', () => {
    expect(() => makeQuiz(() => 1)).toThrow(RangeError);
    expect(() => makeQuiz(() => Number.NaN)).toThrow(RangeError);
  });
});

describe('answering the quiz', () => {
  it('starts with a question, no right answers and not done', () => {
    const q = startQuiz(seeded(1));
    checkProblem(q.problem);
    expect(q).toMatchObject({ right: 0, done: false, last: null });
  });

  it('is done after three right answers, with a different question each time', () => {
    const rng = seeded(4);
    let q = startQuiz(rng);
    const seen = [key(q.problem)];
    for (let i = 1; i <= 3; i++) {
      const asked = q.problem;
      q = answerQuiz(q, asked.answer, rng);
      expect(q.right).toBe(i);
      expect(q.last).toEqual({ correct: true, problem: asked });
      expect(q.done).toBe(i === 3);
      if (!q.done) {
        expect(seen).not.toContain(key(q.problem));
        seen.push(key(q.problem));
      }
    }
  });

  it('a wrong answer keeps the right answers so far, shows the answer it missed and asks a new question', () => {
    const rng = seeded(5);
    let q = startQuiz(rng);
    q = answerQuiz(q, q.problem.answer, rng);
    const missed = q.problem;
    const after = answerQuiz(q, wrongChoice(missed), rng);
    expect(after.right).toBe(1);
    expect(after.done).toBe(false);
    expect(after.last).toEqual({ correct: false, problem: missed });
    expect(after.last!.problem.answer).toBe(missed.a + missed.b); // the screen shows and reads this
    expect(key(after.problem)).not.toBe(key(missed));
  });

  it('can still be finished after any number of wrong answers', () => {
    const rng = seeded(6);
    let q = startQuiz(rng);
    for (let i = 0; i < 40; i++) q = answerQuiz(q, wrongChoice(q.problem), rng);
    expect(q.right).toBe(0);
    for (let i = 0; i < 3; i++) q = answerQuiz(q, q.problem.answer, rng);
    expect(q.done).toBe(true);
  });

  it('needs three right answers however they are mixed with wrong ones', () => {
    const rng = seeded(7);
    let q: QuizState = startQuiz(rng);
    const taps = [true, false, true, false, false, true];
    taps.forEach((right, i) => {
      expect(q.done).toBe(false);
      q = answerQuiz(q, right ? q.problem.answer : wrongChoice(q.problem), rng);
      expect(q.right).toBe(taps.slice(0, i + 1).filter(Boolean).length);
    });
    expect(q.done).toBe(true);
  });

  it('ignores taps once it is done, and does not change the state it was given', () => {
    const rng = seeded(8);
    let q = startQuiz(rng);
    const first = q;
    const snapshot = JSON.stringify(first);
    for (let i = 0; i < 3; i++) q = answerQuiz(q, q.problem.answer, rng);
    expect(answerQuiz(q, 5, rng)).toBe(q);
    expect(JSON.stringify(first)).toBe(snapshot);
  });
});
