import React, { useCallback, useState } from 'react';
import { Award, Lightbulb, RotateCcw, ArrowRight, Check, X } from 'lucide-react';
import {
  computeTriangleSystem,
  generateRandomNonDegenerateParams,
  TriangleSystem,
} from '../math/exactEngine';
import { QuizCanvas } from './QuizCanvas';

type CenterKey = 'G' | 'I' | 'H' | 'O';

interface QuizOption {
  key: CenterKey;
  name: string;
  text: string;
}

interface QuizQuestion {
  sys: TriangleSystem;
  targetKey: CenterKey;
  targetName: string;
  options: QuizOption[];
  correctIdx: number;
}

const SUPPORTIVE_MESSAGES = [
  'Keep going! Remember: the Centroid G is always the simple average (P + Q + R) / 3 of the three vertices.',
  'Good effort! Tip: on an isosceles triangle with PQ = PR, all four centers lie along the symmetry line through R and the midpoint M of PQ.',
  'Don’t worry—every try sharpens your intuition! Check the midpoint M = (P + Q)/2 first, then see how far along MR each center sits.',
  'Stay encouraged! Notice that the Orthocenter H and Circumcenter O always satisfy the Euler line relation 3G = H + 2O.',
];

const MILESTONE_MESSAGES = [
  'Outstanding! You have mastered 5 parametric triangle center challenges!',
  '10 correct! Your command of polynomial triangle centers and the Euler line is remarkable!',
  '15 correct! You are flying through these exact symbolic geometry problems!',
  '20 correct! True geometric mastery—keep that streak alive!',
];

function buildQuizQuestion(): QuizQuestion {
  const params = generateRandomNonDegenerateParams();
  const sys = computeTriangleSystem(params, 'scaled');

  const centerPool: Array<{ key: CenterKey; name: string; x: string; y: string }> = [
    { key: 'G', name: 'Centroid', x: sys.G.x.format(), y: sys.G.y.format() },
    { key: 'I', name: 'Incenter', x: sys.I.x.format(), y: sys.I.y.format() },
    { key: 'H', name: 'Orthocenter', x: sys.H.x.format(), y: sys.H.y.format() },
    { key: 'O', name: 'Circumcenter', x: sys.O.x.format(), y: sys.O.y.format() },
  ];

  const target = centerPool[Math.floor(Math.random() * centerPool.length)];
  const options: QuizOption[] = centerPool.map((item) => ({
    key: item.key,
    name: item.name,
    text: `(${item.x}, ${item.y})`,
  }));

  for (let i = options.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [options[i], options[j]] = [options[j], options[i]];
  }

  const correctIdx = options.findIndex((o) => o.key === target.key);
  return {
    sys,
    targetKey: target.key,
    targetName: target.name,
    options,
    correctIdx,
  };
}

