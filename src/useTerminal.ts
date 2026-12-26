import {useCallback, useRef, useState} from 'react';
import {commands, helpText} from './content';

export type LineKind = 'input' | 'text' | 'error';
export interface TerminalLine {
  id: number;
  kind: LineKind;
  text: string;
}

export const completions: string[] = [...commands, 'clear'];

const MAX_LINES = 16;
const MAX_INPUT = 80;

function helpLines(): string[] {
  return completions.map((name) => `${name.padEnd(12)}${helpText[name as keyof typeof helpText]}`);
}

function scrollToSection(id: string) {
  const target = document.getElementById(id);
  if (!target) return;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  target.scrollIntoView({behavior: reduce ? 'auto' : 'smooth', block: 'start'});
  history.replaceState(null, '', `#${id}`);
}

// All terminal text is stored as plain strings and rendered as React text
// children, so user input is never interpreted as HTML.
export function useTerminal() {
  const [lines, setLines] = useState<TerminalLine[]>([]);
  const nextId = useRef(0);
  const past = useRef<string[]>([]);
  const cursor = useRef(0);

  const push = useCallback((entries: {kind: LineKind; text: string}[], reset = false) => {
    setLines((current) =>
      [...(reset ? [] : current), ...entries.map((entry) => ({...entry, id: nextId.current++}))].slice(-MAX_LINES),
    );
  }, []);

  const run = useCallback(
    (raw: string) => {
      const typed = raw.slice(0, MAX_INPUT);
      const name = typed.trim().toLowerCase();
      if (!name) return;
      past.current.push(typed);
      cursor.current = past.current.length;
      const echo = {kind: 'input' as const, text: typed};

      if (name === 'clear') {
        push([], true);
      } else if (name === 'help') {
        push([echo, ...helpLines().map((text) => ({kind: 'text' as const, text}))]);
      } else if ((commands as readonly string[]).includes(name)) {
        push([echo, {kind: 'text', text: `opening ${name}`}]);
        scrollToSection(name);
      } else {
        push([
          echo,
          {kind: 'error', text: `command not found: ${typed.trim()}`},
          ...helpLines().map((text) => ({kind: 'text' as const, text})),
        ]);
      }
    },
    [push],
  );

  // Tab completion: returns the new input value.
  const complete = useCallback(
    (value: string): string => {
      const prefix = value.trim().toLowerCase();
      const matches = completions.filter((name) => name.startsWith(prefix));
      if (matches.length === 0) return value;
      if (matches.length === 1) return matches[0];
      let common = matches[0];
      for (const match of matches) {
        while (!match.startsWith(common)) common = common.slice(0, -1);
      }
      if (common === prefix) push([{kind: 'text', text: matches.join('  ')}]);
      return common;
    },
    [push],
  );

  // History: direction -1 is older, +1 is newer. Returns the value to show.
  const recall = useCallback((direction: -1 | 1, draft: string): string => {
    const list = past.current;
    const next = Math.min(Math.max(cursor.current + direction, 0), list.length);
    cursor.current = next;
    return next === list.length ? draft : list[next];
  }, []);

  return {lines, run, complete, recall, maxInput: MAX_INPUT};
}
