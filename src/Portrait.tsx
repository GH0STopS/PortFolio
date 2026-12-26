import {useEffect, useRef, useState} from 'react';
import {
  DOTTED_AVATAR,
  PHOTO,
  aspectOf,
  cellsOf,
  clamp,
  colsAvatar,
  colsPhoto,
  easeInOut,
  lerp,
  loadImage,
  pairCells,
  sampleGrid,
  type DotSource,
  type Grid,
  type Pair,
} from './dots';

const AVATAR_SRC = '/img/Avatar-Black.jpg'; // shown only if the dot images fail to load
const ALT_AVATAR = 'Illustrated portrait of Sarath Anandan in a black hoodie with red trim and headphones around the neck';
const ALT_DOTS =
  'Red dot-matrix portrait of Sarath Anandan, shown from the chest up in a shirt and lanyard, holding a phone in front of his face';
const ALT_AVATAR_DOTS =
  'Red dot-matrix portrait of the illustrated avatar of Sarath Anandan: curly hair, short beard, headphones around the neck, in a hoodie';
const SCAN_MS = 1800; // photo reveal, top to bottom
const MORPH_MS = 900; // photo dots to avatar dots
const SPREAD = 0.6; // how far the dots' start times are staggered across the morph

// The illustrated portrait has its own black square: fade its sides and top into the page.
export const FEATHER_MASK = {
  maskImage:
    'linear-gradient(to right, transparent, canvastext 8%, canvastext 92%, transparent), linear-gradient(to bottom, transparent, canvastext 8%)',
  maskComposite: 'intersect',
  WebkitMaskComposite: 'source-in',
} as const;

function reducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

