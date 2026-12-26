import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {describe, it} from 'node:test';
import {CONSOLE_CLUE, DENIED, FLAG, HINT, SECRET_B64, ctfCommand, type CtfResult} from './ctf.ts';
import {commands, helpText, suggestionList} from './content.ts';
import {helpLines, welcomeLines} from './outputs.ts';
import {planBlock, plainText, type Line} from './typewriter/blocks.ts';
import {TIMING} from './typewriter/config.ts';

const text = (result: CtfResult | null) => (result ? plainText({id: 0, lines: result.lines}) : '');

describe('clue 1: the hint', () => {
  it('is in the styled console message', () => {
    assert.ok(CONSOLE_CLUE[0].startsWith('%c'));
    assert.ok(CONSOLE_CLUE[0].includes('Not everything is listed. Try ls -a'));
    assert.equal(HINT, 'Not everything is listed. Try ls -a');
  });
  it('is in an HTML comment in index.html', () => {
    const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
    assert.ok(html.includes(`<!-- ${HINT} -->`));
  });
});

describe('clue 2: ls -a', () => {
  it('ls hides .secret', () => {
    const listing = text(ctfCommand('ls'));
    assert.ok(listing.includes('about.txt'));
    assert.ok(!listing.includes('.secret'));
  });
  it('ls -a shows the normal files plus .secret', () => {
    for (const input of ['ls -a', 'LS  -A', 'ls -la']) {
      const listing = text(ctfCommand(input));
      assert.ok(listing.includes('.secret'), input);
      assert.ok(listing.includes('about.txt') && listing.includes('projects/'), input);
    }
  });
});

describe('clue 3: cat .secret', () => {
  it('prints the encoded flag and the nudge', () => {
    const printed = text(ctfCommand('cat .secret'));
    assert.ok(printed.includes('c3VkbyBoaXJlIHNhcmF0aA=='));
    assert.ok(printed.includes('You know how to read this.'));
  });
  it('the string decodes to the flag', () => {
    assert.equal(Buffer.from(SECRET_B64, 'base64').toString('utf8'), FLAG);
    assert.equal(FLAG, 'sudo hire sarath');
  });
  it('other files print nothing secret', () => {
    assert.ok(!text(ctfCommand('cat nope.txt')).includes(SECRET_B64));
    assert.ok(text(ctfCommand('cat nope.txt')).includes('No such file'));
  });
});

describe('the flag and wrong sudo', () => {
  it('sudo hire sarath grants access with the reward text', () => {
    for (const input of ['sudo hire sarath', 'SUDO   Hire  Sarath']) {
      const result = ctfCommand(input);
      assert.equal(result?.kind, 'flag', input);
      const printed = text(result);
      assert.ok(printed.includes('ACCESS GRANTED'));
      assert.ok(printed.includes('sarathanand619@gmail.com'));
      assert.ok(printed.includes('linkedin.com/in/sarath-anandan'));
    }
  });
  it('any other sudo command is denied', () => {
    for (const input of ['sudo rm -rf /', 'sudo', 'sudo hire', 'sudo hire sarath now', 'sudo hire someone']) {
      const result = ctfCommand(input);
      assert.equal(result?.kind, 'lines', input);
      assert.equal(text(result), DENIED, input);
    }
    assert.equal(DENIED, 'Permission denied. Nice try.');
  });
  it('is never evaluated: odd input is just text or ignored', () => {
    assert.equal(ctfCommand('whoami'), null);
    assert.equal(ctfCommand('lsa'), null);
    const odd = text(ctfCommand('cat <img src=x onerror=alert(1)>'));
    assert.ok(odd.includes('<img src=x onerror=alert(1)>')); // returned as plain text for a React text child
  });
});

describe('hidden from the visible lists', () => {
  const secret = ['ls', 'cat', 'sudo', '.secret'];
  it('commands, suggestions and help rows leave them out', () => {
    for (const word of secret) {
      assert.ok(!(commands as readonly string[]).includes(word), word);
      assert.ok(!suggestionList.some((s) => s.split(/\s+/).includes(word)), word);
      assert.ok(!Object.keys(helpText).includes(word), word);
    }
    const help = plainText({id: 0, lines: helpLines()});
    for (const word of secret) assert.ok(!new RegExp(`\\b${word.replace('.', '\\.')}\\b`).test(help), word);
  });
  it('help ends with one faint line: some files are hidden', () => {
    const lines = helpLines();
    const last = lines[lines.length - 1];
    assert.equal(last.segments.map((s) => s.text).join(''), 'some files are hidden');
    assert.equal(last.tone, 'supporting');
  });
});

describe('hero', () => {
  it('is five lines in order, with no summary paragraph', () => {
    const lines: Line[] = welcomeLines();
    assert.deepEqual(
      lines.map((l) => l.segments.map((s) => s.text).join('')),
      ['Sarath Anandan', 'Software Engineer', '1.5+ years @ TCS', 'GenAI | DevOps | Backend', "Type 'help' to begin."],
    );
    assert.deepEqual(lines.slice(0, 3).map((l) => l.hero), ['name', 'role', 'exp']);
    assert.equal(lines[0].role, 'h1');
    assert.ok(!plainText({id: 0, lines}).includes('agentic RAG'));
  });
  it('writes line by line within the cap', () => {
    const plan = planBlock(welcomeLines());
    assert.ok(plan.total <= TIMING.capMs);
    assert.ok(plan.starts.every((start, i) => i === 0 || start >= plan.ends[i - 1]));
  });
});
