// What each command prints, as structured lines. The writing engine turns these into motion;
// the renderer turns them into elements. All text comes from content.ts.

import {
  about,
  certs,
  commands,
  earlierProjects,
  education,
  helpText,
  job,
  otherSkills,
  profile,
  projectSlugs,
  projects,
  skills,
  type CommandName,
} from './content.ts';
import {TIMING} from './typewriter/config.ts';
import type {Line, Segment} from './typewriter/blocks.ts';

const seg = (text: string, extra: Partial<Segment> = {}): Segment => ({text, ...extra});
const projectTitle = (p: {name: string; status?: string}) => (p.status ? `${p.name} (${p.status.toLowerCase()})` : p.name);

/** First screen, after the intro: a hero, not a paragraph. The summary lives in `whoami`. */
export function welcomeLines(): Line[] {
  return [
    {role: 'h1', hero: 'name', segments: [seg(profile.name)]},
    {role: 'p', hero: 'role', space: 2, segments: [seg(profile.role)]},
    {role: 'p', hero: 'exp', space: 2, segments: [seg('1.5+ years @ TCS')]},
    {role: 'p', tone: 'supporting', space: 3, segments: [seg('GenAI | DevOps | Backend', {tone: 'secondary'})]},
    {
      role: 'p',
      tone: 'supporting',
      space: 1,
      segments: [seg("Type '"), seg('help', {code: true}), seg("' to begin.")],
    },
  ];
}

const loading = (what: string): Line => ({
  role: 'p',
  tone: 'secondary',
  segments: [seg(`loading ${what}...`)],
  pause: TIMING.loadingMs,
});

const bullets = (points: string[]): Line[] =>
  points.map((point) => ({role: 'bullet', segments: [seg(point)]}));

export function helpLines(): Line[] {
  const names = ['help', 'whoami', 'experience', 'projects', 'projects <name>', 'skills', 'certs', 'contact', 'clear'];
  const rows: Line[] = names.map((name) => ({
    role: 'p',
    mode: 'row',
    plain: `${name}: ${helpText[name]}`,
    segments: [
      seg(name, {run: name === 'projects <name>' ? `projects ${projectSlugs[0]}` : name, width: '17ch'}),
      seg(helpText[name], {tone: 'secondary'}),
    ],
  }));
  return [...rows, {role: 'p', tone: 'supporting', space: 2, segments: [seg('some files are hidden', {tone: 'secondary'})]}];
}

function whoami(): Line[] {
  return [
    {role: 'h2', segments: [seg(profile.name)], cue: 'portrait'},
    {
      role: 'p',
      tone: 'secondary',
      segments: [seg(`${profile.role}. ${profile.focus}. Interested in ${profile.interests}.`)],
    },
    {role: 'p', space: 2, segments: [seg(profile.intro)]},
    ...about.map((paragraph): Line => ({role: 'p', space: 2, segments: [seg(paragraph)]})),
    {
      role: 'p',
      tone: 'secondary',
      space: 2,
      segments: [seg(`Education: ${education.degree}, ${education.school}, ${education.year}.`)],
    },
  ];
}

function experience(): Line[] {
  return [
    {role: 'h2', segments: [seg(job.title)], cue: 'terminal'},
    {role: 'p', tone: 'secondary', segments: [seg(`${job.company}, ${job.place}. ${job.dates}.`)]},
    ...projects.flatMap((project): Line[] => [
      {role: 'h3', space: 4, segments: [seg(projectTitle(project))]},
      {role: 'p', tone: 'supporting', segments: [seg(`Stack: ${project.stack}`)]},
      ...bullets(project.points),
    ]),
  ];
}

function projectList(): Line[] {
  return [
    {...loading('projects'), cue: 'branches'},
    ...projects.flatMap((project): Line[] => [
      {role: 'h3', space: 3, segments: [seg(projectTitle(project))]},
      {role: 'p', tone: 'supporting', segments: [seg(project.stack)]},
    ]),
    ...earlierProjects.flatMap((project): Line[] => [
      {role: 'h3', space: 3, segments: [seg(project.name)]},
      {role: 'p', tone: 'supporting', segments: [seg(project.dates)]},
      {role: 'p', segments: [seg(project.text)]},
    ]),
  ];
}

function projectDetail(slug: string): Line[] {
  const main = projects.find((project) => project.slug === slug);
  if (main) {
    return [
      {...loading(main.slug), cue: 'branches'},
      {role: 'h2', space: 2, segments: [seg(projectTitle(main))]},
      {role: 'p', tone: 'supporting', segments: [seg(`Stack: ${main.stack}`)]},
      ...bullets(main.points).map((line, i) => ({...line, space: i === 0 ? (2 as const) : undefined})),
    ];
  }
  const earlier = earlierProjects.find((project) => project.slug === slug);
  if (!earlier) return [];
  return [
    {...loading(earlier.slug), cue: 'branches'},
    {role: 'h2', space: 2, segments: [seg(earlier.name)]},
    {role: 'p', tone: 'secondary', segments: [seg(earlier.dates)]},
    {role: 'p', space: 2, segments: [seg(earlier.text)]},
  ];
}

