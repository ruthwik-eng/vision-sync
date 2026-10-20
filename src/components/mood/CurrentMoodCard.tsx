import type { CSSProperties } from 'react';
import { Activity, Music2 } from 'lucide-react';
import { moodLabels, normalizeEmotionLabel, type EmotionMood } from '../../types/music';
import { moodThemeMap } from '../../data/moodThemeMap';
import { GlassCard } from '../ui/GlassCard';

type CurrentMoodCardProps = {
  stateLabel: string | null;
  confidence: number;
  currentMood: EmotionMood;
  autoSyncEnabled: boolean;
  faceDetected: boolean;
  stableMood: EmotionMood | null;
};

export function CurrentMoodCard({
  stateLabel,
  confidence,
  currentMood,
  autoSyncEnabled,
  faceDetected,
  stableMood,
}: CurrentMoodCardProps) {
  const detectedMood = normalizeEmotionLabel(stateLabel);
  const displayedMood = detectedMood ?? currentMood;
  const theme = moodThemeMap[displayedMood];
  const confidencePercent = faceDetected ? Math.round(confidence * 100) : 0;
  const label = faceDetected && detectedMood ? theme.label : stateLabel || 'Searching';
  const moodStyle = {
    color: theme.primary,
    textShadow: theme.textGlow,
  } satisfies CSSProperties;

  return (
    <GlassCard
      className="current-mood-card mood-reactive-card"
      eyebrow="Current Mood"
      title="Expression engine"
    >
      <div className="relative overflow-hidden rounded-[22px] border border-white/10 bg-black/20 p-4">
        <div
          className="pointer-events-none absolute -right-10 -top-10 h-36 w-36 rounded-full blur-3xl"
          style={{ background: theme.glow }}
        />

        <div className="relative">
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm text-zinc-400">Detected vibe</p>
            <span className="rounded-full border border-white/10 bg-white/[0.045] px-3 py-1 text-xs text-zinc-300">
              {faceDetected ? 'Face locked' : 'Listening'}
            </span>
          </div>

          <h3 className="mt-4 flex min-w-0 items-center gap-3 text-4xl font-semibold leading-none tracking-normal sm:text-5xl">
            <span className="min-w-0 truncate" style={moodStyle}>
              {label}
            </span>
            <span aria-hidden="true">{theme.emoji}</span>
          </h3>

          <div className="mt-5 grid grid-cols-2 gap-3 text-sm">
            <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-3">
              <p className="text-xs text-zinc-500">Confidence</p>
              <p className="mt-1 text-xl font-semibold text-zinc-100">{confidencePercent}%</p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-3">
              <p className="text-xs text-zinc-500">Music Mode</p>
              <p className="mt-1 text-sm font-semibold text-zinc-100">
                {autoSyncEnabled ? 'Match Mood' : 'Manual Select'}
              </p>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap gap-2 text-xs text-zinc-400">
            <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.045] px-3 py-1.5">
              <Activity size={14} style={{ color: theme.primary }} />
              Session mood: {moodLabels[currentMood]}
            </span>
            <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.045] px-3 py-1.5">
              <Music2 size={14} style={{ color: theme.primary }} />
              Stable: {stableMood ? moodLabels[stableMood] : 'Calibrating'}
            </span>
          </div>
        </div>
      </div>
    </GlassCard>
  );
}
