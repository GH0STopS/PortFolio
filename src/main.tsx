import '@astryxdesign/core/reset.css';
import '@astryxdesign/core/astryx.css';
import '@fontsource/jetbrains-mono/400.css';
import '@fontsource/jetbrains-mono/500.css';
import '@fontsource/jetbrains-mono/800.css'; // the hero only
import '@fontsource/ibm-plex-sans/400.css';
import '@fontsource/ibm-plex-sans/500.css';
import './scrollbars.css';
import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import {Theme} from '@astryxdesign/core/theme';
import {redTerminalTheme} from './theme';
import {App} from './App';
import {CONSOLE_CLUE} from './ctf';

console.log(...CONSOLE_CLUE);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Theme theme={redTerminalTheme} mode="dark">
      <App />
    </Theme>
  </StrictMode>,
);
