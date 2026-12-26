import {useCallback, useState, type ReactNode} from 'react';
import {Button} from '@astryxdesign/core/Button';
import {Divider} from '@astryxdesign/core/Divider';
import {Grid} from '@astryxdesign/core/Grid';
import {Heading} from '@astryxdesign/core/Heading';
import {HStack} from '@astryxdesign/core/HStack';
import {Layout, LayoutContent, LayoutFooter, LayoutHeader} from '@astryxdesign/core/Layout';
import {Link} from '@astryxdesign/core/Link';
import {List, ListItem} from '@astryxdesign/core/List';
import {Text} from '@astryxdesign/core/Text';
import {VStack} from '@astryxdesign/core/VStack';
import {
  about,
  badges,
  certs,
  earlierProjects,
  otherSkills,
  commands,
  education,
  job,
  profile,
  projects,
  skills,
  helpText,
} from './content';
import {BootLog, shouldBoot} from './BootLog';
import {Branches, Padlock, Terminal} from '@lucasmarkes/hairline/react';
import {Portrait} from './Portrait';
import {TerminalPanel} from './TerminalPanel';
import {useTerminal} from './useTerminal';

function Prompt({command}: {command: string}) {
  return (
    <Heading level={2} id={command}>
      <Text type="inherit" color="accent">
        ${' '}
      </Text>
      {command}
    </Heading>
  );
}

function Block({command, children}: {command: string; children: ReactNode}) {
  return (
    <VStack gap={4} as="section">
      <Prompt command={command} />
      {children}
    </VStack>
  );
}


