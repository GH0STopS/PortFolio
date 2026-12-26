import {useEffect, useRef, useState} from 'react';

const DOTS_SRC = '/img/Dotted_Matrix.jpg';
const AVATAR_SRC = '/img/Avatar-Black.jpg';
const ALT_AVATAR = 'Illustrated portrait of Sarath Anandan in a black hoodie with red trim and headphones around the neck';
const ALT_DOTS =
  'Red dot-matrix portrait of Sarath Anandan, shown from the chest up in a shirt and lanyard, holding a phone in front of his face';
const SCAN_MS = 1800; // top to bottom
const CELL_PX = 4.5; // target dot pitch in CSS pixels
const MIN_COLS = 48;
const FADE_MS = 400;
// Crop the empty black band above the head and the generator's corner sparkle below.
const CROP_TOP = 102; // px of the 959 x 1280 source
const CROP_HEIGHT = 1037;
const SOURCE_WIDTH = 959;

interface Grid {
  cols: number;
  rows: number;
  light: Float32Array; // brightness 0..1 per cell
}

function reducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

// Average the source's fine halftone over each grid cell (a plain downscale skips pixels).
function sampleGrid(image: HTMLImageElement, cols: number): Grid {
  const rows = Math.round((cols * CROP_HEIGHT) / SOURCE_WIDTH);
  const probe = document.createElement('canvas');
  probe.width = SOURCE_WIDTH;
  probe.height = CROP_HEIGHT;
  const ctx = probe.getContext('2d', {willReadFrequently: true})!;
  ctx.drawImage(image, 0, CROP_TOP, SOURCE_WIDTH, CROP_HEIGHT, 0, 0, SOURCE_WIDTH, CROP_HEIGHT);
  const data = ctx.getImageData(0, 0, SOURCE_WIDTH, CROP_HEIGHT).data;
  const light = new Float32Array(cols * rows);
  const cellW = SOURCE_WIDTH / cols;
  const cellH = CROP_HEIGHT / rows;
  for (let gy = 0; gy < rows; gy++) {
    for (let gx = 0; gx < cols; gx++) {
      const x0 = Math.floor(gx * cellW);
      const x1 = Math.min(SOURCE_WIDTH, Math.floor((gx + 1) * cellW));
      const y0 = Math.floor(gy * cellH);
      const y1 = Math.min(CROP_HEIGHT, Math.floor((gy + 1) * cellH));
      let sum = 0;
      let count = 0;
      for (let y = y0; y < y1; y++) {
        for (let x = x0; x < x1; x++) {
          const i = (y * SOURCE_WIDTH + x) * 4;
          sum += 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
          count++;
        }
      }
      light[gy * cols + gx] = count ? sum / count / 255 : 0;
    }
  }
  // Stretch the tonal range (2nd to 98th percentile) so face mid-tones read as dots.
  const sorted = Float32Array.from(light).sort();
  const low = sorted[Math.floor(sorted.length * 0.02)];
  const high = sorted[Math.floor(sorted.length * 0.98)];
  const span = Math.max(high - low, 0.05);
  for (let i = 0; i < light.length; i++) {
    light[i] = Math.min(1, Math.max(0, (light[i] - low) / span));
  }
  return {cols, rows, light};
}

// Paint every row up to `revealed` (fractional), with a brighter band on the scan row.
function paint(canvas: HTMLCanvasElement, grid: Grid, revealed: number, scanning: boolean) {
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
  // The accent comes from the theme: resolve var(--color-accent) through `color`.
  const accent = getComputedStyle(canvas).color;
  const cell = width / grid.cols;
  const lastRow = Math.min(grid.rows - 1, Math.floor(revealed));

  ctx.fillStyle = accent;
  ctx.globalAlpha = 0.9;
  ctx.beginPath();
  for (let y = 0; y <= lastRow; y++) {
    const boost = scanning && y === lastRow ? 1.3 : 1;
    for (let x = 0; x < grid.cols; x++) {
      const l = grid.light[y * grid.cols + x];
      if (l < 0.06) continue;
      const r = cell * 0.54 * Math.pow(l, 0.7) * boost;
      const cx = (x + 0.5) * cell;
      const cy = (y + 0.5) * cell;
      ctx.moveTo(cx + r, cy);
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
    }
  }
  ctx.fill();

  if (scanning) {
    ctx.globalAlpha = 0.22;
    ctx.fillRect(0, lastRow * cell, width, cell * 2);
    ctx.globalAlpha = 1;
    ctx.fillRect(0, (lastRow + 1) * cell, width, 1);
  }
  ctx.globalAlpha = 1;
}

export function Portrait() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const gridRef = useRef<Grid | null>(null);
  const doneRef = useRef(false);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [toggled, setToggled] = useState(false);
  const [failed, setFailed] = useState(false);
  const pointerType = useRef('mouse');

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let frame = 0;
    let cancelled = false;
    const image = new Image();

    const build = () => {
      const cols = Math.max(MIN_COLS, Math.round(canvas.clientWidth / CELL_PX));
      if (!gridRef.current || gridRef.current.cols !== cols) {
        gridRef.current = sampleGrid(image, cols);
      }
      return gridRef.current;
    };

    image.onload = () => {
      if (cancelled) return;
      const grid = build();
      if (reducedMotion()) {
        doneRef.current = true;
        paint(canvas, grid, grid.rows, false);
        return;
      }
      const start = performance.now();
      const tick = (now: number) => {
        const progress = Math.min(1, (now - start) / SCAN_MS);
        const current = gridRef.current!;
        paint(canvas, current, progress * current.rows, progress < 1);
        if (progress < 1) {
          frame = requestAnimationFrame(tick);
        } else {
          doneRef.current = true;
        }
      };
      frame = requestAnimationFrame(tick);
    };
    image.onerror = () => setFailed(true);
    image.src = DOTS_SRC;

    const observer = new ResizeObserver(() => {
      if (!doneRef.current || !image.complete) return;
      const grid = build();
      paint(canvas, grid, grid.rows, false);
    });
    observer.observe(canvas);

    return () => {
      cancelled = true;
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, []);

  const resolved = hovered || focused || toggled || failed;
  const fade = reducedMotion() ? '0s' : `${FADE_MS}ms`;

  return (
    <button
      type="button"
      aria-pressed={toggled}
      aria-label="Portrait of Sarath Anandan. Hover, focus or tap to switch between the dot-matrix photo and the illustrated avatar."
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
        aspectRatio: `${SOURCE_WIDTH} / ${CROP_HEIGHT}`,
        padding: 0,
        border: 0,
        background: 'transparent',
        cursor: 'pointer',
        overflow: 'hidden',
        borderRadius: 'var(--radius-container)',
      }}
    >
      <img
        src={AVATAR_SRC}
        alt={ALT_AVATAR}
        width="720"
        height="720"
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          objectFit: 'cover',
          objectPosition: 'center 30%',
          opacity: resolved ? 1 : 0,
          transition: `opacity ${fade} ease`,
        }}
      />
      <canvas
        ref={canvasRef}
        role="img"
        aria-label={ALT_DOTS}
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          color: 'var(--color-accent)',
          opacity: resolved ? 0 : 1,
          transition: `opacity ${fade} ease`,
        }}
      >
        {ALT_DOTS}
      </canvas>
    </button>
  );
}
