// The two typers outside the output pane. Both run on the shared clock.

import {Clock} from './clock.ts';
import {TIMING, type Timing} from './config.ts';

export interface ChipTyping {
  /** Jump to the end and run now. */
  finish(): void;
  /** Stop without running. */
  cancel(): void;
}

/** A clicked chip: type `text` into the input, wait, then call `onDone`. */
export function typeChip(
  clock: Clock,
  text: string,
  onValue: (value: string) => void,
  onDone: () => void,
  timing: Timing = TIMING,
): ChipTyping {
  const startedAt = clock.now();
  let ended = false;
  let unsubscribe: (() => void) | null = null;
  const end = (run: boolean) => {
    if (ended) return;
    ended = true;
    unsubscribe?.();
    if (run) {
      onValue(text);
      onDone();
    }
  };
  onValue('');
  unsubscribe = clock.subscribe((now) => {
    const elapsed = now - startedAt;
    onValue(text.slice(0, Math.min(text.length, Math.floor(elapsed / timing.chipCharMs))));
    if (elapsed >= text.length * timing.chipCharMs + timing.chipPauseMs) end(true);
  });
  return {finish: () => end(true), cancel: () => end(false)};
}

export interface SuggestionTyper {
  stop(): void;
}

/**
 * Types a pick, holds it, deletes it, then types the next. `pick` receives the one just shown so
 * it can avoid repeating it. `onText` gets what is on screen and the full target.
 */
export function typeSuggestions(
  clock: Clock,
  pick: (current: string | null) => string,
  onText: (shown: string, target: string) => void,
  timing: Timing = TIMING,
): SuggestionTyper {
  let target = pick(null);
  let phase: 'type' | 'hold' | 'delete' = 'type';
  let phaseStart = clock.now();
  const unsubscribe = clock.subscribe((now) => {
    const elapsed = now - phaseStart;
    if (phase === 'type') {
      const count = Math.min(target.length, Math.floor(elapsed / timing.suggestTypeMs) + 1);
      onText(target.slice(0, count), target);
      if (count >= target.length) {
        phase = 'hold';
        phaseStart = now;
      }
    } else if (phase === 'hold') {
      if (elapsed >= timing.suggestHoldMs) {
        phase = 'delete';
        phaseStart = now;
      }
    } else {
      const count = Math.max(0, target.length - Math.floor(elapsed / timing.suggestDeleteMs) - 1);
      onText(target.slice(0, count), target);
      if (count <= 0) {
        target = pick(target);
        phase = 'type';
        phaseStart = now;
      }
    }
  });
  return {stop: unsubscribe};
}
