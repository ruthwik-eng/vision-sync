import type { CSSProperties } from 'react';
import { Activity, ArrowRight, Music2, RefreshCw, Sparkles, Wand2 } from 'lucide-react';
import { moodLabels, moodShifterMap, normalizeEmotionLabel, type EmotionMood, type MusicMode } from '../../types/music';
import { moodThemeMap } from '../../data/moodThemeMap';
import { GlassCard } from '../ui/GlassCard';

type CurrentMoodCardProps = {
  stateLabel: string | null;
  confidence: number;
  currentMood: EmotionMood;
  autoSyncEnabled: boolean;
  faceDetected: boolean;
  stableMood: EmotionMood | null;
  holdProgress?: number;
  candidateMood?: EmotionMood | null;
  candidateTargetMood?: EmotionMood | null;
  musicMode?: MusicMode;
  onToggleMusicMode?: () => void;
};

export function CurrentMoodCard({
  stateLabel,
  confidence,
  currentMood,
  autoSyncEnabled,
  faceDetected,
  stableMood,
  holdProgress = 0,
  candidateMood,
  candidateTargetMood,
  musicMode = 'match',
  onToggleMusicMode,
}: CurrentMoodCardProps) {
  const detectedMood = normalizeEmotionLabel(stateLabel);
  const displayedMood = detectedMood ?? currentMood;
  const theme = moodThemeMap[displayedMood];
  const confidencePercent = faceDetected ? Math.round(confidence * 100) : 0;
  const label = faceDetected && detectedMood ? theme.label : stateLabel || 'Neutral';
  const isHolding = holdProgress > 0 && holdProgress < 1 && Boolean(candidateMood);

  const moodStyle = {
    color: theme.primary,
    textShadow: theme.textGlow,
  } satisfies CSSProperties;

  const shifterInfo = detectedMood && musicMode === 'shifter' ? moodShifterMap[detectedMood] : null;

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
            <div className="flex items-center gap-2">
              {musicMode === 'shifter' && (
                <span className="inline-flex items-center gap-1 rounded-full border border-purple-400/30 bg-purple-500/15 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-purple-200">
                  <Sparkles size={11} className="text-purple-300" />
                  Shifter
                </span>
              )}
              <span className="rounded-full border border-white/10 bg-white/[0.045] px-3 py-1 text-xs text-zinc-300">
                {faceDetected ? 'Face locked' : 'Listening'}
              </span>
            </div>
          </div>

          <h3 className="mt-4 flex min-w-0 items-center gap-3 text-4xl font-semibold leading-none tracking-normal sm:text-5xl">
            <span className="min-w-0 truncate" style={moodStyle}>
              {label}
            </span>
            <span aria-hidden="true">{theme.emoji}</span>
          </h3>

          {/* Mood Shifter Elevation Path Banner */}
          {musicMode === 'shifter' && faceDetected && shifterInfo && (
            <div className="mt-3 flex items-center gap-2 rounded-xl border border-purple-400/20 bg-purple-500/10 px-3 py-2 text-xs text-purple-200 animate-in fade-in duration-300">
              <Wand2 size={14} className="text-purple-400 shrink-0" />
              <div className="min-w-0 flex-1 flex items-center gap-1.5 flex-wrap">
                <span className="text-zinc-400">{shifterInfo.action}:</span>
                <span className="font-semibold text-white">{shifterInfo.description}</span>
                <ArrowRight size={12} className="text-purple-400 shrink-0" />
                <span className="text-purple-300 font-medium">{moodLabels[shifterInfo.target]} queue</span>
              </div>
            </div>
          )}

          {/* Interactive hold to sync progress meter */}
          {autoSyncEnabled && faceDetected && isHolding && candidateMood && (
            <div className="mt-4 rounded-2xl border border-white/10 bg-white/[0.04] p-3 space-y-1.5 animate-in fade-in duration-200">
              <div className="flex items-center justify-between text-xs text-zinc-300">
                <span className="flex items-center gap-2">
                  <span className="relative flex h-2 w-2">
                    <span
                      className="absolute inline-flex h-full w-full animate-ping rounded-full opacity-75"
                      style={{ backgroundColor: theme.primary }}
                    />
                    <span
                      className="relative inline-flex h-2 w-2 rounded-full"
                      style={{ backgroundColor: theme.primary }}
                    />
                  </span>
                  <span>
                    {musicMode === 'shifter' && candidateTargetMood
                      ? `Uplifting to ${moodLabels[candidateTargetMood]} vibe...`
                      : `Syncing to ${moodLabels[candidateMood]} vibe...`}
                  </span>
                </span>
                <span className="font-semibold text-zinc-100">{Math.round(holdProgress * 100)}%</span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full rounded-full transition-all duration-100"
                  style={{
                    width: `${holdProgress * 100}%`,
                    backgroundColor: musicMode === 'shifter' ? '#c084fc' : theme.primary,
                    boxShadow: `0 0 14px ${musicMode === 'shifter' ? '#c084fc' : theme.primary}`,
                  }}
                />
              </div>
            </div>
          )}

          <div className="mt-5 grid grid-cols-2 gap-3 text-sm">
            <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-3">
              <p className="text-xs text-zinc-500">Confidence</p>
              <p className="mt-1 text-xl font-semibold text-zinc-100">{confidencePercent}%</p>
            </div>

            {/* Clickable Music Mode Switcher */}
            <button
              type="button"
              onClick={onToggleMusicMode}
              className={`rounded-2xl border p-3 text-left transition-all duration-200 cursor-pointer hover:border-white/25 active:scale-[0.98] ${
                musicMode === 'shifter'
                  ? 'border-purple-400/40 bg-purple-500/10 shadow-[0_0_20px_rgba(192,132,252,0.15)]'
                  : 'border-white/10 bg-white/[0.04]'
              }`}
              title="Click to toggle between Match Mood and Mood Shifter"
            >
              <div className="flex items-center justify-between">
                <p className="text-xs text-zinc-500">Music Mode</p>
                <RefreshCw size={11} className="text-zinc-400" />
              </div>
              <p className="mt-1 text-sm font-semibold text-zinc-100 flex items-center gap-1.5">
                {musicMode === 'shifter' ? (
                  <>
                    <Sparkles size={14} className="text-purple-400 shrink-0" />
                    <span>Mood Shifter</span>
                  </>
                ) : (
                  <span>Match Mood</span>
                )}
              </p>
              <p className="mt-0.5 text-[10px] text-zinc-500 truncate">
                {musicMode === 'shifter' ? 'Tap to mirror mood' : 'Tap to elevate mood'}
              </p>
            </button>
          </div>

          <div className="mt-4 flex flex-wrap gap-2 text-xs text-zinc-400">
            <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.045] px-3 py-1.5">
              <Activity size={14} style={{ color: theme.primary }} />
              Session mood: {moodLabels[currentMood]}
            </span>
            <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.045] px-3 py-1.5">
              {isHolding ? (
                <Sparkles size={14} className="animate-spin" style={{ color: theme.primary }} />
              ) : (
                <Music2 size={14} style={{ color: theme.primary }} />
              )}
              {isHolding
                ? `Hold: ${Math.round(holdProgress * 100)}%`
                : stableMood
                  ? `Stable: ${moodLabels[stableMood]}`
                  : 'Calibrated'}
            </span>
          </div>
        </div>
      </div>
    </GlassCard>
  );
}
