import {useEffect, useRef} from 'react';
import {
  DOTTED_AVATAR,
  PHOTO,
  aspectOf,
  cellsOf,
  clamp,
  colsAvatar,
  colsPhoto,
    lerp,
  loadImage,
  pairCells,
  sampleGrid,
  type Cell,
} from './dots';

const SEEN_KEY = 'intro-seen';

// Timeline in ms. The sprite takes over at HANDOFF and plays INTRO_MS (1150) more: 5450 + 1150 = 6600 ms in all.
// </> mark, breaks into dots, dots regroup as the photo portrait, the photo's dots morph into the
// dotted avatar, the dots disperse and then fly in two streams: into the avatar slot at the bottom
// left (where the sprite takes over) and into the right pane (where the portrait is).
const MARK_END = 750;
const BREAK_END = 1350;
const REGROUP_END = 2500;
const MORPH_END = 3750;
const DISPERSE_END = 4550;
const CONVERGE_END = 5550;
const MOVE_END = 5700;
const MORPH_SPREAD = 0.6;
const HANDOFF = 5550;
/** Share of the dots that fly to the right pane; the rest land in the avatar slot. */
const PANE_SHARE = 0.6;

export function shouldRunIntro(): boolean {
  try {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
    return !window.sessionStorage.getItem(SEEN_KEY);
  } catch {
    return false;
  }
}

function markSeen() {
  try {
    window.sessionStorage.setItem(SEEN_KEY, '1');
  } catch {
    /* storage can be blocked; the intro then simply runs again */
  }
}

// Quintic smootherstep: no visible start or stop, gentler than the cubic in dots.ts.
const smooth = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);

interface Dot {
  sx: number; // scatter position, where the dot starts
  sy: number;
  a: Cell; // its place in the photo portrait
  b: Cell; // its place in the dotted avatar
  dx: number; // how far it drifts when the dotted avatar disperses
  dy: number;
  tx: number; // where it ends: a point in the avatar slot or in the right pane
  ty: number;
  toPane: boolean;
  delay: number; // 0..1, staggers the morph and the flight
  fromMark: boolean;
}

const dotRadius = (cell: Cell) => cell.cell * (0.12 + 0.38 * cell.light);

interface Props {
  /** Where the avatar lands: the avatar slot in the command box, in viewport pixels. */
  getTargetRect: () => DOMRect | null;
  /** The right-pane visual area, where the other stream of dots lands. */
  getPaneRect: () => DOMRect | null;
  /** The sprite starts here, fading in under the last frames of the overlay. */
  onHandoff: () => void;
  onDone: (skipped: boolean) => void;
}

