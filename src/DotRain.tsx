import {useEffect, useRef} from 'react';
import type {Clock} from './typewriter/clock';

const RAIN_MS = 3000;
const FADE_MS = 500;
const COUNT = 170;

// Red dots falling for 3 s, over the whole page. Runs on the shared clock, ends on any key or tap,
// and never takes pointer events or focus. Not rendered at all under reduced motion.
export function DotRain({clock, onDone}: {clock: Clock; onDone: () => void}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const done = useRef(onDone);
  done.current = onDone;

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const W = window.innerWidth;
    const H = window.innerHeight;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.scale(dpr, dpr);
    const color = getComputedStyle(canvas).color;
    const drops = Array.from({length: COUNT}, () => ({
      x: Math.random() * W,
      y0: Math.random() * H * 1.2,
      speed: H * (0.45 + Math.random() * 0.5), // px per second
      r: 1.2 + Math.random() * 2.6,
      alpha: 0.45 + Math.random() * 0.55,
    }));
    const startedAt = clock.now();
    const born = performance.now();
    let finished = false;
    // The Enter that started the reward is still being dispatched when this effect runs: ignore it.
    const end = (event?: Event) => {
      if (event && event.timeStamp <= born) return;
      if (finished) return;
      finished = true;
      unsubscribe();
      done.current();
    };
    const unsubscribe = clock.subscribe((now) => {
      const t = now - startedAt;
      if (t >= RAIN_MS) return end();
      ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = color;
      const fade = Math.min(1, (RAIN_MS - t) / FADE_MS);
      const span = H * 1.2;
      for (const drop of drops) {
        const y = ((drop.y0 + (drop.speed * t) / 1000) % span) - H * 0.1;
        ctx.globalAlpha = drop.alpha * fade;
        ctx.beginPath();
        ctx.arc(drop.x, y, drop.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    });
    window.addEventListener('keydown', end);
    window.addEventListener('pointerdown', end);
    return () => {
      finished = true;
      unsubscribe();
      window.removeEventListener('keydown', end);
      window.removeEventListener('pointerdown', end);
    };
  }, [clock]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      style={{position: 'fixed', inset: 0, width: '100vw', height: '100dvh', zIndex: 900, pointerEvents: 'none', color: 'var(--color-accent)'}}
    />
  );
}
