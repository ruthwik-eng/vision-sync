import { Sparkles } from 'lucide-react';
import { useMemo } from 'react';
import { moodLabels } from '../../types/music';
import type { CameraState } from '../../types/vision';
import type { useEmotionMusicController } from '../../hooks/useEmotionMusicController';
import { AutoSyncToggle } from './AutoSyncToggle';
import { MoodSelector } from './MoodSelector';
import { MusicPlayer } from './MusicPlayer';
import { NowPlayingCard } from './NowPlayingCard';

export { useEmotionMusicController } from '../../hooks/useEmotionMusicController';

type EmotionMusicControllerProps = {
  detectedEmotion: string | null;
  faceDetected: boolean;
  cameraPermission?: CameraState['permissionState'];
  /** Shared music state computed in AppShell via useEmotionMusicController. */
  musicState: ReturnType<typeof useEmotionMusicController>;
};

export function EmotionMusicController({
  detectedEmotion,
  faceDetected,
  cameraPermission,
  musicState: music,
}: EmotionMusicControllerProps) {
  const detectedLabel = music.detectedMood ? moodLabels[music.detectedMood] : detectedEmotion || 'Searching';
  const confidencePercent = Math.round(music.confidence * 100);

  const statusMessage = useMemo(() => {
    if (cameraPermission === 'denied') {
      return 'Camera permission was denied. Manual controls are active.';
    }

    if (!faceDetected) {
      return 'No face detected in camera view. Music continues playing.';
    }

    if (!music.autoSyncEnabled) {
      return 'Auto Sync is off. Manual controls are active.';
    }

    if (music.manualMood) {
      return `Manual ${moodLabels[music.manualMood]} mood override active.`;
    }

    if (music.isTransitioning) {
      return 'Crossfading tracks to match your new vibe...';
    }

    if (music.candidateMood && music.holdProgress > 0 && music.holdProgress < 1) {
      if (music.musicMode === 'shifter' && music.candidateTargetMood) {
        return `Uplifting from ${moodLabels[music.candidateMood]} to ${moodLabels[music.candidateTargetMood]} (${Math.round(music.holdProgress * 100)}%)...`;
      }
      return `Holding ${moodLabels[music.candidateMood]} expression (${Math.round(music.holdProgress * 100)}%)...`;
    }

    if (music.stableEmotion) {
      if (music.musicMode === 'shifter') {
        return `Mood Shifter active: elevated to ${moodLabels[music.currentMood]} melodies.`;
      }
      return `Auto Sync locked on ${moodLabels[music.stableEmotion]} music.`;
    }

    return music.musicMode === 'shifter'
      ? 'Mood Shifter active: detects stress or sadness and elevates your vibe.'
      : 'Camera live & calibrated. Hold any facial expression to switch vibe.';
  }, [
    cameraPermission,
    faceDetected,
    music.autoSyncEnabled,
    music.candidateMood,
    music.candidateTargetMood,
    music.currentMood,
    music.holdProgress,
    music.isTransitioning,
    music.manualMood,
    music.musicMode,
    music.stableEmotion,
  ]);

  return (
    <section className="music-panel glass-card mood-reactive-card">
      <div className="mb-4 flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-zinc-500">
            {music.musicMode === 'shifter' ? 'Mood Shifter Engine' : 'Tollywood Mood Sync'}
          </p>
          <h2 className="mt-1 text-xl font-semibold tracking-normal text-zinc-50">
            {music.musicMode === 'shifter' ? 'Elevating your emotional state' : 'Now playing your vibe'}
          </h2>
        </div>
        <span className="inline-flex shrink-0 items-center gap-2 rounded-full border border-white/10 bg-white/[0.045] px-3 py-1.5 text-xs text-zinc-300">
          <Sparkles size={14} className="mood-badge" />
          {detectedLabel} | {confidencePercent}%
        </span>
      </div>

      <div className="space-y-4">
        {music.isTransitioning && (
          <div className="transition-status mood-badge rounded-2xl border border-white/10 bg-white/[0.045] px-3 py-2">
            <span className="pulse-dot" />
            <span>{music.transitionMessage}</span>
          </div>
        )}

        <NowPlayingCard mood={music.currentMood} song={music.currentSong} isPlaying={music.isPlaying} />

        <MusicPlayer
          mood={music.currentMood}
          song={music.currentSong}
          isPlaying={music.isPlaying}
          isTransitioning={music.isTransitioning}
          onPlayPause={music.togglePlayPause}
          onSkip={music.skipSong}
          onError={music.handlePlayerError}
          onAutoplayBlocked={music.handleAutoplayBlocked}
        />

        <AutoSyncToggle
          enabled={music.autoSyncEnabled}
          onToggle={music.toggleAutoSync}
          message={statusMessage}
          holdProgress={music.holdProgress}
        />

        <div className="manual-mood-panel">
          <div className="mb-3 flex items-center justify-between gap-3">
            <div>
              <p className="text-sm font-semibold text-zinc-100">Manual Mood</p>
              <p className="text-xs text-zinc-500">
                {music.manualMood ? `${moodLabels[music.manualMood]} override active` : 'Tap a mood to override Auto Sync'}
              </p>
            </div>
            <span className="rounded-full border border-white/10 bg-white/[0.045] px-3 py-1 text-xs text-zinc-400">
              {moodLabels[music.currentMood]}
            </span>
          </div>
          <MoodSelector
            selectedMood={music.currentMood}
            manualMood={music.manualMood}
            disabled={music.isTransitioning}
            onSelectMood={music.setManualMood}
          />
        </div>
      </div>
    </section>
  );
}
