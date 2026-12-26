// Avatar state machine. Pure logic, no DOM and no imports, so it runs under a fake clock in tests.
//
// Priority, highest first:
//   loading  a command is running (held for at least LOADING_MIN_MS so it is visible)
//   click    the avatar was clicked or tapped
//   typing   a key was pressed in the last TYPING_MS
//   waiting  the box has text and no key for TYPING_MS (the hood goes up and stays up)
//   sleeping the box is empty and nothing happened for SLEEP_MS
//   idle     otherwise

export type AvatarState = 'loading' | 'click' | 'typing' | 'waiting' | 'sleeping' | 'idle';

export const TYPING_MS = 3000;
export const SLEEP_MS = 15000;
export const LOADING_MIN_MS = 600;
export const CLICK_MS = 900;

export interface Clock {
  now(): number;
  setTimeout(callback: () => void, ms: number): unknown;
  clearTimeout(handle: unknown): void;
}

export interface Snapshot {
  state: AvatarState;
  /** Hood is up: set when waiting starts, cleared by the next key press. */
  hood: boolean;
}

export const realClock: Clock = {
  now: () => Date.now(),
  setTimeout: (callback, ms) => globalThis.setTimeout(callback, ms),
  clearTimeout: (handle) => globalThis.clearTimeout(handle as ReturnType<typeof setTimeout>),
};

export class AvatarMachine {
  private lastKeyAt = -Infinity;
  private lastActivityAt: number;
  private hasText = false;
  private loadingUntil = -Infinity;
  private loadingStartedAt = -Infinity;
  private clickUntil = -Infinity;
  private hood = false;
  private timer: unknown = null;
  private current: Snapshot = {state: 'idle', hood: false};

  private readonly clock: Clock;
  private readonly onChange: (snapshot: Snapshot) => void;

  constructor(clock: Clock, onChange: (snapshot: Snapshot) => void) {
    this.clock = clock;
    this.onChange = onChange;
    this.lastActivityAt = clock.now();
    this.refresh();
  }

  get snapshot(): Snapshot {
    return this.current;
  }

  /** Any key pressed in the command box. */
  key(): void {
    const now = this.clock.now();
    this.lastKeyAt = now;
    this.lastActivityAt = now;
    this.hood = false;
    this.refresh();
  }

  /** The box went from empty to filled or back. */
  setHasText(hasText: boolean): void {
    if (this.hasText === hasText) return;
    this.hasText = hasText;
    this.refresh();
  }

  /** A command starts. Call commandEnd when it is done. */
  commandStart(): void {
    const now = this.clock.now();
    this.lastActivityAt = now;
    this.loadingStartedAt = now;
    this.loadingUntil = Infinity;
    this.refresh();
  }

  /** The command is done. The loading pose still lasts until LOADING_MIN_MS after the start. */
  commandEnd(): void {
    const now = this.clock.now();
    this.lastActivityAt = now;
    this.loadingUntil = Math.max(now, this.loadingStartedAt + LOADING_MIN_MS);
    this.refresh();
  }

  /** A synchronous command: start and end together. */
  commandRun(): void {
    this.commandStart();
    this.commandEnd();
  }

  click(): void {
    const now = this.clock.now();
    this.lastActivityAt = now;
    this.clickUntil = now + CLICK_MS;
    this.refresh();
  }

  /** Counts as activity without changing the pose (the intro ended, for example). */
  touch(): void {
    this.lastActivityAt = this.clock.now();
    this.refresh();
  }

  dispose(): void {
    if (this.timer !== null) this.clock.clearTimeout(this.timer);
    this.timer = null;
  }

  private resolve(now: number): AvatarState {
    if (now < this.loadingUntil) return 'loading';
    if (now < this.clickUntil) return 'click';
    if (now - this.lastKeyAt < TYPING_MS) return 'typing';
    if (this.hasText) return 'waiting';
    if (now - this.lastActivityAt >= SLEEP_MS) return 'sleeping';
    return 'idle';
  }

  // Recompute the state and arm one timer for the next moment it can change.
  private refresh(): void {
    const now = this.clock.now();
    const state = this.resolve(now);
    if (state === 'waiting') this.hood = true;
    if (state !== this.current.state || this.hood !== this.current.hood) {
      this.current = {state, hood: this.hood};
      this.onChange(this.current);
    }

    if (this.timer !== null) this.clock.clearTimeout(this.timer);
    this.timer = null;
    const boundaries = [
      this.loadingUntil,
      this.clickUntil,
      this.lastKeyAt + TYPING_MS,
      this.lastActivityAt + SLEEP_MS,
    ].filter((at) => Number.isFinite(at) && at > now);
    if (boundaries.length > 0) {
      this.timer = this.clock.setTimeout(() => {
        this.timer = null;
        this.refresh();
      }, Math.min(...boundaries) - now);
    }
  }
}
