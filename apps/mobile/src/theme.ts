// The "Clarity" look, the same as the website: soft grey page, white rounded cards, one dark hero card,
// indigo accent, teal for money in and orange for money out.
const light = {
  paper: '#F3F4F8',
  surface: '#FFFFFF',
  surface2: '#F7F8FB',
  ink: '#111827',
  ink2: '#374151',
  muted: '#5B6275',
  rule: '#ECEEF4',
  ruleStrong: '#D7DBE6',
  accent: '#3730A3',
  accentInk: '#FFFFFF',
  accentSoft: '#EEF0FF',
  in: '#0B6B58',
  out: '#B4460A',
  barIn: '#0E7C66',
  barOut: '#E8590C',
  area: 'rgba(55,48,163,0.12)',
  track: '#EEF0F6',
  warn: '#C9A227',
  warnSoft: '#FFF7DF',
  hero: '#111827',
  hero2: '#1F2937',
  heroMuted: '#C3C8D6',
  heroIn: '#5EE0B5',
  heroOut: '#FFB07A',
  tintOut: '#FFF4EC',
  tintAcc: '#EEF0FF',
  tintIn: '#E9F8F2',
};

const dark: typeof light = {
  paper: '#0B0F19',
  surface: '#151B2A',
  surface2: '#1A2133',
  ink: '#E7EAF3',
  ink2: '#C9CEDB',
  muted: '#9AA3B8',
  rule: '#242C3F',
  ruleStrong: '#323C54',
  accent: '#A5B4FC',
  accentInk: '#111827',
  accentSoft: '#23295A',
  in: '#5EE0B5',
  out: '#FFB07A',
  barIn: '#2BB38F',
  barOut: '#F07A3A',
  area: 'rgba(165,180,252,0.15)',
  track: '#232B3E',
  warn: '#C9A227',
  warnSoft: '#3A3218',
  hero: '#1C2440',
  hero2: '#273052',
  heroMuted: '#C3C8D6',
  heroIn: '#5EE0B5',
  heroOut: '#FFB07A',
  tintOut: '#3A2418',
  tintAcc: '#23295A',
  tintIn: '#15332B',
};

export type Theme = typeof light;
export type Mode = 'light' | 'dark';

export const themes: Record<Mode, Theme> = { light, dark };

/**
 * Space Grotesk, loaded in App.tsx, for headings and big numbers. Each weight is its own family name, so set
 * fontFamily and leave fontWeight unset. If the fonts fail to load, the system font is used.
 */
export const fonts = {
  display: 'SpaceGrotesk_600SemiBold',
  displayBold: 'SpaceGrotesk_700Bold',
  displayMedium: 'SpaceGrotesk_500Medium',
};
