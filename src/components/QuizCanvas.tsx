import React, { useCallback, useEffect, useRef } from 'react';
import { evaluateSystemAtT, NumPoint, TriangleSystem } from '../math/exactEngine';

interface QuizCanvasProps {
  sys: TriangleSystem;
  targetKey: 'G' | 'I' | 'H' | 'O';
}

export const QuizCanvas: React.FC<QuizCanvasProps> = ({ sys, targetKey }) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const drawQuizScene = useCallback(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const pts = evaluateSystemAtT(sys, 0.5);
    const P = pts.A;
    const Q = pts.B;
    const R = pts.C;

    const dpr = window.devicePixelRatio || 1;
    const rect = container.getBoundingClientRect();
    const w = Math.max(rect.width, 300);
    const h = Math.max(rect.height, 300);

    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }

    const rCircum =
      (Math.hypot(P.x - pts.O.x, P.y - pts.O.y) +
        Math.hypot(Q.x - pts.O.x, Q.y - pts.O.y) +
        Math.hypot(R.x - pts.O.x, R.y - pts.O.y)) /
      3;

    const all = [P, Q, R, pts.G, pts.I, pts.H, pts.O];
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

    minX = Math.min(minX, pts.O.x - rCircum);
    maxX = Math.max(maxX, pts.O.x + rCircum);
    minY = Math.min(minY, pts.O.y - rCircum);
    maxY = Math.max(maxY, pts.O.y + rCircum);

    const cx = (minX + maxX) / 2;
    const cy = (minY + maxY) / 2;
    const scale = Math.min(
      (w * 0.72) / Math.max(maxX - minX, 1),
      (h * 0.72) / Math.max(maxY - minY, 1)
    );

    const toScr = (p: NumPoint): NumPoint => ({
      x: w / 2 + (p.x - cx) * scale,
      y: h / 2 - (p.y - cy) * scale,
    });

    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.fillStyle = '#090d16';
    ctx.fillRect(0, 0, w, h);

    const sP = toScr(P);
    const sQ = toScr(Q);
    const sR = toScr(R);
    const sM = toScr(pts.M);
    const sG = toScr(pts.G);
    const sI = toScr(pts.I);
    const sH = toScr(pts.H);
    const sO = toScr(pts.O);

    // Circumcircle
    ctx.save();
    ctx.strokeStyle = 'rgba(192, 132, 252, 0.5)';
    ctx.setLineDash([5, 5]);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(sO.x, sO.y, rCircum * scale, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Incircle
    const rIn = Math.hypot(pts.I.x - pts.M.x, pts.I.y - pts.M.y);
    ctx.save();
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.5)';
    ctx.setLineDash([4, 4]);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(sI.x, sI.y, rIn * scale, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Euler / Symmetry line
    const axisPoints = [sM, sR, sG, sI, sH, sO];
    const dx = sR.x - sM.x;
    const dy = sR.y - sM.y;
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
      ctx.save();
      ctx.strokeStyle = 'rgba(226, 232, 240, 0.35)';
      ctx.setLineDash([6, 4]);
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(sM.x + ux * (minProj - 32), sM.y + uy * (minProj - 32));
      ctx.lineTo(sM.x + ux * (maxProj + 32), sM.y + uy * (maxProj + 32));
      ctx.stroke();
      ctx.restore();
    }

    // Triangle PQR
    ctx.fillStyle = 'rgba(56, 189, 248, 0.14)';
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(sP.x, sP.y);
    ctx.lineTo(sQ.x, sQ.y);
    ctx.lineTo(sR.x, sR.y);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    function dot(
      sp: NumPoint,
      label: string,
      color: string,
      ox = 8,
      oy = -6,
      highlight = false
    ) {
      if (!ctx) return;
      if (highlight) {
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, 10, 0, Math.PI * 2);
        ctx.strokeStyle = color;
        ctx.lineWidth = 2;
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, highlight ? 6 : 5, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = '#090d16';
      ctx.stroke();
      ctx.font = 'bold 12px "Plus Jakarta Sans", sans-serif';
      ctx.fillStyle = color;
      ctx.fillText(label, sp.x + ox, sp.y + oy);
    }

    dot(sP, 'P', '#38bdf8', -16, 14);
    dot(sQ, 'Q', '#38bdf8', 8, 14);
    dot(sR, 'R', '#818cf8', 8, -8);
    dot(sG, 'G', '#34d399', 9, -5, targetKey === 'G');
    dot(sI, 'I', '#fbbf24', -18, -5, targetKey === 'I');
    dot(sH, 'H', '#fb7185', 9, 13, targetKey === 'H');
    dot(sO, 'O', '#c084fc', -19, 13, targetKey === 'O');

    ctx.restore();
  }, [sys, targetKey]);

  useEffect(() => {
    drawQuizScene();
    const container = containerRef.current;
    if (!container) return;
    const ro = new ResizeObserver(() => drawQuizScene());
    ro.observe(container);
    return () => ro.disconnect();
  }, [drawQuizScene]);

  return (
    <div ref={containerRef} className="relative w-full h-[320px] sm:h-[360px] bg-slate-950">
      <canvas ref={canvasRef} />
    </div>
  );
};
