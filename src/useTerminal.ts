import {useCallback, useEffect, useRef, useState} from 'react';
import {commands, projectSlugs, suggestionList, type CommandName} from './content';
import {ctfCommand} from './ctf';
import {commandLines, notFoundLines, unknownProjectLines, welcomeLines} from './outputs';
import type {Block} from './typewriter/blocks';
import {typeChip, typeSuggestions, type ChipTyping} from './typewriter/typers';
import {prefersReducedMotion, type Typewriter} from './typewriter/useTypewriter';

// What the right pane shows. Each is a local image, badge set, or Hairline figure.
export type Visual = 'portrait' | 'illustration' | 'terminal' | 'branches' | 'padlock' | 'badges';

// One executed line. `input` is what the user typed, kept as a plain string and only
// ever rendered as a React text child, so it is never interpreted as HTML. `input` is null for
// the first screen, which is not a command.
export interface Entry {
  id: number;
  input: string | null;
  command: CommandName | null; // null = unknown command
  /** `projects <name>`: the matched project slug. */
  project?: string;
  /** `projects <name>` with a name that matches no project. */
  unknownProject?: string;
  /** What it printed, written by the typewriter engine. */
  block: Block;
}

const visualFor: Record<CommandName, Visual | null> = {
  help: null, // leaves the right pane as it is
  whoami: 'portrait',
  experience: 'terminal',
  projects: 'branches',
  skills: 'padlock',
  certs: 'badges',
  contact: 'illustration',
};

export const MAX_INPUT = 80;
const MAX_ENTRIES = 40;
const MAX_HISTORY = 50;

function isCommand(name: string): name is CommandName {
  return (commands as readonly string[]).includes(name);
}

// Exact slug, else a unique prefix ("nex" finds "nexora").
function findProject(arg: string): string | undefined {
  if (projectSlugs.includes(arg)) return arg;
  const matches = projectSlugs.filter((slug) => slug.startsWith(arg));
  return matches.length === 1 ? matches[0] : undefined;
}

// Random pick from the fixed list, never the same one twice in a row.
const pickSuggestion = (current: string | null): string => {
  const others = suggestionList.filter((name) => name !== current);
  return others[Math.floor(Math.random() * others.length)];
};

// The grey suggestion types itself in, holds, deletes, then types the next. `target` is the full
// text (what Tab accepts); `shown` is what is on screen. It never touches the avatar, so it is not
// visitor activity. Under reduced motion it stays on one still pick.
export function useSuggestion({clock}: Typewriter) {
  const [text, setText] = useState(() => {
    const first = pickSuggestion(null);
    return {shown: first, target: first};
  });
  useEffect(() => {
    if (prefersReducedMotion()) return;
    const typer = typeSuggestions(clock, pickSuggestion, (shown, target) =>
      setText((current) => (current.shown === shown && current.target === target ? current : {shown, target})),
    );
    return typer.stop;
  }, [clock]);
  return text;
}

/** The first screen. Its first lines fill the page header, the rest open the output pane. */
export const WELCOME: Block = {id: 0, lines: welcomeLines()};

export interface TerminalOptions {
  onClear?: () => void;
  /** The flag was entered: start the reward. */
  onFlag?: () => void;
}

const HERO_ENTRY: Entry = {id: 0, input: null, command: null, block: WELCOME};

