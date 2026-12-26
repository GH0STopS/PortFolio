import assert from 'node:assert/strict';
import {afterEach, beforeEach, describe, it, mock} from 'node:test';
import {Clock} from './clock.ts';
import {TIMING} from './config.ts';
import {activeLine, planBlock, visibleChars, type Block, type Line} from './blocks.ts';
import {Engine} from './engine.ts';
import {typeChip, typeSuggestions} from './typers.ts';

// node:test fake timers stand in for requestAnimationFrame: one 16 ms "frame" per setTimeout.
function setup(reduced = false) {
  mock.timers.enable({apis: ['setTimeout', 'Date'], now: 1_000_000});
  const clock = new Clock({
    request: (callback) => setTimeout(() => callback(Date.now()), 16) as unknown as number,
    cancel: (handle) => clearTimeout(handle as unknown as NodeJS.Timeout),
  });
  const engine = new Engine(clock, () => reduced);
  const log: string[] = [];
  engine.handlers.onCue = (cue) => log.push(`cue:${cue}`);
  engine.handlers.onBusy = (busy) => log.push(busy ? 'busy' : 'idle');
  engine.handlers.onFinish = (block) => log.push(`finish:${block.id}`);
  return {clock, engine, log, tick: (ms: number) => {
      // The mock does not re-run timers that a callback schedules inside one tick, so step by frame.
      for (let elapsed = 0; elapsed < ms; elapsed += 16) mock.timers.tick(16);
    },
  };
}

const typed = (text: string, extra: Partial<Line> = {}): Line => ({role: 'p', segments: [{text}], ...extra});
const block = (id: number, ...lines: Line[]): Block => ({id, lines});

describe('plan and visibility', () => {
  it('types at 12 ms per character and rows at 60 ms', () => {
    const plan = planBlock([typed('abcd'), {role: 'p', mode: 'row', segments: [{text: 'x'}, {text: 'y'}]}]);
    assert.equal(plan.scale, 1);
    assert.deepEqual(plan.starts, [0, 48]);
    assert.equal(plan.total, 108);
  });

  it('shows characters progressively, rows unit by unit, and nothing before a line starts', () => {
    const lines = [typed('abcd'), {role: 'p', mode: 'row', segments: [{text: 'cmd'}, {text: 'desc'}]} as Line];
    const plan = planBlock(lines);
    assert.deepEqual(visibleChars(lines[0], plan, 0, 24), [2]);
    assert.deepEqual(visibleChars(lines[1], plan, 1, 24), [0, 0]);
    assert.deepEqual(visibleChars(lines[1], plan, 1, 48), [3, 0]); // command name first
    assert.deepEqual(visibleChars(lines[1], plan, 1, 80), [3, 4]); // then the description
    assert.equal(activeLine(plan, 24), 0);
    assert.equal(activeLine(plan, 60), 1);
  });

  it('speeds long output up so it never exceeds the 1.5 s cap', () => {
    const long = planBlock([typed('x'.repeat(2000)), typed('y'.repeat(500), {pause: 250})]);
    assert.ok(long.total <= TIMING.capMs + 1e-6, `total ${long.total}`);
    assert.ok(long.scale < 1);
    assert.equal(Math.round(long.total), TIMING.capMs);
    const short = planBlock([typed('hello')]);
    assert.equal(short.scale, 1);
  });
});

