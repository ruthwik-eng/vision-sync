import type { CSSProperties } from 'react';
import { moodThemeMap } from '../../data/moodThemeMap';
import { normalizeEmotionLabel, type EmotionMood } from '../../types/music';
import type { AffectMetric } from '../../types/vision';
import { GlassCard } from '../ui/GlassCard';

type MoodScoreBarsProps = {
  metrics: AffectMetric[];
  stateLabel: string | null;
  className?: string;
};

const scoreOrder: EmotionMood[] = ['happy', 'sad', 'surprised', 'angry', 'neutral'];

const getScoreForMood = (metrics: AffectMetric[], mood: EmotionMood) => {
  if (mood === 'neutral') return null;

  const metric = metrics.find((item) => normalizeEmotionLabel(item.label) === mood);
  return Math.max(0, Math.min(100, Math.round(metric?.value ?? 0)));
};

export function MoodScoreBars({ metrics, stateLabel, className = '' }: MoodScoreBarsProps) {
  const detectedMood = normalizeEmotionLabel(stateLabel);
  const expressiveScores = scoreOrder
    .filter((mood) => mood !== 'neutral')
    .map((mood) => getScoreForMood(metrics, mood) ?? 0);
  const strongestExpression = Math.max(...expressiveScores, 0);
  const neutralScore = detectedMood ? Math.max(0, Math.min(100, 100 - strongestExpression)) : 0;

  const rows = scoreOrder.map((mood) => ({
    mood,
    value: mood === 'neutral' ? neutralScore : getScoreForMood(metrics, mood) ?? 0,
    theme: moodThemeMap[mood],
  }));

  const dominantMood =
    detectedMood ??
    (strongestExpression === 0 ? 'neutral' : rows.reduce((winner, row) => (row.value > winner.value ? row : winner), rows[0]).mood);

  return (
    <GlassCard className={`mood-score-card ${className}`} eyebrow="Mood Scores" title="Live expression mix">
      <div className="space-y-3">
        {rows.map(({ mood, value, theme }) => {
          const dominant = mood === dominantMood;
          const barStyle = {
            '--score-color': theme.primary,
            '--score-glow': theme.glow,
            width: `${value}%`,
          } as CSSProperties;

          return (
            <div key={mood} className={`mood-score-row ${dominant ? 'is-dominant' : ''}`}>
              <div className="mb-2 flex items-center justify-between gap-3 text-sm">
                <span className="flex min-w-0 items-center gap-2 text-zinc-300">
                  <span aria-hidden="true">{theme.emoji}</span>
                  <span className="truncate">{theme.label}</span>
                </span>
                <span className="shrink-0 font-semibold text-zinc-100">{value}%</span>
              </div>
              <div className="h-2.5 overflow-hidden rounded-full bg-white/[0.07]">
                <span className="mood-score-fill block h-full rounded-full" style={barStyle} />
              </div>
            </div>
          );
        })}
      </div>
    </GlassCard>
  );
}
