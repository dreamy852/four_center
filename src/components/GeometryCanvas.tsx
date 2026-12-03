import React, { useCallback, useEffect, useRef } from 'react';
import { EvaluatedSystem, NumPoint } from '../math/exactEngine';

interface GeometryCanvasProps {
  pts: EvaluatedSystem;
  showCircles: boolean;
  fitSignal: number;
}

interface ViewState {
  cx: number;
  cy: number;
  scale: number;
  autoFit: boolean;
}

function niceGridStep(pxPerUnit: number): number {
  const minPx = 56;
  const raw = minPx / Math.max(pxPerUnit, 1e-6);
  const pow10 = Math.pow(10, Math.floor(Math.log10(raw)));
  const norm = raw / pow10;
  if (norm < 1.5) return 1 * pow10;
  if (norm < 3.5) return 2 * pow10;
  if (norm < 7.5) return 5 * pow10;
  return 10 * pow10;
}

function formatAxisLabel(val: number): string {
  if (Math.abs(val) < 1e-9) return '0';
  if (Math.abs(val) >= 10000 || (Math.abs(val) > 0 && Math.abs(val) < 0.01)) {
    return val.toExponential(1);
  }
  return Number(val.toPrecision(4)).toString();
}

export const GeometryCanvas: React.FC<GeometryCanvasProps> = ({
  pts,
  showCircles,
  fitSignal,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const viewRef = useRef<ViewState>({ cx: 0, cy: 0, scale: 1, autoFit: true });
  const dragRef = useRef<{ active: boolean; lastX: number; lastY: number }>({
    active: false,
    lastX: 0,
    lastY: 0,
  });

  const computeAutoFit = useCallback(() => {
    const container = containerRef.current;
    if (!container) return;

    const all = [pts.A, pts.B, pts.C, pts.G, pts.I, pts.H, pts.O];
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;

    for (const p of all) {
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.y > maxY) maxY = p.y;
    }

    if (showCircles) {
      const rCircum = Math.hypot(pts.A.x - pts.O.x, pts.A.y - pts.O.y);
      if (Number.isFinite(rCircum) && rCircum > 0) {
        minX = Math.min(minX, pts.O.x - rCircum);
        maxX = Math.max(maxX, pts.O.x + rCircum);
        minY = Math.min(minY, pts.O.y - rCircum);
        maxY = Math.max(maxY, pts.O.y + rCircum);
      }
    }

    const rect = container.getBoundingClientRect();
    const w = Math.max(rect.width, 320);
    const h = Math.max(rect.height, 400);

    const spanX = Math.max(maxX - minX, 1);
    const spanY = Math.max(maxY - minY, 1);

    viewRef.current.cx = (minX + maxX) / 2;
    viewRef.current.cy = (minY + maxY) / 2;
    viewRef.current.scale = Math.min((w * 0.72) / spanX, (h * 0.72) / spanY);
  }, [pts, showCircles]);

  const drawScene = useCallback(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (viewRef.current.autoFit) {
      computeAutoFit();
    }

    const dpr = window.devicePixelRatio || 1;
    const rect = container.getBoundingClientRect();
    const w = Math.max(rect.width, 300);
    const h = Math.max(rect.height, 360);

    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }

    const { cx, cy, scale } = viewRef.current;
    const toScreen = (p: NumPoint): NumPoint => ({
      x: w / 2 + (p.x - cx) * scale,
      y: h / 2 - (p.y - cy) * scale,
    });

    ctx.save();
    ctx.scale(dpr, dpr);

    // Background
    ctx.fillStyle = '#090d16';
    ctx.fillRect(0, 0, w, h);

    // Adaptive Grid
    const step = niceGridStep(scale);
    const leftWorld = cx - w / (2 * scale);
    const rightWorld = cx + w / (2 * scale);
    const bottomWorld = cy - h / (2 * scale);
    const topWorld = cy + h / (2 * scale);

    const startX = Math.floor(leftWorld / step) * step;
    const startY = Math.floor(bottomWorld / step) * step;

    ctx.lineWidth = 1;
    ctx.font = '10px "JetBrains Mono", monospace';

    for (let gx = startX; gx <= rightWorld; gx += step) {
      const sx = w / 2 + (gx - cx) * scale;
      const isAxis = Math.abs(gx) < step * 1e-6;
      ctx.strokeStyle = isAxis ? 'rgba(148, 163, 184, 0.38)' : 'rgba(51, 65, 85, 0.45)';
      ctx.beginPath();
      ctx.moveTo(sx, 0);
      ctx.lineTo(sx, h);
      ctx.stroke();

      if (!isAxis && sx > 20 && sx < w - 24) {
        ctx.fillStyle = 'rgba(148, 163, 184, 0.55)';
        ctx.fillText(formatAxisLabel(gx), sx + 3, h - 8);
      }
    }

    for (let gy = startY; gy <= topWorld; gy += step) {
      const sy = h / 2 - (gy - cy) * scale;
      const isAxis = Math.abs(gy) < step * 1e-6;
      ctx.strokeStyle = isAxis ? 'rgba(148, 163, 184, 0.38)' : 'rgba(51, 65, 85, 0.45)';
      ctx.beginPath();
      ctx.moveTo(0, sy);
      ctx.lineTo(w, sy);
      ctx.stroke();

      if (!isAxis && sy > 18 && sy < h - 18) {
        ctx.fillStyle = 'rgba(148, 163, 184, 0.55)';
        ctx.fillText(formatAxisLabel(gy), 8, sy - 4);
      }
    }

    const sA = toScreen(pts.A);
    const sB = toScreen(pts.B);
    const sC = toScreen(pts.C);
    const sM = toScreen(pts.M);
    const sG = toScreen(pts.G);
    const sI = toScreen(pts.I);
    const sH = toScreen(pts.H);
    const sO = toScreen(pts.O);

    // Optional Circumcircle & Incircle
    if (showCircles) {
      const rA = Math.hypot(pts.A.x - pts.O.x, pts.A.y - pts.O.y);
      const rB = Math.hypot(pts.B.x - pts.O.x, pts.B.y - pts.O.y);
      const rC = Math.hypot(pts.C.x - pts.O.x, pts.C.y - pts.O.y);
      const rCircumWorld = (rA + rB + rC) / 3;
      const rCircumPx = rCircumWorld * scale;

      if (rCircumPx > 1 && rCircumPx < 50000) {
        ctx.save();
        ctx.strokeStyle = 'rgba(192, 132, 252, 0.55)';
        ctx.setLineDash([5, 5]);
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(sO.x, sO.y, rCircumPx, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      const rInWorld = Math.hypot(pts.I.x - pts.M.x, pts.I.y - pts.M.y);
      const rInPx = rInWorld * scale;
      if (rInPx > 1 && rInPx < 50000) {
        ctx.save();
        ctx.strokeStyle = 'rgba(251, 191, 36, 0.55)';
        ctx.setLineDash([4, 4]);
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(sI.x, sI.y, rInPx, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }

    // Euler / Symmetry Axis Line through M, C, G, I, H, O
    const axisPoints = [sM, sC, sG, sI, sH, sO];
    const dx = sC.x - sM.x;
    const dy = sC.y - sM.y;
    const len = Math.hypot(dx, dy);
    if (len > 1e-3) {
      const ux = dx / len;
      const uy = dy / len;
      let minProj = Infinity;
      let maxProj = -Infinity;
      for (const sp of axisPoints) {
        const proj = (sp.x - sM.x) * ux + (sp.y - sM.y) * uy;
        if (proj < minProj) minProj = proj;
        if (proj > maxProj) maxProj = proj;
      }
      const pad = 42;
      const pStart = {
        x: sM.x + ux * (minProj - pad),
        y: sM.y + uy * (minProj - pad),
      };
      const pEnd = {
        x: sM.x + ux * (maxProj + pad),
        y: sM.y + uy * (maxProj + pad),
      };
      ctx.save();
      ctx.strokeStyle = 'rgba(226, 232, 240, 0.4)';
      ctx.setLineDash([6, 4]);
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(pStart.x, pStart.y);
      ctx.lineTo(pEnd.x, pEnd.y);
      ctx.stroke();
      ctx.restore();
    }

    // Triangle ABC Fill & Edges
    ctx.fillStyle = 'rgba(56, 189, 248, 0.14)';
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(sA.x, sA.y);
    ctx.lineTo(sB.x, sB.y);
    ctx.lineTo(sC.x, sC.y);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Right-angle marker at M
    const abLen = Math.hypot(sB.x - sA.x, sB.y - sA.y);
    const mcLen = Math.hypot(sC.x - sM.x, sC.y - sM.y);
    if (abLen > 24 && mcLen > 24) {
      const sq = 9;
      const uABx = ((sB.x - sA.x) / abLen) * sq;
      const uABy = ((sB.y - sA.y) / abLen) * sq;
      const uMCx = ((sC.x - sM.x) / mcLen) * sq;
      const uMCy = ((sC.y - sM.y) / mcLen) * sq;
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.7)';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(sM.x + uABx, sM.y + uABy);
      ctx.lineTo(sM.x + uABx + uMCx, sM.y + uABy + uMCy);
      ctx.lineTo(sM.x + uMCx, sM.y + uMCy);
      ctx.stroke();
    }

    function drawPoint(
      sp: NumPoint,
      label: string,
      color: string,
      radius: number,
      ox: number,
      oy: number
    ) {
      if (!ctx) return;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, radius, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.fill();
      ctx.lineWidth = 1.8;
      ctx.strokeStyle = '#090d16';
      ctx.stroke();

      ctx.font = 'bold 12px "Plus Jakarta Sans", sans-serif';
      ctx.fillStyle = color;
      ctx.fillText(label, sp.x + ox, sp.y + oy);
    }

    // Midpoint & Vertices
    drawPoint(sM, 'M', '#94a3b8', 4, 8, 14);
    drawPoint(sA, 'A', '#38bdf8', 5.5, -16, 14);
    drawPoint(sB, 'B', '#38bdf8', 5.5, 8, 14);
    drawPoint(sC, 'C', '#818cf8', 5.5, 8, -8);

    // Four Centers
    drawPoint(sG, 'G', '#34d399', 5.5, 9, -5);
    drawPoint(sI, 'I', '#fbbf24', 5.5, -18, -5);
    drawPoint(sH, 'H', '#fb7185', 5.5, 9, 13);
    drawPoint(sO, 'O', '#c084fc', 5.5, -19, 13);

    ctx.restore();
  }, [computeAutoFit, pts, showCircles]);

  // Reset autoFit when explicitly requested via fitSignal
  useEffect(() => {
    if (fitSignal > 0) {
      viewRef.current.autoFit = true;
      computeAutoFit();
      drawScene();
    }
  }, [fitSignal, computeAutoFit, drawScene]);

  useEffect(() => {
    drawScene();
  }, [drawScene]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const ro = new ResizeObserver(() => {
      if (viewRef.current.autoFit) computeAutoFit();
      drawScene();
    });
    ro.observe(container);

    return () => ro.disconnect();
  }, [computeAutoFit, drawScene]);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    dragRef.current = { active: true, lastX: e.clientX, lastY: e.clientY };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!dragRef.current.active) return;
    const dx = e.clientX - dragRef.current.lastX;
    const dy = e.clientY - dragRef.current.lastY;
    dragRef.current.lastX = e.clientX;
    dragRef.current.lastY = e.clientY;

    viewRef.current.autoFit = false;
    viewRef.current.cx -= dx / viewRef.current.scale;
    viewRef.current.cy += dy / viewRef.current.scale;
    drawScene();
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    dragRef.current.active = false;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const container = containerRef.current;
    if (!container) return;
    const rect = container.getBoundingClientRect();
    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;

    const { cx, cy, scale } = viewRef.current;
    const worldX = cx + (mouseX - rect.width / 2) / scale;
    const worldY = cy - (mouseY - rect.height / 2) / scale;

    const zoomFactor = e.deltaY < 0 ? 1.12 : 1 / 1.12;
    const newScale = Math.min(Math.max(scale * zoomFactor, 1e-4), 1e4);

    viewRef.current.autoFit = false;
    viewRef.current.scale = newScale;
    viewRef.current.cx = worldX - (mouseX - rect.width / 2) / newScale;
    viewRef.current.cy = worldY + (mouseY - rect.height / 2) / newScale;
    drawScene();
  };

  return (
    <div
      ref={containerRef}
      className="relative w-full h-[420px] sm:h-[480px] bg-slate-950 overflow-hidden select-none"
    >
      <canvas
        ref={canvasRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onWheel={handleWheel}
        className="cursor-grab active:cursor-grabbing"
      />

      <div className="absolute top-3 left-3 bg-slate-900/85 backdrop-blur-md border border-slate-700/80 rounded-xl p-2.5 text-[11px] text-slate-200 space-y-1 pointer-events-none shadow-lg">
        <div className="font-semibold text-slate-300 mb-1">Geometry Legend</div>
        <div className="flex items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-full bg-sky-400 shrink-0" />
          <span>Vertices A, B, C &amp; Midpoint M</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 shrink-0" />
          <span>G (Centroid)</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-full bg-amber-400 shrink-0" />
          <span>I (Incenter)</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-full bg-rose-400 shrink-0" />
          <span>H (Orthocenter)</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-full bg-purple-400 shrink-0" />
          <span>O (Circumcenter)</span>
        </div>
      </div>

      <div className="absolute bottom-3 right-3 bg-slate-900/80 backdrop-blur-sm border border-slate-700/70 rounded-lg px-2.5 py-1 text-[11px] text-slate-400 pointer-events-none">
        Drag to pan · Scroll to zoom
      </div>
    </div>
  );
};