describe('engine', () => {
  let ctx: ReturnType<typeof setup>;
  beforeEach(() => {
    ctx = setup();
  });
  afterEach(() => {
    ctx.clock.stop();
    mock.timers.reset();
  });

  it('writes over time, fires a cue as its line starts, and finishes once', () => {
    const {engine, log, tick} = ctx;
    engine.run(block(1, typed('hello world', {cue: 'portrait'}), typed('more')));
    assert.deepEqual(log, ['busy', 'cue:portrait']);
    tick(64);
    assert.ok(engine.progress(1) > 0 && engine.progress(1) < Infinity);
    tick(500);
    assert.equal(engine.progress(1), Infinity);
    assert.deepEqual(log, ['busy', 'cue:portrait', 'finish:1', 'idle']);
    assert.equal(ctx.clock.isRunning, false); // loop stops when idle
  });

  it('skip finishes the output at once, fires remaining cues in order, announces once', () => {
    const {engine, log, tick} = ctx;
    engine.run(block(1, typed('a'.repeat(50)), typed('b', {cue: 'badges'})));
    tick(100);
    engine.skip();
    assert.equal(engine.progress(1), Infinity);
    assert.deepEqual(log, ['busy', 'cue:badges', 'finish:1', 'idle']);
    tick(2000);
    assert.equal(log.filter((entry) => entry === 'finish:1').length, 1);
    engine.skip(); // nothing left: no second announcement
    assert.equal(log.filter((entry) => entry.startsWith('finish')).length, 1);
  });

  it('a new command completes the previous output first, so text never mixes', () => {
    const {engine, log, tick} = ctx;
    engine.run(block(1, typed('first '.repeat(10))));
    tick(80);
    engine.run(block(2, typed('second')));
    assert.equal(engine.progress(1), Infinity);
    assert.ok(engine.progress(2) < Infinity);
    assert.deepEqual(log.slice(0, 4), ['busy', 'finish:1', 'idle', 'busy']);
    tick(500);
    assert.deepEqual(log.slice(-2), ['finish:2', 'idle']);
  });

  it('clear cancels everything: no finish, no cues, no pending frame', () => {
    const {engine, log, clock, tick} = ctx;
    engine.run(block(1, typed('abc'.repeat(30)), typed('later', {cue: 'padlock'})));
    tick(50);
    engine.clear();
    assert.deepEqual(log, ['busy', 'idle']);
    assert.equal(clock.isRunning, false);
    tick(3000);
    assert.deepEqual(log, ['busy', 'idle']);
    assert.equal(engine.isBusy, false);
  });

  it('does not advance while the tab is hidden, and does not jump when it returns', () => {
    const {engine, clock, tick} = ctx;
    engine.run(block(1, typed('x'.repeat(100)))); // 1.2 s
    tick(160);
    const before = engine.progress(1);
    clock.setHidden(true);
    tick(10_000);
    assert.equal(engine.progress(1), before);
    clock.setHidden(false);
    tick(32);
    assert.ok(engine.progress(1) < before + 100, 'no catch-up for the hidden time');
    assert.ok(engine.progress(1) < Infinity);
  });
});

describe('reduced motion', () => {
  afterEach(() => mock.timers.reset());

  it('shows everything at once: finished, announced, no frame loop', () => {
    const {engine, clock, log} = setup(true);
    engine.run(block(1, typed('hello', {cue: 'terminal'}), typed('there')));
    assert.equal(engine.progress(1), Infinity);
    assert.deepEqual(log, ['busy', 'cue:terminal', 'finish:1', 'idle']);
    assert.equal(clock.isRunning, false);
  });
});

describe('typers', () => {
  let ctx: ReturnType<typeof setup>;
  beforeEach(() => {
    ctx = setup();
  });
  afterEach(() => {
    ctx.clock.stop();
    mock.timers.reset();
  });

  it('a chip types at 35 ms per character, pauses 200 ms, then runs', () => {
    const {clock, tick} = ctx;
    const values: string[] = [];
    let ran = 0;
    typeChip(clock, 'help', (value) => values.push(value), () => ran++);
    tick(100);
    assert.equal(values.at(-1), 'he'); // 100 ms / 35 ms = 2 characters
    tick(60); // 4 characters = 140 ms, then the pause
    assert.equal(values.at(-1), 'help');
    assert.equal(ran, 0);
    tick(300);
    assert.equal(ran, 1);
  });

  it('finish jumps to the end and runs once; cancel never runs', () => {
    const {clock, tick} = ctx;
    let ran = 0;
    const first = typeChip(clock, 'skills', () => {}, () => ran++);
    tick(50);
    first.finish();
    first.finish();
    tick(1000);
    assert.equal(ran, 1);
    const second = typeChip(clock, 'certs', () => {}, () => ran++);
    second.cancel();
    tick(1000);
    assert.equal(ran, 1);
  });

  it('suggestions type in, hold 6 s, delete, then type a different one', () => {
    const {clock, tick} = ctx;
    const picks = ['help', 'skills'];
    let n = 0;
    const seen: string[] = [];
    const typer = typeSuggestions(clock, () => picks[n++ % 2], (shown) => seen.push(shown));
    tick(400);
    assert.equal(seen.at(-1), 'help');
    const typedLength = seen.length;
    tick(5500);
    assert.equal(seen.length, typedLength, 'holding: text does not change');
    assert.equal(seen.at(-1), 'help');
    tick(1000);
    assert.ok(seen.includes('h'), 'deleting');
    tick(1500);
    assert.equal(seen.at(-1), 'skills');
    typer.stop();
    assert.equal(clock.isRunning, false);
  });
});
