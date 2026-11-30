/**
 * Colors, fonts and spacing for light and dark mode.
 */

import '@/global.css';

import { Platform } from 'react-native';

export const Colors = {
  light: {
    text: '#000000',
    background: '#ffffff',
    backgroundElement: '#F0F0F3',
    backgroundSelected: '#E0E1E6',
    textSecondary: '#60646C',
  },
  dark: {
    text: '#ffffff',
    background: '#000000',
    backgroundElement: '#212225',
    backgroundSelected: '#2E3135',
    textSecondary: '#B0B4BA',
  },
} as const;

export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;

/** Badges on a lesson row: due (amber) and new (blue), with their text color. */
export const BadgeColors = {
  light: { due: '#B45309', new: '#2563EB', text: '#ffffff' },
  dark: { due: '#F59E0B', new: '#60A5FA', text: '#000000' },
} as const;

/** A destructive action's background, such as a swiped row's Delete; white text on it. */
export const DeleteColor = '#C62828';

/**
 * A destructive action's text, such as Delete in a menu. WCAG AA asks for 4.5:1; on
 * `backgroundElement` these have 5.8:1 (light) and 7.0:1 (dark), and still 5.0:1 and 5.7:1 on
 * `backgroundSelected`, a pressed item's background. `DeleteColor` is a background, too light as
 * text in dark mode.
 */
export const DestructiveTextColor = { light: '#B71C1C', dark: '#FF8A80' } as const;

/** The smallest tap area, as Android's accessibility guidelines ask: 48dp. */
export const MinTouchSize = 48;

/** The activity calendar's five shades: no reviews, then four levels. */
export const ActivityColors = {
  light: ['#EBEDF0', '#9BE9A8', '#40C463', '#30A14E', '#216E39'],
  dark: ['#212225', '#0E4429', '#006D32', '#26A641', '#39D353'],
} as const;

export const Fonts = Platform.select({
  ios: {
    /** iOS `UIFontDescriptorSystemDesignDefault` */
    sans: 'system-ui',
    /** iOS `UIFontDescriptorSystemDesignSerif` */
    serif: 'ui-serif',
    /** iOS `UIFontDescriptorSystemDesignRounded` */
    rounded: 'ui-rounded',
    /** iOS `UIFontDescriptorSystemDesignMonospaced` */
    mono: 'ui-monospace',
  },
  default: {
    sans: 'normal',
    serif: 'serif',
    rounded: 'normal',
    mono: 'monospace',
  },
  web: {
    sans: 'var(--font-display)',
    serif: 'var(--font-serif)',
    rounded: 'var(--font-rounded)',
    mono: 'var(--font-mono)',
  },
});

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
} as const;

/**
 * How much of the bottom a tab bar drawn over the content covers, for scroll views' bottom
 * padding. Android's native tab bar sits below the content instead, so it covers nothing; the
 * web's tab bar floats over the page.
 */
export const BottomTabInset = Platform.select({ ios: 50, android: 0, web: 72 }) ?? 0;

/** Bottom padding inside a tab screen's scroll view: room past the last item. */
export const ScrollBottomPadding = BottomTabInset + 16;
export const MaxContentWidth = 800;
