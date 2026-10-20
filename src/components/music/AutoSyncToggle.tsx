import { Radio, ToggleLeft, ToggleRight } from 'lucide-react';

type AutoSyncToggleProps = {
  enabled: boolean;
  onToggle: () => void;
  message: string;
  holdProgress?: number;
};

export function AutoSyncToggle({ enabled, onToggle, message, holdProgress }: AutoSyncToggleProps) {
  return (
    <div className={`auto-sync-panel ${enabled ? 'is-enabled' : ''}`}>
      <div className="flex min-w-0 items-center gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl border border-white/10 bg-white/[0.05]">
          <Radio size={18} className={enabled ? 'mood-badge' : 'text-zinc-500'} />
        </span>
        <div className="min-w-0">
          <p className="text-sm font-semibold text-zinc-100">Auto Sync</p>
          <p className="truncate text-xs text-zinc-500">
            {enabled ? 'AI is controlling the music' : 'Manual mode active'}
          </p>
        </div>
      </div>

      <button
        className="auto-sync-switch"
        type="button"
        role="switch"
        aria-checked={enabled}
        title={enabled ? 'Turn Auto Sync off' : 'Turn Auto Sync on'}
        onClick={onToggle}
      >
        <span>{enabled ? 'ON' : 'OFF'}</span>
        {enabled ? <ToggleRight size={20} /> : <ToggleLeft size={20} />}
      </button>

      {enabled && holdProgress !== undefined && holdProgress > 0 && holdProgress < 1 && (
        <div className="col-span-full space-y-1 my-1">
          <div className="flex justify-between text-[11px] text-zinc-400">
            <span>Hold expression to switch</span>
            <span className="font-semibold text-zinc-200">{Math.round(holdProgress * 100)}%</span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full rounded-full transition-all duration-100"
              style={{
                width: `${holdProgress * 100}%`,
                background: 'var(--mood-primary)',
                boxShadow: '0 0 10px var(--mood-primary)',
              }}
            />
          </div>
        </div>
      )}

      <p className="col-span-full text-xs leading-relaxed text-zinc-500">{message}</p>
    </div>
  );
}
