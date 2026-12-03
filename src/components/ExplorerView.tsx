import React, { useEffect, useMemo, useRef, useState } from 'react';
import { RefreshCw, Play, Pause, AlertTriangle, Check } from 'lucide-react';
import {
  checkDegeneracy,
  computeTriangleSystem,
  evaluateSystemAtT,
  formatLinearExpr,
  generateRandomNonDegenerateParams,
  PRESET_PARAMS,
  sanitizeParams,
  ScaleMode,
  TriangleParams,
  TriangleSystem,
} from '../math/exactEngine';
import { GeometryCanvas } from './GeometryCanvas';

interface ExplorerViewProps {
  params: TriangleParams;
  scaleMode: ScaleMode;
  onParamsChange: (next: TriangleParams) => void;
  onScaleModeChange: (mode: ScaleMode) => void;
  system: TriangleSystem;
}

type ParamKey = keyof TriangleParams;

function paramsToStrings(p: TriangleParams): Record<ParamKey, string> {
  return {
    a: p.a.toString(),
    b: p.b.toString(),
    u: p.u.toString(),
    v: p.v.toString(),
    f1: p.f1.toString(),
    f2: p.f2.toString(),
    g1: p.g1.toString(),
    g2: p.g2.toString(),
  };
}

function formatNumCoord(v: number): string {
  if (Math.abs(v) < 1e-9) return '0';
  if (Math.abs(v) >= 100000) return v.toExponential(2);
  return Number(v.toFixed(2)).toString();
}