// The photo dot-matrix reveals top to bottom; hover, focus or a tap morphs its dots into the dotted avatar.
export function Portrait() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [toggled, setToggled] = useState(false);
  const [failed, setFailed] = useState(false);
  const pointerType = useRef('mouse');

  const resolved = hovered || focused || toggled;
  const target = useRef(0); // 0 photo dots, 1 avatar dots
  const kick = useRef<() => void>(() => {});

  useEffect(() => {
    target.current = resolved ? 1 : 0;
    kick.current();
  }, [resolved]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let cancelled = false;
    let frame = 0;
    let last = 0;
    let scan = 0; // 0..1
    let morph = 0; // 0..1
    let ready = false;
    const grids = new Map<string, Grid>();
    let images: HTMLImageElement[] = [];
    let pairs: Pair[] = [];
    let photoRows = 0;
    let photoCell = 0;

    const grid = (key: string, image: HTMLImageElement, source: DotSource, cols: number) => {
      const id = `${key}:${cols}`;
      let found = grids.get(id);
      if (!found) {
        found = sampleGrid(image, source, cols);
        grids.set(id, found);
      }
      return found;
    };

    // Both pictures are laid out in the canvas: the photo fills it, the avatar spans its width
    // and sits on its bottom edge, so both rest on the same floor.
    const build = () => {
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      if (!w || !h) return false;
      const photo = grid('photo', images[0], PHOTO, colsPhoto(w));
      const avatar = grid('avatar', images[1], DOTTED_AVATAR, colsAvatar(w));
      const avatarHeight = (avatar.rows * w) / avatar.cols;
      pairs = pairCells(cellsOf(photo, w), cellsOf(avatar, w, 0, h - avatarHeight));
      photoRows = photo.rows;
      photoCell = w / photo.cols;
      return true;
    };

    const paint = () => {
      const dpr = window.devicePixelRatio || 1;
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr)) {
        canvas.width = Math.round(width * dpr);
        canvas.height = Math.round(height * dpr);
      }
      const ctx = canvas.getContext('2d')!;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);
      ctx.fillStyle = getComputedStyle(canvas).color; // var(--color-accent), resolved by the browser
      ctx.globalAlpha = 0.9;
      const scanning = scan < 1;
      const lastRow = Math.min(photoRows - 1, Math.floor(scan * photoRows));
      ctx.beginPath();
      for (const {a, b, delay} of pairs) {
        if (scanning && a.row > lastRow) continue; // not revealed yet (the photo only; morph is 0 while scanning)
        const e = easeInOut(clamp(morph * (1 + SPREAD) - delay * SPREAD));
        const light = lerp(a.light, b.light, e);
        const size = lerp(a.cell, b.cell, e);
        const boost = scanning && a.row === lastRow ? 1.3 : 1;
        const r = size * 0.54 * Math.pow(light, 0.7) * boost;
        const x = lerp(a.x, b.x, e);
        const y = lerp(a.y, b.y, e);
        ctx.moveTo(x + r, y);
        ctx.arc(x, y, r, 0, Math.PI * 2);
      }
      ctx.fill();
      if (scanning) {
        ctx.globalAlpha = 0.22;
        ctx.fillRect(0, lastRow * photoCell, width, photoCell * 2);
        ctx.globalAlpha = 1;
        ctx.fillRect(0, (lastRow + 1) * photoCell, width, 1);
      }
      ctx.globalAlpha = 1;
    };

    const step = (now: number) => {
      const dt = Math.min(50, now - last);
      last = now;
      if (scan < 1) {
        scan = Math.min(1, scan + dt / SCAN_MS);
      } else if (morph !== target.current) {
        const move = dt / MORPH_MS;
        morph = target.current > morph ? Math.min(target.current, morph + move) : Math.max(target.current, morph - move);
      }
      paint();
      frame = scan < 1 || morph !== target.current ? requestAnimationFrame(step) : 0;
    };

    kick.current = () => {
      if (!ready || cancelled) return;
      if (reducedMotion()) {
        scan = 1;
        morph = target.current;
        paint();
        return;
      }
      if (!frame) {
        last = performance.now();
        frame = requestAnimationFrame(step);
      }
    };

    Promise.all([loadImage(PHOTO.src), loadImage(DOTTED_AVATAR.src)]).then(
      (loaded) => {
        if (cancelled) return;
        images = loaded;
        if (!build()) return;
        ready = true;
        kick.current();
      },
      () => {
        if (!cancelled) setFailed(true);
      },
    );

    const observer = new ResizeObserver(() => {
      if (!ready || !build()) return;
      paint();
    });
    observer.observe(canvas);

    return () => {
      cancelled = true;
      cancelAnimationFrame(frame);
      observer.disconnect();
      kick.current = () => {};
    };
  }, [failed]);

  return (
    <button
      type="button"
      aria-pressed={toggled}
      aria-label="Portrait of Sarath Anandan. Hover, focus or tap to turn the dot-matrix photo into the dotted avatar."
      onPointerDown={(event) => {
        pointerType.current = event.pointerType;
      }}
      onPointerEnter={(event) => {
        if (event.pointerType === 'mouse') setHovered(true);
      }}
      onPointerLeave={() => setHovered(false)}
      onFocus={(event) => setFocused(event.currentTarget.matches(':focus-visible'))}
      onBlur={() => setFocused(false)}
      onClick={() => {
        if (pointerType.current !== 'mouse') setToggled((value) => !value);
      }}
      style={{
        position: 'relative',
        display: 'block',
        width: '100%',
        aspectRatio: `${aspectOf(PHOTO)}`,
        padding: 0,
        border: 0,
        background: 'transparent',
        cursor: 'pointer',
        overflow: 'hidden',
        borderRadius: 'var(--radius-container)',
        outline: focused ? '2px solid var(--color-accent)' : 'none',
        outlineOffset: 2,
      }}
    >
      {failed ? (
        <img
          src={AVATAR_SRC}
          alt={ALT_AVATAR}
          width="720"
          height="720"
          style={{position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', ...FEATHER_MASK}}
        />
      ) : (
        <canvas
          ref={canvasRef}
          role="img"
          aria-label={resolved ? ALT_AVATAR_DOTS : ALT_DOTS}
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            color: 'var(--color-accent)',
          }}
        >
          {resolved ? ALT_AVATAR_DOTS : ALT_DOTS}
        </canvas>
      )}
    </button>
  );
}
