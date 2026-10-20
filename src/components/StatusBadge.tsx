import type { CameraState, SystemState } from '../types/vision';

type StatusBadgeProps = {
  systemState: SystemState;
  cameraState: CameraState;
};

export function StatusBadge({ systemState, cameraState }: StatusBadgeProps) {
  const label = systemState.connected && systemState.playing ? 'Connected & Playing' : 'Disconnected';

  return (
    <section className="glass-card status-card">
      <div className="flex items-center justify-between gap-4">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-zinc-500">System Status</p>
          <p className="mt-2 text-base font-semibold text-zinc-100">{label}</p>
        </div>
        <span className={`status-dot ${systemState.connected ? 'is-online' : ''}`} />
      </div>
      <div className="mt-4 grid grid-cols-2 gap-2 text-xs text-zinc-400">
        <span className="rounded-2xl border border-white/10 bg-white/[0.035] px-3 py-2">
          Scan {systemState.scanning ? 'active' : 'idle'}
        </span>
        <span className="rounded-2xl border border-white/10 bg-white/[0.035] px-3 py-2">
          {cameraState.streamActive ? 'Camera live' : 'Preview feed'}
        </span>
      </div>
    </section>
  );
}
