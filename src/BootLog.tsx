import {useEffect, useState} from 'react';
import {Layout, LayoutContent} from '@astryxdesign/core/Layout';
import {Text} from '@astryxdesign/core/Text';
import {VStack} from '@astryxdesign/core/VStack';

const BOOT_LINES = [
  'portfolio boot',
  'checking display ............ ok',
  'loading profile ............. ok',
  'mounting whoami, about ...... ok',
  'mounting experience ......... ok',
  'mounting projects, skills ... ok',
  'mounting certs, contact ..... ok',
  'starting shell .............. ok',
  'ready',
];
const STEP_MS = 200;
const HOLD_MS = 300; // 9 lines * 200 + 300 = 2.1 s, under the 2.5 s budget

const STORAGE_KEY = 'portfolio-booted';

export function shouldBoot(): boolean {
  try {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
    return sessionStorage.getItem(STORAGE_KEY) !== '1';
  } catch {
    return false;
  }
}

function markBooted() {
  try {
    sessionStorage.setItem(STORAGE_KEY, '1');
  } catch {
    /* storage unavailable: boot again next load */
  }
}

export function BootLog({onDone}: {onDone: () => void}) {
  const [shown, setShown] = useState(1);

  useEffect(() => {
    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      markBooted();
      onDone();
    };
    const timer = window.setInterval(() => {
      setShown((count) => {
        if (count >= BOOT_LINES.length) {
          window.clearInterval(timer);
          window.setTimeout(finish, HOLD_MS);
          return count;
        }
        return count + 1;
      });
    }, STEP_MS);
    window.addEventListener('keydown', finish);
    window.addEventListener('pointerdown', finish);
    return () => {
      finished = true;
      window.clearInterval(timer);
      window.removeEventListener('keydown', finish);
      window.removeEventListener('pointerdown', finish);
    };
  }, [onDone]);

  return (
    <Layout
      height="auto"
      contentWidth={960}
      padding={4}
      content={
        <LayoutContent>
          <VStack gap={1} paddingBlock={8}>
            {BOOT_LINES.slice(0, shown).map((line) => (
              <Text key={line} type="code" color={line === 'ready' ? 'accent' : 'secondary'}>
                {line}
              </Text>
            ))}
            <Text type="supporting">Press any key or tap to skip.</Text>
          </VStack>
        </LayoutContent>
      }
    />
  );
}
