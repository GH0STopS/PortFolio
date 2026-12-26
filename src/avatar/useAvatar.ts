import {useCallback, useEffect, useRef, useState} from 'react';
import {createAvatarStore, type AvatarState, type AvatarStore} from './reducer.ts';

export function useAvatar() {
  const store = useRef<AvatarStore | null>(null);
  const [state, setState] = useState<AvatarState>('idle');
  const [hasText, setText] = useState(false);
  const [clickCount, setClickCount] = useState(0);

  useEffect(() => {
    const created = createAvatarStore(setState);
    store.current = created;
    setState(created.state);
    // Pause the timer while the tab is hidden; catch up from the clock when it is shown again.
    const onVisibility = () => created.setPaused(document.hidden);
    document.addEventListener('visibilitychange', onVisibility);
    onVisibility();
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      created.dispose();
      store.current = null;
    };
  }, []);

  return {
    state,
    /** Hood up: waiting with text in the box, and still up if it falls asleep that way. */
    hood: state === 'hoodie' || (state === 'sleeping' && hasText),
    clickCount,
    key: useCallback(() => store.current?.dispatch({type: 'key'}), []),
    setHasText: useCallback((next: boolean) => {
      setText(next);
      store.current?.dispatch({type: 'text', hasText: next});
    }, []),
    /** Output started writing: the loading pose, until commandEnd. */
    commandStart: useCallback(() => store.current?.dispatch({type: 'commandStart'}), []),
    /** The last line finished: back to idle, and the 15 s sleep timer starts now. */
    commandEnd: useCallback(() => store.current?.dispatch({type: 'commandEnd'}), []),
    commandRun: useCallback(() => {
      store.current?.dispatch({type: 'commandStart'});
      store.current?.dispatch({type: 'commandEnd'});
    }, []),
    touch: useCallback(() => store.current?.dispatch({type: 'touch'}), []),
    click: useCallback(() => {
      setClickCount((count) => count + 1);
      store.current?.dispatch({type: 'click'});
    }, []),
  };
}