// The skills as a directory tree, one branch per line.
function skillTree(): Line[] {
  const groups = [...skills.map((s) => ({name: s.group, items: s.items})), {name: 'Also', items: otherSkills}];
  const lines: Line[] = [
    {role: 'tree', mode: 'row', prefix: '', tone: 'accent', segments: [seg('skills/')], cue: 'padlock'},
  ];
  groups.forEach((group, i) => {
    const last = i === groups.length - 1;
    lines.push({role: 'tree', mode: 'row', prefix: last ? '└── ' : '├── ', segments: [seg(group.name)]});
    lines.push({
      role: 'tree',
      mode: 'row',
      tone: 'secondary',
      prefix: `${last ? '    ' : '│   '}└── `,
      segments: [seg(group.items)],
    });
  });
  return lines;
}

function certList(): Line[] {
  return certs.map((cert, i): Line => {
    const candidate = /candidate/i.test(cert.name);
    return {
      role: 'p',
      mode: 'row',
      cue: i === 0 ? 'badges' : undefined,
      plain: `${cert.name}, ${cert.issuer}: ${candidate ? 'candidate' : 'ok'}`,
      segments: [
        seg(cert.name),
        seg(` · ${cert.issuer}`, {tone: 'secondary'}),
        // ISC2 is a candidacy, not a passed exam, so it is not marked [ok].
        seg(candidate ? ' [candidate]' : ' [ok]', {tone: 'accent'}),
      ],
    };
  });
}

function contact(): Line[] {
  return [
    {
      role: 'p',
      cue: 'illustration',
      segments: [seg('Email: '), seg(profile.email, {href: `mailto:${profile.email}`})],
    },
    {role: 'p', segments: [seg('GitHub: '), seg('github.com/GH0STopS', {href: profile.github, external: true})]},
    {
      role: 'p',
      segments: [seg('LinkedIn: '), seg('linkedin.com/in/sarath-anandan', {href: profile.linkedin, external: true})],
    },
  ];
}

function distance(a: string, b: string): number {
  const row = Array.from({length: b.length + 1}, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    let diagonal = row[0];
    row[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const above = row[j];
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, diagonal + (a[i - 1] === b[j - 1] ? 0 : 1));
      diagonal = above;
    }
  }
  return row[b.length];
}

/** Closest known name within two edits (or a prefix), else undefined. */
export function didYouMean(input: string, names: readonly string[]): string | undefined {
  const word = input.toLowerCase();
  if (!word) return undefined;
  let best: string | undefined;
  let bestScore = Infinity;
  for (const name of names) {
    const score = name.startsWith(word) && word.length >= 2 ? 0 : distance(word, name);
    if (score < bestScore) {
      best = name;
      bestScore = score;
    }
  }
  return bestScore <= 2 ? best : undefined;
}

const error = (segments: Segment[]): Line => ({
  role: 'p',
  tone: 'accent',
  charMs: TIMING.errorCharMs,
  segments,
});

export function notFoundLines(input: string): Line[] {
  const guess = didYouMean(input.split(/\s+/)[0], [...commands, 'clear']);
  return [
    error([
      seg(`command not found: ${input}. `),
      ...(guess ? [seg('Did you mean '), seg(guess, {code: true}), seg('? ')] : []),
      seg('Try '),
      seg('help', {code: true}),
      seg('.'),
    ]),
  ];
}

export function unknownProjectLines(arg: string): Line[] {
  const guess = didYouMean(arg, projectSlugs);
  return [
    error([
      seg(`project not found: ${arg}. `),
      ...(guess ? [seg('Did you mean '), seg(`projects ${guess}`, {code: true}), seg('? ')] : []),
      seg('Try '),
      ...projectSlugs.flatMap((slug, n) => [seg(n > 0 ? ', ' : ''), seg(`projects ${slug}`, {code: true})]),
      seg('.'),
    ]),
  ];
}

export function commandLines(command: CommandName, project?: string): Line[] {
  switch (command) {
    case 'help':
      return helpLines();
    case 'whoami':
      return whoami();
    case 'experience':
      return experience();
    case 'projects':
      return project ? projectDetail(project) : projectList();
    case 'skills':
      return skillTree();
    case 'certs':
      return certList();
    case 'contact':
      return contact();
  }
}
