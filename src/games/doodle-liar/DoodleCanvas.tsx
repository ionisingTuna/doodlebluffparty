import { useEffect, useRef, useState, type PointerEvent } from "react";
import type { Stroke } from "./logic";

const SIZE = 1000;
const MAX_POINTS = 900;
const MIN_LENGTH = 30;

const toPath = (points: number[]) => {
  const pairs: string[] = [];
  for (let i = 0; i + 1 < points.length; i += 2) pairs.push(`${points[i]},${points[i + 1]}`);
  return pairs.join(" ");
};

function pathLength(points: number[]) {
  let total = 0;
  for (let i = 2; i + 1 < points.length; i += 2) {
    total += Math.hypot(
      (points[i] ?? 0) - (points[i - 2] ?? 0),
      (points[i + 1] ?? 0) - (points[i - 1] ?? 0),
    );
  }
  return total;
}

export function DoodleCanvas({
  strokes,
  colorOf,
  canDraw,
  myColor,
  onStroke,
}: {
  strokes: Stroke[];
  colorOf: (playerId: string) => string;
  canDraw: boolean;
  myColor: string;
  onStroke: (points: number[]) => Promise<boolean>;
}) {
  const svgRef = useRef<SVGSVGElement>(null);
  const pointsRef = useRef<number[]>([]);
  const pointerRef = useRef<number | null>(null);
  const [live, setLive] = useState<number[] | null>(null);

  // Our stroke has arrived from the server (or the turn moved on): drop the local copy.
  useEffect(() => {
    pointerRef.current = null;
    pointsRef.current = [];
    setLive(null);
  }, [strokes.length]);

  const locate = (e: PointerEvent): [number, number] => {
    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0) return [0, 0];
    const clamp = (n: number) => Math.max(0, Math.min(SIZE, Math.round(n)));
    return [
      clamp(((e.clientX - rect.left) / rect.width) * SIZE),
      clamp(((e.clientY - rect.top) / rect.height) * SIZE),
    ];
  };

  const down = (e: PointerEvent<SVGSVGElement>) => {
    if (!canDraw || live !== null || pointerRef.current !== null || !e.isPrimary || e.button !== 0) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    pointerRef.current = e.pointerId;
    pointsRef.current = locate(e);
    setLive(pointsRef.current);
  };

  const move = (e: PointerEvent<SVGSVGElement>) => {
    if (pointerRef.current !== e.pointerId) return;
    e.preventDefault();
    const [x, y] = locate(e);
    const pts = pointsRef.current;
    const lastX = pts[pts.length - 2] ?? x;
    const lastY = pts[pts.length - 1] ?? y;
    if (Math.hypot(x - lastX, y - lastY) < 6 || pts.length >= MAX_POINTS * 2) return;
    pointsRef.current = [...pts, x, y];
    setLive(pointsRef.current);
  };

  const up = (e: PointerEvent<SVGSVGElement>) => {
    if (pointerRef.current !== e.pointerId) return;
    move(e);
    pointerRef.current = null;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
    const pts = pointsRef.current;
    if (pathLength(pts) < MIN_LENGTH) {
      setLive(null);
      return;
    }
    void onStroke(pts)
      .then((ok) => {
        if (!ok) setLive(null);
      })
      .catch(() => setLive(null));
  };

  const cancel = (e: PointerEvent<SVGSVGElement>) => {
    if (pointerRef.current !== e.pointerId) return;
    pointerRef.current = null;
    pointsRef.current = [];
    setLive(null);
  };

  return (
    <svg
      ref={svgRef}
      viewBox={`0 0 ${SIZE} ${SIZE}`}
      role="img"
      aria-label="Shared drawing"
      data-testid="doodle-canvas"
      className="pop aspect-square w-full touch-none rounded-3xl border-3 border-foreground bg-card select-none"
      style={{ cursor: canDraw ? "crosshair" : "default", touchAction: "none", userSelect: "none" }}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={cancel}
      onLostPointerCapture={cancel}
    >
      {strokes.map((stroke, i) => (
        <polyline
          key={i}
          points={toPath(stroke.points)}
          fill="none"
          stroke={colorOf(stroke.playerId)}
          strokeWidth={12}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ))}
      {live && (
        <polyline
          points={toPath(live)}
          fill="none"
          stroke={myColor}
          strokeWidth={12}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
    </svg>
  );
}
