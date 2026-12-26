import {useRef, useState, type ReactNode} from 'react';
import {Button} from '@astryxdesign/core/Button';
import {HStack} from '@astryxdesign/core/HStack';
import {Text} from '@astryxdesign/core/Text';
import {Token} from '@astryxdesign/core/Token';
import {TextInput} from '@astryxdesign/core/TextInput';
import {VStack} from '@astryxdesign/core/VStack';
import {commands} from './content';
import {MAX_INPUT} from './useTerminal';

interface Props {
  /** The full grey suggestion: what Tab and "Use suggestion" accept. */
  suggestion: string;
  /** The part of it typed so far, shown as the placeholder. */
  ghost: string;
  /** A chip being typed into the input: shown in place of the value. */
  chipText: string | null;
  onRun: (command: string) => void;
  /** A chip was tapped: the command types itself into the input, then runs. */
  onChip: (command: string) => void;
  onComplete: (value: string, suggestion: string) => string | null;
  onRecall: (direction: -1 | 1, draft: string) => string;
  /** The avatar, seated on the top edge of the input at its left end. */
  avatar?: ReactNode;
  /** Any key pressed in the input (modifier keys alone are ignored). */
  onKeyActivity?: () => void;
  onHasText?: (hasText: boolean) => void;
  /** Narrow screen: the chips scroll sideways in one row instead of wrapping. */
  isCompact?: boolean;
  /** The flag was found: a "root" badge sits beside the prompt for the session. */
  isRoot?: boolean;
}

export function CommandBox({suggestion, ghost, chipText, onRun, onChip, onComplete, onRecall, avatar, onKeyActivity, onHasText, isCompact, isRoot}: Props) {
  const [value, setValue] = useState('');
  const draft = useRef('');

  const update = (next: string) => {
    draft.current = next;
    setValue(next);
    onHasText?.(next.length > 0);
  };

  const chips = (
    <HStack
      gap={2}
      wrap={isCompact ? 'nowrap' : 'wrap'}
      isScrollable={isCompact}
      align="center"
      aria-label="Commands"
      role="group"
      style={{minWidth: 0, flex: 1}}
    >
      {commands.map((name) => (
        <HStack key={name} style={{flexShrink: 0}}>
          <Button size="md" variant="ghost" label={name} onClick={() => onChip(name)} />
        </HStack>
      ))}
      <HStack style={{flexShrink: 0}}>
        <Button size="md" variant="secondary" label="Use suggestion" onClick={() => update(suggestion)} />
      </HStack>
    </HStack>
  );

  return (
    <VStack gap={0}>
      {/* The avatar sits on the top edge of the input; the chips share its row. */}
      <HStack gap={3} align="end" paddingBlockEnd={1}>
        {avatar}
        {chips}
      </HStack>
      <VStack gap={0}>
        <HStack gap={2} align="center">
          {isRoot && (
            <HStack style={{flexShrink: 0}}>
              <Token label="root" size="sm" color="red" />
            </HStack>
          )}
          <Text type="code" color="accent">
          ❯
        </Text>
        <TextInput
          label="Command"
          isLabelHidden
          placeholder={ghost}
          value={chipText ?? value}
          hasAutoFocus={typeof window !== 'undefined' && window.matchMedia('(pointer: fine)').matches}
          onChange={(next) => update(next.slice(0, MAX_INPUT))}
          onEnter={() => {
            onRun(value);
            update('');
          }}
          onKeyDown={(event) => {
            if (!['Shift', 'Control', 'Alt', 'Meta', 'CapsLock'].includes(event.key)) onKeyActivity?.();
            if (event.key === 'Tab' && !event.shiftKey) {
              const next = onComplete(value, suggestion);
              if (next !== null) {
                event.preventDefault();
                update(next);
              }
            } else if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
              event.preventDefault();
              const recalled = onRecall(event.key === 'ArrowUp' ? -1 : 1, draft.current);
              setValue(recalled); // the draft stays as typed, so arrow-down can return to it
              onHasText?.(recalled.length > 0);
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
      </VStack>
    </VStack>
  );
}
