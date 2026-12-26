import {createContext, useContext, type CSSProperties, useEffect, useMemo, useRef, useSyncExternalStore, type ReactNode, type RefObject} from 'react';
import {Heading} from '@astryxdesign/core/Heading';
import {HStack} from '@astryxdesign/core/HStack';
import {Link} from '@astryxdesign/core/Link';
import {Text} from '@astryxdesign/core/Text';
import {VStack} from '@astryxdesign/core/VStack';
import {activeLine, planBlock, visibleChars, type Block, type Line, type Segment} from './blocks';
import type {Engine} from './engine';
import './terminal.css';

/** True while the output should follow new lines; false once the visitor scrolled up. */
export const FollowContext = createContext<RefObject<boolean> | null>(null);

const HIDDEN = {visibility: 'hidden'} as const;

// The hero: JetBrains Mono at 800, sized by clamp(). The name wraps between words, never inside one.
const HERO_FONT = "'JetBrains Mono', ui-monospace, monospace";
const HERO: Record<'name' | 'role' | 'exp', CSSProperties> = {
  name: {fontFamily: HERO_FONT, fontWeight: 800, fontSize: 'clamp(2.5rem, 7vw, 6rem)', lineHeight: 0.95, letterSpacing: '-0.05em', textTransform: 'uppercase', overflowWrap: 'break-word'},
  role: {fontFamily: HERO_FONT, fontWeight: 800, fontSize: 'clamp(1.5rem, 3.5vw, 3rem)', lineHeight: 1.05, letterSpacing: '-0.03em', textTransform: 'uppercase', overflowWrap: 'break-word'},
  exp: {fontFamily: HERO_FONT, fontWeight: 800, fontSize: 'clamp(1.25rem, 2.5vw, 2rem)', lineHeight: 1.15, letterSpacing: '-0.02em', textTransform: 'uppercase', overflowWrap: 'break-word'},
};

function Cursor({idle}: {idle: boolean}) {
  return <span className="tw-cursor" data-idle={idle} aria-hidden="true" />;
}

// The unwritten rest of a segment keeps its space, so lines wrap where they will end up.
function Rest({text}: {text: string}) {
  return text ? <span style={HIDDEN}>{text}</span> : null;
}

interface SegProps {
  seg: Segment;
  shown: number;
  cursor: 'none' | 'live' | 'idle';
  onRun: (command: string) => void;
}

function SegmentView({seg, shown, cursor, onRun}: SegProps) {
  const inner: ReactNode = (
    <>
      {seg.text.slice(0, shown)}
      {cursor !== 'none' && <Cursor idle={cursor === 'idle'} />}
      <Rest text={seg.text.slice(shown)} />
    </>
  );
  let node: ReactNode = inner;
  if (seg.run !== undefined) {
    const command = seg.run;
    node = (
      <Link
        type="code"
        href={`#${command}`}
        onClick={(event) => {
          event.preventDefault();
          onRun(command);
        }}
      >
        {inner}
      </Link>
    );
  } else if (seg.href) {
    node = (
      <Link type="inherit" href={seg.href} isExternalLink={seg.external}>
        {inner}
      </Link>
    );
  } else if (seg.tone || seg.code) {
    node = (
      <Text type={seg.code ? 'code' : 'inherit'} color={seg.tone ?? 'inherit'}>
        {inner}
      </Text>
    );
  }
  // A link with nothing written yet is invisible and must not take focus: hide the wrapper.
  const wrapped = seg.width ? (
    <span style={{display: 'inline-block', minWidth: seg.width, ...(shown === 0 ? HIDDEN : null)}}>{node}</span>
  ) : shown === 0 && (seg.href || seg.run !== undefined) ? (
    <span style={HIDDEN}>{node}</span>
  ) : (
    node
  );
  return <>{wrapped}</>;
}

interface LineProps {
  line: Line;
  shown: number[];
  /** Where the cursor goes: the segment index, or -1 for none. */
  cursorAt: number;
  cursor: 'live' | 'idle';
  isWide: boolean;
  onRun: (command: string) => void;
  lineRef?: (element: HTMLElement | null) => void;
}

