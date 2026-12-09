// Read-aloud using the device's built-in voice (Web Speech API), so a child who cannot read yet
// can play. Ported from VanMon's src/ui/speech.ts, with two additions for the 🔊 button here:
// the speaker knows whether it is still speaking, and toggle() stops a line on a second tap.
// Safari only speaks after a tap. The 🔊 button is a tap, and the quiz, which speaks by itself,
// relies on unlock() having run on the first touch on the page.

export interface SpeechSynthLike {
  speak(u: SpeechSynthesisUtterance): void;
  cancel(): void;
  getVoices(): SpeechSynthesisVoice[];
}

export interface Speaker {
  /** False on a browser with no speech: the 🔊 buttons are then not drawn. */
  readonly supported: boolean;
  /** True from say() until the line ends, fails or is stopped. */
  readonly speaking: boolean;
  /** Speaks silently once, from inside a tap, so iOS allows speech later. */
  unlock(): void;
  say(text: string): void;
  stop(): void;
  /** What a 🔊 tap does: stop if a line is being spoken, otherwise speak this text. */
  toggle(text: string): void;
}

/** Friendly-sounding iOS/macOS English voices, best first. */
const PREFERRED_VOICES = ['Samantha', 'Karen', 'Moira', 'Tessa'];

// Emoji, skin tones, flags, keycaps, and the joiners/variation selectors between them.
const EMOJI = /[\p{Extended_Pictographic}\p{Emoji_Modifier}\p{Regional_Indicator}\u{FE0F}\u{200D}\u{20E3}]/gu;

function pickVoice(voices: SpeechSynthesisVoice[]): SpeechSynthesisVoice | null {
  for (const name of PREFERRED_VOICES) {
    const v = voices.find((v) => v.name === name && v.lang.startsWith('en'));
    if (v) return v;
  }
  return voices.find((v) => v.lang === 'en-US') ?? voices.find((v) => v.lang.startsWith('en')) ?? null;
}

export function createSpeaker(
  env: {
    synth: SpeechSynthLike | undefined;
    Utterance: typeof SpeechSynthesisUtterance | undefined;
  } = {
    synth: typeof speechSynthesis === 'undefined' ? undefined : speechSynthesis,
    Utterance: typeof SpeechSynthesisUtterance === 'undefined' ? undefined : SpeechSynthesisUtterance,
  },
): Speaker {
  const { synth, Utterance } = env;
  if (!synth || !Utterance) {
    return { supported: false, speaking: false, unlock() {}, say() {}, stop() {}, toggle() {} };
  }
  // Some browsers load voices lazily; asking once early helps the first line get the nice voice.
  synth.getVoices();

  let unlocked = false;
  /** The line being spoken now, if any. */
  let current: SpeechSynthesisUtterance | null = null;

  const speaker: Speaker = {
    supported: true,
    get speaking() {
      return current !== null;
    },
    unlock() {
      if (unlocked) return;
      unlocked = true;
      try {
        const u = new Utterance(' ');
        u.volume = 0;
        synth.speak(u);
      } catch (err) {
        // No speech after all: the game still plays.
        console.warn(`Read-aloud could not be unlocked: ${String(err)}`);
      }
    },
    say(text) {
      const clean = text.replace(EMOJI, '').replace(/\s+/g, ' ').trim();
      if (!clean) return;
      synth.cancel();
      const u = new Utterance(clean);
      u.lang = 'en-US';
      u.rate = 0.9;
      u.pitch = 1.1;
      u.voice = pickVoice(synth.getVoices());
      // A cancelled line can report its end after the next line has started, so only the
      // line that is current may clear the flag.
      const done = () => {
        if (current === u) current = null;
      };
      u.onend = done;
      u.onerror = done;
      current = u;
      try {
        synth.speak(u);
      } catch (err) {
        current = null;
        console.warn(`Read-aloud could not speak: ${String(err)}`);
      }
    },
    stop() {
      current = null;
      synth.cancel();
    },
    toggle(text) {
      if (speaker.speaking) speaker.stop();
      else speaker.say(text);
    },
  };
  return speaker;
}

/** One shared speaker for the whole game. */
export const speaker = createSpeaker();

/**
 * iOS only lets a page speak after speech starts inside a tap. Unlock on the very first touch
 * anywhere, so the first 🔊 tap is heard.
 */
export function unlockSpeechOnFirstTouch(
  target: Pick<EventTarget, 'addEventListener' | 'removeEventListener'>,
  s: Speaker = speaker,
): void {
  const events = ['touchend', 'pointerup', 'click'];
  const handler = () => {
    s.unlock();
    events.forEach((e) => target.removeEventListener(e, handler));
  };
  events.forEach((e) => target.addEventListener(e, handler));
}
