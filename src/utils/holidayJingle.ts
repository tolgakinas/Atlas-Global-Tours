import { isHolidaySeason } from './holidaySeason';

const PLAYED_KEY = 'agt-holiday-jingle-heard';

/** The jingle, in seconds, with the last note ringing out. */
export const JINGLE_SECONDS = 3;
const BEAT = 0.36;

// The refrain of "Jingle Bells" (1857, public domain): [frequency in Hz, beats].
const [C, D, E, G] = [1046.5, 1174.66, 1318.51, 1567.98];
const NOTES: Array<[number, number]> = [
  [E, 0.5], [E, 0.5], [E, 1],
  [E, 0.5], [E, 0.5], [E, 1],
  [E, 0.5], [G, 0.5], [C, 0.75], [D, 0.25],
  [E, 2],
];

/** Plays the jingle on small bells. No sound file: the browser makes the notes. */
export function scheduleJingle(ctx: BaseAudioContext, start = ctx.currentTime): void {
  const end = start + JINGLE_SECONDS;
  const master = ctx.createGain();
  master.gain.setValueAtTime(0.5, start);
  master.gain.setValueAtTime(0.5, end - 0.35);
  master.gain.linearRampToValueAtTime(0, end);
  master.connect(ctx.destination);

  let at = start;
  for (const [frequency, beats] of NOTES) {
    const ring = Math.min(beats * BEAT + 0.35, end - at);
    // A bell is its note plus a few higher, quieter tones that fade sooner.
    for (const [ratio, level, fade] of [[1, 1, 1], [2, 0.35, 0.6], [3.01, 0.15, 0.35]]) {
      const tone = ctx.createOscillator();
      const gain = ctx.createGain();
      tone.frequency.value = frequency * ratio;
      gain.gain.setValueAtTime(0.0001, at);
      gain.gain.exponentialRampToValueAtTime(level, at + 0.006);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + Math.max(0.05, ring * fade));
      tone.connect(gain).connect(master);
      tone.start(at);
      tone.stop(at + ring);
    }
    at += beats * BEAT;
  }
}

let playing: AudioContext | null = null;

/** Starts the jingle once sound is allowed. Does nothing while it is already playing. */
function start(audio: AudioContext): void {
  if (playing) {
    if (playing !== audio) void audio.close();
    return;
  }
  playing = audio;
  try {
    window.localStorage.setItem(PLAYED_KEY, 'true');
  } catch {
    /* storage unavailable */
  }
  // A short wait, because speakers and headphones can need a moment to wake up.
  const wait = 0.25;
  scheduleJingle(audio, audio.currentTime + wait);
  window.setTimeout(() => {
    playing = null;
    void audio.close();
  }, (wait + JINGLE_SECONDS + 0.5) * 1000);
}

/** Plays the jingle now. Call it from a click. */
export function playHolidayJingle(): void {
  if (playing || typeof AudioContext === 'undefined') return;
  const audio = new AudioContext();
  audio.resume().then(() => start(audio)).catch(() => {});
}

/**
 * Plays the jingle once per visitor, in the holiday season. Browsers allow no
 * sound before the visitor clicks, taps or presses a key, so it starts then.
 * Returns the clean-up.
 */
export function armHolidayJingle(): () => void {
  const nothing = () => {};
  if (!isHolidaySeason() || typeof AudioContext === 'undefined') return nothing;
  try {
    if (window.localStorage.getItem(PLAYED_KEY)) return nothing;
  } catch {
    return nothing; // Without storage it would play on every visit.
  }

  const events = ['click', 'touchend', 'keydown'] as const;
  let ctx: AudioContext | null = null;
  let done = false;
  const disarm = () => {
    done = true;
    events.forEach((name) => window.removeEventListener(name, tryToPlay, true));
  };
  // A swipe or the Escape key does not unlock sound; then the next one tries again.
  function tryToPlay() {
    if (!ctx) ctx = new AudioContext();
    const audio = ctx;
    audio
      .resume()
      .then(() => {
        if (done) return;
        disarm();
        start(audio);
      })
      .catch(nothing);
  }
  events.forEach((name) => window.addEventListener(name, tryToPlay, true));
  return () => {
    if (!done) {
      disarm();
      void ctx?.close();
    }
  };
}
