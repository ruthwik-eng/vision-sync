import { Radio, ToggleLeft, ToggleRight } from 'lucide-react';

type AutoSyncToggleProps = {
  enabled: boolean;
  onToggle: () => void;
  message: string;
};

export function AutoSyncToggle({ enabled, onToggle, message }: AutoSyncToggleProps) {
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

      <p className="col-span-full text-xs leading-relaxed text-zinc-500">{message}</p>
    </div>
  );
}
