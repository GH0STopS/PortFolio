import type {AvatarState} from './reducer.ts';

// Sprite strips in public/avatar/, built from docs/avatar-source/ by scripts/make_sprites.py.
// Each strip is one row of FRAME x FRAME frames.
export const FRAME = 256;

export type SheetName =
  | 'idle'
  | 'glance'
  | 'typing'
  | 'waiting'
  | 'sleeping'
  | 'sleeping-hood'
  | 'loading'
  | 'click'
  | 'intro';

export const SHEET_FRAMES: Record<SheetName, number> = {
  idle: 6,
  glance: 6,
  typing: 9,
  waiting: 4,
  sleeping: 4,
  'sleeping-hood': 4,
  loading: 4,
  click: 6,
  intro: 8,
};

export const sheetSrc = (name: SheetName) => `/avatar/${name}.webp`;

/** Every frame is anchored to this one: idle sheet, frame 1, the neutral front pose. */
export const REFERENCE = {sheet: 'idle' as SheetName, frame: 1};

export interface Step {
  i: number; // frame index in the strip
  ms: number;
  /** Use another sheet for this step (the intro ends on the idle sheet). */
  sheet?: SheetName;
  /** Cross-fade from the previous step over the first `fade` ms of this one. */
  fade?: number;
}

export interface Sequence {
  sheet: SheetName;
  steps: Step[];
  loop: boolean;
  /** Frame shown when the user prefers reduced motion. */
  still: number;
  /** Gentle breathing (a small vertical scale). */
  breathe?: boolean;
}

const hold = (i: number, ms: number): Step => ({i, ms});
const every = (count: number, ms: number): Step[] => Array.from({length: count}, (_, i) => hold(i, ms));

/** Sheets a sequence draws from, for preloading. */
export const sheetsOf = (sequence: Sequence): SheetName[] => [
  ...new Set([sequence.sheet, ...sequence.steps.map((step) => step.sheet ?? sequence.sheet)]),
];

// idle sheet: 0 glance left, 1 front, 2 eyes closed, 3 looks down, 4 chin forward, 5 glance down
const IDLE: Sequence = {
  sheet: 'idle',
  loop: true,
  still: 1,
  breathe: true,
  steps: [hold(1, 2200), hold(2, 130), hold(1, 1500), hold(0, 900), hold(1, 2000), hold(5, 700), hold(1, 1800), hold(2, 130), hold(1, 900), hold(4, 800)],
};

// click sheet: 0 typing, 1 neutral, 2-4 wave, 5 smile
const WAVE: Sequence = {
  sheet: 'click',
  loop: false,
  still: 3,
  steps: [hold(1, 90), hold(2, 120), hold(3, 120), hold(4, 120), hold(3, 120), hold(2, 120), hold(5, 200)],
};

// PLACEHOLDER: there is no nod sheet yet, so a nod is the front frame and the look-down frame of idle.
const NOD: Sequence = {
  sheet: 'idle',
  loop: false,
  still: 3,
  steps: [hold(1, 120), hold(3, 200), hold(1, 160), hold(3, 200), hold(1, 200)],
};

// Intro, 1150 ms: 950 ms of the intro sheet, then a 200 ms cross-fade onto idle frame 1. That last
// frame is the first frame of IDLE, drawn with the same anchor and scale, so the hand-over to the
// live avatar changes nothing on screen.
// Frame 2 (seated on a stool, laptop open) is skipped: it does not fit the lap-sitting pose.
export const INTRO: Sequence = {
  sheet: 'intro',
  loop: false,
  still: 7,
  steps: [
    hold(0, 150),
    hold(1, 150),
    hold(3, 150),
    hold(4, 120),
    hold(5, 150),
    hold(6, 130),
    hold(7, 100),
    {sheet: 'idle', i: REFERENCE.frame, ms: 200, fade: 200},
  ],
};
export const INTRO_MS = INTRO.steps.reduce((sum, step) => sum + step.ms, 0);

export type Phase = 'hidden' | 'intro' | 'live';

export function sequenceFor(state: AvatarState, hood: boolean, clickVariant: number, phase: Phase): Sequence {
  if (phase === 'intro') return INTRO;
  switch (state) {
    case 'loading':
      return {sheet: 'loading', loop: true, still: 1, steps: every(4, 220)};
    case 'clicked':
      return clickVariant % 2 === 0 ? WAVE : NOD;
    case 'typing':
      return {sheet: 'typing', loop: true, still: 0, steps: every(9, 125)};
    case 'hoodie':
      return {sheet: 'waiting', loop: true, still: 0, breathe: true, steps: every(4, 900)};
    case 'sleeping':
      return {
        sheet: hood ? 'sleeping-hood' : 'sleeping',
        loop: true,
        still: 0,
        breathe: true,
        steps: every(4, 1100),
      };
    case 'idle':
      return IDLE;
  }
}

// What is still a stand-in or inconsistent. Keep in step with the report at the end of the avatar task.
export const PLACEHOLDERS: {what: string; standIn: string}[] = [
  {what: 'Nod (alternate clicks)', standIn: 'front and look-down frames of the idle sheet'},
  {what: 'Hood going up (hoodie)', standIn: 'hard cut from hood down to the hood-up sheet, no transition frames'},
  {what: 'Headphones-on loading pose', standIn: 'the red-glow focus sheet'},
  {what: 'Intro frame between "standing" and "seated"', standIn: 'frame 2 of intro.webp is skipped'},
];
