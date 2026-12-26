import assert from 'node:assert/strict';
import {afterEach, beforeEach, describe, it, mock} from 'node:test';
import {
  CLICK_MS,
  LOADING_MIN_MS,
  PRIORITY,
  SLEEP_MS,
  TYPING_MS,
  createAvatarStore,
  initialModel,
  nextDeadline,
  reduce,
  resolve,
  type AvatarState,
  type AvatarStore,
  type Model,
} from './reducer.ts';

// node:test fake timers replace setTimeout and Date together, so tick() moves both.
function setup() {
  mock.timers.enable({apis: ['setTimeout', 'Date'], now: 1_000_000});
  const changes: AvatarState[] = [];
  const store = createAvatarStore((state) => changes.push(state));
  return {store, changes, tick: (ms: number) => mock.timers.tick(ms)};
}

describe('avatar reducer with fake timers', () => {
  let store: AvatarStore;
  let changes: AvatarState[];
  let tick: (ms: number) => void;

  beforeEach(() => {
    ({store, changes, tick} = setup());
  });
  afterEach(() => {
    store.dispose();
    mock.timers.reset();
  });

  it('starts idle', () => {
    assert.equal(store.state, 'idle');
  });

  describe('typing lasts 1.5 s', () => {
    it('is typing until exactly 1500 ms after a key, then idle', () => {
      store.dispatch({type: 'key'});
      assert.equal(store.state, 'typing');
      tick(TYPING_MS - 1);
      assert.equal(store.state, 'typing');
      tick(1);
      assert.equal(store.state, 'idle');
      assert.deepEqual(changes, ['typing', 'idle']);
    });

    it('every key restarts the 1.5 s window', () => {
      store.dispatch({type: 'key'});
      tick(1000);
      store.dispatch({type: 'key'});
      tick(1000); // 2 s after the first key, 1 s after the second
      assert.equal(store.state, 'typing');
      tick(500);
      assert.equal(store.state, 'idle');
    });

    it('goes to hoodie, not idle, when the box still has text', () => {
      store.dispatch({type: 'text', hasText: true});
      store.dispatch({type: 'key'});
      tick(TYPING_MS - 1);
      assert.equal(store.state, 'typing');
      tick(1);
      assert.equal(store.state, 'hoodie');
    });

    it('leaves hoodie for idle when the box is emptied', () => {
      store.dispatch({type: 'text', hasText: true});
      store.dispatch({type: 'key'});
      tick(TYPING_MS);
      store.dispatch({type: 'text', hasText: false});
      assert.equal(store.state, 'idle');
    });
  });

  describe('sleep starts after 15 s without activity', () => {
    it('sleeps at exactly 15000 ms', () => {
      tick(SLEEP_MS - 1);
      assert.equal(store.state, 'idle');
      tick(1);
      assert.equal(store.state, 'sleeping');
    });

    it('counts from the last activity: a key at 14 s pushes sleep to 29 s', () => {
      tick(14000);
      store.dispatch({type: 'key'});
      tick(SLEEP_MS - 1);
      assert.notEqual(store.state, 'sleeping');
      tick(1);
      assert.equal(store.state, 'sleeping');
    });

    it('also counts from the end of typing text, so hoodie falls asleep too', () => {
      store.dispatch({type: 'text', hasText: true});
      store.dispatch({type: 'key'});
      tick(TYPING_MS);
      assert.equal(store.state, 'hoodie');
      tick(SLEEP_MS - TYPING_MS - 1);
      assert.equal(store.state, 'hoodie');
      tick(1);
      assert.equal(store.state, 'sleeping');
    });

    it('a click wakes it, then it can sleep again 15 s later', () => {
      tick(SLEEP_MS);
      assert.equal(store.state, 'sleeping');
      store.dispatch({type: 'click'});
      assert.equal(store.state, 'clicked');
      tick(CLICK_MS);
      assert.equal(store.state, 'idle');
      tick(SLEEP_MS - CLICK_MS);
      assert.equal(store.state, 'sleeping');
    });
  });

  describe('clicked and loading hold their time', () => {
    it('clicked lasts 900 ms', () => {
      store.dispatch({type: 'click'});
      tick(CLICK_MS - 1);
      assert.equal(store.state, 'clicked');
      tick(1);
      assert.equal(store.state, 'idle');
    });

    it('loading is held for 600 ms even when the command ends at once', () => {
      store.dispatch({type: 'commandStart'});
      store.dispatch({type: 'commandEnd'});
      tick(LOADING_MIN_MS - 1);
      assert.equal(store.state, 'loading');
      tick(1);
      assert.equal(store.state, 'idle');
    });

    it('a long command stays loading until it ends, then leaves at once', () => {
      store.dispatch({type: 'commandStart'});
      tick(5000);
      assert.equal(store.state, 'loading');
      store.dispatch({type: 'commandEnd'});
      assert.equal(store.state, 'idle');
    });
  });

  describe('priority order', () => {
    it('is clicked, loading, typing, sleeping, hoodie, idle', () => {
      assert.deepEqual(PRIORITY, ['clicked', 'loading', 'typing', 'sleeping', 'hoodie', 'idle']);
    });

    // Every condition true at once, then switched off from the top. Each step must fall to
    // the next state in PRIORITY.
    it('resolve() falls through the list as conditions are removed', () => {
      const now = 100_000;
      const all: Model = {
        lastKeyAt: now - 10, // typing
        lastActivityAt: now - SLEEP_MS, // sleeping
        hasText: true, // hoodie
        clickUntil: now + 10, // clicked
        loadingStartedAt: now - 10,
        loadingUntil: now + 10, // loading
      };
      const seen: AvatarState[] = [];
      let model = all;
      seen.push(resolve(model, now));
      model = {...model, clickUntil: -Infinity};
      seen.push(resolve(model, now));
      model = {...model, loadingUntil: -Infinity};
      seen.push(resolve(model, now));
      model = {...model, lastKeyAt: -Infinity};
      seen.push(resolve(model, now));
      model = {...model, lastActivityAt: now};
      seen.push(resolve(model, now));
      model = {...model, hasText: false};
      seen.push(resolve(model, now));
      assert.deepEqual(seen, [...PRIORITY]);
    });

    it('clicked beats loading and typing in the live store', () => {
      store.dispatch({type: 'commandStart'});
      store.dispatch({type: 'key'});
      assert.equal(store.state, 'loading');
      store.dispatch({type: 'click'});
      assert.equal(store.state, 'clicked');
      tick(CLICK_MS);
      assert.equal(store.state, 'loading'); // still running
      store.dispatch({type: 'commandEnd'});
      assert.equal(store.state, 'typing'); // key was under 1.5 s ago
    });

    it('typing beats sleeping and hoodie', () => {
      store.dispatch({type: 'text', hasText: true});
      tick(SLEEP_MS);
      assert.equal(store.state, 'sleeping'); // sleeping beats hoodie
      store.dispatch({type: 'key'});
      assert.equal(store.state, 'typing');
    });
  });

  describe('timers', () => {
    it('arms one timer for the next change and none when nothing can change', () => {
      assert.equal(nextDeadline(initialModel(0), 0), SLEEP_MS);
      assert.equal(nextDeadline(reduce(initialModel(0), {type: 'touch', at: SLEEP_MS}), SLEEP_MS), 2 * SLEEP_MS);
      const asleep = initialModel(0);
      assert.equal(nextDeadline(asleep, SLEEP_MS), null);
    });

    it('reports only real changes', () => {
      store.dispatch({type: 'text', hasText: true});
      store.dispatch({type: 'text', hasText: true});
      store.dispatch({type: 'key'});
      store.dispatch({type: 'key'});
      assert.deepEqual(changes, ['hoodie', 'typing']); // repeats of the same input add nothing
    });

    it('does not fire while paused and catches up when shown again', () => {
      store.setPaused(true);
      tick(SLEEP_MS * 2);
      assert.equal(store.state, 'idle'); // no timer ran
      store.setPaused(false);
      assert.equal(store.state, 'sleeping');
    });

    it('dispose cancels the timer', () => {
      store.dispose();
      tick(SLEEP_MS * 2);
      assert.equal(store.state, 'idle');
    });
  });
});
