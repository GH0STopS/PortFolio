// A small capture-the-flag, front end only. Input is matched against a fixed table of exact
// command shapes: nothing is evaluated, nothing is fetched, nothing is stored but one session
// flag. The "secret" is a joke string, not a credential.

import {profile} from './content.ts';
import type {Line, Segment} from './typewriter/blocks.ts';

/** Clue 1: printed to the console and left as an HTML comment in index.html. */
export const HINT = 'Not everything is listed. Try ls -a';
/** Clue 3: what `cat .secret` prints. It decodes to FLAG. */
export const SECRET_B64 = 'c3VkbyBoaXJlIHNhcmF0aA==';
export const FLAG = 'sudo hire sarath';
export const DENIED = 'Permission denied. Nice try.';

/** Console clue: a styled message (the first argument carries the %c). */
export const CONSOLE_CLUE: [string, string] = [
  `%c${HINT}`,
  'color:#FF3B3B;background:#0B0708;font:500 14px "JetBrains Mono",monospace;padding:6px 10px;border:1px solid #FF3B3B',
];

export const VISIBLE_FILES = ['about.txt', 'contact.txt', 'projects/'];

export type CtfResult = {kind: 'lines'; lines: Line[]} | {kind: 'flag'; lines: Line[]};

const seg = (text: string, extra: Partial<Segment> = {}): Segment => ({text, ...extra});
const out = (text: string, extra: Partial<Line> = {}): Line => ({role: 'p', segments: [seg(text, {code: true})], ...extra});
const err = (text: string): Line => ({role: 'p', tone: 'accent', charMs: 4, segments: [seg(text)]});

/** The reward text: shown as the command's output while the dot rain falls. */
export function grantedLines(): Line[] {
  return [
    {role: 'h2', hero: 'name', tone: 'accent', segments: [seg('ACCESS GRANTED')]},
    {
      role: 'p',
      space: 3,
      segments: [
        seg('Thank you for digging this deep. Email: '),
        seg(profile.email, {href: `mailto:${profile.email}`}),
        seg(' | LinkedIn: '),
        seg('linkedin.com/in/sarath-anandan', {href: profile.linkedin, external: true}),
      ],
    },
  ];
}

/** Returns what to print for ls, cat or sudo; null for anything else (normal commands). */
export function ctfCommand(input: string): CtfResult | null {
  const tokens = input.trim().toLowerCase().split(/\s+/);
  const [name, ...args] = tokens;

  if (name === 'ls') {
    const flags = args.join(' ');
    if (args.length === 0) return {kind: 'lines', lines: [out(VISIBLE_FILES.join('  '))]};
    if (['-a', '-la', '-al', '-l -a', '-a -l'].includes(flags)) {
      return {kind: 'lines', lines: [out(['.', '..', '.secret', ...VISIBLE_FILES].join('  '))]};
    }
    return {kind: 'lines', lines: [err(`ls: cannot access '${args.join(' ')}': No such file or directory`)]};
  }

  if (name === 'cat') {
    const file = args.join(' ');
    if (args.length === 0) return {kind: 'lines', lines: [err('cat: missing file operand')]};
    if (file === '.secret' || file === './.secret') {
      return {
        kind: 'lines',
        lines: [out(SECRET_B64), {role: 'p', tone: 'secondary', segments: [seg('You know how to read this.')]}],
      };
    }
    if (file === 'about.txt') return {kind: 'lines', lines: [{role: 'p', segments: [seg(profile.intro)]}]};
    if (file === 'contact.txt') return {kind: 'lines', lines: [{role: 'p', segments: [seg(profile.email)]}]};
    if (file === 'projects' || file === 'projects/') return {kind: 'lines', lines: [err('cat: projects: Is a directory')]};
    return {kind: 'lines', lines: [err(`cat: ${file}: No such file or directory`)]};
  }

  if (name === 'sudo') {
    if (args.join(' ') === 'hire sarath') return {kind: 'flag', lines: grantedLines()};
    return {kind: 'lines', lines: [err(DENIED)]};
  }

  return null;
}
