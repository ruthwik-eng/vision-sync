import type { ReactNode } from 'react';

type GlassCardProps = {
  children: ReactNode;
  className?: string;
  title?: string;
  eyebrow?: string;
};

export function GlassCard({ children, className = '', title, eyebrow }: GlassCardProps) {
  return (
    <section className={`glass-card ${className}`}>
      {(title || eyebrow) && (
        <div className="mb-4 flex items-start justify-between gap-4">
          <div className="min-w-0">
            {eyebrow && <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-zinc-500">{eyebrow}</p>}
            {title && <h2 className="mt-1 text-base font-semibold tracking-normal text-zinc-100">{title}</h2>}
          </div>
          <span className="mt-2 h-px min-w-10 flex-1 bg-white/10" />
        </div>
      )}
      {children}
    </section>
  );
}
