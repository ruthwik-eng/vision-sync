import type { AffectMetric } from '../types/vision';
import { PanelFrame } from './PanelFrame';

type AffectiveStateCardProps = {
  stateLabel: string;
  metrics: AffectMetric[];
};

export function AffectiveStateCard({ stateLabel, metrics }: AffectiveStateCardProps) {
  return (
    <PanelFrame title="Affective State">
      <p className="text-4xl font-semibold uppercase tracking-[0.08em] text-zinc-100">{stateLabel}</p>
      <p className="mt-1 text-[10px] uppercase tracking-[0.22em] text-zinc-600">visual expression readout</p>

      <div className="mt-5 space-y-3">
        {metrics.map((metric) => (
          <div key={metric.label} className="grid grid-cols-[86px_1fr_30px] items-center gap-3 text-[10px] uppercase tracking-[0.16em] text-zinc-500">
            <span>{metric.label}</span>
            <span className="h-px overflow-hidden bg-white/10">
              <span className="block h-px bg-zinc-200/70" style={{ width: `${metric.value}%` }} />
            </span>
            <span className="text-right text-zinc-400">{metric.value}</span>
          </div>
        ))}
      </div>
    </PanelFrame>
  );
}
