import {useEffect, useRef, useState, type RefObject} from 'react';
import {anchorsFor, measureStrip, NO_ANCHOR, type Anchor, type Measure} from './anchor.ts';
import type {AvatarState} from './reducer.ts';
import {
  FRAME,
  REFERENCE,
  sequenceFor,
  sheetsOf,
  sheetSrc,
  SHEET_FRAMES,
  type Phase,
  type Sequence,
  type SheetName,
  type Step,
} from './sprites.ts';

interface Sheet {
  image: HTMLImageElement;
  measures: (Measure | null)[];
}

const sheets = new Map<SheetName, Promise<Sheet | null>>();

function measure(image: HTMLImageElement): (Measure | null)[] {
  const probe = document.createElement('canvas');
  probe.width = image.width;
  probe.height = image.height;
  const ctx = probe.getContext('2d', {willReadFrequently: true})!;
  ctx.drawImage(image, 0, 0);
  return measureStrip(ctx.getImageData(0, 0, image.width, image.height), FRAME);
}

function loadSheet(name: SheetName): Promise<Sheet | null> {
  let cached = sheets.get(name);
  if (!cached) {
    cached = new Promise((resolve) => {
      const image = new Image();
      image.onload = () => resolve({image, measures: measure(image)});
      image.onerror = () => resolve(null); // a missing sheet falls back to a placeholder
      image.src = sheetSrc(name);
    });
    sheets.set(name, cached);
  }
  return cached;
}

// The neutral front pose every other frame is lined up with.
async function loadReference(): Promise<Measure | null> {
  const sheet = await loadSheet(REFERENCE.sheet);
  return sheet?.measures[REFERENCE.frame] ?? null;
}

const stepSheet = (sequence: Sequence, step: Step): SheetName => step.sheet ?? sequence.sheet;

// Which step is showing at `elapsed`, how far into it we are, and the step before it.
function stepAt(sequence: Sequence, elapsed: number) {
  const {steps} = sequence;
  let left = sequence.loop ? elapsed % steps.reduce((sum, step) => sum + step.ms, 0) : elapsed;
  for (let n = 0; n < steps.length; n++) {
    if (left < steps[n].ms || n === steps.length - 1) {
      return {step: steps[n], previous: n > 0 ? steps[n - 1] : null, local: Math.min(left, steps[n].ms)};
    }
    left -= steps[n].ms;
  }
  return {step: steps[0], previous: null, local: 0};
}

interface Props {
  state: AvatarState;
  hood: boolean;
  clickCount: number;
  phase: Phase;
  size: number;
  reducedMotion: boolean;
  canvasRef: RefObject<HTMLCanvasElement | null>;
  onClick: () => void;
  onIntroEnd: () => void;
}

const LABEL: Record<AvatarState, string> = {
  clicked: 'waving',
  loading: 'working',
  typing: 'typing',
  sleeping: 'asleep',
  hoodie: 'hood up, waiting',
  idle: 'idle',
};

