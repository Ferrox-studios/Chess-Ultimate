import React, { useEffect, useMemo, useState } from 'react';
import { Chess, PieceSymbol, Square } from 'chess.js';
import {
  ArrowRight,
  BookOpen,
  Check,
  Eye,
  EyeOff,
  GraduationCap,
  RefreshCw,
  RotateCcw,
  Search,
  Sparkles,
} from 'lucide-react';
import { BoardThemeId, OpeningLesson } from '../types/chess';
import { OPENING_LESSONS } from '../data/openings';
import { ChessBoard } from './ChessBoard';
import { ChessPiece } from './ChessPieces';
import { playChessSound } from '../utils/sound';

interface LearnViewProps {
  boardTheme: BoardThemeId;
  soundEnabled: boolean;
}

const LEARNED_STORAGE_KEY = 'chess_ultimate_learned_openings_v1';

function loadLearnedIds(): string[] {
  try {
    const raw = localStorage.getItem(LEARNED_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

function saveLearnedIds(ids: string[]): void {
  try {
    localStorage.setItem(LEARNED_STORAGE_KEY, JSON.stringify(ids));
  } catch {
    // Ignore storage quota errors
  }
}

export const LearnView: React.FC<LearnViewProps> = ({ boardTheme, soundEnabled }) => {
  const [sideFilter, setSideFilter] = useState<'w' | 'b'>('w');
  const [difficultyFilter, setDifficultyFilter] = useState<
    'All' | 'Beginner' | 'Intermediate' | 'Advanced'
  >('All');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [learnedIds, setLearnedIds] = useState<string[]>(() => loadLearnedIds());

  const whiteCount = useMemo(
    () => OPENING_LESSONS.filter((o) => o.side === 'w').length,
    []
  );
  const blackCount = useMemo(
    () => OPENING_LESSONS.filter((o) => o.side === 'b').length,
    []
  );

  const filteredOpenings = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return OPENING_LESSONS.filter((o) => {
      if (o.side !== sideFilter) return false;
      if (difficultyFilter !== 'All' && o.difficulty !== difficultyFilter) return false;
      if (
        q &&
        !o.name.toLowerCase().includes(q) &&
        !o.eco.toLowerCase().includes(q) &&
        !o.summary.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [difficultyFilter, searchQuery, sideFilter]);

  const [selectedId, setSelectedId] = useState<string>(OPENING_LESSONS[0].id);

  const activeLesson: OpeningLesson = useMemo(
    () =>
      OPENING_LESSONS.find((o) => o.id === selectedId) ??
      filteredOpenings[0] ??
      OPENING_LESSONS[0],
    [filteredOpenings, selectedId]
  );

  // Board & practice state
  const [currentFen, setCurrentFen] = useState<string>(() => new Chess().fen());
  const [stepIndex, setStepIndex] = useState<number>(0);
  const [lastMove, setLastMove] = useState<{ from: string; to: string } | null>(null);
  const [flipped, setFlipped] = useState<boolean>(activeLesson.side === 'b');
  const [guidedHints, setGuidedHints] = useState<boolean>(true);
  const [oneStepHint, setOneStepHint] = useState<boolean>(false);
  const [wrongMoveHint, setWrongMoveHint] = useState<string | null>(null);
  const [latestExplanation, setLatestExplanation] = useState<{
    ply: number;
    san: string;
    actor: 'You' | 'Opponent';
    text: string;
  } | null>(null);

  const resetLessonState = (lesson: OpeningLesson) => {
    setCurrentFen(new Chess().fen());
    setStepIndex(0);
    setLastMove(null);
    setFlipped(lesson.side === 'b');
    setOneStepHint(false);
    setWrongMoveHint(null);
    setLatestExplanation(null);
  };

  const handleSelectLesson = (lesson: OpeningLesson) => {
    setSelectedId(lesson.id);
    resetLessonState(lesson);
  };

  const handleSwitchSideTab = (side: 'w' | 'b') => {
    setSideFilter(side);
    const firstForSide = OPENING_LESSONS.find((o) => o.side === side);
    if (firstForSide) {
      handleSelectLesson(firstForSide);
    }
  };

  const totalSteps = activeLesson.steps.length;
  const isLessonComplete = stepIndex >= totalSteps;
  const expectedTurn: 'w' | 'b' = stepIndex % 2 === 0 ? 'w' : 'b';
  const isPlayerTurn = !isLessonComplete && expectedTurn === activeLesson.side;

  // Compute expected move coordinates from currentFen
  const expectedMoveInfo = useMemo(() => {
    if (isLessonComplete) return null;
    const step = activeLesson.steps[stepIndex];
    if (!step) return null;
    const probe = new Chess(currentFen);
    try {
      const m = probe.move(step.san);
      if (!m) return null;
      return {
        from: m.from,
        to: m.to,
        san: m.san,
        promotion: m.promotion,
        explanation: step.explanation,
      };
    } catch {
      return null;
    }
  }, [activeLesson.steps, currentFen, isLessonComplete, stepIndex]);

  // Auto-play opponent's move when it is not the learner's turn
  useEffect(() => {
    if (isLessonComplete || isPlayerTurn || !expectedMoveInfo) return;

    const timer = window.setTimeout(() => {
      const nextChess = new Chess(currentFen);
      const move = nextChess.move(expectedMoveInfo.san);
      if (!move) return;

      if (nextChess.isCheck()) {
        playChessSound('check', soundEnabled);
      } else if (move.captured) {
        playChessSound('capture', soundEnabled);
      } else {
        playChessSound('move', soundEnabled);
      }

      const nextStep = stepIndex + 1;
      setCurrentFen(nextChess.fen());
      setLastMove({ from: move.from, to: move.to });
      setStepIndex(nextStep);
      setOneStepHint(false);
      setWrongMoveHint(null);
      setLatestExplanation({
        ply: nextStep,
        san: move.san,
        actor: 'Opponent',
        text: expectedMoveInfo.explanation,
      });

      if (nextStep >= activeLesson.steps.length) {
        setLearnedIds((prev) => {
          if (prev.includes(activeLesson.id)) return prev;
          const updated = [...prev, activeLesson.id];
          saveLearnedIds(updated);
          return updated;
        });
      }
    }, 420);

    return () => window.clearTimeout(timer);
  }, [
    activeLesson.id,
    activeLesson.steps.length,
    currentFen,
    expectedMoveInfo,
    isLessonComplete,
    isPlayerTurn,
    soundEnabled,
    stepIndex,
  ]);

  const handlePlayerMove = (from: Square, to: Square, promotion?: PieceSymbol): boolean => {
    if (!isPlayerTurn || !expectedMoveInfo) return false;

    const probe = new Chess(currentFen);
    try {
      const attempted = probe.move({ from, to, promotion });
      if (!attempted) return false;

      if (attempted.san !== expectedMoveInfo.san) {
        setWrongMoveHint(
          `Not quite — you played ${attempted.san}. The opening move here is ${expectedMoveInfo.san}: ${expectedMoveInfo.explanation}`
        );
        return false;
      }

      if (probe.isCheck()) {
        playChessSound('check', soundEnabled);
      } else if (attempted.captured) {
        playChessSound('capture', soundEnabled);
      } else {
        playChessSound('move', soundEnabled);
      }

      const nextStep = stepIndex + 1;
      setCurrentFen(probe.fen());
      setLastMove({ from: attempted.from, to: attempted.to });
      setStepIndex(nextStep);
      setOneStepHint(false);
      setWrongMoveHint(null);
      setLatestExplanation({
        ply: nextStep,
        san: attempted.san,
        actor: 'You',
        text: expectedMoveInfo.explanation,
      });

      if (nextStep >= activeLesson.steps.length) {
        setLearnedIds((prev) => {
          if (prev.includes(activeLesson.id)) return prev;
          const updated = [...prev, activeLesson.id];
          saveLearnedIds(updated);
          return updated;
        });
      }

      return true;
    } catch {
      return false;
    }
  };

  const handleNextOpening = () => {
    const pool = filteredOpenings.length > 0 ? filteredOpenings : OPENING_LESSONS;
    const idx = pool.findIndex((o) => o.id === activeLesson.id);
    const next = pool[(idx + 1) % pool.length];
    if (next) handleSelectLesson(next);
  };

  const learnedWhiteCount = OPENING_LESSONS.filter(
    (o) => o.side === 'w' && learnedIds.includes(o.id)
  ).length;
  const learnedBlackCount = OPENING_LESSONS.filter(
    (o) => o.side === 'b' && learnedIds.includes(o.id)
  ).length;

  const movePairs = useMemo(() => {
    const pairs: {
      num: number;
      wSan: string;
      wPlayed: boolean;
      bSan?: string;
      bPlayed: boolean;
    }[] = [];
    for (let i = 0; i < activeLesson.steps.length; i += 2) {
      pairs.push({
        num: Math.floor(i / 2) + 1,
        wSan: activeLesson.steps[i].san,
        wPlayed: i < stepIndex,
        bSan: activeLesson.steps[i + 1]?.san,
        bPlayed: i + 1 < stepIndex,
      });
    }
    return pairs;
  }, [activeLesson.steps, stepIndex]);

  const activeHintSquares =
    isPlayerTurn && expectedMoveInfo && (guidedHints || oneStepHint)
      ? { from: expectedMoveInfo.from, to: expectedMoveInfo.to }
      : null;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-display font-bold text-white tracking-tight">
            Learn Openings
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Practice {whiteCount} White openings and {blackCount} Black openings move-by-move on the live board with tactical explanations.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <div className="px-3.5 py-2 rounded-xl bg-[#181B20] border border-white/10 text-xs">
            <span className="text-slate-400">White Mastered: </span>
            <span className="font-mono font-bold tabular-nums text-white">
              {learnedWhiteCount}/{whiteCount}
            </span>
          </div>
          <div className="px-3.5 py-2 rounded-xl bg-[#181B20] border border-white/10 text-xs">
            <span className="text-slate-400">Black Mastered: </span>
            <span className="font-mono font-bold tabular-nums text-white">
              {learnedBlackCount}/{blackCount}
            </span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Catalog: Opening Selector */}
        <aside className="lg:col-span-4 bg-[#181B20] border border-white/10 rounded-2xl p-4 space-y-4">
          {/* Side Tabs */}
          <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-[#121418] border border-white/5">
            <button
              type="button"
              onClick={() => handleSwitchSideTab('w')}
              className={`py-2 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                sideFilter === 'w'
                  ? 'bg-emerald-500 text-[#091510]'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <span className="w-4 h-4 shrink-0">
                <ChessPiece type="k" color="w" />
              </span>
              White ({whiteCount})
            </button>
            <button
              type="button"
              onClick={() => handleSwitchSideTab('b')}
              className={`py-2 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                sideFilter === 'b'
                  ? 'bg-emerald-500 text-[#091510]'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <span className="w-4 h-4 shrink-0">
                <ChessPiece type="k" color="b" />
              </span>
              Black ({blackCount})
            </button>
          </div>

          {/* Search & Difficulty */}
          <div className="space-y-2.5">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search opening or ECO (e.g. Sicilian, C50)..."
                className="w-full pl-9 pr-3 py-2 rounded-lg bg-[#121418] border border-white/10 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-400"
              />
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto">
              {(['All', 'Beginner', 'Intermediate', 'Advanced'] as const).map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => setDifficultyFilter(lvl)}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    difficultyFilter === lvl
                      ? 'bg-[#2A313D] text-white border border-white/15'
                      : 'bg-[#121418] text-slate-400 border border-transparent hover:text-slate-200'
                  }`}
                >
                  {lvl}
                </button>
              ))}
            </div>
          </div>

          {/* Scrollable Opening List */}
          <div className="h-[440px] overflow-y-auto space-y-1.5 pr-1">
            {filteredOpenings.length === 0 ? (
              <p className="text-xs text-slate-500 text-center py-8">
                No openings match your filter.
              </p>
            ) : (
              filteredOpenings.map((lesson) => {
                const isSelected = lesson.id === activeLesson.id;
                const isMastered = learnedIds.includes(lesson.id);
                return (
                  <button
                    key={lesson.id}
                    type="button"
                    onClick={() => handleSelectLesson(lesson)}
                    className={`w-full text-left p-3 rounded-xl border transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-emerald-500/12 border-emerald-500/45'
                        : 'bg-[#121418] border-white/5 hover:border-white/15'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-white truncate">
                          {lesson.name}
                        </p>
                        <p className="text-[11px] text-slate-400 mt-0.5 font-mono">
                          {lesson.eco} · {lesson.difficulty} ·{' '}
                          {lesson.steps.length} plies
                        </p>
                      </div>
                      {isMastered && (
                        <span
                          title="Mastered"
                          className="w-5 h-5 rounded-md bg-emerald-500/20 border border-emerald-500/40 text-emerald-400 flex items-center justify-center shrink-0"
                        >
                          <Check className="w-3 h-3" />
                        </span>
                      )}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </aside>

        {/* Right Interactive Practice Area */}
        <section className="lg:col-span-8 space-y-5">
          {/* Lesson Top Summary Card */}
          <div className="bg-[#181B20] border border-white/10 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-xs font-mono text-emerald-400">
                <BookOpen className="w-3.5 h-3.5" />
                <span>
                  {activeLesson.eco} · Playing as{' '}
                  {activeLesson.side === 'w' ? 'White' : 'Black'} ·{' '}
                  {activeLesson.difficulty}
                </span>
              </div>
              <h2 className="text-xl font-display font-bold text-white">
                {activeLesson.name}
              </h2>
              <p className="text-xs text-slate-400">{activeLesson.summary}</p>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setGuidedHints((g) => !g)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#22262E] hover:bg-[#2B303A] border border-white/10 text-xs font-medium text-slate-200 whitespace-nowrap cursor-pointer"
              >
                {guidedHints ? (
                  <>
                    <Eye className="w-3.5 h-3.5 text-emerald-400" />
                    Guides On
                  </>
                ) : (
                  <>
                    <EyeOff className="w-3.5 h-3.5 text-slate-400" />
                    Recall Mode
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => setFlipped((f) => !f)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#22262E] hover:bg-[#2B303A] border border-white/10 text-xs font-medium text-slate-200 whitespace-nowrap cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Flip
              </button>
              <button
                type="button"
                onClick={() => resetLessonState(activeLesson)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#22262E] hover:bg-[#2B303A] border border-white/10 text-xs font-medium text-slate-200 whitespace-nowrap cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Restart
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
            {/* Live Interactive Board */}
            <div className="xl:col-span-7 max-w-[540px] w-full mx-auto">
              <ChessBoard
                fen={currentFen}
                playerColor={activeLesson.side}
                flipped={flipped}
                isInteractive={isPlayerTurn}
                lastMove={lastMove}
                guidedMoveHint={activeHintSquares}
                showCheckmateOverlay={true}
                themeId={boardTheme}
                onMove={handlePlayerMove}
              />
            </div>

            {/* Coach & Explanation Panel */}
            <div className="xl:col-span-5 bg-[#181B20] border border-white/10 rounded-2xl p-5 space-y-4">
              {/* Progress Bar */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-400 font-medium">Lesson Progress</span>
                  <span className="font-mono font-semibold tabular-nums text-white">
                    Step {Math.min(stepIndex, totalSteps)} / {totalSteps}
                  </span>
                </div>
                <div className="h-2 rounded-full bg-[#121418] overflow-hidden border border-white/5">
                  <div
                    className="h-full bg-emerald-500 transition-all duration-300"
                    style={{
                      width: `${Math.round((stepIndex / Math.max(1, totalSteps)) * 100)}%`,
                    }}
                  />
                </div>
              </div>

              {/* Active Prompt / Completion / Coach Explanation */}
              {isLessonComplete ? (
                <div className="rounded-xl bg-emerald-500/12 border border-emerald-500/35 p-4 space-y-3">
                  <div className="flex items-center gap-2 text-emerald-400 font-display font-bold text-sm">
                    <GraduationCap className="w-4 h-4" />
                    Opening Completed!
                  </div>
                  {latestExplanation && (
                    <p className="text-xs text-slate-200 leading-relaxed">
                      <span className="font-mono font-semibold text-white">
                        {latestExplanation.san}:
                      </span>{' '}
                      {latestExplanation.text}
                    </p>
                  )}
                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => resetLessonState(activeLesson)}
                      className="flex-1 py-2 px-3 rounded-lg bg-[#22262E] hover:bg-[#2B303A] text-xs font-medium text-white cursor-pointer"
                    >
                      Practice Again
                    </button>
                    <button
                      type="button"
                      onClick={handleNextOpening}
                      className="flex-1 py-2 px-3 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-[#091510] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      Next Opening
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  {/* Coach Turn Instruction */}
                  <div className="rounded-xl bg-[#121418] border border-white/10 p-4 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-emerald-400 inline-flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5" />
                        {isPlayerTurn ? 'Your Turn to Play' : 'Opponent Responding...'}
                      </span>
                      {!guidedHints && isPlayerTurn && !oneStepHint && (
                        <button
                          type="button"
                          onClick={() => setOneStepHint(true)}
                          className="text-[11px] font-medium text-emerald-400 hover:text-emerald-300 cursor-pointer"
                        >
                          Show Hint
                        </button>
                      )}
                    </div>

                    {isPlayerTurn && expectedMoveInfo && (
                      <div className="space-y-1.5">
                        <p className="text-sm font-display font-bold text-white">
                          {guidedHints || oneStepHint
                            ? `Play ${expectedMoveInfo.san} (${expectedMoveInfo.from} → ${expectedMoveInfo.to})`
                            : 'Find the thematic opening move from memory'}
                        </p>
                        {(guidedHints || oneStepHint) && (
                          <p className="text-xs text-slate-300 leading-relaxed">
                            <span className="text-slate-400 font-semibold">Why: </span>
                            {expectedMoveInfo.explanation}
                          </p>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Mistake Feedback */}
                  {wrongMoveHint && (
                    <div className="rounded-xl bg-amber-500/12 border border-amber-500/35 p-3 text-xs text-amber-200 leading-relaxed">
                      {wrongMoveHint}
                    </div>
                  )}

                  {/* Latest Executed Move Recap */}
                  {latestExplanation && (
                    <div className="rounded-xl bg-[#14171D] border border-white/5 p-3.5 space-y-1">
                      <p className="text-[11px] font-mono text-slate-400">
                        Last move ({latestExplanation.actor}):{' '}
                        <span className="text-white font-semibold">
                          {latestExplanation.san}
                        </span>
                      </p>
                      <p className="text-xs text-slate-300 leading-relaxed">
                        {latestExplanation.text}
                      </p>
                    </div>
                  )}
                </div>
              )}

              {/* Line Notation Preview */}
              <div className="space-y-2 pt-2 border-t border-white/10">
                <p className="text-xs font-semibold text-slate-400">Opening Sequence</p>
                <div className="rounded-xl bg-[#121418] border border-white/10 p-3 font-mono text-xs tabular-nums space-y-1 max-h-44 overflow-y-auto">
                  {movePairs.map((pair) => (
                    <div
                      key={pair.num}
                      className="grid grid-cols-[28px_1fr_1fr] items-center py-0.5"
                    >
                      <span className="text-slate-500">{pair.num}.</span>
                      <span
                        className={
                          pair.wPlayed
                            ? 'text-emerald-400 font-semibold'
                            : 'text-slate-500'
                        }
                      >
                        {pair.wPlayed || guidedHints ? pair.wSan : '···'}
                      </span>
                      <span
                        className={
                          pair.bPlayed
                            ? 'text-emerald-400 font-semibold'
                            : 'text-slate-500'
                        }
                      >
                        {pair.bSan
                          ? pair.bPlayed || guidedHints
                            ? pair.bSan
                            : '···'
                          : ''}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
