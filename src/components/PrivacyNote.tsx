import { Info, ShieldCheck } from 'lucide-react';
import { GlassCard } from './ui/GlassCard';

export function PrivacyNote() {
  return (
    <GlassCard className="privacy-note" eyebrow="Privacy" title="Local camera intelligence">
      <div className="space-y-3 text-sm leading-relaxed text-zinc-400">
        <p className="flex gap-3">
          <ShieldCheck size={18} className="mt-0.5 shrink-0 mood-badge" />
          <span>Your webcam is used only for live emotion detection. Frames are not stored.</span>
        </p>
        <p className="flex gap-3">
          <Info size={18} className="mt-0.5 shrink-0 text-zinc-300" />
          <span>Emotion detection is an estimate, and manual mood control is always available.</span>
        </p>
      </div>
    </GlassCard>
  );
}
