const light = {
  paper: '#F2F4F1',
  surface: '#FFFFFF',
  ink: '#18213D',
  muted: '#5B6478',
  rule: '#D9DED8',
  ruleStrong: '#C3CAC2',
  accent: '#2B4BA8',
  accentInk: '#FFFFFF',
  in: '#1E7A55',
  out: '#B23A30',
  area: 'rgba(43,75,168,0.12)',
  warn: '#C9A227',
  hero: '#18213D',
  heroIn: '#7FE0B4',
  heroOut: '#FF9D92',
};

const dark: typeof light = {
  paper: '#10151F',
  surface: '#171E2B',
  ink: '#E6EAF2',
  muted: '#98A2B6',
  rule: '#283142',
  ruleStrong: '#364055',
  accent: '#8EA6F0',
  accentInk: '#10151F',
  in: '#4CC08D',
  out: '#F0796D',
  area: 'rgba(142,166,240,0.15)',
  warn: '#C9A227',
  hero: '#1C2B57',
  heroIn: '#7FE0B4',
  heroOut: '#FF9D92',
};

export type Theme = typeof light;
export type Mode = 'light' | 'dark';

export const themes: Record<Mode, Theme> = { light, dark };
