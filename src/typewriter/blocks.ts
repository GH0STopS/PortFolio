// Structured output. A block is lines; a line is styled segments. The renderer turns these into
// React elements. Text is only ever a React text child, never HTML.

import {TIMING, type Timing} from './config.ts';

export interface Segment {
  text: string;
  /** Colour override inside the line. */
  tone?: 'accent' | 'secondary';
  code?: boolean;
  /** Link target. Opens as a link from the moment the segment starts to appear. */
  href?: string;
  external?: boolean;
  /** Link that runs a terminal command instead of navigating. */
  run?: string;
  /** Minimum inline width, for aligned columns ("18ch"). */
  width?: string;
}

export type Role = 'h1' | 'h2' | 'h3' | 'p' | 'bullet' | 'tree';

export interface Line {
  role: Role;
  segments: Segment[];
  /** type: character by character. row: one unit (segment) at a time, the whole line in rowMs. */
  mode?: 'type' | 'row';
  /** Colour and size of the whole line. */
  tone?: 'secondary' | 'supporting' | 'accent';
  /** Characters per ms override (errors type faster). */
  charMs?: number;
  /** Wait after the line. */
  pause?: number;
  /** Tree drawing in front of the line (decorative, not announced). */
  prefix?: string;
  /** Large hero type: the name, the role or the experience line. */
  hero?: 'name' | 'role' | 'exp';
  /** Right-pane visual that starts dissolving in when this line starts. */
  cue?: string;
  /** Extra space above the line, in spacing steps. */
  space?: 1 | 2 | 3 | 4 | 6;
  /** Text for screen readers when the segments alone would read badly. */
  plain?: string;
}

export interface Block {
  id: number;
  lines: Line[];
}

export const lineChars = (line: Line): number => line.segments.reduce((sum, seg) => sum + seg.text.length, 0);

export function plainText(block: Block): string {
  return block.lines.map((line) => line.plain ?? line.segments.map((seg) => seg.text).join('')).join('\n');
}

export interface Plan {
  starts: number[];
  ends: number[];
  /** Whole block, already sped up to fit the cap. */
  total: number;
  /** 1 when the block fits; below 1 when it was sped up. */
  scale: number;
}

export function planBlock(lines: Line[], timing: Timing = TIMING): Plan {
  const costs = lines.map((line) =>
    line.mode === 'row' ? timing.rowMs : lineChars(line) * (line.charMs ?? timing.charMs),
  );
  const raw = lines.reduce((sum, line, i) => sum + costs[i] + (line.pause ?? 0), 0);
  const scale = raw > timing.capMs ? timing.capMs / raw : 1;
  const starts: number[] = [];
  const ends: number[] = [];
  let at = 0;
  lines.forEach((line, i) => {
    starts.push(at);
    at += costs[i] * scale;
    ends.push(at);
    at += (line.pause ?? 0) * scale;
  });
  return {starts, ends, total: at, scale};
}

/** Index of the line being written: the last one that has started. -1 before the first. */
export function activeLine(plan: Plan, elapsed: number): number {
  let index = -1;
  for (let i = 0; i < plan.starts.length; i++) if (plan.starts[i] <= elapsed) index = i;
  return index;
}

/** How many characters of each segment are visible at `elapsed`. */
export function visibleChars(line: Line, plan: Plan, index: number, elapsed: number): number[] {
  const lengths = line.segments.map((seg) => seg.text.length);
  const start = plan.starts[index];
  const end = plan.ends[index];
  if (elapsed < start) return lengths.map(() => 0);
  if (elapsed >= end) return lengths;
  const fraction = (elapsed - start) / (end - start);
  if (line.mode === 'row') {
    const units = Math.min(lengths.length, Math.floor(fraction * lengths.length) + 1);
    return lengths.map((length, j) => (j < units ? length : 0));
  }
  let left = Math.floor(fraction * lengths.reduce((a, b) => a + b, 0));
  return lengths.map((length) => {
    const shown = Math.min(length, left);
    left -= shown;
    return shown;
  });
}
