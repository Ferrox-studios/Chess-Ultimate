import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Chess, PieceSymbol, Square } from 'chess.js';
import {
  ArrowRight,
  BookOpen,
  Check,
  ChevronDown,
  ChevronFirst,
  ChevronLast,
  ChevronLeft,
  ChevronRight,
  Cpu,
  RefreshCw,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import {
  AnalyzedMove,
  BoardThemeId,
  MoveClassification,
} from '../types/chess';
import { ChessBoard } from './ChessBoard';
import { classifyMoveChessCom } from '../engine/moveAnalyzer';
import {
  AnalysisProgress,
  stockfishAnalyzer,
} from '../engine/stockfishAnalyzer';
import { playChessSound } from '../utils/sound';

type EngineModelId = 'ultim-2.5-flash' | 'ultim-3.0-centric' | 'ultim-4-ultra';

interface EngineModelSpec {
  id: EngineModelId;
  name: string;
  horizonLabel: string;
  accentHex: string;
  description: string;
}

const ENGINE_MODELS: EngineModelSpec[] = [
  {
    id: 'ultim-2.5-flash',
    name: 'Ultim 2.5 Flash',
    horizonLabel: '7–10 moves',
    accentHex: '#38BDF8',
    description:
      'Fast, lightweight engine that prioritizes quick, approximate evaluations over deep calculation. Ideal for lower-power devices.',
  },
  {
    id: 'ultim-3.0-centric',
    name: 'Ultim 3.0 Centric',
    horizonLabel: '15–20 moves',
    accentHex: '#10B981',
    description:
      'Balanced middle-ground engine combining fast calculation with strong tactical accuracy and moderate performance demands. Ideal for smooth everyday analysis.',
  },
  {
    id: 'ultim-4-ultra',
    name: 'Ultim 4 Ultra',
    horizonLabel: '50–60 moves',
    accentHex: '#F59E0B',
    description:
      'Extremely accurate flagship engine calculating up to 60 moves ahead. Evaluation may take longer and demands higher performance; ideal for professional tournament-game analysis on high-performance devices.',
  },
];

interface AnalysisViewProps {
  initialMovesStr?: string;
  boardTheme: BoardThemeId;
  soundEnabled: boolean;
}

const CLASS_META: Record<
  MoveClassification,
  { label: string; symbol: string; color: string; bgTint: string }
> = {
  brilliant: {
    label: 'Brilliant',
    symbol: '!!',
    color: '#26C2A3',
    bgTint: 'rgba(38, 194, 163, 0.14)',
  },
  great: {
    label: 'Great',
    symbol: '!',
    color: '#38BDF8',
    bgTint: 'rgba(56, 189, 248, 0.14)',
  },
  best: {
    label: 'Best',
    symbol: '★',
    color: '#81B64C',
    bgTint: 'rgba(129, 182, 76, 0.14)',
  },
  excellent: {
    label: 'Excellent',
    symbol: '✓',
    color: '#96BC4B',
    bgTint: 'rgba(150, 188, 75, 0.12)',
  },
  good: {
    label: 'Good',
    symbol: '○',
    color: '#95AF8A',
    bgTint: 'rgba(149, 175, 138, 0.12)',
  },
  book: {
    label: 'Book',
    symbol: 'B',
    color: '#A88B65',
    bgTint: 'rgba(168, 139, 101, 0.15)',
  },
  forced: {
    label: 'Forced',
    symbol: '→',
    color: '#94A3B8',
    bgTint: 'rgba(148, 163, 184, 0.14)',
  },
  inaccuracy: {
    label: 'Inaccuracy',
    symbol: '?!',
    color: '#F7C631',
    bgTint: 'rgba(247, 198, 49, 0.14)',
  },
  mistake: {
    label: 'Mistake',
    symbol: '?',
    color: '#E6912C',
    bgTint: 'rgba(230, 145, 44, 0.14)',
  },
  miss: {
    label: 'Miss',
    symbol: '✕',
    color: '#FF7769',
    bgTint: 'rgba(255, 119, 105, 0.15)',
  },
  blunder: {
    label: 'Blunder',
    symbol: '??',
    color: '#CA3431',
    bgTint: 'rgba(202, 52, 49, 0.16)',
  },
};

const ALL_CLASSIFICATIONS: MoveClassification[] = [
  'brilliant',
  'great',
  'best',
  'excellent',
  'good',
  'book',
  'forced',
  'inaccuracy',
  'mistake',
  'miss',
  'blunder',
];

function renderClassGlyph(cls: MoveClassification, sizeClass = 'w-3.5 h-3.5') {
  if (cls === 'book') return <BookOpen className={sizeClass} />;
  if (cls === 'forced') return <ArrowRight className={sizeClass} />;
  if (cls === 'miss') return <X className={sizeClass} />;
  return CLASS_META[cls].symbol;
}

interface RecordedMoveMeta {
  from: string;
  to: string;
  san: string;
  isCapture: boolean;
  isCheck: boolean;
}

export const AnalysisView: React.FC<AnalysisViewProps> = ({
  initialMovesStr,
  boardTheme,
  soundEnabled,
}) => {
  const [analyzedMoves, setAnalyzedMoves] = useState<AnalyzedMove[]>([]);
  const [fenSnapshots, setFenSnapshots] = useState<string[]>(() => [new Chess().fen()]);
  const [moveMeta, setMoveMeta] = useState<RecordedMoveMeta[]>([]);
  const [currentPly, setCurrentPly] = useState<number>(0);
  const [flipped, setFlipped] = useState<boolean>(false);
  const [isAnalyzing, setIsAnalyzing] = useState<boolean>(false);
  const [showBestMoveHint, setShowBestMoveHint] = useState<boolean>(true);
  const [engineModel, setEngineModel] = useState<EngineModelId>('ultim-3.0-centric');
  const [modelMenuOpen, setModelMenuOpen] = useState<boolean>(false);
  const [liveProgress, setLiveProgress] = useState<AnalysisProgress | null>(null);

  const activeBatchTokenRef = useRef(0);
  const workerRef = useRef<Worker | null>(null);
  const reqIdRef = useRef(0);
  const modelMenuRef = useRef<HTMLDivElement | null>(null);

  const activeModel = useMemo(
    () => ENGINE_MODELS.find((m) => m.id === engineModel) ?? ENGINE_MODELS[1],
    [engineModel]
  );

  useEffect(() => {
    try {
      const worker = new Worker(new URL('../engine/botWorker.ts', import.meta.url), {
        type: 'module',
      });
      workerRef.current = worker;
    } catch {
      workerRef.current = null;
    }
    return () => {
      activeBatchTokenRef.current++;
      stockfishAnalyzer.cancelCurrent();
      if (workerRef.current) {
        workerRef.current.terminate();
        workerRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (!modelMenuOpen) return;
    const onMouseDown = (e: MouseEvent) => {
      if (modelMenuRef.current && !modelMenuRef.current.contains(e.target as Node)) {
        setModelMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setModelMenuOpen(false);
    };
    window.addEventListener('mousedown', onMouseDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [modelMenuOpen]);

  const runFlashWorker = useCallback(
    (job: {
      fenBefore: string;
      playedSan: string;
      moverColor: 'w' | 'b';
      ply: number;
      moveNumber: number;
      maxTimeMs: number;
    }): Promise<AnalyzedMove> => {
      return new Promise((resolve) => {
        const reqId = ++reqIdRef.current;
        if (workerRef.current) {
          const worker = workerRef.current;
          const handler = (
            e: MessageEvent<{ type?: string; requestId: number; analysis?: AnalyzedMove }>
          ) => {
            if (e.data.type === 'analyzeMove' && e.data.requestId === reqId && e.data.analysis) {
              worker.removeEventListener('message', handler);
              resolve(e.data.analysis);
            }
          };
          worker.addEventListener('message', handler);
          worker.postMessage({
            type: 'analyzeMove',
            requestId: reqId,
            ...job,
          });
        } else {
          window.setTimeout(() => {
            resolve(classifyMoveChessCom(job));
          }, 10);
        }
      });
    },
    []
  );

  const runAnalysisTask = useCallback(
    (job: {
      fenBefore: string;
      playedSan: string;
      moverColor: 'w' | 'b';
      ply: number;
      moveNumber: number;
      modelId: EngineModelId;
      isBatch?: boolean;
      onProgress?: (progress: AnalysisProgress) => void;
    }): Promise<AnalyzedMove | null> => {
      if (job.modelId === 'ultim-2.5-flash') {
        stockfishAnalyzer.cancelCurrent();
        return runFlashWorker({
          fenBefore: job.fenBefore,
          playedSan: job.playedSan,
          moverColor: job.moverColor,
          ply: job.ply,
          moveNumber: job.moveNumber,
          maxTimeMs: job.isBatch ? 280 : 420,
        });
      }

      if (job.isBatch) {
        return stockfishAnalyzer.analyzeMove({
          fenBefore: job.fenBefore,
          playedSan: job.playedSan,
          moverColor: job.moverColor,
          ply: job.ply,
          moveNumber: job.moveNumber,
          targetDepth: 16,
          maxTimeMs: 550,
          onProgress: job.onProgress,
        });
      }

      if (job.modelId === 'ultim-4-ultra') {
        return stockfishAnalyzer.analyzeMove({
          fenBefore: job.fenBefore,
          playedSan: job.playedSan,
          moverColor: job.moverColor,
          ply: job.ply,
          moveNumber: job.moveNumber,
          targetDepth: 60,
          maxTimeMs: 30000,
          onProgress: job.onProgress,
        });
      }

      // Default: Ultim 3.0 Centric (15-20 moves)
      return stockfishAnalyzer.analyzeMove({
        fenBefore: job.fenBefore,
        playedSan: job.playedSan,
        moverColor: job.moverColor,
        ply: job.ply,
        moveNumber: job.moveNumber,
        targetDepth: 19,
        maxTimeMs: 2600,
        onProgress: job.onProgress,
      });
    },
    [runFlashWorker]
  );

  // Load initialMovesStr if passed from Match History
  useEffect(() => {
    const token = ++activeBatchTokenRef.current;
    const baseChess = new Chess();
    const snaps: string[] = [baseChess.fen()];
    const metas: RecordedMoveMeta[] = [];
    const jobs: {
      fenBefore: string;
      playedSan: string;
      moverColor: 'w' | 'b';
      ply: number;
      moveNumber: number;
    }[] = [];

    if (initialMovesStr && initialMovesStr.trim().length > 0) {
      const tokens = initialMovesStr.trim().split(/\s+/);
      tokens.forEach((san, i) => {
        const fenBefore = baseChess.fen();
        const moverColor = baseChess.turn();
        try {
          const m = baseChess.move(san);
          if (m) {
            snaps.push(baseChess.fen());
            metas.push({
              from: m.from,
              to: m.to,
              san: m.san,
              isCapture: Boolean(m.captured),
              isCheck: baseChess.isCheck(),
            });
            jobs.push({
              fenBefore,
              playedSan: m.san,
              moverColor,
              ply: i + 1,
              moveNumber: Math.floor(i / 2) + 1,
            });
          }
        } catch {
          // Skip invalid token
        }
      });
    }

    setFenSnapshots(snaps);
    setMoveMeta(metas);
    setAnalyzedMoves([]);
    setCurrentPly(snaps.length - 1);

    if (jobs.length === 0) {
      setIsAnalyzing(false);
      return;
    }

    setIsAnalyzing(true);
    setLiveProgress(null);

    (async () => {
      for (const job of jobs) {
        if (activeBatchTokenRef.current !== token) return;
        const result = await runAnalysisTask({
          ...job,
          modelId: 'ultim-3.0-centric',
          isBatch: true,
          onProgress: (prog) => {
            if (activeBatchTokenRef.current === token) {
              setLiveProgress(prog);
            }
          },
        });
        if (activeBatchTokenRef.current !== token) return;
        if (result) {
          setAnalyzedMoves((prev) => {
            const next = [...prev];
            next[job.ply - 1] = result;
            return next;
          });
        }
      }
      if (activeBatchTokenRef.current === token) {
        setLiveProgress(null);
        setIsAnalyzing(false);
      }
    })();
  }, [initialMovesStr, runAnalysisTask]);

  const displayedFen = fenSnapshots[currentPly] ?? fenSnapshots[0];
  const currentAnalysis = currentPly > 0 ? analyzedMoves[currentPly - 1] ?? null : null;

  const handleBoardMove = (from: Square, to: Square, promotion?: PieceSymbol): boolean => {
    // Branch from currentPly if user stepped back and played a new variation
    const baseFen = fenSnapshots[currentPly];
    const chess = new Chess(baseFen);
    const moverColor = chess.turn();

    try {
      const move = chess.move({ from, to, promotion });
      if (!move) return false;

      const newFen = chess.fen();
      const newPly = currentPly + 1;
      const moveNumber = Math.floor((newPly - 1) / 2) + 1;

      // Cancel any remaining background batch from a previous game
      const token = ++activeBatchTokenRef.current;

      setFenSnapshots((prev) => [...prev.slice(0, currentPly + 1), newFen]);
      setMoveMeta((prev) => [
        ...prev.slice(0, currentPly),
        {
          from: move.from,
          to: move.to,
          san: move.san,
          isCapture: Boolean(move.captured),
          isCheck: chess.isCheck(),
        },
      ]);
      setAnalyzedMoves((prev) => prev.slice(0, currentPly));
      setCurrentPly(newPly);

      if (chess.isCheck()) {
        playChessSound('check', soundEnabled);
      } else if (move.captured) {
        playChessSound('capture', soundEnabled);
      } else {
        playChessSound('move', soundEnabled);
      }

      setIsAnalyzing(true);
      setLiveProgress(null);
      runAnalysisTask({
        fenBefore: baseFen,
        playedSan: move.san,
        moverColor,
        ply: newPly,
        moveNumber,
        modelId: engineModel,
        onProgress: (prog) => {
          if (activeBatchTokenRef.current === token) {
            setLiveProgress(prog);
          }
        },
      }).then((result) => {
        if (activeBatchTokenRef.current !== token || !result) return;
        setAnalyzedMoves((prev) => {
          const next = [...prev];
          next[newPly - 1] = result;
          return next;
        });
        setLiveProgress(null);
        setIsAnalyzing(false);
        if (result.classification === 'brilliant') {
          playChessSound('brilliant', soundEnabled);
        } else if (result.classification === 'great') {
          playChessSound('great', soundEnabled);
        }
      });

      return true;
    } catch {
      return false;
    }
  };

  const handleSelectModel = (nextModel: EngineModelId) => {
    setEngineModel(nextModel);
    setModelMenuOpen(false);
    if (currentPly === 0) return;

    const fenBefore = fenSnapshots[currentPly - 1];
    const meta = moveMeta[currentPly - 1];
    if (!fenBefore || !meta) return;

    const chessBefore = new Chess(fenBefore);
    const moverColor = chessBefore.turn();
    const moveNumber = Math.floor((currentPly - 1) / 2) + 1;
    const token = ++activeBatchTokenRef.current;

    setIsAnalyzing(true);
    setLiveProgress(null);

    runAnalysisTask({
      fenBefore,
      playedSan: meta.san,
      moverColor,
      ply: currentPly,
      moveNumber,
      modelId: nextModel,
      onProgress: (prog) => {
        if (activeBatchTokenRef.current === token) {
          setLiveProgress(prog);
        }
      },
    }).then((result) => {
      if (activeBatchTokenRef.current !== token || !result) return;
      setAnalyzedMoves((prev) => {
        const next = [...prev];
        next[currentPly - 1] = result;
        return next;
      });
      setLiveProgress(null);
      setIsAnalyzing(false);
      if (result.classification === 'brilliant') {
        playChessSound('brilliant', soundEnabled);
      } else if (result.classification === 'great') {
        playChessSound('great', soundEnabled);
      }
    });
  };

  const handleResetBoard = () => {
    activeBatchTokenRef.current++;
    stockfishAnalyzer.cancelCurrent();
    setFenSnapshots([new Chess().fen()]);
    setMoveMeta([]);
    setAnalyzedMoves([]);
    setCurrentPly(0);
    setLiveProgress(null);
    setIsAnalyzing(false);
  };

  const handleUndoOneMove = () => {
    if (currentPly === 0) return;
    activeBatchTokenRef.current++;
    stockfishAnalyzer.cancelCurrent();
    const targetPly = currentPly - 1;
    setFenSnapshots((prev) => prev.slice(0, targetPly + 1));
    setMoveMeta((prev) => prev.slice(0, targetPly));
    setAnalyzedMoves((prev) => prev.slice(0, targetPly));
    setCurrentPly(targetPly);
    setLiveProgress(null);
    setIsAnalyzing(false);
  };

  const jumpToPly = useCallback(
    (target: number) => {
      const clamped = Math.max(0, Math.min(fenSnapshots.length - 1, target));
      if (clamped === currentPly) return;
      if (Math.abs(clamped - currentPly) === 1) {
        const meta = clamped > currentPly ? moveMeta[clamped - 1] : moveMeta[currentPly - 1];
        if (meta?.isCheck) playChessSound('check', soundEnabled);
        else if (meta?.isCapture) playChessSound('capture', soundEnabled);
        else playChessSound('move', soundEnabled);
        if (clamped > currentPly) {
          const cls = analyzedMoves[clamped - 1]?.classification;
          if (cls === 'brilliant') {
            window.setTimeout(() => playChessSound('brilliant', soundEnabled), 80);
          } else if (cls === 'great') {
            window.setTimeout(() => playChessSound('great', soundEnabled), 70);
          }
        }
      }
      setCurrentPly(clamped);
    },
    [analyzedMoves, currentPly, fenSnapshots.length, moveMeta, soundEnabled]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        jumpToPly(currentPly - 1);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        jumpToPly(currentPly + 1);
      } else if (e.key === 'Home') {
        e.preventDefault();
        jumpToPly(0);
      } else if (e.key === 'End') {
        e.preventDefault();
        jumpToPly(fenSnapshots.length - 1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [currentPly, fenSnapshots.length, jumpToPly]);

  const evalWhiteCp =
    isAnalyzing && liveProgress && liveProgress.phase === 'played'
      ? liveProgress.evalWhiteCp
      : currentAnalysis
      ? currentAnalysis.evalAfterWhiteCp
      : 0;
  const clampedCp = Math.max(-900, Math.min(900, evalWhiteCp));
  const whitePct = Math.round(50 + (clampedCp / 900) * 44);
  const evalLabel =
    Math.abs(evalWhiteCp) > 50000
      ? evalWhiteCp > 0
        ? 'M'
        : '-M'
      : `${evalWhiteCp >= 0 ? '+' : ''}${(evalWhiteCp / 100).toFixed(1)}`;

  // Accuracy & tally summary
  const summaryStats = useMemo(() => {
    const whiteMoves = analyzedMoves.filter((m) => m && m.color === 'w');
    const blackMoves = analyzedMoves.filter((m) => m && m.color === 'b');
    const avg = (list: AnalyzedMove[]) =>
      list.length === 0
        ? null
        : Math.round(list.reduce((sum, m) => sum + m.accuracyPct, 0) / list.length);

    const counts: Record<MoveClassification, { w: number; b: number }> = {
      brilliant: { w: 0, b: 0 },
      great: { w: 0, b: 0 },
      best: { w: 0, b: 0 },
      excellent: { w: 0, b: 0 },
      good: { w: 0, b: 0 },
      book: { w: 0, b: 0 },
      forced: { w: 0, b: 0 },
      inaccuracy: { w: 0, b: 0 },
      mistake: { w: 0, b: 0 },
      miss: { w: 0, b: 0 },
      blunder: { w: 0, b: 0 },
    };

    for (const m of analyzedMoves) {
      if (!m) continue;
      counts[m.classification][m.color]++;
    }

    return {
      whiteAcc: avg(whiteMoves),
      blackAcc: avg(blackMoves),
      counts,
    };
  }, [analyzedMoves]);

  const movePairs = useMemo(() => {
    const totalPlies = fenSnapshots.length - 1;
    const pairs: {
      num: number;
      wPly: number;
      bPly?: number;
      wSan?: string;
      bSan?: string;
      wMove?: AnalyzedMove;
      bMove?: AnalyzedMove;
    }[] = [];

    for (let ply = 1; ply <= totalPlies; ply += 2) {
      pairs.push({
        num: Math.floor((ply - 1) / 2) + 1,
        wPly: ply,
        bPly: ply + 1 <= totalPlies ? ply + 1 : undefined,
        wSan: moveMeta[ply - 1]?.san,
        bSan: ply + 1 <= totalPlies ? moveMeta[ply]?.san : undefined,
        wMove: analyzedMoves[ply - 1],
        bMove: ply + 1 <= totalPlies ? analyzedMoves[ply] : undefined,
      });
    }
    return pairs;
  }, [analyzedMoves, fenSnapshots.length, moveMeta]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-display font-bold text-white tracking-tight">
            Game Analysis
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Move pieces freely or step through games. Switch engine models below to balance instant speed vs deep calculation.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div className="relative" ref={modelMenuRef}>
            <button
              type="button"
              onClick={() => setModelMenuOpen((o) => !o)}
              aria-expanded={modelMenuOpen}
              className="inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-[#14171C] hover:bg-[#1C2026] border border-white/15 text-xs font-medium text-white cursor-pointer transition-colors"
            >
              <Cpu className="w-3.5 h-3.5 shrink-0" style={{ color: activeModel.accentHex }} />
              <span className="font-semibold">{activeModel.name}</span>
              <span className="hidden sm:inline font-mono text-[11px] text-slate-400">
                ({activeModel.horizonLabel})
              </span>
              <ChevronDown
                className={`w-3.5 h-3.5 text-slate-400 transition-transform ${
                  modelMenuOpen ? 'rotate-180' : ''
                }`}
              />
            </button>

            {modelMenuOpen && (
              <div className="absolute right-0 mt-2 w-80 sm:w-[400px] rounded-xl bg-[#181B20] border border-white/15 shadow-2xl p-2 z-40 space-y-1.5">
                <div className="px-2.5 py-1 flex items-center justify-between border-b border-white/10">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Select Engine Model
                  </span>
                  <span className="text-[11px] text-slate-500">Auto re-analyzes move</span>
                </div>
                {ENGINE_MODELS.map((model) => {
                  const selected = model.id === engineModel;
                  return (
                    <button
                      key={model.id}
                      type="button"
                      onClick={() => handleSelectModel(model.id)}
                      className={`w-full text-left rounded-lg p-3 border transition-colors cursor-pointer ${
                        selected
                          ? 'bg-[#21262E] border-emerald-500/50'
                          : 'bg-[#13161B] hover:bg-[#1D2129] border-white/5'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span
                            className="w-2 h-2 rounded-full shrink-0"
                            style={{ backgroundColor: model.accentHex }}
                          />
                          <span className="text-xs font-display font-bold text-white">
                            {model.name}
                          </span>
                          <span className="font-mono text-[11px] text-slate-400">
                            · {model.horizonLabel}
                          </span>
                        </div>
                        {selected && <Check className="w-4 h-4 text-emerald-400 shrink-0" />}
                      </div>
                      <p className="mt-1.5 text-[11px] leading-relaxed text-slate-300">
                        {model.description}
                      </p>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => setFlipped((f) => !f)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#1C2026] hover:bg-[#262B34] border border-white/10 text-xs font-medium text-slate-200 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Flip Board
          </button>
          <button
            type="button"
            onClick={handleUndoOneMove}
            disabled={currentPly === 0}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#1C2026] hover:bg-[#262B34] disabled:opacity-40 border border-white/10 text-xs font-medium text-slate-200 cursor-pointer disabled:cursor-default"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Undo Move
          </button>
          <button
            type="button"
            onClick={handleResetBoard}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#1C2026] hover:bg-rose-500/20 border border-white/10 text-xs font-medium text-slate-200 hover:text-rose-300 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Reset
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left/Center: Eval Bar + Analysis Board + Move Navigation Bar */}
        <div className="lg:col-span-7 xl:col-span-7 space-y-3 max-w-[650px] w-full mx-auto">
          <div className="flex items-stretch gap-3">
            {/* Vertical Eval Bar */}
            <div
              className="w-7 rounded-lg overflow-hidden border border-white/10 bg-[#23262C] flex flex-col justify-between relative shrink-0"
              title={`Position Evaluation: ${evalLabel}`}
            >
              <div
                className="w-full bg-[#23262C] transition-all duration-300"
                style={{ height: `${flipped ? whitePct : 100 - whitePct}%` }}
              />
              <div
                className="w-full bg-[#F2F0EA] transition-all duration-300"
                style={{ height: `${flipped ? 100 - whitePct : whitePct}%` }}
              />
              <span className="absolute inset-x-0 top-1.5 text-center font-mono text-[10px] font-bold text-slate-300 pointer-events-none">
                {evalLabel}
              </span>
            </div>

            <div className="flex-1 min-w-0">
              <ChessBoard
                fen={displayedFen}
                playerColor="w"
                flipped={flipped}
                isInteractive={true}
                allowBothSides={true}
                lastMove={
                  currentPly > 0 && moveMeta[currentPly - 1]
                    ? {
                        from: moveMeta[currentPly - 1].from,
                        to: moveMeta[currentPly - 1].to,
                      }
                    : currentAnalysis
                    ? { from: currentAnalysis.from, to: currentAnalysis.to }
                    : null
                }
                bestMoveHint={
                  showBestMoveHint &&
                  currentAnalysis &&
                  ['inaccuracy', 'mistake', 'miss', 'blunder'].includes(
                    currentAnalysis.classification
                  )
                    ? {
                        from: currentAnalysis.bestMoveFrom,
                        to: currentAnalysis.bestMoveTo,
                      }
                    : null
                }
                moveBadge={
                  currentAnalysis
                    ? {
                        square: currentAnalysis.to,
                        classification: currentAnalysis.classification,
                      }
                    : null
                }
                themeId={boardTheme}
                onMove={handleBoardMove}
              />
            </div>
          </div>

          {/* Prominent Under-Board Navigation Arrows */}
          <div className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl bg-[#181B20] border border-white/10">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => jumpToPly(0)}
                disabled={currentPly === 0}
                aria-label="Start position"
                title="Start position (Home)"
                className="h-9 px-3 rounded-lg bg-[#22262E] hover:bg-[#2C313C] disabled:opacity-35 text-slate-200 inline-flex items-center justify-center transition-colors cursor-pointer disabled:cursor-default"
              >
                <ChevronFirst className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => jumpToPly(currentPly - 1)}
                disabled={currentPly === 0}
                aria-label="Previous move"
                title="Previous move (Left Arrow)"
                className="h-9 px-4 rounded-lg bg-[#22262E] hover:bg-[#2C313C] disabled:opacity-35 text-white inline-flex items-center gap-1.5 text-xs font-semibold transition-colors cursor-pointer disabled:cursor-default"
              >
                <ChevronLeft className="w-4 h-4" />
                Back
              </button>
            </div>

            <span className="font-mono text-xs tabular-nums text-slate-400">
              Move <span className="text-white font-semibold">{currentPly}</span> /{' '}
              {Math.max(0, fenSnapshots.length - 1)}
            </span>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => jumpToPly(currentPly + 1)}
                disabled={currentPly >= fenSnapshots.length - 1}
                aria-label="Next move"
                title="Next move (Right Arrow)"
                className="h-9 px-4 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:bg-[#22262E] disabled:text-slate-400 disabled:opacity-35 text-[#091510] inline-flex items-center gap-1.5 text-xs font-semibold transition-colors cursor-pointer disabled:cursor-default"
              >
                Next
                <ChevronRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => jumpToPly(fenSnapshots.length - 1)}
                disabled={currentPly >= fenSnapshots.length - 1}
                aria-label="End position"
                title="Final move (End)"
                className="h-9 px-3 rounded-lg bg-[#22262E] hover:bg-[#2C313C] disabled:opacity-35 text-slate-200 inline-flex items-center justify-center transition-colors cursor-pointer disabled:cursor-default"
              >
                <ChevronLast className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Right Panel: Move Classification Card + Accuracy + Move List */}
        <aside className="lg:col-span-5 xl:col-span-5 bg-[#181B20] border border-white/10 rounded-2xl p-5 space-y-5">
          {/* Current Move Review Card */}
          <div className="space-y-3 pb-4 border-b border-white/10">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-slate-400 font-mono tabular-nums inline-flex items-center gap-1.5">
                <span
                  className="w-1.5 h-1.5 rounded-full shrink-0"
                  style={{ backgroundColor: activeModel.accentHex }}
                />
                {isAnalyzing
                  ? liveProgress
                    ? `${activeModel.name} · Depth ${liveProgress.depth} (Horizon ${liveProgress.seldepth})`
                    : `${activeModel.name} · Analyzing...`
                  : `${activeModel.name} (${activeModel.horizonLabel})`}
              </span>
              <label className="inline-flex items-center gap-2 text-xs text-slate-400 cursor-pointer shrink-0">
                <input
                  type="checkbox"
                  checked={showBestMoveHint}
                  onChange={(e) => setShowBestMoveHint(e.target.checked)}
                  className="accent-emerald-500"
                />
                Highlight best move
              </label>
            </div>

            {currentAnalysis ? (
              <div
                style={{ backgroundColor: CLASS_META[currentAnalysis.classification].bgTint }}
                className="rounded-xl border border-white/10 p-4 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span
                      style={{
                        backgroundColor: CLASS_META[currentAnalysis.classification].color,
                      }}
                      className="w-7 h-7 rounded-lg flex items-center justify-center font-mono text-xs font-bold text-[#0D1014] shrink-0"
                    >
                      {renderClassGlyph(currentAnalysis.classification, 'w-4 h-4')}
                    </span>
                    <div>
                      <p className="text-sm font-display font-bold text-white">
                        {currentAnalysis.moveNumber}.
                        {currentAnalysis.color === 'b' ? '..' : ''} {currentAnalysis.san}{' '}
                        <span
                          style={{
                            color: CLASS_META[currentAnalysis.classification].color,
                          }}
                        >
                          is {CLASS_META[currentAnalysis.classification].label}
                        </span>
                      </p>
                      <p className="text-xs font-mono tabular-nums text-slate-300">
                        Best move: {currentAnalysis.bestMoveSan} · Eval {evalLabel}
                        {currentAnalysis.depth
                          ? ` · Depth ${currentAnalysis.depth}${
                              currentAnalysis.seldepth &&
                              currentAnalysis.seldepth > currentAnalysis.depth
                                ? `/${currentAnalysis.seldepth}`
                                : ''
                            }`
                          : ''}
                      </p>
                    </div>
                  </div>
                </div>
                <p className="text-xs text-slate-200 leading-relaxed">
                  {currentAnalysis.explanation}
                </p>
              </div>
            ) : (
              <div className="rounded-xl bg-[#121418] border border-white/10 p-4 space-y-1.5 text-xs text-slate-400">
                {isAnalyzing ? (
                  <p>
                    {liveProgress
                      ? `Calculating deepest lines... Depth ${liveProgress.depth}, Selective horizon ${liveProgress.seldepth} plies.`
                      : `${activeModel.name} is evaluating...`}
                  </p>
                ) : (
                  <>
                    <p className="text-slate-200 font-medium">
                      Play a move on the board to analyze with {activeModel.name}.
                    </p>
                    <p className="text-[11px] text-slate-400 leading-relaxed">
                      {activeModel.description}
                    </p>
                  </>
                )}
              </div>
            )}
          </div>

          {/* Accuracy & Classification Tally */}
          <div className="space-y-3 pb-4 border-b border-white/10">
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl bg-[#121418] border border-white/10 p-3">
                <p className="text-[11px] text-slate-400">White Accuracy</p>
                <p className="mt-0.5 font-mono text-xl font-bold tabular-nums text-white">
                  {summaryStats.whiteAcc !== null ? `${summaryStats.whiteAcc}%` : '—'}
                </p>
              </div>
              <div className="rounded-xl bg-[#121418] border border-white/10 p-3">
                <p className="text-[11px] text-slate-400">Black Accuracy</p>
                <p className="mt-0.5 font-mono text-xl font-bold tabular-nums text-white">
                  {summaryStats.blackAcc !== null ? `${summaryStats.blackAcc}%` : '—'}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-4 sm:grid-cols-4 gap-1.5 text-center">
              {ALL_CLASSIFICATIONS.map((cls) => {
                const meta = CLASS_META[cls];
                const total =
                  summaryStats.counts[cls].w + summaryStats.counts[cls].b;
                return (
                  <div
                    key={cls}
                    className="rounded-lg bg-[#121418] border border-white/5 py-1.5 px-1 flex flex-col items-center justify-center"
                  >
                    <span
                      style={{ color: meta.color }}
                      className="font-mono text-xs font-bold h-4 flex items-center justify-center"
                    >
                      {renderClassGlyph(cls, 'w-3 h-3')}
                    </span>
                    <p className="text-[10px] text-slate-400 truncate max-w-full">{meta.label}</p>
                    <p className="font-mono text-xs font-semibold tabular-nums text-white">
                      {total}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Navigation & Move List */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-semibold text-slate-400">Move Breakdown</h2>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => jumpToPly(0)}
                  disabled={currentPly === 0}
                  aria-label="Start position"
                  className="p-1.5 rounded-md bg-[#22262E] hover:bg-[#2B303A] disabled:opacity-35 text-slate-200 cursor-pointer disabled:cursor-default"
                >
                  <ChevronFirst className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => jumpToPly(currentPly - 1)}
                  disabled={currentPly === 0}
                  aria-label="Previous move"
                  className="p-1.5 rounded-md bg-[#22262E] hover:bg-[#2B303A] disabled:opacity-35 text-slate-200 cursor-pointer disabled:cursor-default"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => jumpToPly(currentPly + 1)}
                  disabled={currentPly >= fenSnapshots.length - 1}
                  aria-label="Next move"
                  className="p-1.5 rounded-md bg-[#22262E] hover:bg-[#2B303A] disabled:opacity-35 text-slate-200 cursor-pointer disabled:cursor-default"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => jumpToPly(fenSnapshots.length - 1)}
                  disabled={currentPly >= fenSnapshots.length - 1}
                  aria-label="End position"
                  className="p-1.5 rounded-md bg-[#22262E] hover:bg-[#2B303A] disabled:opacity-35 text-slate-200 cursor-pointer disabled:cursor-default"
                >
                  <ChevronLast className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="h-52 overflow-y-auto rounded-xl bg-[#121418] border border-white/10 p-2 font-mono text-xs tabular-nums">
              {movePairs.length === 0 ? (
                <p className="text-slate-500 text-center py-8 font-sans">
                  Make moves on the board to begin live analysis.
                </p>
              ) : (
                <div className="space-y-0.5">
                  {movePairs.map((pair) => (
                    <div
                      key={pair.num}
                      className="grid grid-cols-[32px_1fr_1fr] items-center px-1.5 py-1 rounded hover:bg-white/5"
                    >
                      <span className="text-slate-500">{pair.num}.</span>
                      <button
                        type="button"
                        onClick={() => jumpToPly(pair.wPly)}
                        className={`text-left px-1.5 py-0.5 rounded flex items-center justify-between gap-1 cursor-pointer ${
                          currentPly === pair.wPly
                            ? 'bg-emerald-500/20 text-white font-semibold'
                            : 'text-slate-200 hover:text-white'
                        }`}
                      >
                        <span>{pair.wMove?.san ?? pair.wSan ?? '…'}</span>
                        {pair.wMove && (
                          <span
                            style={{ color: CLASS_META[pair.wMove.classification].color }}
                            className="text-[10px] font-bold inline-flex items-center"
                          >
                            {renderClassGlyph(pair.wMove.classification, 'w-3 h-3')}
                          </span>
                        )}
                      </button>

                      {pair.bPly ? (
                        <button
                          type="button"
                          onClick={() => jumpToPly(pair.bPly!)}
                          className={`text-left px-1.5 py-0.5 rounded flex items-center justify-between gap-1 cursor-pointer ${
                            currentPly === pair.bPly
                              ? 'bg-emerald-500/20 text-white font-semibold'
                              : 'text-slate-200 hover:text-white'
                          }`}
                        >
                          <span>{pair.bMove?.san ?? pair.bSan ?? '…'}</span>
                          {pair.bMove && (
                            <span
                              style={{ color: CLASS_META[pair.bMove.classification].color }}
                              className="text-[10px] font-bold inline-flex items-center"
                            >
                              {renderClassGlyph(pair.bMove.classification, 'w-3 h-3')}
                            </span>
                          )}
                        </button>
                      ) : (
                        <span />
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
};
