import type { RefObject } from 'react';
import { Eye, ScanFace } from 'lucide-react';
import { moodThemeMap } from '../data/moodThemeMap';
import { normalizeEmotionLabel } from '../types/music';
import type { CameraState, DetectionState, FaceModeState, SystemState, UiState } from '../types/vision';
import { SystemActionButton } from './SystemActionButton';

type LiveFeedPanelProps = {
  videoRef: RefObject<HTMLVideoElement | null>;
  systemState: SystemState;
  cameraState: CameraState;
  detectionState: DetectionState;
  faceModeState: FaceModeState;
  uiState: UiState;
  expressionLabel: string | null;
  confidence: number;
  onStopSystem: () => void;
};

export function LiveFeedPanel({
  videoRef,
  systemState,
  cameraState,
  detectionState,
  faceModeState,
  uiState,
  expressionLabel,
  confidence,
  onStopSystem,
}: LiveFeedPanelProps) {
  const active = !systemState.stopped;
  const detectedMood = normalizeEmotionLabel(expressionLabel);
  const theme = moodThemeMap[detectedMood ?? 'neutral'];
  const confidencePercent = faceModeState.faceDetected ? Math.round(confidence * 100) : 0;
  const moodLabel = faceModeState.faceDetected && detectedMood ? theme.label : expressionLabel || 'Searching';
  const faceBox = faceModeState.faceMeshPoints.length
    ? faceModeState.faceMeshPoints.reduce(
        (box, point) => ({
          minX: Math.min(box.minX, point.x),
          minY: Math.min(box.minY, point.y),
          maxX: Math.max(box.maxX, point.x),
          maxY: Math.max(box.maxY, point.y),
        }),
        { minX: 1, minY: 1, maxX: 0, maxY: 0 },
      )
    : null;

  return (
    <section className="camera-hero mood-reactive-card" style={{ boxShadow: `0 24px 90px rgba(0, 0, 0, 0.45), 0 0 70px ${theme.glow}` }}>
      <SystemActionButton disabled={!uiState.stopSystemEnabled} onClick={onStopSystem} />

      <div className="camera-stage">
        <div className="camera-mood-aura" style={{ background: theme.glow }} />

        <video
          ref={videoRef}
          className="camera-video"
          muted
          playsInline
          autoPlay
        />
        {!cameraState.streamActive && <MockAmbientFeed active={active} />}

        <div className="camera-vignette" />
        {cameraState.scanlineEnabled && <div className="scanline-overlay" />}
        <div className="static-noise pointer-events-none absolute inset-0 opacity-[0.08] mix-blend-screen" />

        {uiState.overlaysVisible && (
          <>
            <HudCorners />
            <AlignmentGrid />

            <div className="camera-chip camera-chip-source">
              <Eye size={15} className="mood-badge" />
              <span>{cameraState.streamActive ? 'Live camera' : 'Preview mode'}</span>
            </div>

            <div className="camera-chip camera-chip-mood">
              <ScanFace size={15} className="mood-badge" />
              <span>MOOD: {moodLabel}</span>
            </div>

            {detectionState.personPresent && active && faceBox && (
              <div
                className="face-lock-badge"
                style={{
                  left: `${(1 - (faceBox.minX + faceBox.maxX) / 2) * 100}%`,
                  top: `${Math.max(8, faceBox.minY * 100 - 7)}%`,
                  transform: 'translateX(-50%)',
                }}
              >
                FACE LOCKED | PERSON 94%
              </div>
            )}

            <div className="camera-readout">
              <span className="status-dot is-online" />
              <span>{faceModeState.trackingStatus === 'locked' ? 'Face locked' : faceModeState.trackingStatus}</span>
              <span className="hidden h-px w-12 bg-white/18 sm:block" />
              <span>{confidencePercent}% confidence</span>
            </div>
          </>
        )}

        {systemState.stopped && (
          <div className="absolute inset-0 z-40 grid place-items-center bg-black/72 p-6 text-center backdrop-blur-md">
            <div className="rounded-[24px] border border-red-400/20 bg-black/60 px-8 py-6 shadow-2xl">
              <p className="text-sm font-semibold text-red-100">System halted</p>
              <p className="mt-2 text-sm text-zinc-400">Press sync in the top bar to re-arm the vision layer.</p>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

function MockAmbientFeed({ active }: { active: boolean }) {
  return (
    <div className={`ambient-feed absolute inset-0 ${active ? 'is-active' : ''}`}>
      <div className="feed-depth-line top-[28%]" />
      <div className="feed-depth-line top-[51%]" />
      <div className="feed-depth-line top-[73%]" />
      <div className="feed-human-shape" />
      <div className="feed-shadow" />
    </div>
  );
}

function HudCorners() {
  return (
    <>
      <span className="hud-corner left-5 top-5 border-l border-t" />
      <span className="hud-corner right-5 top-5 border-r border-t" />
      <span className="hud-corner bottom-5 left-5 border-b border-l" />
      <span className="hud-corner bottom-5 right-5 border-b border-r" />
    </>
  );
}

function AlignmentGrid() {
  return (
    <>
      <div className="absolute left-1/2 top-0 h-full w-px bg-white/[0.025]" />
      <div className="absolute left-0 top-1/2 h-px w-full bg-white/[0.025]" />
      <div className="absolute left-[19%] top-[15%] h-[70%] w-px bg-white/[0.018]" />
      <div className="absolute right-[19%] top-[15%] h-[70%] w-px bg-white/[0.018]" />
    </>
  );
}