function LineView({line, shown, cursorAt, cursor, isWide, onRun, lineRef}: LineProps) {
  const content = line.segments.map((seg, j) => (
    <SegmentView key={j} seg={seg} shown={shown[j]} cursor={cursorAt === j ? cursor : 'none'} onRun={onRun} />
  ));
  const color = line.tone === 'secondary' ? 'secondary' : line.tone === 'accent' ? 'accent' : undefined;
  const type = line.tone === 'supporting' ? 'supporting' : undefined;
  let body: ReactNode;
  if (line.hero && (line.role === 'h1' || line.role === 'h2')) {
    body = (
      <Heading level={line.role === 'h1' ? 1 : 2} color={color ?? 'primary'} style={HERO[line.hero]}>
        {content}
      </Heading>
    );
  } else if (line.hero) {
    body = (
      <Text as="div" color={line.hero === 'role' ? 'accent' : undefined}>
        <span style={{display: 'block', ...HERO[line.hero]}}>{content}</span>
      </Text>
    );
  } else if (line.role === 'h1') {
    body = (
      <Heading level={1} type={isWide ? 'display-3' : undefined}>
        {content}
      </Heading>
    );
  } else if (line.role === 'h2' || line.role === 'h3') {
    body = <Heading level={line.role === 'h2' ? 2 : 3}>{content}</Heading>;
  } else if (line.role === 'bullet') {
    body = (
      <HStack gap={2} align="start">
        <span aria-hidden="true">•</span>
        <Text as="div" color={color} type={type}>
          {content}
        </Text>
      </HStack>
    );
  } else if (line.role === 'tree') {
    body = (
      <HStack gap={0} align="start">
        <Text type="code" color="secondary">
          <span aria-hidden="true" style={{whiteSpace: 'pre'}}>
            {line.prefix}
          </span>
        </Text>
        <Text as="div" color={color} type={type}>
          {content}
        </Text>
      </HStack>
    );
  } else {
    body = (
      <Text as="p" color={color} type={type}>
        {content}
      </Text>
    );
  }
  return (
    <VStack paddingBlockStart={line.space} ref={lineRef}>
      {body}
    </VStack>
  );
}

interface Props {
  engine: Engine;
  block: Block;
  /** Lines to show, so one block can fill two places (the first screen's header and body). */
  from?: number;
  to?: number;
  /** The block is waiting to start: show nothing yet, keep the space. */
  isPending?: boolean;
  /** Blink an idle cursor after the last line (this is the newest output). */
  hasIdleCursor?: boolean;
  isWide: boolean;
  onRun: (command: string) => void;
}

export function BlockView({engine, block, from = 0, to, isPending, hasIdleCursor, isWide, onRun}: Props) {
  const end = to ?? block.lines.length;
  const plan = useMemo(() => planBlock(block.lines), [block]);
  const progress = useSyncExternalStore(
    (listener) => engine.subscribe(block.id, listener),
    () => engine.progress(block.id),
  );
  const elapsed = isPending ? -1 : progress;
  const done = elapsed === Infinity;
  const active = done ? -1 : activeLine(plan, elapsed);
  const follow = useContext(FollowContext);
  const elements = useRef<(HTMLElement | null)[]>([]);

  // Follow the line being written, unless the visitor has scrolled up.
  useEffect(() => {
    if (active < from || active >= end || follow?.current === false) return;
    elements.current[active]?.scrollIntoView({block: 'nearest'});
  }, [active, from, end, follow]);

  const lines = block.lines.slice(from, end).map((line, k) => {
    const i = from + k;
    const shown = visibleChars(line, plan, i, elapsed);
    let cursorAt = -1;
    let cursor: 'live' | 'idle' = 'live';
    if (!done && i === active) {
      const open = shown.findIndex((count, j) => count < line.segments[j].text.length);
      cursorAt = open === -1 ? line.segments.length - 1 : open;
      if (line.mode === 'row' && open !== -1) cursorAt = Math.max(0, open - 1);
    } else if (done && hasIdleCursor && i === end - 1) {
      cursorAt = line.segments.length - 1;
      cursor = 'idle';
    }
    return (
      <LineView
        key={i}
        line={line}
        shown={shown}
        cursorAt={cursorAt}
        cursor={cursor}
        isWide={isWide}
        onRun={onRun}
        lineRef={(element) => {
          elements.current[i] = element;
        }}
      />
    );
  });

  // While writing, the letters are decoration: screen readers get the finished block once, from
  // the live region (see App), not letter by letter.
  return (
    <VStack gap={1} aria-hidden={done ? undefined : true}>
      {lines}
    </VStack>
  );
}
