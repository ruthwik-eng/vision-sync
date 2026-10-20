import { Maximize2, RefreshCw, RadioTower, Shuffle } from 'lucide-react';
import type { CameraState, SystemState } from '../types/vision';

type TopBarProps = {
  onSync: () => void;
  onRemix: () => void;
  systemState: SystemState;
  cameraState: CameraState;
  autoSyncEnabled: boolean;
  isPlaying: boolean;
  musicMode?: 'match' | 'shifter';
  onToggleMusicMode?: () => void;
};

export function TopBar({
  onSync,
  onRemix,
  systemState,
  cameraState,
  autoSyncEnabled,
  isPlaying,
  musicMode = 'match',
  onToggleMusicMode,
}: TopBarProps) {
  const cameraLabel = cameraState.streamActive ? 'Camera Live' : cameraState.permissionState === 'denied' ? 'Camera Off' : 'Mock Feed';
  const playbackLabel = isPlaying ? 'Playing' : 'Paused';

  const requestFullscreen = () => {
    if (!document.fullscreenElement) {
      void document.documentElement.requestFullscreen?.();
      return;
    }

    void document.exitFullscreen?.();
  };

  return (
    <header className="top-navbar">
      <div className="brand-lockup">
        <div className="brand-mark">VS</div>
        <div className="min-w-0">
          <h1>Vision Sync</h1>
          <p>AI Emotion Music Engine</p>
        </div>
      </div>

      <div className="status-cluster" aria-label="System status">
        <StatusPill online={cameraState.streamActive} label={cameraLabel} />
        <StatusPill online={autoSyncEnabled} label={`Auto Sync ${autoSyncEnabled ? 'ON' : 'OFF'}`} />
        <button
          type="button"
          onClick={onToggleMusicMode}
          className={`status-pill cursor-pointer transition hover:border-white/25 active:scale-[0.98] ${
            musicMode === 'shifter' ? 'is-online text-purple-200 border-purple-400/40 bg-purple-500/10' : ''
          }`}
          title="Click to toggle between Match Mood and Mood Shifter"
        >
          <span className={`status-dot ${musicMode === 'shifter' ? 'bg-purple-400 shadow-[0_0_8px_#c084fc]' : ''}`} />
          {musicMode === 'shifter' ? 'Mood Shifter' : 'Match Mood'}
        </button>
        <StatusPill online={systemState.playing && isPlaying} label={playbackLabel} />
      </div>

      <div className="top-actions">
        <button className="hud-action optional-top-action" type="button" onClick={onRemix}>
          <Shuffle size={14} />
          Remix
        </button>
        <button className="hud-action optional-top-action" type="button">
          <RadioTower size={14} />
          Device
        </button>
        <button className="icon-action" type="button" aria-label="Refresh system" onClick={onSync}>
          <RefreshCw size={15} />
        </button>
        <button className="icon-action" type="button" aria-label="Fullscreen" onClick={requestFullscreen}>
          <Maximize2 size={15} />
        </button>
      </div>
    </header>
  );
}

function StatusPill({ online, label }: { online: boolean; label: string }) {
  return (
    <span className={`status-pill ${online ? 'is-online' : ''}`}>
      <span className={`status-dot ${online ? 'is-online' : ''}`} />
      {label}
    </span>
  );
}
