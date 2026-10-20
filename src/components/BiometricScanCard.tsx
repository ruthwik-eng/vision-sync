import { useRef, useEffect, useCallback } from 'react';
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
      x: 17 + (1 - normalizedX) * 66,
      y: 10 + normalizedY * 96,
      opacity: depth,
      radius: point.id % 11 === 0 ? 0.58 : 0.42,
    };
  });
};

/** Viewbox dimensions matching the original SVG viewBox="0 0 100 120" */
const VIEW_W = 100;
const VIEW_H = 120;

export function BiometricScanCard({ active, points }: { active: boolean; points: FaceLandmark[] }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const draw = useCallback(
    (cloud: DottedPoint[]) => {
      const canvas = canvasRef.current;
      if (!canvas) return;

      const dpr = window.devicePixelRatio || 1;
      const cssW = canvas.clientWidth;
      const cssH = canvas.clientHeight;

      // Size the backing store to match physical pixels
      canvas.width = cssW * dpr;
      canvas.height = cssH * dpr;

      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.scale(dpr, dpr);

      // Map from viewBox coordinates to CSS-pixel coordinates
      const scaleX = cssW / VIEW_W;
      const scaleY = cssH / VIEW_H;

      // Clear
      ctx.clearRect(0, 0, cssW, cssH);

      // Inner border (matches the old SVG <rect>)
      ctx.strokeStyle = 'rgba(255,255,255,0.08)';
      ctx.lineWidth = 0.45 * Math.min(scaleX, scaleY);
      ctx.strokeRect(
        0.5 * scaleX,
        0.5 * scaleY,
        99 * scaleX,
        119 * scaleY,
      );

      // Draw each point as a filled circle
      const TWO_PI = Math.PI * 2;
      for (let i = 0; i < cloud.length; i++) {
        const p = cloud[i];
        ctx.fillStyle = `rgba(245,245,245,${p.opacity})`;
        ctx.beginPath();
        ctx.arc(p.x * scaleX, p.y * scaleY, p.radius * Math.min(scaleX, scaleY), 0, TWO_PI);
        ctx.fill();
      }
    },
    [],
  );

  useEffect(() => {
    const cloud = normalizeLivePoints(points);
    draw(cloud);
  }, [points, draw]);

  return (
    <PanelFrame title="Face Signal">
      <div className="mood-scan-border relative mx-auto aspect-[4/3] w-full overflow-hidden rounded-[22px] border border-white/10 bg-zinc-400/[0.035]">
        {/* Radial gradient overlay */}
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_45%,rgba(255,255,255,0.12),transparent_42%)]" />
        <canvas
          ref={canvasRef}
          className="relative h-full w-full"
          style={{ width: '100%', height: '100%', opacity: 0.95 }}
          aria-hidden="true"
        />
      </div>

      <div className="mt-3 flex items-center justify-between text-xs text-zinc-500">
        <span>Point Cloud</span>
        <span className={active ? 'mood-badge' : 'text-zinc-600'}>{active ? 'Live' : 'Standby'}</span>
      </div>
    </PanelFrame>
  );
}
