// The output queue. It owns when each block starts and how far it has been written. React reads
// progress; nothing else keeps time. One block plays at a time; starting a new command first
// finishes whatever is still writing, so text never mixes.

import {Clock} from './clock.ts';
import {TIMING, type Timing} from './config.ts';
import {planBlock, type Block, type Plan} from './blocks.ts';

export interface Handlers {
  /** A line with a right-pane cue started. */
  onCue?: (cue: string) => void;
  /** True when writing starts, false when the last line has finished, was skipped or cleared. */
  onBusy?: (busy: boolean) => void;
  /** A block finished writing (naturally, skipped or instantly). Not called by clear(). */
  onFinish?: (block: Block) => void;
}

interface Item {
  block: Block;
  plan: Plan;
  startedAt: number;
  nextCue: number;
}

export class Engine {
  readonly handlers: Handlers = {};
  private current: Item | null = null;
  private queue: Item[] = [];
  private elapsed = new Map<number, number>();
  private listeners = new Map<number, Set<() => void>>();
  private unsubscribe: (() => void) | null = null;
  private busy = false;

  private clock: Clock;
  private reduced: () => boolean;
  private timing: Timing;

  constructor(clock: Clock, reduced: () => boolean, timing: Timing = TIMING) {
    this.clock = clock;
    this.reduced = reduced;
    this.timing = timing;
  }

  get isBusy(): boolean {
    return this.busy;
  }

  /** Milliseconds written so far; Infinity once finished (and for anything unknown, so history never replays). */
  progress(id: number): number {
    return this.elapsed.get(id) ?? Infinity;
  }

  subscribe(id: number, listener: () => void): () => void {
    let set = this.listeners.get(id);
    if (!set) this.listeners.set(id, (set = new Set()));
    set.add(listener);
    return () => {
      set!.delete(listener);
      if (set!.size === 0) this.listeners.delete(id);
    };
  }

  /** Add a block behind whatever is writing. */
  enqueue(block: Block): void {
    this.queue.push({block, plan: planBlock(block.lines, this.timing), startedAt: 0, nextCue: 0});
    this.set(block.id, 0);
    if (this.reduced()) this.skip();
    else this.pump();
  }

  /** A new command: finish everything still writing, then write this block. */
  run(block: Block): void {
    this.skip();
    this.enqueue(block);
  }

  /** Finish all output at once, in order, firing every cue and finish handler. */
  skip(): void {
    while (this.current || this.queue.length > 0) {
      if (!this.current) this.begin();
      this.finishCurrent();
    }
    this.stopLoop();
    this.setBusy(false);
  }

  /** Cancel everything with no cues and no announcements. */
  clear(): void {
    const ids = [...this.elapsed.keys()];
    this.current = null;
    this.queue = [];
    this.elapsed.clear();
    ids.forEach((id) => this.notify(id));
    this.stopLoop();
    this.setBusy(false);
  }

  private pump(): void {
    if (!this.current && this.queue.length > 0) this.begin();
    if (this.current && !this.unsubscribe) this.unsubscribe = this.clock.subscribe(this.tick);
  }

  private begin(): void {
    const item = this.queue.shift()!;
    item.startedAt = this.clock.now();
    this.current = item;
    this.setBusy(true);
    this.fireCues(item, 0);
  }

  private tick = (now: number): void => {
    const item = this.current;
    if (!item) return;
    const elapsed = now - item.startedAt;
    this.fireCues(item, elapsed);
    if (elapsed >= item.plan.total) {
      this.finishCurrent();
      this.pump();
      if (!this.current) {
        this.stopLoop();
        this.setBusy(false);
      }
      return;
    }
    this.set(item.block.id, elapsed);
  };

  private finishCurrent(): void {
    const item = this.current;
    if (!item) return;
    this.fireCues(item, Infinity);
    this.current = null;
    this.elapsed.delete(item.block.id);
    this.notify(item.block.id);
    this.handlers.onFinish?.(item.block);
  }

  private fireCues(item: Item, elapsed: number): void {
    const {lines} = item.block;
    while (item.nextCue < lines.length && item.plan.starts[item.nextCue] <= elapsed) {
      const cue = lines[item.nextCue].cue;
      item.nextCue++;
      if (cue) this.handlers.onCue?.(cue);
    }
  }

  private stopLoop(): void {
    this.unsubscribe?.();
    this.unsubscribe = null;
  }

  private setBusy(busy: boolean): void {
    if (this.busy === busy) return;
    this.busy = busy;
    this.handlers.onBusy?.(busy);
  }

  private set(id: number, value: number): void {
    this.elapsed.set(id, value);
    this.notify(id);
  }

  private notify(id: number): void {
    this.listeners.get(id)?.forEach((listener) => listener());
  }
}
