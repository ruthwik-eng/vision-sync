import type { FaceLandmark } from '../types/vision';
import { PanelFrame } from './PanelFrame';

type DottedPoint = {
  id: string;
  x: number;
  y: number;
  opacity: number;
  radius: number;
};

const createReferencePointCloud = (): DottedPoint[] => {
  const points: DottedPoint[] = [];
  const add = (x: number, y: number, opacity = 0.48, radius = 0.55) => {
    points.push({ id: `ref-${points.length}`, x, y, opacity, radius });
  };

  for (let row = 0; row < 21; row += 1) {
    const y = 13 + row * 4.5;
    const width = 8 + Math.sin((row / 20) * Math.PI) * 36;
    const count = Math.max(3, Math.floor(width / 3.2));

    for (let column = 0; column < count; column += 1) {
      const t = count === 1 ? 0.5 : column / (count - 1);
      const x = 50 - width / 2 + width * t;
      const cheekFade = Math.abs(t - 0.5) * 0.24;
      add(x, y, 0.34 + (1 - cheekFade) * 0.26, row % 4 === 0 ? 0.62 : 0.48);
    }
  }

  [
    [37, 39],
    [41, 37],
    [45, 38],
    [55, 38],
    [59, 37],
    [63, 39],
    [42, 57],
    [46, 59],
    [50, 60],
    [54, 59],
    [58, 57],
    [42, 72],
    [46, 75],
    [50, 76],
    [54, 75],
    [58, 72],
    [35, 25],
    [41, 22],
    [59, 22],
    [65, 25],
  ].forEach(([x, y]) => add(x, y, 0.82, 0.72));

  return points;
};

const normalizeLivePoints = (points: FaceLandmark[]): DottedPoint[] => {
  if (points.length === 0) {
    return createReferencePointCloud();
  }

  const xs = points.map((point) => point.x);
  const ys = points.map((point) => point.y);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  const width = Math.max(0.001, maxX - minX);
  const height = Math.max(0.001, maxY - minY);

  return points.map((point) => {
    const normalizedX = (point.x - minX) / width;
    const normalizedY = (point.y - minY) / height;
    const depth = Math.max(0.24, Math.min(0.85, 0.62 - Math.abs(point.z ?? 0) * 1.8));

    return {
      id: `live-${point.id}`,
      x: 17 + normalizedX * 66,
      y: 10 + normalizedY * 96,
      opacity: depth,
      radius: point.id % 11 === 0 ? 0.58 : 0.42,
    };
  });
};

export function BiometricScanCard({ active, points }: { active: boolean; points: FaceLandmark[] }) {
  const cloud = normalizeLivePoints(points);

  return (
    <PanelFrame title="Face Signal">
      <div className="mood-scan-border relative mx-auto aspect-[4/3] w-full overflow-hidden rounded-[22px] border border-white/10 bg-zinc-400/[0.035]">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_45%,rgba(255,255,255,0.12),transparent_42%)]" />
        <svg className="relative h-full w-full opacity-95" viewBox="0 0 100 120" aria-hidden="true">
          <rect x="0.5" y="0.5" width="99" height="119" fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="0.45" />
          {cloud.map((point) => (
            <circle
              key={point.id}
              cx={point.x}
              cy={point.y}
              r={point.radius}
              fill={`rgba(245,245,245,${point.opacity})`}
            />
          ))}
        </svg>
      </div>

      <div className="mt-3 flex items-center justify-between text-xs text-zinc-500">
        <span>Point Cloud</span>
        <span className={active ? 'mood-badge' : 'text-zinc-600'}>{active ? 'Live' : 'Standby'}</span>
      </div>
    </PanelFrame>
  );
}