export function Intro({getTargetRect, getPaneRect, onHandoff, onDone}: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const callbacks = useRef({getTargetRect, getPaneRect, onHandoff, onDone});
  callbacks.current = {getTargetRect, getPaneRect, onHandoff, onDone};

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

    // Token values can be light-dark() pairs, which a canvas cannot parse. Let the browser resolve
    // them to a plain colour through the cascade.
    const resolveColor = (token: string) => {
      canvas.style.color = `var(${token})`;
      const resolved = getComputedStyle(canvas).color;
      canvas.style.color = '';
      return resolved || 'currentColor';
    };
    const accent = resolveColor('--color-accent');
    const background = resolveColor('--color-background-body');

    let frame = 0;
    let cancelled = false;
    let finished = false;
    let handedOff = false;

    const finish = (skipped: boolean) => {
      if (finished) return;
      finished = true;
      cancelAnimationFrame(frame);
      markSeen();
      callbacks.current.onDone(skipped);
    };
    const skip = () => finish(true);
    window.addEventListener('keydown', skip);
    window.addEventListener('pointerdown', skip);

    (async () => {
      try {
        await document.fonts.load('700 100px "JetBrains Mono"');
      } catch {
        /* the monospace fallback is fine */
      }
      let photoImage: HTMLImageElement;
      let dottedAvatarImage: HTMLImageElement;
      try {
        [photoImage, dottedAvatarImage] = await Promise.all([loadImage(PHOTO.src), loadImage(DOTTED_AVATAR.src)]);
      } catch {
        if (!cancelled) finish(true); // no assets: skip rather than hang on a black screen
        return;
      }
      if (cancelled) return;

      // 1. The </> mark, sampled into dots.
      const fontSize = Math.min(H * 0.2, (W * 0.5) / 1.8);
      const step = Math.max(3.5, fontSize / 22);
      const probe = document.createElement('canvas');
      probe.width = W;
      probe.height = H;
      const pctx = probe.getContext('2d', {willReadFrequently: true})!;
      pctx.fillStyle = 'CanvasText'; // only the alpha of this mask is read
      pctx.font = `700 ${fontSize}px "JetBrains Mono", monospace`;
      pctx.textAlign = 'center';
      pctx.textBaseline = 'middle';
      pctx.fillText('</>', W / 2, H / 2);
      const pixels = pctx.getImageData(0, 0, W, H).data;
      const mark: {x: number; y: number; sx: number; sy: number}[] = [];
      for (let y = step / 2; y < H; y += step) {
        for (let x = step / 2; x < W; x += step) {
          if (pixels[(Math.floor(y) * W + Math.floor(x)) * 4 + 3] > 140) {
            const angle = Math.random() * Math.PI * 2;
            const distance = 50 + Math.random() * 130;
            mark.push({x, y, sx: x + Math.cos(angle) * distance, sy: y + Math.sin(angle) * distance});
          }
        }
      }
      const markRadius = step * 0.42;

      // 2. Targets. The photo and the dotted avatar share one height and one floor; each is as wide as its
      // own aspect makes it. The last stop is the avatar slot in the command box.
      const slot = callbacks.current.getTargetRect() ?? new DOMRect(W * 0.05, H - 140, 96, 96);
      // The right pane's portrait box: centred in the pane, square-ish, never wider than the portrait is.
      const pane = callbacks.current.getPaneRect();
      const side = pane ? Math.min(pane.width * 0.8, pane.height * 0.85, 440) : 0;
      const box = pane
        ? new DOMRect(pane.x + (pane.width - side) / 2, pane.y + (pane.height - side) / 2, side, side)
        : null;
      const ph = Math.min(H * 0.74, (W * 0.92) / aspectOf(DOTTED_AVATAR));
      const py = (H - ph) / 2;
      const pw = ph * aspectOf(DOTTED_AVATAR);
      const px = (W - pw) / 2;
      const photoW = ph * aspectOf(PHOTO);
      const photoGrid = sampleGrid(photoImage, PHOTO, colsPhoto(photoW));
      const avatarGrid = sampleGrid(dottedAvatarImage, DOTTED_AVATAR, colsAvatar(pw));
      const pairs = pairCells(
        cellsOf(photoGrid, photoW, (W - photoW) / 2, py, 0.1),
        cellsOf(avatarGrid, pw, px, py, 0.1),
      );
      for (let i = pairs.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [pairs[i], pairs[j]] = [pairs[j], pairs[i]];
      }
      for (let i = mark.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [mark[i], mark[j]] = [mark[j], mark[i]];
      }
      const dots: Dot[] = pairs.map((pair, i) => {
        // The first dots are the mark's own dots; the rest start from a random mark dot's scatter point.
        const own = i < mark.length;
        const source = own ? mark[i] : mark[Math.floor(Math.random() * mark.length)];
        const toPane = box !== null && Math.random() < PANE_SHARE;
        return {
          sx: source.sx + (own ? 0 : (Math.random() - 0.5) * 24),
          sy: source.sy + (own ? 0 : (Math.random() - 0.5) * 24),
          a: pair.a,
          b: pair.b,
          ...(() => {
            const angle = Math.random() * Math.PI * 2;
            const distance = 30 + Math.random() * 110;
            return {dx: Math.cos(angle) * distance, dy: Math.sin(angle) * distance - 20};
          })(),
          // Inside the figure's footprint in the slot: the middle 60% of its width, the lower 80% of its height.
          tx: toPane ? box!.x + box!.width * Math.random() : slot.x + slot.width * (0.2 + Math.random() * 0.6),
          ty: toPane ? box!.y + box!.height * Math.random() : slot.y + slot.height * (0.2 + Math.random() * 0.8),
          toPane,
          delay: pair.delay,
          fromMark: own,
        };
      });

      const startedAt = performance.now();

      const tick = (now: number) => {
        if (finished) return;
        const t = now - startedAt;
        if (t >= MOVE_END) {
          finish(false);
          return;
        }
        ctx.clearRect(0, 0, W, H);

        // The background fades out while the dots fly, so the page shows through at the end.
        const flyU = clamp((t - MORPH_END) / (MOVE_END - MORPH_END));
        const bgAlpha = 1 - smooth(clamp((flyU - 0.35) / 0.65));
        ctx.fillStyle = background;
        ctx.globalAlpha = bgAlpha;
        ctx.fillRect(0, 0, W, H);
        ctx.globalAlpha = 1;
        ctx.fillStyle = accent;

        if (t < BREAK_END) {
          // The mark, then it breaks into dots that fly apart.
          const appear = smooth(clamp(t / 600));
          const e = smooth(clamp((t - MARK_END) / (BREAK_END - MARK_END)));
          ctx.globalAlpha = appear;
          for (const dot of mark) {
            ctx.beginPath();
            ctx.arc(lerp(dot.x, dot.sx, e), lerp(dot.y, dot.sy, e), markRadius * lerp(1, 0.8, e), 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.globalAlpha = 1;
        } else {
          const regroupU = (t - BREAK_END) / (REGROUP_END - BREAK_END);
          const morphU = clamp((t - REGROUP_END) / (MORPH_END - REGROUP_END));
          const disperseU = smooth(clamp((t - MORPH_END) / (DISPERSE_END - MORPH_END)));
          const convergeU = clamp((t - DISPERSE_END) / (CONVERGE_END - DISPERSE_END));

          for (const dot of dots) {
            // 1. from the scatter into the photo portrait
            const local = clamp((regroupU - (dot.fromMark ? 0 : dot.delay * 0.4)) / 0.6);
            const e1 = smooth(local);
            let x = lerp(dot.sx, dot.a.x, e1);
            let y = lerp(dot.sy, dot.a.y, e1);
            let r = lerp(dot.fromMark ? 0.9 : 0.4, 1, e1) * dotRadius(dot.a);
            let alpha = dot.fromMark ? 1 : clamp(local * 4);
            // 2. from the photo portrait into the dotted avatar
            if (morphU > 0) {
              const e2 = smooth(clamp(morphU * (1 + MORPH_SPREAD) - dot.delay * MORPH_SPREAD));
              x = lerp(x, dot.b.x, e2);
              y = lerp(y, dot.b.y, e2);
              r = lerp(r, dotRadius(dot.b), e2);
            }
            // 3. the dotted avatar disperses
            x += dot.dx * disperseU;
            y += dot.dy * disperseU;
            // 4. the dots fly into the avatar slot, shrinking and fading as they land
            if (convergeU > 0) {
              const e3 = smooth(clamp(convergeU * 1.5 - dot.delay * 0.5));
              x = lerp(x, dot.tx, e3);
              y = lerp(y, dot.ty, e3);
              r *= lerp(1, 0.3, e3);
              alpha *= 1 - clamp((e3 - 0.7) / 0.3);
            }
            ctx.globalAlpha = alpha;
            ctx.beginPath();
            ctx.arc(x, y, r, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.globalAlpha = 1;
        }

        if (t >= HANDOFF && !handedOff) {
          handedOff = true;
          callbacks.current.onHandoff();
        }
        frame = requestAnimationFrame(tick);
      };
      frame = requestAnimationFrame(tick);
    })();

    return () => {
      cancelled = true;
      cancelAnimationFrame(frame);
      window.removeEventListener('keydown', skip);
      window.removeEventListener('pointerdown', skip);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      style={{position: 'fixed', inset: 0, width: '100vw', height: '100dvh', zIndex: 1000, cursor: 'pointer'}}
    />
  );
}
