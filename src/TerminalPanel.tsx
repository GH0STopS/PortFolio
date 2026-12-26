import {useRef, useState} from 'react';
import {HStack} from '@astryxdesign/core/HStack';
import {Text} from '@astryxdesign/core/Text';
import {TextInput} from '@astryxdesign/core/TextInput';
import {VStack} from '@astryxdesign/core/VStack';
import type {TerminalLine} from './useTerminal';

interface Props {
  lines: TerminalLine[];
  onRun: (command: string) => void;
  onComplete: (value: string) => string;
  onRecall: (direction: -1 | 1, draft: string) => string;
}

export function TerminalPanel({lines, onRun, onComplete, onRecall}: Props) {
  const [value, setValue] = useState('');
  const draft = useRef('');

  return (
    <VStack gap={2}>
      {lines.length > 0 && (
        <VStack gap={0} role="log" aria-label="Terminal output">
          {lines.map((line) => (
            <Text
              key={line.id}
              type="code"
              display="block"
              color={line.kind === 'error' ? 'accent' : line.kind === 'input' ? 'primary' : 'secondary'}
            >
              {line.kind === 'input' ? `$ ${line.text}` : line.text}
            </Text>
          ))}
        </VStack>
      )}
      <HStack gap={2} align="center">
        <Text type="code" color="accent">
          $
        </Text>
        <TextInput
          label="Command"
          isLabelHidden
          placeholder="type a command, or help"
          value={value}
          onChange={(next) => {
            draft.current = next;
            setValue(next);
          }}
          onEnter={() => {
            onRun(value);
            draft.current = '';
            setValue('');
          }}
          onKeyDown={(event) => {
            if (event.key === 'Tab') {
              event.preventDefault();
              const next = onComplete(value);
              draft.current = next;
              setValue(next);
            } else if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
              event.preventDefault();
              setValue(onRecall(event.key === 'ArrowUp' ? -1 : 1, draft.current));
            }
          }}
          autoComplete="off"
          autoCapitalize="off"
          hasAutoCorrect={false}
          hasSpellCheck={false}
          enterKeyHint="go"
          width="100%"
        />
      </HStack>
      <Text type="supporting">
        Click a command above, or type one. Tab completes, up and down arrows show history.
      </Text>
    </VStack>
  );
}
