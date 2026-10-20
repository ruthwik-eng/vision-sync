import type { ReactNode } from 'react';

type PanelFrameProps = {
  title: string;
  children: ReactNode;
  className?: string;
};

export function PanelFrame({ title, children, className = '' }: PanelFrameProps) {
  return (
    <section className={`panel-frame glass-card ${className}`}>
      <div className="mb-4 flex items-start justify-between gap-3">
        <h2 className="text-base font-semibold tracking-normal text-zinc-100">{title}</h2>
        <span className="mt-3 h-px flex-1 bg-white/10" />
      </div>
      {children}
    </section>
  );
}
