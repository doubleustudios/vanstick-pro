import { describe, expect, it, vi } from 'vitest';
import { createSpeaker, unlockSpeechOnFirstTouch, type SpeechSynthLike } from './speech';

/** A pretend speech engine: it records what it was asked to say and lets a test end an utterance. */
class FakeUtterance {
  voice: unknown = null;
  volume = 1;
  rate = 1;
  pitch = 1;
  lang = '';
  onend: (() => void) | null = null;
  onerror: (() => void) | null = null;
  constructor(public text: string) {}
}

function fakeSynth(voices: { name: string; lang: string }[] = []) {
  const spoken: FakeUtterance[] = [];
  const calls: string[] = [];
  const synth: SpeechSynthLike = {
    speak: (u) => {
      calls.push(`speak:${(u as unknown as FakeUtterance).text}`);
      spoken.push(u as unknown as FakeUtterance);
    },
    cancel: () => void calls.push('cancel'),
    getVoices: () => voices as unknown as SpeechSynthesisVoice[],
  };
  return { synth, spoken, calls };
}

function make(voices: { name: string; lang: string }[] = []) {
  const fake = fakeSynth(voices);
  const speaker = createSpeaker({ synth: fake.synth, Utterance: FakeUtterance as unknown as typeof SpeechSynthesisUtterance });
  return { ...fake, speaker };
}

describe('saying a line', () => {
  it('speaks the text slowly in English, stopping anything already being said', () => {
    const { speaker, spoken, calls } = make();
    speaker.say('one');
    speaker.say('two');
    expect(calls).toEqual(['cancel', 'speak:one', 'cancel', 'speak:two']);
    expect(spoken[0].lang).toBe('en-US');
    expect(spoken[0].rate).toBeLessThan(1);
  });

  it('leaves out emoji and tidies spaces', () => {
    const { speaker, spoken } = make();
    speaker.say('🎉 You   win!\n🔊');
    expect(spoken[0].text).toBe('You win!');
  });

  it('says nothing for blank text', () => {
    const { speaker, calls } = make();
    speaker.say('  🔊 ');
    expect(calls).toEqual([]);
    expect(speaker.speaking).toBe(false);
  });

  it('prefers a friendly voice, then any US English one, then any English one', () => {
    const karen = { name: 'Karen', lang: 'en-AU' };
    const us = { name: 'Fred', lang: 'en-US' };
    const gb = { name: 'Daniel', lang: 'en-GB' };
    const fr = { name: 'Thomas', lang: 'fr-FR' };
    const pick = (voices: { name: string; lang: string }[]) => {
      const { speaker, spoken } = make(voices);
      speaker.say('hi');
      return spoken[0].voice;
    };
    expect(pick([fr, gb, us, karen])).toBe(karen);
    expect(pick([fr, gb, us])).toBe(us);
    expect(pick([fr, gb])).toBe(gb);
    expect(pick([fr])).toBeNull();
  });
});

describe('knowing whether it is speaking', () => {
  it('is speaking from say until the line ends', () => {
    const { speaker, spoken } = make();
    expect(speaker.speaking).toBe(false);
    speaker.say('hello');
    expect(speaker.speaking).toBe(true);
    spoken[0].onend!();
    expect(speaker.speaking).toBe(false);
  });

  it('stops speaking on stop, and when the engine reports an error', () => {
    const { speaker, spoken, calls } = make();
    speaker.say('hello');
    speaker.stop();
    expect(speaker.speaking).toBe(false);
    expect(calls.at(-1)).toBe('cancel');

    speaker.say('again');
    spoken[1].onerror!();
    expect(speaker.speaking).toBe(false);
  });

  it('is not fooled by the end of an old line that a new line replaced', () => {
    const { speaker, spoken } = make();
    speaker.say('one');
    speaker.say('two');
    spoken[0].onend!(); // the cancelled line reports its end late
    expect(speaker.speaking).toBe(true);
    spoken[1].onend!();
    expect(speaker.speaking).toBe(false);
  });

  it('is not speaking if the engine refuses to speak', () => {
    const fake = fakeSynth();
    fake.synth.speak = () => {
      throw new Error('not allowed');
    };
    const speaker = createSpeaker({ synth: fake.synth, Utterance: FakeUtterance as unknown as typeof SpeechSynthesisUtterance });
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      expect(() => speaker.say('hello')).not.toThrow();
      expect(speaker.speaking).toBe(false);
      expect(warn).toHaveBeenCalledTimes(1);
      expect(String(warn.mock.calls[0][0])).toContain('not allowed');
      // the first-touch unlock fails the same way, and says so too
      expect(() => speaker.unlock()).not.toThrow();
      expect(warn).toHaveBeenCalledTimes(2);
    } finally {
      warn.mockRestore();
    }
  });
});

describe('the speaker button: toggle', () => {
  it('speaks on the first tap and stops on a second tap while still speaking', () => {
    const { speaker, calls } = make();
    speaker.toggle('Knock down the Red base!');
    expect(calls).toEqual(['cancel', 'speak:Knock down the Red base!']);
    speaker.toggle('Knock down the Red base!');
    expect(calls).toEqual(['cancel', 'speak:Knock down the Red base!', 'cancel']);
    expect(speaker.speaking).toBe(false);
  });

  it('speaks again on a tap after the line has finished', () => {
    const { speaker, spoken, calls } = make();
    speaker.toggle('hello');
    spoken[0].onend!();
    speaker.toggle('hello');
    expect(calls.filter((c) => c === 'speak:hello')).toHaveLength(2);
    expect(speaker.speaking).toBe(true);
  });

  it('speaks again on a third tap after a second tap stopped it', () => {
    const { speaker, spoken } = make();
    speaker.toggle('hello');
    speaker.toggle('hello');
    speaker.toggle('hello');
    expect(spoken).toHaveLength(2);
    expect(speaker.speaking).toBe(true);
  });
});

describe('a browser without speech', () => {
  it('says so, and every call is safe and silent', () => {
    const speaker = createSpeaker({ synth: undefined, Utterance: undefined });
    expect(speaker.supported).toBe(false);
    expect(() => {
      speaker.unlock();
      speaker.say('hello');
      speaker.toggle('hello');
      speaker.stop();
    }).not.toThrow();
    expect(speaker.speaking).toBe(false);
  });

  it('a browser with speech says it is supported', () => {
    expect(make().speaker.supported).toBe(true);
  });
});

describe('unlocking speech on an iPad', () => {
  it('speaks one silent utterance, once, and that does not count as speaking', () => {
    const { speaker, spoken } = make();
    speaker.unlock();
    speaker.unlock();
    expect(spoken).toHaveLength(1);
    expect(spoken[0].volume).toBe(0);
    expect(speaker.speaking).toBe(false);
  });

  it('unlocks on the first touch only', () => {
    const { speaker } = make();
    const unlock = vi.spyOn(speaker, 'unlock');
    const target = new EventTarget();
    unlockSpeechOnFirstTouch(target, speaker);
    target.dispatchEvent(new Event('pointerup'));
    target.dispatchEvent(new Event('pointerup'));
    target.dispatchEvent(new Event('click'));
    expect(unlock).toHaveBeenCalledTimes(1);
  });
});
