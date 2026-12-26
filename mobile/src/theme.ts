import type { ThemeMode } from './types';

export interface ThemePalette {
  mode: ThemeMode;
  bg: string;
  card: string;
  surface: string;
  border: string;
  divider: string;
  text: string;
  muted: string;
  subtle: string;
  primary: string;
  primaryPressed: string;
  primarySoft: string;
  primaryText: string;
  carbs: string;
  fat: string;
  fiber: string;
  water: string;
  waterSoft: string;
  sleep: string;
  danger: string;
  dangerSoft: string;
  white: string;
}

export const LIGHT_THEME: ThemePalette = {
  mode: 'light',
  bg: '#F6F9F8',
  card: '#FFFFFF',
  surface: '#F8FBFA',
  border: '#E3EBE7',
  divider: '#EDF2EF',
  text: '#111A17',
  muted: '#556660',
  subtle: '#697C75',
  primary: '#009B77',
  primaryPressed: '#008264',
  primarySoft: '#E7F6F1',
  primaryText: '#007B5F',
  carbs: '#4F46E5',
  fat: '#D97706',
  fiber: '#0D9488',
  water: '#0284C7',
  waterSoft: '#E9F5FC',
  sleep: '#7C3AED',
  danger: '#B91C1C',
  dangerSoft: '#FEF2F2',
  white: '#FFFFFF',
};

export const DARK_THEME: ThemePalette = {
  mode: 'dark',
  bg: '#0C1210',
  card: '#131C19',
  surface: '#0F1714',
  border: '#1F2E28',
  divider: '#1C2A24',
  text: '#EEF4F1',
  muted: '#96ACA3',
  subtle: '#7D928A',
  primary: '#009B77',
  primaryPressed: '#008264',
  primarySoft: '#163029',
  primaryText: '#28D4AA',
  carbs: '#8E88F7',
  fat: '#F5AE46',
  fiber: '#4AD7C8',
  water: '#5AC1F2',
  waterSoft: '#132836',
  sleep: '#A78BFA',
  danger: '#FCA5A5',
  dangerSoft: '#2F1616',
  white: '#FFFFFF',
};

export function getTheme(mode: ThemeMode): ThemePalette {
  return mode === 'dark' ? DARK_THEME : LIGHT_THEME;
}