export function App() {
  const [booting, setBooting] = useState(shouldBoot);
  const finishBoot = useCallback(() => setBooting(false), []);
  const terminal = useTerminal();

  if (booting) return <BootLog onDone={finishBoot} />;

  return (
    <Layout
      height="auto"
      contentWidth={960}
      padding={4}
      header={
        <LayoutHeader>
          <VStack gap={2} as="nav">
            <Text type="code" color="secondary">
              sarath@portfolio:~$ ls
            </Text>
            <HStack gap={4} wrap="wrap">
              {commands.map((command) => (
                <Link
                  key={command}
                  href={`#${command}`}
                  type="code"
                  onClick={(event) => {
                    event.preventDefault();
                    terminal.run(command);
                  }}
                >
                  {command}
                </Link>
              ))}
            </HStack>
            <TerminalPanel
              lines={terminal.lines}
              onRun={terminal.run}
              onComplete={terminal.complete}
              onRecall={terminal.recall}
            />
          </VStack>
        </LayoutHeader>
      }
      content={
        <LayoutContent>
          <VStack gap={10} paddingBlock={8}>
            <Grid columns={{minWidth: 340, max: 2}} gap={8} align="center">
              <VStack gap={4} as="section">
                <Text type="code" color="secondary">
                  <Text type="inherit" color="accent">
                    ${' '}
                  </Text>
                  whoami
                </Text>
                <Heading level={1} type="display-2" id="whoami">
                  {profile.name}
                </Heading>
                <Text type="large" color="secondary">
                  {profile.role}. {profile.focus}.
                </Text>
                <Text>{profile.intro}</Text>
                <HStack gap={3} wrap="wrap">
                  <Button variant="primary" label="See experience" href="#experience" />
                  <Button variant="secondary" label="Contact" href="#contact" />
                </HStack>
              </VStack>
              <VStack maxWidth={440}>
                <Portrait />
              </VStack>
            </Grid>

            <Divider />

            <Block command="about">
              <VStack gap={3}>
                {about.map((paragraph) => (
                  <Text key={paragraph} as="p">
                    {paragraph}
                  </Text>
                ))}
              </VStack>
              <List density="compact" header={<Text type="label">Education</Text>}>
                <ListItem
                  label={education.degree}
                  description={<Text type="supporting">{education.school}, {education.year}</Text>}
                />
              </List>
            </Block>

            <Divider />

            <Block command="experience">
              <Grid columns={{minWidth: 300, max: 2}} gap={6} align="center">
                <VStack gap={1}>
                  <Heading level={3}>{job.title}</Heading>
                  <Text color="secondary">
                    {job.company}, {job.place}. {job.dates}.
                  </Text>
                </VStack>
                <VStack maxWidth={300}>
                  <Terminal theme="dark" label="Line drawing of a terminal window with its history in rows. Move the pointer up and down to scroll back through it." />
                </VStack>
              </Grid>
              <VStack gap={8}>
                {projects.map((project) => (
                  <VStack gap={2} key={project.name}>
                    <Heading level={4}>
                      {project.name}
                      {project.status ? ` (${project.status.toLowerCase()})` : ''}
                    </Heading>
                    <Text type="supporting">Stack: {project.stack}</Text>
                    <List listStyle="disc" density="compact">
                      {project.points.map((point) => (
                        <ListItem key={point} label={<Text>{point}</Text>} />
                      ))}
                    </List>
                  </VStack>
                ))}
              </VStack>
            </Block>

            <Divider />

            <Block command="projects">
              <VStack maxWidth={320}>
                <Branches theme="dark" label="Line drawing of a commit graph: a branch forks off main and merges back. Hover a commit to lift it and its history." />
              </VStack>
              <List hasDividers>
                {projects.map((project) => (
                  <ListItem
                    key={project.name}
                    href="#experience"
                    label={project.name}
                    description={<Text type="supporting">{project.stack}</Text>}
                  />
                ))}
                {earlierProjects.map((project) => (
                  <ListItem
                    key={project.name}
                    label={project.name}
                    description={<Text type="supporting">{project.dates}. {project.text}</Text>}
                  />
                ))}
              </List>
            </Block>

            <Divider />

            <Block command="skills">
              <VStack gap={4}>
                {skills.map((skill) =>
                  skill.group === 'Security' ? (
                    <Grid key={skill.group} columns={{minWidth: 300, max: 2}} gap={6} align="center">
                      <VStack gap={1}>
                        <Heading level={3}>{skill.group}</Heading>
                        <Text color="secondary">{skill.items}</Text>
                      </VStack>
                      <VStack maxWidth={240}>
                        <Padlock theme="dark" label="Line drawing of a padlock. As the pointer comes near, the shackle lifts out and swings open." />
                      </VStack>
                    </Grid>
                  ) : (
                    <VStack gap={1} key={skill.group}>
                      <Heading level={3}>{skill.group}</Heading>
                      <Text color="secondary">{skill.items}</Text>
                    </VStack>
                  ),
                )}
                <VStack gap={1}>
                  <Heading level={3}>Also</Heading>
                  <Text color="secondary">{otherSkills}</Text>
                </VStack>
              </VStack>
            </Block>

            <Divider />

            <Block command="certs">
              <List hasDividers>
                {certs.map((cert) => (
                  <ListItem
                    key={cert.name}
                    label={cert.name}
                    description={<Text type="supporting">{cert.issuer}</Text>}
                  />
                ))}
              </List>
              <Grid columns={{minWidth: 112}} gap={4}>
                {badges.map((badge) => (
                  <VStack key={badge.src} gap={1} hAlign="center">
                    <img
                      src={badge.src}
                      alt={badge.alt}
                      width="96"
                      height="96"
                      style={{filter: 'grayscale(1)'}}
                    />
                    <Text type="supporting" justify="center">
                      {badge.label}
                    </Text>
                  </VStack>
                ))}
              </Grid>
            </Block>

            <Divider />

            <Block command="contact">
              <VStack gap={2}>
                <Text>
                  Email: <Link href={`mailto:${profile.email}`}>{profile.email}</Link>
                </Text>
                <Text>
                  GitHub:{' '}
                  <Link href={profile.github} isExternalLink>
                    github.com/GH0STopS
                  </Link>
                </Text>
                <Text>
                  LinkedIn:{' '}
                  <Link href={profile.linkedin} isExternalLink>
                    linkedin.com/in/sarath-anandan
                  </Link>
                </Text>
              </VStack>
            </Block>

            <Divider />

            <Block command="help">
              <List>
                {commands.map((command) => (
                  <ListItem
                    key={command}
                    href={`#${command}`}
                    label={<Text type="code">{command}</Text>}
                    description={<Text type="supporting">{helpText[command]}</Text>}
                  />
                ))}
              </List>
            </Block>
          </VStack>
        </LayoutContent>
      }
      footer={
        <LayoutFooter>
          <Text type="supporting">
            {profile.name}. Interested in {profile.interests}.
          </Text>
        </LayoutFooter>
      }
    />
  );
}