export const QuizView: React.FC = () => {
  const [correct, setCorrect] = useState<number>(0);
  const [incorrect, setIncorrect] = useState<number>(0);
  const [questionNum, setQuestionNum] = useState<number>(1);
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const [confirmed, setConfirmed] = useState<boolean>(false);
  const [question, setQuestion] = useState<QuizQuestion>(() => buildQuizQuestion());
  const [banner, setBanner] = useState<
    | { kind: 'milestone'; count: number; text: string }
    | { kind: 'support'; text: string }
    | null
  >(null);

  const handleConfirm = () => {
    if (selectedIdx === null || confirmed) return;
    setConfirmed(true);

    if (selectedIdx === question.correctIdx) {
      const nextCorrect = correct + 1;
      setCorrect(nextCorrect);
      if (nextCorrect > 0 && nextCorrect % 5 === 0) {
        const idx = Math.min(Math.floor(nextCorrect / 5) - 1, MILESTONE_MESSAGES.length - 1);
        setBanner({ kind: 'milestone', count: nextCorrect, text: MILESTONE_MESSAGES[idx] });
      } else {
        setBanner(null);
      }
    } else {
      const nextIncorrect = incorrect + 1;
      setIncorrect(nextIncorrect);
      const msg = SUPPORTIVE_MESSAGES[(nextIncorrect - 1) % SUPPORTIVE_MESSAGES.length];
      setBanner({ kind: 'support', text: msg });
    }
  };

  const handleNext = useCallback(() => {
    setBanner(null);
    setSelectedIdx(null);
    setConfirmed(false);
    setQuestionNum((n) => n + 1);
    setQuestion(buildQuizQuestion());
  }, []);

  const handleReset = () => {
    setCorrect(0);
    setIncorrect(0);
    setQuestionNum(1);
    setSelectedIdx(null);
    setConfirmed(false);
    setBanner(null);
    setQuestion(buildQuizQuestion());
  };

  const letters = ['A', 'B', 'C', 'D'];
  const { A: P, B: Q, C: R } = question.sys;

  return (
    <main className="flex-1 max-w-5xl w-full mx-auto p-3 sm:p-6 flex flex-col gap-5">
      {/* Quiz Top Bar: Scoreboard & Reset */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs sm:text-sm">
          <span className="font-bold text-indigo-700">Center Identification Quiz</span>
          <span aria-hidden="true" className="text-slate-300 hidden sm:inline">
            ·
          </span>
          <span className="text-slate-500 hidden sm:inline">
            LCM-Scaled Integer Polynomials in <span className="font-mono font-semibold text-slate-700">t</span>
          </span>
        </div>

        <div className="flex items-center gap-2.5">
          <div className="inline-flex items-center gap-3 px-3.5 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs sm:text-sm font-semibold tabular-nums">
            <span className="flex items-center gap-1.5 text-emerald-700">
              <Check className="w-3.5 h-3.5" />
              Correct: <span className="font-mono text-base font-bold">{correct}</span>
            </span>
            <span className="text-slate-300">|</span>
            <span className="flex items-center gap-1.5 text-rose-700">
              <X className="w-3.5 h-3.5" />
              Incorrect: <span className="font-mono text-base font-bold">{incorrect}</span>
            </span>
          </div>
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 active:scale-[0.98] text-xs font-semibold text-slate-700 transition cursor-pointer whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset</span>
          </button>
        </div>
      </div>

      {/* Encouragement / Milestone Banner */}
      {banner && (
        <div
          className={
            banner.kind === 'milestone'
              ? 'rounded-2xl p-4 border border-amber-300 bg-gradient-to-r from-amber-50 via-yellow-50 to-emerald-50 text-amber-950'
              : 'rounded-2xl p-4 border border-indigo-200 bg-indigo-50/80 text-indigo-950'
          }
        >
          <div className="flex items-start gap-3">
            <div
              className={
                banner.kind === 'milestone'
                  ? 'w-9 h-9 rounded-xl bg-amber-400 text-amber-950 flex items-center justify-center shrink-0'
                  : 'w-9 h-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center shrink-0'
              }
            >
              {banner.kind === 'milestone' ? (
                <Award className="w-5 h-5" />
              ) : (
                <Lightbulb className="w-5 h-5" />
              )}
            </div>
            <div className="flex-1">
              <div className="text-sm font-bold">
                {banner.kind === 'milestone'
                  ? `Milestone Reached: ${banner.count} Correct Answers!`
                  : 'Keep Going — You’ve Got This!'}
              </div>
              <p className="text-xs sm:text-sm mt-0.5 leading-relaxed">{banner.text}</p>
            </div>
          </div>
        </div>
      )}

      {/* Question Card */}
      <section className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-5">
        <div>
          <div className="text-xs font-bold text-slate-500 mb-2 tabular-nums">
            Question <span className="font-mono text-indigo-600">#{questionNum}</span>
          </div>
          <h2 className="text-base sm:text-lg font-semibold text-slate-900 leading-relaxed">
            Find the{' '}
            <span className="px-2 py-0.5 rounded-lg bg-indigo-100 text-indigo-800 font-bold">
              {question.targetName}
            </span>{' '}
            of <span className="font-mono font-semibold">ΔPQR</span>, where{' '}
            <span className="font-mono">t ∈ ℝ</span>:
          </h2>
          <div className="mt-3 p-3.5 rounded-xl bg-slate-50 font-mono text-xs sm:text-sm text-slate-800 space-y-1.5 overflow-x-auto tabular-nums">
            <div>
              <span className="font-bold text-sky-700">P</span> = ({P.x.format()},&nbsp; {P.y.format()})
            </div>
            <div>
              <span className="font-bold text-sky-700">Q</span> = ({Q.x.format()},&nbsp; {Q.y.format()})
            </div>
            <div>
              <span className="font-bold text-indigo-700">R</span> = ({R.x.format()},&nbsp; {R.y.format()})
            </div>
          </div>
        </div>

        {/* 4 Multiple Choice Options */}
        <div>
          <div className="text-xs font-semibold text-slate-500 mb-2.5">
            Select the exact coordinates in terms of <span className="font-mono">t</span>:
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {question.options.map((opt, idx) => {
              let cardStyle =
                'border-slate-200 bg-white hover:border-indigo-400 hover:bg-indigo-50/40';
              let badgeStyle = 'bg-slate-100 text-slate-700';
              let statusNode: React.ReactNode = null;

              if (!confirmed) {
                if (selectedIdx === idx) {
                  cardStyle = 'border-indigo-600 bg-indigo-50/70 ring-2 ring-indigo-500/30';
                  badgeStyle = 'bg-indigo-600 text-white';
                }
              } else if (idx === question.correctIdx) {
                cardStyle = 'border-emerald-500 bg-emerald-50/80 ring-2 ring-emerald-500/25';
                badgeStyle = 'bg-emerald-600 text-white';
                statusNode = (
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700">
                    <Check className="w-3.5 h-3.5" />
                    {opt.name} ({opt.key})
                  </span>
                );
              } else if (idx === selectedIdx) {
                cardStyle = 'border-rose-500 bg-rose-50/80 ring-2 ring-rose-500/25';
                badgeStyle = 'bg-rose-600 text-white';
                statusNode = (
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-rose-700">
                    <X className="w-3.5 h-3.5" />
                    {opt.name} ({opt.key})
                  </span>
                );
              } else {
                cardStyle = 'border-slate-200 bg-slate-50/70 opacity-85';
                statusNode = (
                  <span className="text-xs font-medium text-slate-500">
                    {opt.name} ({opt.key})
                  </span>
                );
              }

              return (
                <button
                  key={opt.key}
                  type="button"
                  disabled={confirmed}
                  onClick={() => setSelectedIdx(idx)}
                  className={`text-left p-3.5 rounded-xl border transition flex flex-col gap-2 cursor-pointer disabled:cursor-default ${cardStyle}`}
                >
                  <div className="flex items-center justify-between w-full">
                    <span
                      className={`w-6 h-6 rounded-lg text-xs font-bold flex items-center justify-center ${badgeStyle}`}
                    >
                      {letters[idx]}
                    </span>
                    {statusNode}
                  </div>
                  <div className="font-mono text-xs sm:text-sm font-medium text-slate-900 break-all tabular-nums">
                    {opt.text}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Action Footer */}
        <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-slate-500">
            {!confirmed ? (
              selectedIdx === null ? (
                <>
                  Click an option above, then press{' '}
                  <span className="font-semibold text-slate-700">Confirm</span>.
                </>
              ) : (
                <>
                  Option selected. Press{' '}
                  <span className="font-semibold text-indigo-700">Confirm</span> to submit your
                  answer.
                </>
              )
            ) : selectedIdx === question.correctIdx ? (
              <span className="font-semibold text-emerald-700">
                Correct! That is the {question.targetName} of ΔPQR.
              </span>
            ) : (
              <span className="font-semibold text-rose-700">
                Incorrect. The {question.targetName} is highlighted in green above.
              </span>
            )}
          </div>

          <div className="flex items-center gap-2.5 ml-auto">
            {!confirmed ? (
              <button
                type="button"
                disabled={selectedIdx === null}
                onClick={handleConfirm}
                className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-200 disabled:text-slate-400 disabled:cursor-not-allowed text-white text-xs sm:text-sm font-semibold transition cursor-pointer whitespace-nowrap"
              >
                Confirm
              </button>
            ) : (
              <button
                type="button"
                onClick={handleNext}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs sm:text-sm font-semibold transition cursor-pointer whitespace-nowrap"
              >
                <span>Next Question</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Post-Confirm Visual Verification Card */}
      {confirmed && (
        <section className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold text-slate-700">
              Geometric Verification (<span className="font-mono text-indigo-600">ΔPQR</span> at{' '}
              <span className="font-mono">t = 0.5</span>)
            </span>
            <span className="text-[11px] font-mono text-slate-500">
              All 4 centers lie on the Euler symmetry line
            </span>
          </div>
          <QuizCanvas sys={question.sys} targetKey={question.targetKey} />
        </section>
      )}
    </main>
  );
};
