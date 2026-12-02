import type { Settings } from '../services/settings';

export type Theme = {
  canvas: string; card: string; ink: string; muted: string; line: string;
  primary: string; primaryFill: string; tint: string; warning: string; success: string;
  hero: string; heroInk: string; heroMuted: string; art: string; artAccent: string;
  cycle: string; cycleInk: string; safety: string; safetyInk: string; dark: boolean;
};

export const light: Theme = {
  canvas: '#FFFAFC', card: '#FFFFFF', ink: '#30243C', muted: '#66536E', line: '#E9DCE9',
  primary: '#773D92', primaryFill: '#773D92', tint: '#EFE3FF', warning: '#9B372F', success: '#27624F',
  hero: '#412651', heroInk: '#FFF8FF', heroMuted: '#E9CDEB', art: '#E8A9CE', artAccent: '#EAE3A9',
  cycle: '#FAE2EE', cycleInk: '#862B59', safety: '#DDEFE8', safetyInk: '#23584C', dark: false,
};

export const dark: Theme = {
  canvas: '#191320', card: '#251C2E', ink: '#F5ECFA', muted: '#C7B7CF', line: '#47374F',
  primary: '#E1C2FF', primaryFill: '#70459C', tint: '#3D2C50', warning: '#FFB7A9', success: '#A1DCC5',
  hero: '#3D2852', heroInk: '#FFF6FF', heroMuted: '#E9CDEB', art: '#E8A9CE', artAccent: '#EAE3A9',
  cycle: '#523149', cycleInk: '#F9BBDA', safety: '#223E38', safetyInk: '#B1E8D5', dark: true,
};

const paletteColors = {
  tide: [
    { canvas: '#F1F8F7', ink: '#162E33', muted: '#4A6569', line: '#C9DEDE', primary: '#145E64', primaryFill: '#145E64',
      tint: '#DDEFF0', hero: '#164F59', heroMuted: '#CDE9E8', art: '#90D2CC', artAccent: '#F4CCA4' },
    { canvas: '#111F22', card: '#1B2D30', ink: '#EAF8F7', muted: '#B5CCD0', line: '#385156', primary: '#9DE0DD',
      primaryFill: '#24666E', tint: '#23464B', hero: '#194952', heroMuted: '#CDE9E8', art: '#90D2CC', artAccent: '#F4CCA4' },
  ],
  peach: [
    { canvas: '#FFF6EF', ink: '#38231F', muted: '#6D5049', line: '#E6D1C8', primary: '#883F45', primaryFill: '#883F45',
      tint: '#F8E0D8', hero: '#743A4A', heroMuted: '#FFE0D2', art: '#F2AA98', artAccent: '#F7E2A1' },
    { canvas: '#231819', card: '#352526', ink: '#FFF0EA', muted: '#DFC0B7', line: '#5B4140', primary: '#FFC3B7',
      primaryFill: '#924853', tint: '#513239', hero: '#663342', heroMuted: '#FFE0D2', art: '#F2AA98', artAccent: '#F7E2A1' },
  ],
} satisfies Record<Exclude<Settings['palette'], 'orchid'>, [Partial<Theme>, Partial<Theme>]>;

export function getTheme(palette: Settings['palette'], isDark: boolean): Theme {
  const base = isDark ? dark : light;
  return palette === 'orchid' ? base : { ...base, ...paletteColors[palette][isDark ? 1 : 0] };
}

export const typography = {
  display: 'InstrumentSerif_400Regular',
  heading: 'BricolageGrotesque_700Bold',
  body: 'DMSans_400Regular',
  strong: 'DMSans_600SemiBold',
};

export type Tone = 'rose' | 'gold' | 'mint' | 'lilac' | 'blue';
type ToneColors = { surface: string; ink: string; accent: string; fill: string };

const tones: Record<Tone, [ToneColors, ToneColors]> = {
  rose: [{ surface: '#FBE1F1', ink: '#812650', accent: '#F5A6D2', fill: '#922353' },
    { surface: '#45283E', ink: '#FFD5EC', accent: '#D777A9', fill: '#983863' }],
  gold: [{ surface: '#FFF0C9', ink: '#694314', accent: '#FFC761', fill: '#78501A' },
    { surface: '#403021', ink: '#FFE6A9', accent: '#E6A748', fill: '#825622' }],
  mint: [{ surface: '#D5F3E8', ink: '#15574D', accent: '#82DEC3', fill: '#146055' },
    { surface: '#1E3C37', ink: '#C5F9E8', accent: '#6BC9B0', fill: '#276B5E' }],
  lilac: [{ surface: '#ECE3FF', ink: '#523187', accent: '#BCABFC', fill: '#634098' },
    { surface: '#37294F', ink: '#EBDFFF', accent: '#A88CEB', fill: '#6D469D' }],
  blue: [{ surface: '#E0EBFF', ink: '#2B4B87', accent: '#98C2FC', fill: '#315590' },
    { surface: '#243752', ink: '#D8E7FF', accent: '#7BAEFB', fill: '#385F9B' }],
};

export function toneColors(dark: boolean, tone: Tone) {
  return tones[tone][dark ? 1 : 0];
}
