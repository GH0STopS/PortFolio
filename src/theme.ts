import {defineTheme} from '@astryxdesign/core/theme';
import {neutralTheme} from '@astryxdesign/theme-neutral';

// Red terminal theme. Dark only: every token is one value for both modes.
const both = (value: string): [string, string] => [value, value];

export const redTerminalTheme = defineTheme({
  name: 'red-terminal',
  extends: neutralTheme,
  typography: {
    body: {family: 'IBM Plex Sans', fallbacks: 'system-ui, sans-serif'},
    heading: {family: 'JetBrains Mono', fallbacks: 'ui-monospace, monospace'},
    code: {family: 'JetBrains Mono', fallbacks: 'ui-monospace, monospace'},
  },
  radius: {base: 2, multiplier: 1},
  tokens: {
    '--color-background-body': both('#0B0708'),
    '--color-background-surface': both('#140C0E'),
    '--color-background-card': both('#140C0E'),
    '--color-background-muted': both('#140C0E'),
    '--color-text-primary': both('#E8DEDC'),
    '--color-text-secondary': both('#9A8A8A'),
    '--color-text-accent': both('#FF3B3B'),
    '--color-icon-accent': both('#FF3B3B'),
    '--color-accent': both('#FF3B3B'),
    '--color-on-accent': both('#0B0708'),
    // Dividers are a quiet neutral hairline. The edge of a field needs 3:1 against the surface (it is 4.1:1).
    '--color-border': both('rgba(232, 222, 220, 0.14)'),
    '--color-border-control': both('#7A6E6E'),
    '--color-border-emphasized': both('#FF3B3B'),
    // Hierarchy comes from size and colour: nothing heavier than 500.
    '--font-weight-semibold': both('500'),
    '--font-weight-bold': both('500'),
  },
  // Hairline figures: strokes and plates follow the theme tokens above.
  localTokens: {
    '--hairline-plate': both('var(--color-background-body)'),
    '--hairline-hi': both('var(--color-accent)'),
    '--hairline-edge': both('var(--color-text-primary)'),
    '--hairline-mid': both('var(--color-text-secondary)'),
    '--hairline-lo': both('#8E1F26'), // accent-dim, from the brief
  },
});
