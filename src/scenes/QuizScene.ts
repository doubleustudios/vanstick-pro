import Phaser from 'phaser';
import { QUIZ_LENGTH, answerQuiz, startQuiz, type MathProblem, type QuizState } from '../logic/mathQuiz';
import type { UnitDef } from '../logic/roster';
import { WORLD_HEIGHT, WORLD_WIDTH } from '../logic/rules';
import { session } from '../session';
import { speaker } from '../speech';
import { bigButton, type BigButton, goTo, speakerButton, textStyle } from '../ui';
import { creatureTexture, rosterOf } from './BootScene';

const CHEERS = ['Yes!', 'You got it!', 'Super!'];

/**
 * After the boss: three addition questions win Super Shadehog. A wrong answer shows and reads the
 * right one, then a new question comes. The boss win is already saved, so leaving loses nothing:
 * the map's boss tile opens the quiz again. The quiz speaks each question by itself, which works
 * on an iPad because the first touch on the page has already unlocked speech.
 */
export class QuizScene extends Phaser.Scene {
  private quiz!: QuizState;
  private hero?: UnitDef;
  private question!: Phaser.GameObjects.Text;
  private stars: Phaser.GameObjects.Text[] = [];
  private answers: BigButton[] = [];
  /** The line on screen, for the 🔊 button. */
  private line = '';
  /** True while an answer is being shown, so extra taps do nothing. */
  private busy = false;

  constructor() {
    super('Quiz');
  }

  create(): void {
    const roster = rosterOf(this);
    this.hero = roster.find((u) => u.role === 'hero');
    this.quiz = startQuiz(Math.random);
    this.stars = [];
    this.answers = [];
    this.busy = false;

    this.add.graphics().fillGradientStyle(0x2b1d4a, 0x2b1d4a, 0x6b5bd6, 0x6b5bd6, 1).fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
    if (this.hero && this.textures.exists(creatureTexture(this.hero.id))) {
      const art = this.add.image(190, 330, creatureTexture(this.hero.id)).setDisplaySize(260, 260);
      this.tweens.add({ targets: art, y: 310, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    }
    const name = this.hero?.name ?? 'the hero';
    this.add.text(WORLD_WIDTH / 2, 70, `Win ${name}!`, textStyle(64, '#ffe27a')).setOrigin(0.5);

    for (let i = 0; i < QUIZ_LENGTH; i++) {
      this.stars.push(this.add.text(120 + i * 70, 520, '☆', textStyle(60, '#ffe27a')).setOrigin(0.5));
    }
    this.question = this.add.text(760, 250, '', textStyle(110)).setOrigin(0.5);
    speakerButton(this, 1190, 250, () => this.line, 90);
    bigButton(this, 130, 70, 180, 76, 'Map', 0x6b7280, () => goTo(this, 'Map'));

    this.showProblem(`Answer ${QUIZ_LENGTH} questions to win ${name}! `);
  }

  private sayLine(text: string): void {
    this.line = text;
    speaker.say(text);
  }

  private showProblem(before = ''): void {
    const p = this.quiz.problem;
    this.busy = false;
    this.question.setText(`${p.a} + ${p.b} = ?`).setColor('#ffffff');
    this.answers.forEach((b) => b.container.destroy());
    this.answers = p.choices.map((n, i) => {
      const button = bigButton(this, 520 + i * 240, 500, 200, 170, String(n), 0x2f6fe0, () => this.answer(n, button));
      return button;
    });
    this.sayLine(`${before}What is ${p.a} plus ${p.b}?`);
  }

  private answer(choice: number, tapped: BigButton): void {
    if (this.busy || this.quiz.done) return;
    this.busy = true;
    const asked: MathProblem = this.quiz.problem;
    this.quiz = answerQuiz(this.quiz, choice, Math.random);
    const correct = this.quiz.last?.correct ?? false;

    // Either way the sum and its answer are shown; only the right button stays bright.
    this.question.setText(`${asked.a} + ${asked.b} = ${asked.answer}`).setColor(correct ? '#9dffa8' : '#ffe27a');
    asked.choices.forEach((n, i) => this.answers[i].setEnabled(n === asked.answer));

    if (correct) {
      // Saved the moment the third answer is right, so leaving during the cheer keeps the hero.
      if (this.quiz.done) session.passQuiz(rosterOf(this));
      this.stars[this.quiz.right - 1]?.setText('⭐');
      this.tweens.add({ targets: tapped.container, scale: 1.12, yoyo: true, duration: 180 });
      this.sayLine(`${CHEERS[(this.quiz.right - 1) % CHEERS.length]} ${asked.a} plus ${asked.b} is ${asked.answer}!`);
      this.time.delayedCall(2200, () => (this.quiz.done ? this.finish() : this.showProblem()));
    } else {
      this.tweens.add({ targets: tapped.container, x: tapped.container.x + 12, yoyo: true, repeat: 2, duration: 60 });
      this.sayLine(`Not quite. ${asked.a} plus ${asked.b} is ${asked.answer}. Here is a new one!`);
      this.time.delayedCall(3600, () => this.showProblem());
    }
  }

  /** Three right answers: the hero has joined the unit buttons (saved in answer()). */
  private finish(): void {
    this.answers.forEach((b) => b.container.destroy());
    this.answers = [];
    const name = this.hero?.name ?? 'the hero';
    this.question.setText('🎉').setColor('#ffffff');
    const message = `You got them all! ${name} is on your team!`;
    this.add.text(760, 400, message, { ...textStyle(40), align: 'center', wordWrap: { width: 760 } }).setOrigin(0.5);
    this.sayLine(message);
    bigButton(this, 760, 560, 380, 120, 'Next', 0x3b9a4f, () => goTo(this, 'Map'));
  }
}
