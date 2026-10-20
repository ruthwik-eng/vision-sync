import { useState, useCallback } from 'react';
import { buildMoodStyle } from '../data/moodThemeMap';
import { useVisionSystem } from '../hooks/useVisionSystem';
import { useEmotionMusicController } from '../hooks/useEmotionMusicController';
import { normalizeEmotionLabel } from '../types/music';
import type { AffectMetric } from '../types/vision';
import { BiometricScanCard } from './BiometricScanCard';
import { EntitiesCard } from './EntitiesCard';
import { LiveFeedPanel } from './LiveFeedPanel';
import { CurrentMoodCard } from './mood/CurrentMoodCard';
import { MoodScoreBars } from './mood/MoodScoreBars';
import { EmotionMusicController } from './music/EmotionMusicController';
import { PrivacyNote } from './PrivacyNote';
import { StatusBadge } from './StatusBadge';
import { TopBar } from './TopBar';
import { LaunchOverlay } from './LaunchOverlay';

const getDetectedEmotionConfidence = (label: string, metrics: AffectMetric[], faceDetected: boolean) => {
  if (!faceDetected) return 0;

  const mood = normalizeEmotionLabel(label);
  if (!mood) return 0;

  if (mood === 'neutral') {
    const strongestExpression = Math.max(...metrics.map((metric) => metric.value / 100), 0);
    return Math.max(0, Math.min(1, 1 - strongestExpression));
  }

  const metric = metrics.find((item) => normalizeEmotionLabel(item.label) === mood);
  return Math.max(0, Math.min(1, (metric?.value ?? 0) / 100));
};

export function AppShell() {
  const [sessionActive, setSessionActive] = useState(false);
  const vision = useVisionSystem();

  const emotionConfidence = getDetectedEmotionConfidence(
    vision.expressionLabel,
    vision.affectMetrics,
    vision.faceModeState.faceDetected,
  );

  // Single source of truth for music and mood, owned here so AppShell can
  // apply mood CSS variables at the root while passing state down to the controller UI.
  const musicState = useEmotionMusicController({
    detectedEmotion: vision.expressionLabel,
    confidence: emotionConfidence,
    faceDetected: vision.faceModeState.faceDetected,
    affectMetrics: vision.affectMetrics,
    sessionActive,
  });

  const handleLaunchSession = useCallback(() => {
    setSessionActive(true);
    vision.syncSystem();
    if (!musicState.isPlaying) {
      musicState.togglePlayPause();
    }
  }, [vision, musicState]);

  const moodStyle = buildMoodStyle(musicState.currentMood);

  return (
    <main
      className="vision-sync-app min-h-screen overflow-x-hidden bg-[#050505] text-zinc-100 selection:bg-red-900/50 selection:text-white"
      style={moodStyle}
    >
      <div className="app-atmosphere" />

      {/* Initial gesture shield for seamless browser autoplay */}
      {!sessionActive && <LaunchOverlay onLaunch={handleLaunchSession} />}

      <div className="relative z-10 flex min-h-screen flex-col">
        <TopBar
          onSync={vision.syncSystem}
          onRemix={musicState.skipSong}
          systemState={vision.systemState}
          cameraState={vision.cameraState}
          autoSyncEnabled={musicState.autoSyncEnabled}
          isPlaying={musicState.isPlaying}
          musicMode={musicState.musicMode}
          onToggleMusicMode={musicState.toggleMusicMode}
        />

        <section className="vision-layout">
          <div className="layout-current">
            <CurrentMoodCard
              stateLabel={vision.expressionLabel}
              confidence={emotionConfidence}
              currentMood={musicState.currentMood}
              autoSyncEnabled={musicState.autoSyncEnabled}
              faceDetected={vision.faceModeState.faceDetected}
              stableMood={musicState.stableEmotion}
              holdProgress={musicState.holdProgress}
              candidateMood={musicState.candidateMood}
              candidateTargetMood={musicState.candidateTargetMood}
              musicMode={musicState.musicMode}
              onToggleMusicMode={musicState.toggleMusicMode}
            />
          </div>

          <div className="layout-camera">
            <LiveFeedPanel
              videoRef={vision.videoRef}
              systemState={vision.systemState}
              cameraState={vision.cameraState}
              detectionState={vision.detectionState}
              faceModeState={vision.faceModeState}
              uiState={vision.uiState}
              expressionLabel={vision.expressionLabel}
              confidence={emotionConfidence}
              onStopSystem={vision.stopSystem}
            />
          </div>

          <aside className="layout-music">
            <EmotionMusicController
              detectedEmotion={vision.expressionLabel}
              faceDetected={vision.faceModeState.faceDetected}
              cameraPermission={vision.cameraState.permissionState}
              musicState={musicState}
            />
          </aside>

          <div className="layout-scores">
            <MoodScoreBars metrics={vision.affectMetrics} stateLabel={vision.expressionLabel} />
          </div>

          <div className="layout-status">
            <StatusBadge systemState={vision.systemState} cameraState={vision.cameraState} />
            <BiometricScanCard active={vision.faceModeState.landmarksActive} points={vision.faceModeState.faceMeshPoints} />
          </div>

          <div className="layout-entities">
            <EntitiesCard entities={vision.detectionState.detectedEntities} />
          </div>

          <div className="layout-privacy">
            <PrivacyNote />
          </div>
        </section>
      </div>
    </main>
  );
}
