/**
 * Growly Design Tokens
 * Color palettes, spacing, radii, and typography.
 */

export type ThemeMode = 'light' | 'dark';

export interface ThemeColors {
  background: string;
  surface: string;
  surfaceElevated: string;
  primary: string;
  onPrimary: string;
  /** Compatibility alias for accentSoft */
  accent: string;
  accentSoft: string;
  onAccentSoft: string;
  textPrimary: string;
  textSecondary: string;
  border: string;
  danger: string;
  success: string;
  warning: string;
  overlay: string;
}

export const lightColors: ThemeColors = {
  /** Warm Cream — screen background */
  background: '#F6F5F0',
  /** White — cards, modals, inputs */
  surface: '#FFFFFF',
  /** Soft Warm Stone — nested/elevated containers */
  surfaceElevated: '#F0EFE9',
  /** Forest Green — primary brand color */
  primary: '#173C30',
  /** High-contrast foreground on primary */
  onPrimary: '#FFFFFF',
  /** Sage Green — soft accent for tags, highlights */
  accent: '#DDE9D5',
  accentSoft: '#DDE9D5',
  /** High-contrast foreground on accentSoft */
  onAccentSoft: '#173C30',
  /** Deep Forest Ink — main body text */
  textPrimary: '#15241E',
  /** Muted Pine Gray — captions, placeholders */
  textSecondary: '#556860',
  /** Soft Sage Border — dividers, card borders */
  border: '#E1E5DD',
  /** Soft Red — errors, destructive actions */
  danger: '#B9382C',
  /** Deep Emerald — success states */
  success: '#1E6B4B',
  /** Warm Ochre — warnings */
  warning: '#B87314',
  /** Modal backdrop overlay */
  overlay: 'rgba(0, 0, 0, 0.4)',
};

export const darkColors: ThemeColors = {
  /** Deep Forest Night — screen background */
  background: '#0F1916',
  /** Dark Pine Card — cards, modals, inputs */
  surface: '#172621',
  /** Elevated Pine — nested containers, pills */
  surfaceElevated: '#20332C',
  /** Sage Emerald — high-contrast primary on dark */
  primary: '#7CC0A3',
  /** High-contrast foreground on primary */
  onPrimary: '#0D1C17',
  /** Deep Sage Tint — soft accent for tags, highlights */
  accent: '#223A32',
  accentSoft: '#223A32',
  /** High-contrast foreground on accentSoft */
  onAccentSoft: '#D5E8DC',
  /** Soft Mist White — main body text */
  textPrimary: '#F2F5F1',
  /** Muted Sage Gray — captions, placeholders */
  textSecondary: '#9EB0A8',
  /** Deep Pine Border — dividers, card borders */
  border: '#2A4038',
  /** Soft Coral Red — errors, destructive actions */
  danger: '#E06C60',
  /** Soft Emerald — success states */
  success: '#6BCB9F',
  /** Warm Amber — warnings */
  warning: '#E5A94C',
  /** Darker backdrop overlay */
  overlay: 'rgba(0, 0, 0, 0.65)',
};

/**
 * Legacy static export preserved for backward compatibility and non-themed constants.
 * Prefer `useTheme().colors` inside components and hooks so UI reacts to Light/Dark Mode.
 */
export const colors = lightColors;

export const spacing = {
  /** 4px */
  xs: 4,
  /** 8px */
  sm: 8,
  /** 12px */
  md: 12,
  /** 16px */
  lg: 16,
  /** 24px */
  xl: 24,
  /** 32px */
  '2xl': 32,
  /** 48px */
  '3xl': 48,
  /** 64px */
  '4xl': 64,
} as const;

export const radius = {
  /** 4px — subtle rounding */
  sm: 4,
  /** 8px — default rounding */
  md: 8,
  /** 12px — cards */
  lg: 12,
  /** 16px — modals, bottom sheets */
  xl: 16,
  /** 9999px — pills, avatars */
  full: 9999,
} as const;

export const typography = {
  /** Large titles (e.g., screen headers) */
  title: {
    fontSize: 28,
    fontWeight: '700' as const,
    lineHeight: 34,
  },
  /** Section headers */
  heading: {
    fontSize: 20,
    fontWeight: '600' as const,
    lineHeight: 28,
  },
  /** Sub-headings, card titles */
  subheading: {
    fontSize: 16,
    fontWeight: '600' as const,
    lineHeight: 24,
  },
  /** Default body text */
  body: {
    fontSize: 14,
    fontWeight: '400' as const,
    lineHeight: 20,
  },
  /** Captions, timestamps, helper text */
  caption: {
    fontSize: 12,
    fontWeight: '400' as const,
    lineHeight: 16,
  },
  /** Small labels (badges, tags) */
  label: {
    fontSize: 10,
    fontWeight: '500' as const,
    lineHeight: 14,
  },
} as const;

export const shadows = {
  /** Subtle card shadow */
  card: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 3,
    elevation: 2,
  },
  /** Elevated element shadow */
  elevated: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
} as const;
