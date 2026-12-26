import assert from 'node:assert/strict';
import {describe, it} from 'node:test';
import {
  AvatarMachine,
  CLICK_MS,
  LOADING_MIN_MS,
  SLEEP_MS,
  TYPING_MS,
  type AvatarState,
  type Clock,
  type Snapshot,
} from './machine.ts';

// A clock that only moves when the test says so. advance() fires every timer that falls
// inside the step, in order, with now() set to the moment each one was due.
class FakeClock implements Clock {
  time = 1_000_000;
  private nextId = 1;
  private timers = new Map<number, {at: number; callback: () => void}>();

  now(): number {
    return this.time;
  }
  setTimeout(callback: () => void, ms: number): unknown {
    const id = this.nextId++;
    this.timers.set(id, {at: this.time + ms, callback});
    return id;
  }
  clearTimeout(handle: unknown): void {
    this.timers.delete(handle as number);
  }
  get pending(): number {
    return this.timers.size;
  }
  advance(ms: number): void {
    const end = this.time + ms;
    for (;;) {
      const due = [...this.timers.entries()].filter(([, t]) => t.at <= end).sort((a, b) => a[1].at - b[1].at)[0];
      if (!due) break;
      this.timers.delete(due[0]);
      this.time = due[1].at;
      due[1].callback();
    }
    this.time = end;
  }
}

function setup() {
  const clock = new FakeClock();
  const changes: Snapshot[] = [];
  const machine = new AvatarMachine(clock, (s) => changes.push(s));
  const state = (): AvatarState => machine.snapshot.state;
  return {clock, machine, changes, state};
}

