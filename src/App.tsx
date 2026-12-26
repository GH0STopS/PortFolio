import {useCallback, useEffect, useRef, useState} from 'react';
import {VisuallyHidden} from '@astryxdesign/core/VisuallyHidden';
import {Layout, LayoutContent, LayoutFooter, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {Text} from '@astryxdesign/core/Text';
import {VStack} from '@astryxdesign/core/VStack';
import {useAnnounce, useMediaQuery} from '@astryxdesign/core/hooks';
import {Avatar} from './avatar/Avatar';
import {useAvatar} from './avatar/useAvatar';
import {Intro, shouldRunIntro} from './Intro';
import {CommandBox} from './CommandBox';
import {DotRain} from './DotRain';
import {profile} from './content';
import {RightPane} from './RightPane';
import {BlockView, FollowContext} from './typewriter/BlockView';
import {plainText} from './typewriter/blocks';
import {useTypewriter} from './typewriter/useTypewriter';
import {useSuggestion, useTerminal} from './useTerminal';
import {prefersReducedMotion} from './typewriter/useTypewriter';

export function App() {
  const isWide = useMediaQuery('(min-width: 800px)');
  const tw = useTypewriter();
  const avatar = useAvatar();
  // The flag was found: root for the rest of the session (a local flag only), dot rain for 3 s.
  const [isRoot, setIsRoot] = useState(() => {
    try {
      return window.sessionStorage.getItem('root') === '1';
    } catch {
      return false;
    }
  });
  const [rain, setRain] = useState(false);
  const onFlag = useCallback(() => {
    setIsRoot(true);
    if (!prefersReducedMotion()) setRain(true);
    try {
      window.sessionStorage.setItem('root', '1');
    } catch {
      /* storage can be blocked: root then lasts until reload */
    }
  }, []);
  const terminal = useTerminal(tw, {onClear: avatar.commandRun, onFlag});
  const suggestion = useSuggestion(tw);
  const announce = useAnnounce();
  const lastEntry = useRef<HTMLElement>(null);
  const follow = useRef(true); // false once the visitor has scrolled up
  const reducedMotion = useMediaQuery('(prefers-reduced-motion: reduce)');
  const avatarCanvas = useRef<HTMLCanvasElement>(null);
  const paneRef = useRef<HTMLElement>(null);
  // Intro: 'running' (overlay up, avatar hidden) -> 'laptop' (sprite opens the laptop) -> 'done'.
  const [intro, setIntro] = useState<'running' | 'laptop' | 'done'>(() => (shouldRunIntro() ? 'running' : 'done'));
  const [overlay, setOverlay] = useState(intro === 'running');
  const {touch, commandStart, commandEnd} = avatar;
  const {start: startTerminal, skip: skipOutput} = terminal;

  // While output is writing the avatar is loading; when the last line finishes it goes back to
  // idle and the sleep timer starts. Each finished block is announced once, whole.
  useEffect(() => {
    tw.engine.handlers.onBusy = (busy) => (busy ? commandStart() : commandEnd());
    tw.engine.handlers.onFinish = (block) => announce(plainText(block));
  }, [tw, commandStart, commandEnd, announce]);

  const run = useCallback(
    (command: string) => {
      follow.current = true;
      terminal.run(command);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [terminal.run],
  );
  const runChip = useCallback(
    (command: string) => {
      follow.current = true;
      terminal.runChip(command);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [terminal.runChip],
  );
  const endIntro = useCallback(() => {
    setIntro('done');
    touch();
  }, [touch]);

  // The first screen writes itself once the intro is over (or at once when there is no intro).
  useEffect(() => {
    if (intro === 'done') startTerminal();
  }, [intro, startTerminal]);

  // Any key, click or tap finishes what is being written. Listeners run in the capture phase, so
  // the skipping key still reaches the input and a tapped chip still starts its own command.
  useEffect(() => {
    window.addEventListener('keydown', skipOutput, true);
    window.addEventListener('click', skipOutput, true);
    return () => {
      window.removeEventListener('keydown', skipOutput, true);
      window.removeEventListener('click', skipOutput, true);
    };
  }, [skipOutput]);

  // Scrolling up (wheel or touch) stops the output from following new lines.
  useEffect(() => {
    const onWheel = (event: WheelEvent) => {
      if (event.deltaY < 0) follow.current = false;
    };
    const onTouch = () => {
      follow.current = false;
    };
    window.addEventListener('wheel', onWheel, {passive: true});
    window.addEventListener('touchmove', onTouch, {passive: true});
    return () => {
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('touchmove', onTouch);
    };
  }, []);

  // The overlay can be skipped by key or tap; so can the short laptop sprite that follows it.
  useEffect(() => {
    if (intro !== 'laptop') return;
    window.addEventListener('keydown', endIntro);
    window.addEventListener('pointerdown', endIntro);
    return () => {
      window.removeEventListener('keydown', endIntro);
      window.removeEventListener('pointerdown', endIntro);
    };
  }, [intro, endIntro]);

  // Bring the newest command to the top of the output pane; the block then follows its own lines.
  useEffect(() => {
    lastEntry.current?.scrollIntoView({block: 'start'});
  }, [terminal.entries]);

  const heroShown = terminal.entries.some((entry) => entry.input === null);

  const visual = (
    <VStack hAlign="center" vAlign="center" height={isWide ? '100%' : '22dvh'} isScrollable ref={paneRef}>
      <RightPane visual={terminal.visual} isWide={isWide} />
    </VStack>
  );

  return (
    <VStack height="100dvh">
      {rain && <DotRain clock={tw.clock} onDone={() => setRain(false)} />}
      {overlay && (
        <Intro
          getTargetRect={() => avatarCanvas.current?.getBoundingClientRect() ?? null}
          getPaneRect={() => paneRef.current?.getBoundingClientRect() ?? null}
          onHandoff={() => setIntro('laptop')}
          onDone={(skipped) => {
            setOverlay(false);
            if (skipped) endIntro();
          }}
        />
      )}
      <Layout
        height="fill"
        padding={4}
        header={isWide ? undefined : <LayoutHeader>{visual}</LayoutHeader>}
        end={
          isWide ? (
            <LayoutPanel width="42%" hasDivider label="Visual">
              {visual}
            </LayoutPanel>
          ) : undefined
        }
        content={
          <Layout
            height="fill"
            padding={4}
            content={
              <LayoutContent label="Command output">
                <FollowContext.Provider value={follow}>
                  <VStack gap={6} paddingBlock={3}>
                    {!heroShown && (
                      <VisuallyHidden as="h1">{profile.name}</VisuallyHidden>
                    )}
                    {terminal.entries.map((entry, index) => {
                      const isLast = index === terminal.entries.length - 1;
                      return (
                        <VStack gap={2} key={entry.id} ref={isLast ? lastEntry : undefined}>
                          {entry.input !== null && (
                            <Text type="code">
                              <Text type="inherit" color="accent">
                                ❯{' '}
                              </Text>
                              {entry.input}
                            </Text>
                          )}
                          <BlockView
                            engine={tw.engine}
                            block={entry.block}
                            hasIdleCursor={isLast}
                            isWide={isWide}
                            onRun={run}
                          />
                        </VStack>
                      );
                    })}
                  </VStack>
                </FollowContext.Provider>
              </LayoutContent>
            }
          />
        }
        footer={
          <LayoutFooter hasDivider>
            <CommandBox
              suggestion={suggestion.target}
              ghost={suggestion.shown}
              chipText={terminal.chipText}
              isCompact={!isWide}
              isRoot={isRoot}
              onRun={run}
              onChip={runChip}
              onComplete={terminal.complete}
              onRecall={terminal.recall}
              onKeyActivity={avatar.key}
              onHasText={avatar.setHasText}
              avatar={
                <Avatar
                  // Root keeps the hood up whenever the avatar would otherwise be idle.
                  state={isRoot && avatar.state === 'idle' ? 'hoodie' : avatar.state}
                  hood={avatar.hood || isRoot}
                  clickCount={avatar.clickCount}
                  phase={intro === 'running' ? 'hidden' : intro === 'laptop' ? 'intro' : 'live'}
                  size={isWide ? 96 : 72}
                  reducedMotion={reducedMotion}
                  canvasRef={avatarCanvas}
                  onClick={avatar.click}
                  onIntroEnd={endIntro}
                />
              }
            />
          </LayoutFooter>
        }
      />
    </VStack>
  );
}
