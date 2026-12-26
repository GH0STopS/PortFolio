import {useEffect, useState} from 'react';
import {Clock} from './clock.ts';
import {Engine} from './engine.ts';

export const prefersReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export interface Typewriter {
  clock: Clock;
  engine: Engine;
}

// One clock and one engine for the whole app. The clock pauses with the tab and is torn down on unmount.
export function useTypewriter(): Typewriter {
  const [tw] = useState<Typewriter>(() => {
    const clock = new Clock({
      request: (callback) => requestAnimationFrame(callback),
      cancel: (handle) => cancelAnimationFrame(handle),
    });
    return {clock, engine: new Engine(clock, prefersReducedMotion)};
  });
  useEffect(() => {
    const onVisibility = () => tw.clock.setHidden(document.hidden);
    document.addEventListener('visibilitychange', onVisibility);
    onVisibility();
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      tw.engine.clear();
      tw.clock.stop();
    };
  }, [tw]);
  return tw;
}
