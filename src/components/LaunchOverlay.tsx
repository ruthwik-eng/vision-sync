import { Disc3, Play, ShieldCheck, Sparkles, Zap } from 'lucide-react';

type LaunchOverlayProps = {
  onLaunch: () => void;
};

export function LaunchOverlay({ onLaunch }: LaunchOverlayProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-md animate-in fade-in duration-300">
      <div className="relative w-full max-w-xl overflow-hidden rounded-[28px] border border-white/15 bg-gradient-to-b from-zinc-900/90 to-black/95 p-6 sm:p-8 shadow-[0_0_80px_rgba(0,0,0,0.9),0_0_40px_var(--mood-bg-glow)]">
        {/* Glow accent */}
        <div className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-emerald-500/10 blur-3xl" />
        <div className="pointer-events-none absolute -left-16 -bottom-16 h-48 w-48 rounded-full bg-purple-500/10 blur-3xl" />

        <div className="relative text-center">
          <div className="mx-auto mb-4 grid h-16 w-16 place-items-center rounded-3xl border border-white/15 bg-white/[0.05] shadow-[0_0_30px_rgba(255,255,255,0.08)]">
            <Disc3 className="animate-spin text-zinc-100" size={32} />
          </div>

          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-zinc-400">
            Tollywood Mood Sync
          </p>
          <h1 className="mt-1 text-3xl sm:text-4xl font-extrabold tracking-tight text-white">
            VISION SYNC
          </h1>
          <p className="mt-2 text-sm text-zinc-400 max-w-md mx-auto leading-relaxed">
            AI-powered affective computing that detects your facial expressions in real-time and streams matching Tollywood music.
          </p>

          <div className="my-6 grid grid-cols-1 sm:grid-cols-3 gap-3 text-left text-xs">
            <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-3">
              <Zap className="mb-2 text-amber-400" size={16} />
              <p className="font-semibold text-zinc-200">True Autoplay</p>
              <p className="mt-0.5 text-zinc-500 text-[11px]">Unlocks audio context for uninterrupted playback.</p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-3">
              <Sparkles className="mb-2 text-purple-400" size={16} />
              <p className="font-semibold text-zinc-200">Mood Shifter</p>
              <p className="mt-0.5 text-zinc-500 text-[11px]">Elevates stress & sadness into joy & calm.</p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-3">
              <ShieldCheck className="mb-2 text-emerald-400" size={16} />
              <p className="font-semibold text-zinc-200">Local Privacy</p>
              <p className="mt-0.5 text-zinc-500 text-[11px]">100% on-device MediaPipe vision analysis.</p>
            </div>
          </div>

          <button
            type="button"
            onClick={onLaunch}
            className="group relative inline-flex w-full items-center justify-center gap-3 rounded-full bg-white px-6 py-4 text-sm font-bold text-black shadow-[0_0_35px_rgba(255,255,255,0.35)] transition-all duration-300 hover:scale-[1.02] hover:bg-zinc-100 hover:shadow-[0_0_50px_rgba(255,255,255,0.5)] active:scale-[0.98]"
          >
            <Play size={16} className="fill-black" />
            <span>Launch Vision Sync & Start Autoplay</span>
          </button>

          <p className="mt-3 text-[11px] text-zinc-500">
            Clicking unlocks your browser's audio permissions so songs transition automatically without interruption.
          </p>
        </div>
      </div>
    </div>
  );
}
