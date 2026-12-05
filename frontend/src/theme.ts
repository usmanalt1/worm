import { Button, createTheme, type CSSVariablesResolver, type MantineColorsTuple } from '@mantine/core';

const accent: MantineColorsTuple = [
  '#eef2fd',
  '#d8e2fb',
  '#b2c6f7',
  '#7aa2ff', // dark-mode --accent
  '#5585f2',
  '#3166e0',
  '#1747c9', // light-mode --accent
  '#1239a6',
  '#0f318f',
  '#0a2266',
];

// Mantine reads its dark-mode surfaces from this scale, so it mirrors the dark tokens in index.css.
const dark: MantineColorsTuple = [
  '#eceef1', // --text
  '#c9ced6',
  '#b3b9c3', // --text-2
  '#8c94a1', // --text-3
  '#2a2e35', // --rule
  '#23272e', // --track
  '#1a1d22', // --surface
  '#121418', // --bg
  '#0e1013',
  '#0a0b0d',
];

// Our tokens already flip with the scheme, so both schemes point Mantine at the same names.
const tokenColours = {
  '--mantine-color-body': 'var(--bg)',
  '--mantine-color-text': 'var(--text)',
  '--mantine-color-dimmed': 'var(--text-3)',
  '--mantine-color-placeholder': 'var(--text-3)',
  '--mantine-color-default-border': 'var(--rule)',
};

export const cssVariablesResolver: CSSVariablesResolver = () => ({
  variables: {},
  light: tokenColours,
  dark: tokenColours,
});

export const theme = createTheme({
  primaryColor: 'accent',
  primaryShade: { light: 6, dark: 3 },
  autoContrast: true,
  colors: { accent, dark },
  fontFamily: "'Inter', system-ui, sans-serif",
  fontFamilyMonospace: "ui-monospace, Menlo, Consolas, monospace",
  headings: {
    fontFamily: "'Newsreader', Georgia, serif",
    fontWeight: '600',
  },
  defaultRadius: 'sm',
  components: {
    // Button's autoContrast is worked out once from the light shade, so it stays white on the pale dark-mode blue.
    Button: Button.extend({
      vars: (_theme, props) =>
        (props.variant ?? 'filled') === 'filled' && !props.color
          ? { root: { '--button-color': 'var(--mantine-primary-color-contrast)' } }
          : { root: {} },
    }),
  },
});
