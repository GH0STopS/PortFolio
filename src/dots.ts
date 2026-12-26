// Shared dot-matrix code for the intro and the right-pane portrait.
//
// Two halftone images are turned into dots:
//   PHOTO          Dotted_Matrix.jpg, the dotted photograph
//   DOTTED_AVATAR  dotted-avatar.jpg, the dotted illustrated avatar
// pairCells() matches every dot of one to a dot of the other, so a canvas can move one into the other.

export interface DotSource {
  src: string;
  width: number;
  /** Rows of empty black above the subject that are cropped away. */
  cropTop: number;
  cropHeight: number;
  /** Top-left of a generator watermark in the bottom-right corner, blanked while sampling. */
  sparkle?: {x: number; y: number};
}

export const PHOTO: DotSource = {src: '/img/Dotted_Matrix.jpg', width: 959, cropTop: 102, cropHeight: 1037};

// 1280 x 1280 with a 12.8 px dot pitch: exactly 100 dots across, dot centres on a 12.8 px lattice from
// the image origin. 64 px is 5 whole dot rows. The illustrated avatar image is cropped the same way
// (top 64 px) so the two line up.
export const DOTTED_AVATAR: DotSource = {
  src: '/img/dotted-avatar.jpg',
  width: 1280,
  cropTop: 64,
  cropHeight: 1216,
  sparkle: {x: 1185, y: 1170},
};

export const aspectOf = (source: DotSource) => source.width / source.cropHeight;

export const colsPhoto = (canvasWidth: number) => Math.max(48, Math.round(canvasWidth / 4.5));
/** 100 dots across (one per source dot), or 50 when the canvas is small: still on the lattice. */
export const colsAvatar = (canvasWidth: number) => (canvasWidth >= 300 ? 100 : 50);

export interface Grid {
  cols: number;
  rows: number;
  light: Float32Array; // brightness 0..1 per cell
}

export function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error(src));
    image.src = src;
  });
}

// Average the source's fine halftone over each grid cell (a plain downscale skips pixels).
export function sampleGrid(image: HTMLImageElement, source: DotSource, cols: number): Grid {
  const {width, cropTop, cropHeight} = source;
  const rows = Math.round((cols * cropHeight) / width);
  const probe = document.createElement('canvas');
  probe.width = width;
  probe.height = cropHeight;
  const ctx = probe.getContext('2d', {willReadFrequently: true})!;
  ctx.drawImage(image, 0, cropTop, width, cropHeight, 0, 0, width, cropHeight);
  const data = ctx.getImageData(0, 0, width, cropHeight).data;
  const light = new Float32Array(cols * rows);
  const cellW = width / cols;
  const cellH = cropHeight / rows;
  for (let gy = 0; gy < rows; gy++) {
    for (let gx = 0; gx < cols; gx++) {
      const x0 = Math.floor(gx * cellW);
      const x1 = Math.min(width, Math.floor((gx + 1) * cellW));
      const y0 = Math.floor(gy * cellH);
      const y1 = Math.min(cropHeight, Math.floor((gy + 1) * cellH));
      let sum = 0;
      let count = 0;
      for (let y = y0; y < y1; y++) {
        for (let x = x0; x < x1; x++) {
          const i = (y * width + x) * 4;
          sum += 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
          count++;
        }
      }
      light[gy * cols + gx] = count ? sum / count / 255 : 0;
    }
  }
  // Stretch the tonal range (2nd to 98th percentile) so mid-tones read as dots.
  const sorted = Float32Array.from(light).sort();
  const low = sorted[Math.floor(sorted.length * 0.02)];
  const high = sorted[Math.floor(sorted.length * 0.98)];
  const span = Math.max(high - low, 0.05);
  for (let i = 0; i < light.length; i++) {
    light[i] = Math.min(1, Math.max(0, (light[i] - low) / span));
  }
  if (source.sparkle) {
    const {x, y} = source.sparkle;
    for (let gy = 0; gy < rows; gy++) {
      for (let gx = 0; gx < cols; gx++) {
        if ((gx + 0.5) * cellW >= x && cropTop + (gy + 0.5) * cellH >= y) light[gy * cols + gx] = 0;
      }
    }
  }
  return {cols, rows, light};
}

/** One lit dot, in canvas pixels. */
export interface Cell {
  x: number;
  y: number;
  light: number;
  /** Grid row, for row-by-row reveals. */
  row: number;
  /** Cell size in pixels: dot radius is a fraction of it. */
  cell: number;
}

/** The lit cells of a grid, in scan order, drawn into a box `boxWidth` wide with its top-left at (ox, oy). */
export function cellsOf(grid: Grid, boxWidth: number, ox = 0, oy = 0, minLight = 0.06): Cell[] {
  const cell = boxWidth / grid.cols;
  const cells: Cell[] = [];
  for (let gy = 0; gy < grid.rows; gy++) {
    for (let gx = 0; gx < grid.cols; gx++) {
      const light = grid.light[gy * grid.cols + gx];
      if (light < minLight) continue;
      cells.push({x: ox + (gx + 0.5) * cell, y: oy + (gy + 0.5) * cell, light, row: gy, cell});
    }
  }
  return cells;
}

export interface Pair {
  a: Cell;
  b: Cell;
  /** 0..1, staggers when this dot starts to move. */
  delay: number;
}

// Match the two scan-ordered lists by rank: dot k of M goes from list a's k-th share to list b's.
// The shorter list's dots are shared by several moving dots, so no dot is left behind or appears from nowhere.
export function pairCells(from: Cell[], to: Cell[]): Pair[] {
  const total = Math.max(from.length, to.length);
  const pairs: Pair[] = [];
  for (let k = 0; k < total; k++) {
    pairs.push({
      a: from[Math.floor((k * from.length) / total)],
      b: to[Math.floor((k * to.length) / total)],
      delay: Math.random(),
    });
  }
  return pairs;
}

export const clamp = (value: number, min = 0, max = 1) => Math.min(max, Math.max(min, value));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
