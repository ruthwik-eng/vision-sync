import { Volume2, VolumeX } from 'lucide-react';
import type { AudioProfile } from '../types/vision';
import { PanelFrame } from './PanelFrame';

type AudioProfileCardProps = {
  profile: AudioProfile;
  onStartAudio: () => void;
  onStopAudio: () => void;
};

export function AudioProfileCard({ profile, onStartAudio, onStopAudio }: AudioProfileCardProps) {
  const bars = profile.enabled ? [24, 38, 18, 42, 30, 46, 22, 36, 16, 28, 12] : [18, 31, 13, 26, 38, 21, 29, 16, 34, 24, 12];

  return (
    <PanelFrame title="Audio Profile">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="terminal-line">{profile.description}</p>
          <p className="mt-3 text-[10px] uppercase tracking-[0.2em] text-zinc-600">
            Mood source <span className="text-zinc-400">{profile.label}</span>
          </p>
        </div>
        <button
          className="icon-action shrink-0"
          type="button"
          aria-label={profile.enabled ? 'Stop emotion audio' : 'Start emotion audio'}
          onClick={profile.enabled ? onStopAudio : onStartAudio}
        >
          {profile.enabled ? <Volume2 size={15} /> : <VolumeX size={15} />}
        </button>
      </div>
      <div className="mt-4 flex h-10 items-end gap-1.5 opacity-70" aria-hidden="true">
        {bars.map((height, index) => (
          <span key={`${height}-${index}`} className="w-px bg-zinc-300/50" style={{ height }} />
        ))}
      </div>
    </PanelFrame>
  );
}
