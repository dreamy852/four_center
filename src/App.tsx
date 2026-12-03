import { useMemo, useState } from 'react';
import { CheckCircle2, ArrowLeft } from 'lucide-react';
import {
  computeTriangleSystem,
  DEFAULT_PARAMS,
  ScaleMode,
  TriangleParams,
} from './math/exactEngine';
import { ExplorerView } from './components/ExplorerView';
import { QuizView } from './components/QuizView';

export function App() {
  const [mode, setMode] = useState<'explorer' | 'quiz'>('explorer');
  const [params, setParams] = useState<TriangleParams>(DEFAULT_PARAMS);
  const [scaleMode, setScaleMode] = useState<ScaleMode>('scaled');

  const system = useMemo(
    () => computeTriangleSystem(params, scaleMode),
    [params, scaleMode]
  );

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {/* Top Header */}
      <header className="bg-white border-b border-slate-200 px-4 py-3 sm:px-6 flex items-center justify-between gap-4 sticky top-0 z-20">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center shrink-0">
            <svg
              className="w-5 h-5"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 3L2 20h20L12 3z" />
              <circle cx="12" cy="14" r="2.2" fill="currentColor" />
            </svg>
          </div>
          <h1 className="text-base sm:text-lg font-bold tracking-tight text-slate-900 truncate">
            Parametric Isosceles Triangle &amp; Four Centers Explorer
          </h1>
        </div>

        <div className="flex items-center gap-4 shrink-0">
          <div className="hidden md:flex items-center gap-1.5 text-xs font-medium text-emerald-700 whitespace-nowrap">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>
              Euler Line Verified:{' '}
              <span className="font-mono font-semibold">
                {system.eulerVerified ? '3G = H + 2O' : 'Checking'}
              </span>
            </span>
          </div>

          <button
            type="button"
            onClick={() => setMode((m) => (m === 'explorer' ? 'quiz' : 'explorer'))}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 active:scale-[0.98] text-white text-xs sm:text-sm font-semibold transition cursor-pointer whitespace-nowrap shrink-0"
          >
            {mode === 'explorer' ? (
              <>
                <CheckCircle2 className="w-4 h-4" />
                <span>Quiz</span>
              </>
            ) : (
              <>
                <ArrowLeft className="w-4 h-4" />
                <span>Back to Explorer</span>
              </>
            )}
          </button>
        </div>
      </header>

      {mode === 'explorer' ? (
        <ExplorerView
          params={params}
          scaleMode={scaleMode}
          onParamsChange={setParams}
          onScaleModeChange={setScaleMode}
          system={system}
        />
      ) : (
        <QuizView />
      )}
    </div>
  );
}

export default App;
