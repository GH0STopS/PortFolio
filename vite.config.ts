import {defineConfig, type Plugin} from 'vite';
import react from '@vitejs/plugin-react';
import {about, certs, earlierProjects, education, job, otherSkills, profile, projects, skills} from './src/content.ts';

const esc = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// Plain-HTML copy of all resume content, built from src/content.ts so it cannot drift from the terminal.
// It sits in <noscript>, which search engines and screen readers read without running the app.
function resumeHtml(): string {
  const list = (items: string[]) => `<ul>${items.map((item) => `<li>${esc(item)}</li>`).join('')}</ul>`;
  return [
    `<h1>${esc(profile.name)}</h1>`,
    `<p>${esc(profile.role)}. ${esc(profile.focus)}. Interested in ${esc(profile.interests)}.</p>`,
    `<p>${esc(profile.intro)}</p>`,
    ...about.map((paragraph) => `<p>${esc(paragraph)}</p>`),
    `<h2>Experience</h2>`,
    `<p>${esc(job.title)}, ${esc(job.company)}, ${esc(job.place)}. ${esc(job.dates)}.</p>`,
    ...projects.flatMap((project) => [
      `<h3>${esc(project.name)}${project.status ? ` (${esc(project.status.toLowerCase())})` : ''}</h3>`,
      `<p>Stack: ${esc(project.stack)}</p>`,
      list(project.points),
    ]),
    `<h2>Earlier projects</h2>`,
    list(earlierProjects.map((project) => `${project.name}, ${project.dates}. ${project.text}`)),
    `<h2>Skills</h2>`,
    list([...skills.map((skill) => `${skill.group}: ${skill.items}`), otherSkills]),
    `<h2>Certifications</h2>`,
    list(certs.map((cert) => `${cert.name}, ${cert.issuer}`)),
    `<h2>Education</h2>`,
    `<p>${esc(education.degree)}, ${esc(education.school)}, ${esc(education.year)}.</p>`,
    `<h2>Contact</h2>`,
    `<p>Email: <a href="mailto:${esc(profile.email)}">${esc(profile.email)}</a>. <a href="${esc(profile.github)}">GitHub</a>. <a href="${esc(profile.linkedin)}">LinkedIn</a>.</p>`,
  ].join('\n');
}

const resumePlugin = (): Plugin => ({
  name: 'resume-noscript',
  transformIndexHtml: (html) => html.replace(/<noscript>[\s\S]*?<\/noscript>/, `<noscript>\n${resumeHtml()}\n</noscript>`),
});

export default defineConfig({plugins: [react(), resumePlugin()]});
