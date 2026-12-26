import {useEffect, useRef, useState} from 'react';
import {Grid} from '@astryxdesign/core/Grid';
import {Text} from '@astryxdesign/core/Text';
import {VStack} from '@astryxdesign/core/VStack';
import {Branches, Padlock, Terminal} from '@lucasmarkes/hairline/react';
import {badges} from './content';
import {FEATHER_MASK, Portrait} from './Portrait';
import type {Visual} from './useTerminal';

const HALF_MS = 380; // dots in, then dots out: the whole dissolve is twice this
const CELL_PX = 12;
const SPREAD = 0.7; // how far the wave of dots is staggered across the pane

function Figure({visual, isWide}: {visual: Visual; isWide: boolean}) {
  // Wide screens size figures by width. On a stacked phone layout they are sized by the strip height.
  const figureWidth = isWide ? 380 : '20dvh';
  switch (visual) {
    case 'portrait':
      return (
        <VStack maxWidth={isWide ? 440 : '20dvh'} width="100%">
          <Portrait />
        </VStack>
      );
    case 'illustration':
      return (
        <VStack maxWidth={isWide ? 440 : '20dvh'} width="100%">
          <img
            src="/img/Avatar-Black.jpg"
            alt="Illustrated portrait of Sarath Anandan in a black hoodie with red trim and headphones around the neck"
            width="720"
            height="720"
            style={{width: '100%', height: 'auto', ...FEATHER_MASK}}
          />
        </VStack>
      );
    case 'terminal':
      return (
        <VStack maxWidth={figureWidth} width="100%">
          <Terminal theme="dark" label="Line drawing of a terminal window with its history in rows. Move the pointer up and down to scroll back through it." />
        </VStack>
      );
    case 'branches':
      return (
        <VStack maxWidth={figureWidth} width="100%">
          <Branches theme="dark" label="Line drawing of a commit graph: a branch forks off main and merges back. Hover a commit to lift it and its history." />
        </VStack>
      );
    case 'padlock':
      return (
        <VStack maxWidth={isWide ? 260 : '20dvh'} width="100%">
          <Padlock theme="dark" label="Line drawing of a padlock. As the pointer comes near, the shackle lifts out and swings open." />
        </VStack>
      );
    case 'badges':
      return (
        <Grid columns={{minWidth: isWide ? 112 : 56}} gap={3} width="100%">
          {badges.map((badge) => (
            <VStack key={badge.src} gap={1} hAlign="center">
              <img
                src={badge.src}
                alt={badge.alt}
                width={isWide ? 72 : 48}
                height={isWide ? 72 : 48}
                style={{filter: 'grayscale(1)'}}
              />
              {isWide && (
                <Text type="supporting" justify="center">
                  {badge.label}
                </Text>
              )}
            </VStack>
          ))}
        </Grid>
      );
  }
}

// Cheap per-cell hash in 0..1, so the dots do not arrive in a visible pattern.
const noise = (x: number, y: number) => {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return n - Math.floor(n);
};

// Draw the dot grid at `cover` 0..1. Cells are staggered by a diagonal sweep plus noise.
function paintDots(canvas: HTMLCanvasElement, cover: number) {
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
  if (cover <= 0) return;
  ctx.fillStyle = getComputedStyle(canvas).color; // var(--color-accent), resolved by the browser
  ctx.globalAlpha = 0.85;
  const cols = Math.ceil(width / CELL_PX);
  const rows = Math.ceil(height / CELL_PX);
  ctx.beginPath();
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const order = 0.6 * ((x + y) / (cols + rows)) + 0.4 * noise(x, y);
      const local = Math.min(1, Math.max(0, cover * (1 + SPREAD) - order * SPREAD));
      if (local <= 0) continue;
      const r = CELL_PX * 0.36 * local; // never fully solid: the grid stays visible at peak
      const cx = (x + 0.5) * CELL_PX;
      const cy = (y + 0.5) * CELL_PX;
      ctx.moveTo(cx + r, cy);
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
    }
  }
  ctx.fill();
}

// Shows `visual`. When it changes, the old figure fades under a growing field of dots, the figure
// is swapped at full coverage, and the dots shrink to reveal the new one.
export function RightPane({visual, isWide}: {visual: Visual; isWide: boolean}) {
  const [shown, setShown] = useState<Visual>(visual);
  const shownRef = useRef<Visual>(visual);
  const cover = useRef(0);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const contentRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const content = contentRef.current;
    if (!canvas || !content) return;
    const swap = () => {
      shownRef.current = visual;
      setShown(visual);
    };
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      if (shownRef.current !== visual) swap();
      return;
    }
    // Already showing it: only finish any fade-out that an earlier change left half done.
    let swapped = shownRef.current === visual;
    if (swapped && cover.current === 0) return;

    let frame = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = now - last;
      last = now;
      if (!swapped) {
        cover.current = Math.min(1, cover.current + dt / HALF_MS);
        if (cover.current >= 1) {
          swapped = true;
          swap();
        }
      } else {
        cover.current = Math.max(0, cover.current - dt / HALF_MS);
      }
      content.style.opacity = String(1 - cover.current);
      paintDots(canvas, cover.current);
      if (!swapped || cover.current > 0) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [visual]);

  return (
    <VStack width="100%" height="100%" hAlign="center" vAlign="center" style={{position: 'relative'}}>
      <VStack width="100%" hAlign="center" ref={contentRef}>
        <Figure visual={shown} isWide={isWide} />
      </VStack>
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          color: 'var(--color-accent)',
          pointerEvents: 'none',
        }}
      />
    </VStack>
  );
}