// Draws the current sequence from sprite strips onto a canvas. Every frame is shifted by its
// anchor, so the figure's seat stays on the bottom edge of the canvas (the top of the input box).
export function Avatar({state, hood, clickCount, phase, size, reducedMotion, canvasRef, onClick, onIntroEnd}: Props) {
  const [focused, setFocused] = useState(false);
  const introEnd = useRef(onIntroEnd);
  introEnd.current = onIntroEnd;
  // Alternate wave and nod; the count is read once per click, not per render.
  const variant = state === 'clicked' ? clickCount : 0;

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const sequence = sequenceFor(state, hood, variant, phase);
    let frame = 0;
    let cancelled = false;
    let ended = false;

    Promise.all([loadReference(), ...sheetsOf(sequence).map(loadSheet)]).then(([reference, ...loaded]) => {
      if (cancelled) return;
      const byName = new Map<SheetName, Sheet | null>(sheetsOf(sequence).map((name, n) => [name, loaded[n]]));
      const anchors = new Map<SheetName, Anchor[]>();
      for (const [name, sheet] of byName) {
        anchors.set(name, sheet && reference ? anchorsFor(sheet.measures, reference) : []);
      }
      // The seat: the reference's feet land on the canvas bottom edge.
      const seat = reference ? FRAME - reference.bottom : 0;

      const drawPlaceholder = () => {
        // A sheet failed to load: a red </> on a faint plate, so the slot is never empty.
        // The colour comes from the canvas's own `color` (the accent token), not a literal.
        ctx.fillStyle = getComputedStyle(canvas).color;
        ctx.globalAlpha = 0.12;
        ctx.fillRect(FRAME * 0.2, FRAME * 0.3, FRAME * 0.6, FRAME * 0.6);
        ctx.globalAlpha = 1;
        ctx.font = `700 ${FRAME * 0.2}px "JetBrains Mono", monospace`;
        ctx.textAlign = 'center';
        ctx.fillText('</>', FRAME / 2, FRAME * 0.66);
      };

      const drawStep = (step: Step, scaleY: number, alpha: number) => {
        const name = stepSheet(sequence, step);
        const sheet = byName.get(name);
        if (!sheet) return drawPlaceholder();
        const count = Math.max(1, Math.round(sheet.image.width / FRAME) || SHEET_FRAMES[name]);
        const index = step.i % count;
        const {dx, dy} = anchors.get(name)?.[index] ?? NO_ANCHOR;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(dx, FRAME + dy + seat);
        ctx.scale(1, scaleY); // breathing pivots on the seat
        ctx.translate(0, -FRAME);
        ctx.drawImage(sheet.image, index * FRAME, 0, FRAME, FRAME, 0, 0, FRAME, FRAME);
        ctx.restore();
      };

      const still: Step = {i: sequence.still, ms: 0};
      if (reducedMotion) {
        ctx.clearRect(0, 0, FRAME, FRAME);
        drawStep(still, 1, 1); // one still pose per state
        if (phase === 'intro') introEnd.current();
        return;
      }

      const total = sequence.steps.reduce((sum, step) => sum + step.ms, 0);
      const start = performance.now();
      const tick = (now: number) => {
        const elapsed = now - start;
        const {step, previous, local} = stepAt(sequence, elapsed);
        // The breathing wave starts at zero, so a sequence begins at exactly scale 1.
        const breathe = sequence.breathe ? 1 + 0.009 * Math.sin((elapsed / 3600) * Math.PI * 2) : 1;
        ctx.clearRect(0, 0, FRAME, FRAME);
        if (step.fade && previous && local < step.fade) {
          drawStep(previous, breathe, 1);
          drawStep(step, breathe, local / step.fade);
        } else {
          drawStep(step, breathe, 1);
        }
        if (!sequence.loop && elapsed >= total && phase === 'intro' && !ended) {
          ended = true;
          introEnd.current();
          return; // the live avatar takes over from this exact frame
        }
        frame = requestAnimationFrame(tick);
      };
      frame = requestAnimationFrame(tick);
    });

    return () => {
      cancelled = true;
      cancelAnimationFrame(frame);
    };
  }, [state, hood, variant, phase, reducedMotion, canvasRef]);

  return (
    <canvas
      ref={canvasRef}
      width={FRAME}
      height={FRAME}
      role="button"
      tabIndex={0}
      aria-label={`Sarath's avatar, ${LABEL[state]}. Press to say hi.`}
      onClick={onClick}
      onFocus={(event) => setFocused(event.currentTarget.matches(':focus-visible'))}
      onBlur={() => setFocused(false)}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          onClick();
        }
      }}
      style={{
        display: 'block',
        width: size,
        height: size,
        cursor: 'pointer',
        color: 'var(--color-accent)',
        outline: focused ? '2px solid var(--color-accent)' : 'none',
        outlineOffset: 2,
        opacity: phase === 'hidden' ? 0 : 1,
        transition: 'opacity 150ms ease',
        pointerEvents: phase === 'hidden' ? 'none' : 'auto',
      }}
    />
  );
}