export const ExplorerView: React.FC<ExplorerViewProps> = ({
  params,
  scaleMode,
  onParamsChange,
  onScaleModeChange,
  system,
}) => {
  const [drafts, setDrafts] = useState<Record<ParamKey, string>>(() =>
    paramsToStrings(params)
  );
  const [guardrailMsg, setGuardrailMsg] = useState<string | null>(null);
  const [tVal, setTVal] = useState<number>(0.5);
  const [tInput, setTInput] = useState<string>('0.5');
  const [playing, setPlaying] = useState<boolean>(false);
  const [showCircles, setShowCircles] = useState<boolean>(true);
  const [fitSignal, setFitSignal] = useState<number>(0);

  const animDirRef = useRef<number>(1);
  const lastFrameRef = useRef<number | null>(null);

  // Sync draft strings when external preset/randomize updates params
  useEffect(() => {
    setDrafts(paramsToStrings(params));
    setGuardrailMsg(null);
  }, [params]);

  // Animation loop for parameter t
  useEffect(() => {
    if (!playing) {
      lastFrameRef.current = null;
      return;
    }

    let rafId = 0;
    const step = (ts: number) => {
      if (lastFrameRef.current === null) {
        lastFrameRef.current = ts;
      }
      const dt = Math.min((ts - lastFrameRef.current) / 1000, 0.05);
      lastFrameRef.current = ts;

      setTVal((prev) => {
        let next = prev + animDirRef.current * dt * 1.1;
        if (next >= 4) {
          next = 4;
          animDirRef.current = -1;
        } else if (next <= -4) {
          next = -4;
          animDirRef.current = 1;
        }
        const rounded = Math.round(next * 100) / 100;
        setTInput(rounded.toFixed(2));
        return rounded;
      });

      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [playing]);

  const handleFieldChange = (key: ParamKey, raw: string) => {
    const updatedDrafts = { ...drafts, [key]: raw };
    setDrafts(updatedDrafts);

    const parsed: Partial<TriangleParams> = {};
    for (const k of Object.keys(updatedDrafts) as ParamKey[]) {
      const trimmed = updatedDrafts[k].trim();
      if (!/^-?\d+$/.test(trimmed)) {
        return;
      }
      parsed[k] = BigInt(trimmed);
    }

    const candidate = parsed as TriangleParams;
    const err = checkDegeneracy(candidate);
    if (err) {
      setGuardrailMsg(err);
      return;
    }

    setGuardrailMsg(null);
    onParamsChange(candidate);
  };

  const handleAutoFix = () => {
    const parsed: TriangleParams = { ...params };
    for (const k of Object.keys(drafts) as ParamKey[]) {
      const trimmed = drafts[k].trim();
      if (/^-?\d+$/.test(trimmed)) {
        parsed[k] = BigInt(trimmed);
      }
    }
    const fixed = sanitizeParams(parsed);
    setGuardrailMsg(null);
    onParamsChange(fixed);
    setFitSignal((s) => s + 1);
  };

  const handlePreset = (key: 'p21' | 'p31' | 'p32') => {
    onParamsChange(PRESET_PARAMS[key]);
    setFitSignal((s) => s + 1);
  };

  const handleRandomize = () => {
    onParamsChange(generateRandomNonDegenerateParams());
    setFitSignal((s) => s + 1);
  };

  const handleSliderT = (val: number) => {
    setPlaying(false);
    setTVal(val);
    setTInput(String(val));
  };

  const handleInputT = (raw: string) => {
    setPlaying(false);
    setTInput(raw);
    const num = Number(raw);
    if (Number.isFinite(num)) {
      setTVal(num);
    }
  };

  const evaluated = useMemo(() => evaluateSystemAtT(system, tVal), [system, tVal]);

  const activePresetKey = useMemo(() => {
    for (const key of ['p21', 'p31', 'p32'] as const) {
      const p = PRESET_PARAMS[key];
      if (
        p.a === params.a &&
        p.b === params.b &&
        p.u === params.u &&
        p.v === params.v &&
        p.f1 === params.f1 &&
        p.f2 === params.f2 &&
        p.g1 === params.g1 &&
        p.g2 === params.g2
      ) {
        return key;
      }
    }
    return null;
  }, [params]);

  const unscaledSystem = useMemo(
    () => (scaleMode === 'unscaled' ? system : computeTriangleSystem(params, 'unscaled')),
    [params, scaleMode, system]
  );

  const vertexRows = [
    { key: 'A', pt: system.A, badgeClass: 'bg-sky-100 text-sky-800' },
    { key: 'B', pt: system.B, badgeClass: 'bg-sky-100 text-sky-800' },
    { key: 'C', pt: system.C, badgeClass: 'bg-indigo-100 text-indigo-800' },
  ];

  const centerRows = [
    {
      key: 'G',
      name: 'Centroid',
      pt: system.G,
      badgeClass: 'bg-emerald-100 text-emerald-800',
    },
    {
      key: 'I',
      name: 'Incenter',
      pt: system.I,
      badgeClass: 'bg-amber-100 text-amber-800',
    },
    {
      key: 'H',
      name: 'Orthocenter',
      pt: system.H,
      badgeClass: 'bg-rose-100 text-rose-800',
    },
    {
      key: 'O',
      name: 'Circumcenter',
      pt: system.O,
      badgeClass: 'bg-purple-100 text-purple-800',
    },
  ];

  const liveRows = [
    { key: 'A', pt: evaluated.A, color: 'text-sky-700' },
    { key: 'B', pt: evaluated.B, color: 'text-sky-700' },
    { key: 'C', pt: evaluated.C, color: 'text-indigo-700' },
    { key: 'M', pt: evaluated.M, color: 'text-slate-600' },
    { key: 'G', pt: evaluated.G, color: 'text-emerald-700' },
    { key: 'I', pt: evaluated.I, color: 'text-amber-700' },
    { key: 'H', pt: evaluated.H, color: 'text-rose-700' },
    { key: 'O', pt: evaluated.O, color: 'text-purple-700' },
  ];

  const denomItems = [
    { label: 'G', c: unscaledSystem.cG.format(), d: system.dG.toString(), color: 'text-emerald-700' },
    { label: 'I', c: unscaledSystem.cI.format(), d: system.dI.toString(), color: 'text-amber-700' },
    { label: 'H', c: unscaledSystem.cH.format(), d: system.dH.toString(), color: 'text-rose-700' },
    { label: 'O', c: unscaledSystem.cO.format(), d: system.dO.toString(), color: 'text-purple-700' },
  ];

  return (
    <main className="flex-1 max-w-[1600px] w-full mx-auto p-3 sm:p-5 grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5">
      {/* Left Sidebar: Integer Controls & LCM Engine */}
      <aside className="lg:col-span-4 xl:col-span-3 flex flex-col gap-4">
        {/* Parameter Inputs Card */}
        <section className="bg-white rounded-2xl border border-slate-200 p-4">
          <div className="flex items-center justify-between gap-2 mb-3">
            <h2 className="text-sm font-bold text-slate-800">Integer Parameters</h2>
            <button
              type="button"
              onClick={handleRandomize}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 active:scale-[0.98] text-white text-xs font-semibold transition cursor-pointer whitespace-nowrap shrink-0"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Randomize</span>
            </button>
          </div>

          {/* Presets */}
          <div className="mb-4">
            <div className="text-[11px] font-medium text-slate-500 mb-1.5">
              Non-Degenerate Presets
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  { id: 'p21', label: 'z = 2+i' },
                  { id: 'p31', label: 'z = 3+i' },
                  { id: 'p32', label: 'z = 3+2i' },
                ] as const
              ).map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => handlePreset(preset.id)}
                  className={`px-2 py-1.5 rounded-lg border text-xs font-mono font-medium transition cursor-pointer whitespace-nowrap ${
                    activePresetKey === preset.id
                      ? 'border-indigo-500 bg-indigo-50 text-indigo-700'
                      : 'border-slate-200 hover:border-indigo-400 hover:bg-indigo-50/60 text-slate-700'
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-4 divide-y divide-slate-100">
            {/* Base Midpoint M = (a, b) */}
            <div className="pt-1">
              <div className="text-xs font-semibold text-slate-700 mb-2 flex justify-between items-center">
                <span>
                  Base Midpoint <span className="font-mono text-indigo-600">M = (a, b)</span>
                </span>
                <span className="text-[11px] text-slate-400">a, b ∈ ℤ</span>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label
                    htmlFor="inp-a"
                    className="block text-[11px] font-mono font-semibold text-slate-600 mb-1"
                  >
                    a
                  </label>
                  <input
                    id="inp-a"
                    type="number"
                    step="1"
                    value={drafts.a}
                    onChange={(e) => handleFieldChange('a', e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white font-mono text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label
                    htmlFor="inp-b"
                    className="block text-[11px] font-mono font-semibold text-slate-600 mb-1"
                  >
                    b
                  </label>
                  <input
                    id="inp-b"
                    type="number"
                    step="1"
                    value={drafts.b}
                    onChange={(e) => handleFieldChange('b', e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white font-mono text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>
            </div>

            {/* Gaussian Integer z = u + iv */}
            <div className="pt-3">
              <div className="text-xs font-semibold text-slate-700 mb-2 flex justify-between items-center">
                <span>
                  Gaussian <span className="font-mono text-indigo-600">z = u + iv</span>
                </span>
                <span className="text-[11px] text-slate-400">u,v ≠ 0, |u|≠|v|</span>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label
                    htmlFor="inp-u"
                    className="block text-[11px] font-mono font-semibold text-slate-600 mb-1"
                  >
                    u = Re(z)
                  </label>
                  <input
                    id="inp-u"
                    type="number"
                    step="1"
                    value={drafts.u}
                    onChange={(e) => handleFieldChange('u', e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white font-mono text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label
                    htmlFor="inp-v"
                    className="block text-[11px] font-mono font-semibold text-slate-600 mb-1"
                  >
                    v = Im(z)
                  </label>
                  <input
                    id="inp-v"
                    type="number"
                    step="1"
                    value={drafts.v}
                    onChange={(e) => handleFieldChange('v', e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white font-mono text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>
              <div className="mt-2 text-[11px] font-mono text-slate-600 bg-slate-50 px-2.5 py-1.5 rounded-lg tabular-nums">
                Re(z²) = {system.reZ2.toString()}, Im(z²) = {system.imZ2.toString()}
              </div>
            </div>

            {/* Linear Polynomials f(t) and g(t) */}
            <div className="pt-3">
              <div className="text-xs font-semibold text-slate-700 mb-2 flex justify-between items-center">
                <span>
                  Linear <span className="font-mono text-indigo-600">f(t), g(t)</span>
                </span>
                <span className="text-[11px] text-slate-400">f₁g₂ − f₂g₁ ≠ 0</span>
              </div>
              <div className="grid grid-cols-2 gap-2.5 mb-2">
                <div>
                  <label
                    htmlFor="inp-f1"
                    className="block text-[11px] font-mono font-semibold text-slate-600 mb-1"
                  >
                    f₁ (t coeff)
                  </label>
                  <input
                    id="inp-f1"
                    type="number"
                    step="1"
                    value={drafts.f1}
                    onChange={(e) => handleFieldChange('f1', e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white font-mono text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label
                    htmlFor="inp-f2"
                    className="block text-[11px] font-mono font-semibold text-slate-600 mb-1"
                  >
                    f₂ (const)
                  </label>
                  <input
                    id="inp-f2"
                    type="number"
                    step="1"
                    value={drafts.f2}
                    onChange={(e) => handleFieldChange('f2', e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white font-mono text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label
                    htmlFor="inp-g1"
                    className="block text-[11px] font-mono font-semibold text-slate-600 mb-1"
                  >
                    g₁ (t coeff)
                  </label>
                  <input
                    id="inp-g1"
                    type="number"
                    step="1"
                    value={drafts.g1}
                    onChange={(e) => handleFieldChange('g1', e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white font-mono text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label
                    htmlFor="inp-g2"
                    className="block text-[11px] font-mono font-semibold text-slate-600 mb-1"
                  >
                    g₂ (const)
                  </label>
                  <input
                    id="inp-g2"
                    type="number"
                    step="1"
                    value={drafts.g2}
                    onChange={(e) => handleFieldChange('g2', e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white font-mono text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>
              <div className="mt-2 text-[11px] font-mono text-slate-600 bg-slate-50 px-2.5 py-1.5 rounded-lg">
                f(t) = {formatLinearExpr(params.f1, params.f2)}, g(t) ={' '}
                {formatLinearExpr(params.g1, params.g2)}
              </div>
            </div>
          </div>

          {/* Guardrail Notice */}
          {guardrailMsg && (
            <div className="mt-3 p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs space-y-2">
              <div className="flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <span>{guardrailMsg}</span>
              </div>
              <button
                type="button"
                onClick={handleAutoFix}
                className="px-2.5 py-1 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-semibold transition cursor-pointer"
              >
                Auto-Fix Parameters
              </button>
            </div>
          )}
        </section>

        {/* LCM Denominator Engine Card */}
        <section className="bg-white rounded-2xl border border-slate-200 p-4">
          <div className="flex items-center justify-between mb-2">
            <h2 className="text-sm font-bold text-slate-800">LCM Denominator Engine</h2>
            <span className="font-mono text-xs font-bold text-indigo-700 tabular-nums">
              L = {system.L.toString()}
            </span>
          </div>
          <p className="text-xs text-slate-500 mb-3 leading-relaxed">
            Scales all displacements from <span className="font-mono text-slate-700">M=(a,b)</span>{' '}
            by <span className="font-mono font-semibold text-indigo-600">L = lcm(d_G, d_I, d_H, d_O)</span>{' '}
            so every vertex and center is an integer-coefficient polynomial in{' '}
            <span className="font-mono">t</span>.
          </p>

          {/* Denominator Breakdown */}
          <div className="grid grid-cols-2 gap-2 mb-3 text-xs font-mono tabular-nums">
            {denomItems.map((item) => (
              <div
                key={item.label}
                className="bg-slate-50 px-2.5 py-2 rounded-lg flex items-center justify-between"
              >
                <span className={`font-bold ${item.color}`}>
                  c_{item.label} = {item.c}
                </span>
                <span className="text-slate-500">d={item.d}</span>
              </div>
            ))}
          </div>

          {/* Mode Toggle */}
          <div className="bg-slate-100 p-1 rounded-xl grid grid-cols-2 gap-1">
            <button
              type="button"
              onClick={() => onScaleModeChange('scaled')}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer whitespace-nowrap ${
                scaleMode === 'scaled'
                  ? 'bg-white text-indigo-700 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              LCM-Scaled (×L)
            </button>
            <button
              type="button"
              onClick={() => onScaleModeChange('unscaled')}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer whitespace-nowrap ${
                scaleMode === 'unscaled'
                  ? 'bg-white text-indigo-700 shadow-sm font-semibold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Unscaled (×1)
            </button>
          </div>
        </section>
      </aside>

      {/* Right Main Workspace: Symbolic Polynomials + Interactive Canvas */}
      <div className="lg:col-span-8 xl:col-span-9 flex flex-col gap-4">
        {/* Symbolic Polynomials Grid */}
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
          {/* Vertices A(t), B(t), C(t) */}
          <section className="bg-white rounded-2xl border border-slate-200 p-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3">
              <h2 className="text-sm font-bold text-slate-800">
                Triangle Vertices{' '}
                <span className="ml-1 text-xs font-mono font-semibold text-indigo-600">
                  ({scaleMode === 'scaled' ? `×${system.L.toString()} Scaled` : 'Unscaled'})
                </span>
              </h2>
              <span className="text-[11px] font-mono text-slate-500">Isosceles: AC = BC</span>
            </div>
            <div className="space-y-2 font-mono text-xs sm:text-[13px] tabular-nums">
              {vertexRows.map((row) => (
                <div
                  key={row.key}
                  className="flex items-center gap-2.5 px-3 py-2 rounded-xl bg-slate-50"
                >
                  <span
                    className={`w-6 h-6 rounded-lg text-xs font-bold flex items-center justify-center shrink-0 ${row.badgeClass}`}
                  >
                    {row.key}
                  </span>
                  <div className="text-slate-800 break-all">
                    ({row.pt.x.format()},&nbsp; {row.pt.y.format()})
                  </div>
                </div>
              ))}
              <div className="flex items-center justify-between pt-1 px-1 text-[11px] text-slate-500">
                <span>
                  Base Midpoint M = ({system.M.x.format()}, {system.M.y.format()})
                </span>
                <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                  <Check className="w-3.5 h-3.5" />
                  Exact Rational
                </span>
              </div>
            </div>
          </section>

          {/* Four Triangle Centers G(t), I(t), H(t), O(t) */}
          <section className="bg-white rounded-2xl border border-slate-200 p-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3">
              <h2 className="text-sm font-bold text-slate-800">
                Four Triangle Centers{' '}
                <span className="ml-1 text-xs font-mono font-semibold text-emerald-600">
                  ({scaleMode === 'scaled' ? 'Integer Polynomials' : 'Rational Polynomials'})
                </span>
              </h2>
              <span className="text-[11px] font-mono text-slate-500">
                Collinear on Euler Line
              </span>
            </div>
            <div className="space-y-2 font-mono text-xs sm:text-[13px] tabular-nums">
              {centerRows.map((row) => (
                <div
                  key={row.key}
                  className="flex items-center gap-2.5 px-3 py-2 rounded-xl bg-slate-50"
                >
                  <span
                    className={`w-6 h-6 rounded-lg text-xs font-bold flex items-center justify-center shrink-0 ${row.badgeClass}`}
                    title={row.name}
                  >
                    {row.key}
                  </span>
                  <div className="min-w-0 flex-1 flex flex-wrap items-baseline justify-between gap-x-2">
                    <span className="text-slate-800 break-all">
                      ({row.pt.x.format()},&nbsp; {row.pt.y.format()})
                    </span>
                    <span className="font-sans text-[11px] text-slate-500">{row.name}</span>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>

        {/* Interactive Geometric Visualizer & Live Readout */}
        <section className="bg-white rounded-2xl border border-slate-200 flex flex-col overflow-hidden">
          {/* Canvas Toolbar */}
          <div className="px-4 py-3 border-b border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3 flex-1 min-w-[260px]">
              <button
                type="button"
                onClick={() => setPlaying((p) => !p)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition cursor-pointer whitespace-nowrap shrink-0"
              >
                {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                <span>{playing ? 'Pause' : 'Animate t'}</span>
              </button>

              <div className="flex items-center gap-2 flex-1 max-w-md">
                <label htmlFor="slider-t" className="text-xs font-mono font-bold text-slate-700">
                  t =
                </label>
                <input
                  id="slider-t"
                  type="range"
                  min="-5"
                  max="5"
                  step="0.02"
                  value={Math.max(-5, Math.min(5, tVal))}
                  onChange={(e) => handleSliderT(Number(e.target.value))}
                  className="flex-1 accent-indigo-600 cursor-pointer"
                />
                <input
                  aria-label="Parameter t numeric value"
                  type="number"
                  step="0.1"
                  value={tInput}
                  onChange={(e) => handleInputT(e.target.value)}
                  className="w-20 px-2 py-1 rounded-lg border border-slate-300 bg-white font-mono text-xs text-right tabular-nums focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            </div>

            <div className="flex items-center gap-3">
              <label className="inline-flex items-center gap-1.5 text-xs text-slate-700 cursor-pointer select-none whitespace-nowrap">
                <input
                  type="checkbox"
                  checked={showCircles}
                  onChange={(e) => setShowCircles(e.target.checked)}
                  className="rounded text-indigo-600 focus:ring-indigo-500"
                />
                <span>Circum/Incircle</span>
              </label>
              <button
                type="button"
                onClick={() => setFitSignal((s) => s + 1)}
                className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 transition cursor-pointer whitespace-nowrap shrink-0"
              >
                Auto-Fit View
              </button>
            </div>
          </div>

          <GeometryCanvas pts={evaluated} showCircles={showCircles} fitSignal={fitSignal} />

          {/* Live Numerical Coordinates Table at Current t */}
          <div className="p-3 sm:p-4 bg-slate-50 border-t border-slate-200">
            <div className="text-xs font-bold text-slate-700 mb-2">
              Live Coordinates at{' '}
              <span className="font-mono text-indigo-600 tabular-nums">
                t = {formatNumCoord(tVal)}
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs font-mono tabular-nums">
              {liveRows.map((row) => (
                <div
                  key={row.key}
                  className="bg-white border border-slate-200/80 rounded-lg px-2.5 py-1.5 flex items-center justify-between gap-2"
                >
                  <span className={`font-bold ${row.color}`}>{row.key}</span>
                  <span className="text-slate-700 truncate">
                    ({formatNumCoord(row.pt.x)}, {formatNumCoord(row.pt.y)})
                  </span>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>
    </main>
  );
};
