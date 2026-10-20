import type { DetectedEntity } from '../types/vision';
import { PanelFrame } from './PanelFrame';

type EntitiesCardProps = {
  entities: DetectedEntity[];
};

export function EntitiesCard({ entities }: EntitiesCardProps) {
  return (
    <PanelFrame title="Face Detection">
      {entities.length === 0 ? (
        <p className="text-sm leading-relaxed text-zinc-500">Waiting for a person signal from the vision layer.</p>
      ) : (
        <ul className="space-y-3">
          {entities.map((entity) => (
            <li key={entity.id} className="flex items-center justify-between gap-4 rounded-2xl border border-white/10 bg-white/[0.035] px-3 py-2 text-sm text-zinc-300">
              <span className="flex min-w-0 items-center gap-3">
                <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-zinc-300" />
                <span className="truncate">{entity.label}</span>
              </span>
              <span className="shrink-0 text-zinc-500">{Math.round(entity.confidence * 100)}%</span>
            </li>
          ))}
        </ul>
      )}
    </PanelFrame>
  );
}
