import type { CSSProperties } from 'react';
import type { EmotionMood } from '../types/music';

export type { EmotionMood };

export type MoodTheme = {
  label: string;
  emoji: string;
  primary: string;
  secondary: string;
  glow: string;
  backgroundGlow: string;
  borderGlow: string;
  textGlow: string;
  scanColor: string;
};

export const moodThemeMap: Record<EmotionMood, MoodTheme> = {
  happy: {
    label: 'Happy',
    emoji: '\u{1F604}',
    primary: '#facc15',
    secondary: '#fb923c',
    glow: 'rgba(250, 204, 21, 0.22)',
    backgroundGlow: 'rgba(250, 204, 21, 0.16)',
    borderGlow: 'rgba(250, 204, 21, 0.42)',
    textGlow: '0 0 18px rgba(250, 204, 21, 0.35)',
    scanColor: 'rgba(250, 204, 21, 0.35)',
  },
  sad: {
    label: 'Sad',
    emoji: '\u{1F614}',
    primary: '#60a5fa',
    secondary: '#64748b',
    glow: 'rgba(96, 165, 250, 0.18)',
    backgroundGlow: 'rgba(96, 165, 250, 0.14)',
    borderGlow: 'rgba(96, 165, 250, 0.36)',
    textGlow: '0 0 18px rgba(96, 165, 250, 0.3)',
    scanColor: 'rgba(96, 165, 250, 0.28)',
  },
  angry: {
    label: 'Angry',
    emoji: '\u{1F525}',
    primary: '#ef4444',
    secondary: '#991b1b',
    glow: 'rgba(239, 68, 68, 0.22)',
    backgroundGlow: 'rgba(239, 68, 68, 0.16)',
    borderGlow: 'rgba(239, 68, 68, 0.42)',
    textGlow: '0 0 20px rgba(239, 68, 68, 0.45)',
    scanColor: 'rgba(239, 68, 68, 0.35)',
  },
  neutral: {
    label: 'Neutral',
    emoji: '\u{1F610}',
    primary: '#d4d4d8',
    secondary: '#71717a',
    glow: 'rgba(212, 212, 216, 0.1)',
    backgroundGlow: 'rgba(212, 212, 216, 0.08)',
    borderGlow: 'rgba(212, 212, 216, 0.25)',
    textGlow: '0 0 14px rgba(212, 212, 216, 0.18)',
    scanColor: 'rgba(212, 212, 216, 0.22)',
  },
  surprised: {
    label: 'Surprised',
    emoji: '\u{1F633}',
    primary: '#a855f7',
    secondary: '#ec4899',
    glow: 'rgba(168, 85, 247, 0.22)',
    backgroundGlow: 'rgba(168, 85, 247, 0.16)',
    borderGlow: 'rgba(168, 85, 247, 0.42)',
    textGlow: '0 0 20px rgba(168, 85, 247, 0.42)',
    scanColor: 'rgba(168, 85, 247, 0.35)',
  },
};

export function buildMoodStyle(mood: EmotionMood): CSSProperties {
  const theme = moodThemeMap[mood];

  return {
    '--mood-primary': theme.primary,
    '--mood-secondary': theme.secondary,
    '--mood-glow': theme.glow,
    '--mood-bg-glow': theme.backgroundGlow,
    '--mood-border-glow': theme.borderGlow,
    '--mood-text-glow': theme.textGlow,
    '--mood-scan-color': theme.scanColor,
  } as CSSProperties;
}
