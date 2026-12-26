// Anchors every sprite frame to the same seat, so the figure sits on the input box in the same
// place whatever the pose. Each frame is measured once, from its alpha channel, when the sheet loads:
//   bottom  lowest opaque row (where the crossed legs rest)
//   centre  horizontal middle of the lowest BODY_ROWS rows (legs, laptop and torso, not a raised hand)
// The reference is idle.webp frame 1, the neutral front pose. Frame i is then drawn shifted by
// (reference - measured), so bottoms and centres line up across every sheet.

export interface Measure {
  bottom: number;
  centre: number;
}

export interface Anchor {
  dx: number;
  dy: number;
}

const ALPHA_MIN = 40;
const BODY_ROWS = 100;
const MAX_DX = 24;
const MAX_DY = 32;

export const NO_ANCHOR: Anchor = {dx: 0, dy: 0};

/** Measure each size x size frame of a horizontal strip. Returns null for an empty frame. */
export function measureStrip(strip: ImageData, size: number): (Measure | null)[] {
  const count = Math.floor(strip.width / size);
  const out: (Measure | null)[] = [];
  for (let frame = 0; frame < count; frame++) {
    const x0 = frame * size;
    const opaque = (x: number, y: number) => strip.data[(y * strip.width + x0 + x) * 4 + 3] > ALPHA_MIN;
    let bottom = -1;
    for (let y = size - 1; y >= 0 && bottom < 0; y--) {
      for (let x = 0; x < size; x++) {
        if (opaque(x, y)) {
          bottom = y;
          break;
        }
      }
    }
    if (bottom < 0) {
      out.push(null);
      continue;
    }
    let left = size;
    let right = -1;
    for (let y = Math.max(0, bottom - BODY_ROWS); y <= bottom; y++) {
      for (let x = 0; x < size; x++) {
        if (opaque(x, y)) {
          if (x < left) left = x;
          if (x > right) right = x;
        }
      }
    }
    out.push({bottom: bottom + 1, centre: (left + right + 1) / 2});
  }
  return out;
}

const clamp = (value: number, limit: number) => Math.max(-limit, Math.min(limit, value));

export function anchorsFor(measures: (Measure | null)[], reference: Measure): Anchor[] {
  return measures.map((m) =>
    m ? {dx: clamp(Math.round(reference.centre - m.centre), MAX_DX), dy: clamp(reference.bottom - m.bottom, MAX_DY)} : NO_ANCHOR,
  );
}