describe('avatar state machine with a fake clock', () => {
  it('starts idle', () => {
    assert.equal(setup().state(), 'idle');
  });

  describe('typing: a key in the last 3 s', () => {
    it('is typing for exactly 3 s after a key, then idle when the box is empty', () => {
      const {clock, machine, state} = setup();
      machine.key();
      assert.equal(state(), 'typing');
      clock.advance(TYPING_MS - 1);
      assert.equal(state(), 'typing');
      clock.advance(1);
      assert.equal(state(), 'idle');
    });

    it('every key restarts the 3 s window', () => {
      const {clock, machine, state} = setup();
      machine.key();
      clock.advance(2000);
      machine.key();
      clock.advance(2999);
      assert.equal(state(), 'typing');
      clock.advance(1);
      assert.equal(state(), 'idle');
    });
  });

  describe('waiting: text in the box and no key for 3 s', () => {
    it('switches from typing to waiting at 3 s and puts the hood up', () => {
      const {clock, machine, state} = setup();
      machine.key();
      machine.setHasText(true);
      clock.advance(TYPING_MS - 1);
      assert.equal(state(), 'typing');
      assert.equal(machine.snapshot.hood, false);
      clock.advance(1);
      assert.equal(state(), 'waiting');
      assert.equal(machine.snapshot.hood, true);
    });

    it('stays waiting for as long as the text stays (no sleep while there is text)', () => {
      const {clock, machine, state} = setup();
      machine.key();
      machine.setHasText(true);
      clock.advance(10 * 60_000);
      assert.equal(state(), 'waiting');
    });

    it('the next key takes the hood down and goes back to typing', () => {
      const {clock, machine, state} = setup();
      machine.key();
      machine.setHasText(true);
      clock.advance(TYPING_MS);
      assert.equal(machine.snapshot.hood, true);
      machine.key();
      assert.equal(state(), 'typing');
      assert.equal(machine.snapshot.hood, false);
    });

    it('emptying the box without a key goes straight to idle and keeps the hood', () => {
      const {clock, machine, state} = setup();
      machine.key();
      machine.setHasText(true);
      clock.advance(TYPING_MS);
      machine.setHasText(false);
      assert.equal(state(), 'idle');
      assert.equal(machine.snapshot.hood, true);
    });
  });

  describe('sleeping: empty box and no activity for 15 s', () => {
    it('sleeps at exactly 15 s from the start', () => {
      const {clock, state} = setup();
      clock.advance(SLEEP_MS - 1);
      assert.equal(state(), 'idle');
      clock.advance(1);
      assert.equal(state(), 'sleeping');
    });

    it('counts 15 s from the last activity, not from the end of typing', () => {
      const {clock, machine, state} = setup();
      machine.key();
      clock.advance(SLEEP_MS - 1);
      assert.equal(state(), 'idle');
      clock.advance(1);
      assert.equal(state(), 'sleeping');
    });

    it('activity at 14 s pushes sleep out to 29 s', () => {
      const {clock, machine, state} = setup();
      clock.advance(14_000);
      machine.key();
      clock.advance(SLEEP_MS - 1);
      assert.equal(state(), 'idle');
      clock.advance(1);
      assert.equal(state(), 'sleeping');
    });

    it('a click wakes it, then it can fall asleep again 15 s later', () => {
      const {clock, machine, state} = setup();
      clock.advance(SLEEP_MS);
      assert.equal(state(), 'sleeping');
      machine.click();
      assert.equal(state(), 'click');
      clock.advance(CLICK_MS);
      assert.equal(state(), 'idle');
      // Sleep is counted from the click itself, so 15 s after the click, not after the wave ends.
      clock.advance(SLEEP_MS - CLICK_MS - 1);
      assert.equal(state(), 'idle');
      clock.advance(1);
      assert.equal(state(), 'sleeping');
    });

    it('keeps the hood on when it falls asleep after waiting', () => {
      const {clock, machine, state} = setup();
      machine.key();
      machine.setHasText(true);
      clock.advance(TYPING_MS);
      machine.setHasText(false);
      clock.advance(SLEEP_MS);
      assert.equal(state(), 'sleeping');
      assert.equal(machine.snapshot.hood, true);
    });

    it('never sleeps while the box has text', () => {
      const {clock, machine, state} = setup();
      machine.setHasText(true);
      clock.advance(SLEEP_MS * 4);
      assert.equal(state(), 'waiting');
    });
  });

  describe('priority', () => {
    it('loading is held for 600 ms even when the command ends at once', () => {
      const {clock, machine, state} = setup();
      machine.commandRun();
      assert.equal(state(), 'loading');
      clock.advance(LOADING_MIN_MS - 1);
      assert.equal(state(), 'loading');
      clock.advance(1);
      assert.equal(state(), 'idle');
    });

    it('a long command stays loading until it ends, then leaves at once', () => {
      const {clock, machine, state} = setup();
      machine.commandStart();
      clock.advance(5000);
      assert.equal(state(), 'loading');
      machine.commandEnd();
      assert.equal(state(), 'idle');
    });

    it('loading beats click and typing', () => {
      const {clock, machine, state} = setup();
      machine.key();
      machine.click();
      machine.commandRun();
      assert.equal(state(), 'loading');
      clock.advance(LOADING_MIN_MS);
      assert.equal(state(), 'click');
      clock.advance(CLICK_MS - LOADING_MIN_MS);
      assert.equal(state(), 'typing');
    });

    it('click beats typing and lasts 900 ms', () => {
      const {clock, machine, state} = setup();
      machine.key();
      machine.click();
      assert.equal(state(), 'click');
      clock.advance(CLICK_MS - 1);
      assert.equal(state(), 'click');
      clock.advance(1);
      assert.equal(state(), 'typing');
    });

    it('typing after a command: loading, then typing until 3 s after the last key', () => {
      const {clock, machine, state} = setup();
      machine.key();
      machine.commandRun();
      clock.advance(LOADING_MIN_MS);
      assert.equal(state(), 'typing');
      clock.advance(TYPING_MS - LOADING_MIN_MS);
      assert.equal(state(), 'idle');
    });
  });

  describe('timers', () => {
    it('keeps at most one timer armed and none when nothing can change', () => {
      const {clock, machine} = setup();
      machine.key();
      machine.click();
      machine.commandRun();
      assert.equal(clock.pending, 1);
      clock.advance(SLEEP_MS + 1);
      assert.equal(clock.pending, 0);
    });

    it('reports only real changes', () => {
      const {clock, machine, changes} = setup();
      machine.key();
      machine.key();
      clock.advance(TYPING_MS);
      assert.deepEqual(
        changes.map((s) => s.state),
        ['typing', 'idle'],
      );
    });

    it('dispose cancels the timer', () => {
      const {clock, machine} = setup();
      machine.key();
      machine.dispose();
      assert.equal(clock.pending, 0);
    });
  });
});