export function useTerminal(tw: Typewriter, {onClear, onFlag}: TerminalOptions = {}) {
  const {engine, clock} = tw;
  const [entries, setEntries] = useState<Entry[]>([]);
  const [visual, setVisual] = useState<Visual>('portrait');
  const [started, setStarted] = useState(false);
  const startedRef = useRef(false);
  // A chip being typed into the input: the text shown so far, or null.
  const [chipText, setChipText] = useState<string | null>(null);
  const nextId = useRef(1);
  const past = useRef<string[]>([]);
  const cursor = useRef(0);
  const chip = useRef<ChipTyping | null>(null);

  // Right-pane cues: a line with a cue starts the dissolve to that visual.
  useEffect(() => {
    engine.handlers.onCue = (cue) => setVisual(cue as Visual);
    return () => {
      engine.handlers.onCue = undefined;
    };
  }, [engine]);

  // First screen, once the intro is over.
  const start = useCallback(() => {
    setStarted(true);
    startedRef.current = true;
    setEntries([HERO_ENTRY]);
    engine.run(WELCOME);
  }, [engine]);

  const cancelChip = useCallback(() => {
    chip.current?.cancel();
    chip.current = null;
    setChipText(null);
  }, []);

  const run = useCallback(
    (raw: string): boolean => {
      const typed = raw.slice(0, MAX_INPUT).trim();
      if (!typed) return false;
      if (past.current[past.current.length - 1] !== typed) past.current.push(typed);
      if (past.current.length > MAX_HISTORY) past.current.shift();
      cursor.current = past.current.length;

      const [name, ...rest] = typed.toLowerCase().split(/\s+/);
      const arg = rest.join(' ');
      if (name === 'clear' && !arg) {
        engine.clear(); // cancels everything still writing
        cancelChip();
        setEntries(startedRef.current ? [HERO_ENTRY] : []); // clear brings the hero back
        setVisual('portrait');
        onClear?.();
        return true;
      }

      let entry: Omit<Entry, 'id' | 'block'> = {input: typed, command: null};
      let lines = notFoundLines(typed);
      let granted = false;
      const hidden = ctfCommand(typed); // ls, cat, sudo: matched against a fixed table
      if (hidden) {
        lines = hidden.lines;
        granted = hidden.kind === 'flag';
      } else if (isCommand(name) && !arg) {
        entry = {input: typed, command: name};
        lines = commandLines(name);
      } else if (name === 'projects' && arg) {
        const project = findProject(arg);
        entry = project ? {input: typed, command: 'projects', project} : {input: typed, command: 'projects', unknownProject: arg};
        lines = project ? commandLines('projects', project) : unknownProjectLines(arg);
      }
      const block: Block = {id: nextId.current++, lines};
      // The hero gives way to the first command's output.
      setEntries((current) => [...current.filter((e) => e.input !== null), {...entry, id: block.id, block}].slice(-MAX_ENTRIES));
      engine.run(block); // finishes whatever was still writing first
      if (granted) onFlag?.();
      return true;
    },
    [engine, cancelChip, onClear, onFlag],
  );

  // A clicked chip: type the command into the input, pause, then run it. Under reduced motion it runs at once.
  const runChip = useCallback(
    (name: string): boolean => {
      chip.current?.finish(); // an earlier chip still typing runs now
      if (prefersReducedMotion()) return run(name);
      chip.current = typeChip(clock, name, setChipText, () => {
        chip.current = null;
        setChipText(null);
        run(name);
      });
      return true;
    },
    [clock, run],
  );

  // Any key, click or tap: finish the chip being typed (running it) and all output being written.
  const skip = useCallback(() => {
    chip.current?.finish();
    engine.skip();
  }, [engine]);

  useEffect(() => cancelChip, [cancelChip]);

  // Tab: completes the command, or "projects <name>". Returns null when there is nothing to
  // complete, so the caller can let Tab move focus as usual.
  const complete = useCallback((value: string, suggestion: string): string | null => {
    const prefix = value.trimStart().toLowerCase();
    const names = [...commands, 'clear', ...projectSlugs.map((slug) => `projects ${slug}`)];
    const matches = names.filter((name) => name.startsWith(prefix));
    if (matches.length === 0) return null;
    let pick: string;
    if (matches.includes(suggestion)) {
      pick = suggestion;
    } else {
      pick = matches[0];
      for (const match of matches) {
        while (!match.startsWith(pick)) pick = pick.slice(0, -1);
      }
    }
    return pick === value ? null : pick;
  }, []);

  // History: -1 is older, +1 is newer. Returns the value to show.
  const recall = useCallback((direction: -1 | 1, draft: string): string => {
    const list = past.current;
    const next = Math.min(Math.max(cursor.current + direction, 0), list.length);
    cursor.current = next;
    return next === list.length ? draft : list[next];
  }, []);

  return {entries, started, visual, chipText, start, run, runChip, skip, complete, recall};
}
