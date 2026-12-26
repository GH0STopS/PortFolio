// One shared frame loop. The output engine, the chip typer and the suggestion typer all
// subscribe to it, so there is a single requestAnimationFrame in the app. It runs only while
// something is subscribed, and stops while the tab is hidden. Its time ("virtual time") does not
// advance while hidden, so a hidden tab never finishes text behind the visitor's back.

import {TIMING} from './config.ts';

export interface Scheduler {
  request(callback: (time: number) => void): number;
  cancel(handle: number): void;
}

export type Task = (now: number) => void;

export class Clock {
  private tasks = new Set<Task>();
  private handle: number | null = null;
  private virtual = 0;
  private last: number | null = null;
  private hidden = false;

  private scheduler: Scheduler;
  private maxFrameMs: number;

  constructor(scheduler: Scheduler, maxFrameMs: number = TIMING.maxFrameMs) {
    this.scheduler = scheduler;
    this.maxFrameMs = maxFrameMs;
  }

  /** Virtual milliseconds. Frozen between frames and while the loop is paused. */
  now(): number {
    return this.virtual;
  }

  get isRunning(): boolean {
    return this.handle !== null;
  }

  subscribe(task: Task): () => void {
    this.tasks.add(task);
    this.arm();
    return () => {
      this.tasks.delete(task);
      if (this.tasks.size === 0) this.disarm();
    };
  }

  setHidden(hidden: boolean): void {
    this.hidden = hidden;
    if (hidden) this.disarm();
    else this.arm();
  }

  /** Unmount: drop every task and the pending frame. */
  stop(): void {
    this.tasks.clear();
    this.disarm();
  }

  private arm(): void {
    if (this.handle !== null || this.hidden || this.tasks.size === 0) return;
    this.handle = this.scheduler.request(this.frame);
  }

  private disarm(): void {
    if (this.handle !== null) this.scheduler.cancel(this.handle);
    this.handle = null;
    this.last = null; // the next frame starts a new span, with no catch-up
  }

  private frame = (time: number): void => {
    this.handle = null;
    if (this.last !== null) this.virtual += Math.min(Math.max(time - this.last, 0), this.maxFrameMs);
    this.last = time;
    for (const task of [...this.tasks]) {
      if (this.tasks.has(task)) task(this.virtual);
    }
    this.arm();
  };
}
