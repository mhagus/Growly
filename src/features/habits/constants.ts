import { colors } from '@/theme/tokens';

export interface HabitColorOption {
  label: string;
  hex: string;
}

export const HABIT_COLORS: readonly HabitColorOption[] = [
  { label: 'Forest', hex: colors.primary },
  { label: 'Moss', hex: '#2D6A4F' },
  { label: 'Sage Deep', hex: '#4D7C5F' },
  { label: 'Amber', hex: '#D97706' },
  { label: 'Slate Blue', hex: '#3B6E8C' },
  { label: 'Terracotta', hex: '#B85D43' },
] as const;

export interface DayOption {
  value: number;
  short: string;
  full: string;
}

export const DAY_OPTIONS: readonly DayOption[] = [
  { value: 0, short: 'Min', full: 'Minggu' },
  { value: 1, short: 'Sen', full: 'Senin' },
  { value: 2, short: 'Sel', full: 'Selasa' },
  { value: 3, short: 'Rab', full: 'Rabu' },
  { value: 4, short: 'Kam', full: 'Kamis' },
  { value: 5, short: 'Jum', full: 'Jumat' },
  { value: 6, short: 'Sab', full: 'Sabtu' },
] as const;

export const MONTH_NAMES_ID: readonly string[] = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
] as const;
