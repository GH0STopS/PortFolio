// Avatar state as a typed reducer plus a small timer store. One source of truth.
//
// Priority, highest first (the first rule that holds wins):
//   clicked   the avatar was clicked or tapped, for CLICK_MS
//   loading   a command is running, held for at least LOADING_MIN_MS so it is visible
//   typing    a key was pressed less than TYPING_MS ago
//   sleeping  no activity for SLEEP_MS
//   hoodie    the box has text and typing has stopped (hood up, waiting)
//   idle      otherwise
//
// reduce() and resolve() are pure: time is passed in, never read. Only the store at the
// bottom touches setTimeout and Date.now, so tests can drive it with fake timers.

export type AvatarState = 'clicked' | 'loading' | 'typing' | 'sleeping' | 'hoodie' | 'idle';

/** Highest priority first. */
export const PRIORITY: readonly AvatarState[] = ['clicked', 'loading', 'typing', 'sleeping', 'hoodie', 'idle'];

export const TYPING_MS = 1500;
export const SLEEP_MS = 15000;
export const CLICK_MS = 900;
export const LOADING_MIN_MS = 600;

export interface Model {
  /** Time of the last key press. */
  lastKeyAt: number;
  /** Time of the last key, click, command or touch. Sleep counts from here. */
  lastActivityAt: number;
  hasText: boolean;
  clickUntil: number;
  loadingStartedAt: number;
  /** Infinity while a command is still running. */
  loadingUntil: number;
}

export type Action =
  | {type: 'key'; at: number}
  | {type: 'text'; hasText: boolean}
  | {type: 'commandStart'; at: number}
  | {type: 'commandEnd'; at: number}
  | {type: 'click'; at: number}
  /** Counts as activity without changing the pose. */
  | {type: 'touch'; at: number};

export const initialModel = (at: number): Model => ({
  lastKeyAt: -Infinity,
  lastActivityAt: at,
  hasText: false,
  clickUntil: -Infinity,
  loadingStartedAt: -Infinity,
  loadingUntil: -Infinity,
});

export function reduce(model: Model, action: Action): Model {
  switch (action.type) {
    case 'key':
      return {...model, lastKeyAt: action.at, lastActivityAt: action.at};
    case 'text':
      return model.hasText === action.hasText ? model : {...model, hasText: action.hasText};
    case 'commandStart':
      return {...model, lastActivityAt: action.at, loadingStartedAt: action.at, loadingUntil: Infinity};
    case 'commandEnd':
      return {
        ...model,
        lastActivityAt: action.at,
        loadingUntil: Math.max(action.at, model.loadingStartedAt + LOADING_MIN_MS),
      };
    case 'click':
      return {...model, lastActivityAt: action.at, clickUntil: action.at + CLICK_MS};
    case 'touch':
      return {...model, lastActivityAt: action.at};
  }
}

export function resolve(model: Model, now: number): AvatarState {
  if (now < model.clickUntil) return 'clicked';
  if (now < model.loadingUntil) return 'loading';
  if (now - model.lastKeyAt < TYPING_MS) return 'typing';
  if (now - model.lastActivityAt >= SLEEP_MS) return 'sleeping';
  if (model.hasText) return 'hoodie';
  return 'idle';
}

/** The next moment resolve() can return something new, or null when nothing is pending. */
export function nextDeadline(model: Model, now: number): number | null {
  const at = [
    model.clickUntil,
    model.loadingUntil,
    model.lastKeyAt + TYPING_MS,
    model.lastActivityAt + SLEEP_MS,
  ].filter((time) => Number.isFinite(time) && time > now);
  return at.length > 0 ? Math.min(...at) : null;
}

type WithoutTime<T> = T extends {at: number} ? Omit<T, 'at'> : T;
export type Event = WithoutTime<Action>;

export interface AvatarStore {
  readonly state: AvatarState;
  dispatch(event: Event): void;
  /** Hidden tab: stop the timer. Visible again: catch up from the clock. */
  setPaused(paused: boolean): void;
  dispose(): void;
}

export function createAvatarStore(onChange: (state: AvatarState) => void): AvatarStore {
  let model = initialModel(Date.now());
  let state = resolve(model, Date.now());
  let timer: ReturnType<typeof setTimeout> | null = null;
  let paused = false;

  const disarm = () => {
    if (timer !== null) clearTimeout(timer);
    timer = null;
  };

  // Recompute the state, tell the listener if it changed, and arm one timer for the next change.
  const sync = () => {
    const now = Date.now();
    const next = resolve(model, now);
    if (next !== state) {
      state = next;
      onChange(state);
    }
    disarm();
    if (paused) return;
    const deadline = nextDeadline(model, now);
    if (deadline !== null) {
      timer = setTimeout(() => {
        timer = null;
        sync();
      }, deadline - now);
    }
  };

  sync();

  return {
    get state() {
      return state;
    },
    dispatch(event) {
      model = reduce(model, {...event, at: Date.now()} as Action);
      sync();
    },
    setPaused(next) {
      paused = next;
      sync();
    },
    dispose: disarm,
  };
}
