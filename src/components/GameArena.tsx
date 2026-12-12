import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Chess, Move, PieceSymbol, Square } from 'chess.js';
import {
  ArrowLeft,
  ChevronFirst,
  ChevronLast,
  ChevronLeft,
  ChevronRight,
  Flag,
  Palette,
  RefreshCw,
  RotateCcw,
  Scale,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  BoardThemeId,
  BotProfile,
  GameEndSummary,
  PlayerProfile,
  TimeControlOption,
} from '../types/chess';
import { BOARD_THEMES, TIME_CONTROLS, calculateEloDelta } from '../data/bots';
import { BotAvatar } from './BotAvatar';
import { ChessBoard } from './ChessBoard';
import { ChessPiece } from './ChessPieces';
import { chooseBotMove, evaluatePositionCp } from '../engine/chessBot';
import { playChessSound } from '../utils/sound';

interface GameArenaProps {
  bot: BotProfile;
  playerColor: 'w' | 'b';
  timeControlId: string;
  profile: PlayerProfile;
  onChangeBoardTheme: (theme: BoardThemeId) => void;
  onToggleSound: () => void;
  onToggleEvalBar: () => void;
  onEquipDoomRewards?: () => void;
  onFinishMatch: (
    result: 'win' | 'draw' | 'loss',
    reason: string,
    movesCount: number,
    movesStr: string
  ) => GameEndSummary;
  onAnalyzeGame: (movesStr: string) => void;
  onStartRematch: () => void;
  onExitArena: () => void;
}

const PIECE_ORDER: Record<PieceSymbol, number> = { q: 5, r: 4, b: 3, n: 2, p: 1, k: 0 };
const PIECE_VAL: Record<PieceSymbol, number> = { q: 9, r: 5, b: 3, n: 3, p: 1, k: 0 };

function formatClock(seconds: number): string {
  const s = Math.max(0, Math.ceil(seconds));
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

function pickRandomQuote(list: string[]): string {
  if (list.length === 0) return '';
  return list[Math.floor(Math.random() * list.length)];
}

function getCapturedAndMaterial(fen: string) {
  const startCounts: Record<'w' | 'b', Record<PieceSymbol, number>> = {
    w: { p: 8, n: 2, b: 2, r: 2, q: 1, k: 1 },
    b: { p: 8, n: 2, b: 2, r: 2, q: 1, k: 1 },
  };
  const currentCounts: Record<'w' | 'b', Record<PieceSymbol, number>> = {
    w: { p: 0, n: 0, b: 0, r: 0, q: 0, k: 0 },
    b: { p: 0, n: 0, b: 0, r: 0, q: 0, k: 0 },
  };

  const chess = new Chess(fen);
  const board = chess.board();
  let whitePts = 0;
  let blackPts = 0;

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (!p) continue;
      currentCounts[p.color][p.type]++;
      if (p.color === 'w') whitePts += PIECE_VAL[p.type];
      else blackPts += PIECE_VAL[p.type];
    }
  }

  const capturedByWhite: PieceSymbol[] = [];
  const capturedByBlack: PieceSymbol[] = [];

  (['q', 'r', 'b', 'n', 'p'] as PieceSymbol[]).forEach((type) => {
    const missingBlack = Math.max(0, startCounts.b[type] - currentCounts.b[type]);
    for (let i = 0; i < missingBlack; i++) capturedByWhite.push(type);

    const missingWhite = Math.max(0, startCounts.w[type] - currentCounts.w[type]);
    for (let i = 0; i < missingWhite; i++) capturedByBlack.push(type);
  });

  capturedByWhite.sort((a, b) => PIECE_ORDER[b] - PIECE_ORDER[a]);
  capturedByBlack.sort((a, b) => PIECE_ORDER[b] - PIECE_ORDER[a]);

  return {
    capturedByWhite,
    capturedByBlack,
    whiteAdvantage: whitePts - blackPts,
  };
}

export const GameArena: React.FC<GameArenaProps> = ({
  bot,
  playerColor,
  timeControlId,
  profile,
  onChangeBoardTheme,
  onToggleSound,
  onToggleEvalBar,
  onEquipDoomRewards,
  onFinishMatch,
  onAnalyzeGame,
  onStartRematch,
  onExitArena,
}) => {
  const isDoomEventMatch = bot.id === 'doctor-doom';
  const effectiveBoardTheme: BoardThemeId = isDoomEventMatch
    ? 'latveria'
    : profile.boardTheme;
  const isDoomAlreadyUnlocked = Boolean(
    profile.unlockedDoomReward ||
      profile.beatenBotIds.includes('doctor-doom') ||
      (profile.botRecords['doctor-doom']?.wins ?? 0) > 0
  );
  const gameRef = useRef<Chess>(new Chess());
  const workerRef = useRef<Worker | null>(null);
  const workerReqIdRef = useRef(0);
  const matchEndedRef = useRef(false);
  const moveListContainerRef = useRef<HTMLDivElement | null>(null);

  const timeControl: TimeControlOption = useMemo(
    () => TIME_CONTROLS.find((t) => t.id === timeControlId) ?? TIME_CONTROLS[0],
    [timeControlId]
  );

  const [fen, setFen] = useState<string>(() => gameRef.current.fen());
  const [moves, setMoves] = useState<Move[]>([]);
  const [fenSnapshots, setFenSnapshots] = useState<string[]>(() => [new Chess().fen()]);
  const [viewIndex, setViewIndex] = useState<number | null>(null);
  const [flipped, setFlipped] = useState<boolean>(playerColor === 'b');
  const [isBotThinking, setIsBotThinking] = useState<boolean>(false);
  const [botQuote, setBotQuote] = useState<string>(() => pickRandomQuote(bot.quotes.start));
  const [evalCp, setEvalCp] = useState<number>(0);
  const [endSummary, setEndSummary] = useState<GameEndSummary | null>(null);
  const [modalDismissed, setModalDismissed] = useState<boolean>(false);

  const [whiteTime, setWhiteTime] = useState<number>(timeControl.initialSeconds ?? 0);
  const [blackTime, setBlackTime] = useState<number>(timeControl.initialSeconds ?? 0);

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
      if (workerRef.current) {
        workerRef.current.terminate();
        workerRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    const el = moveListContainerRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, [moves.length]);

  const concludeGame = useCallback(
    (result: 'win' | 'draw' | 'loss', reason: string, movesCount: number) => {
      if (matchEndedRef.current) return;
      matchEndedRef.current = true;
      setIsBotThinking(false);

      if (result === 'win') {
        playChessSound('win', profile.soundEnabled);
        setBotQuote(pickRandomQuote(bot.quotes.lose));
      } else if (result === 'loss') {
        playChessSound('lose', profile.soundEnabled);
        setBotQuote(pickRandomQuote(bot.quotes.win));
      } else {
        playChessSound('draw', profile.soundEnabled);
        setBotQuote(pickRandomQuote(bot.quotes.draw));
      }

      const movesStr = gameRef.current.history().join(' ');
      const summary = onFinishMatch(result, reason, movesCount, movesStr);
      const delayMs = reason === 'Checkmate' ? 1350 : 0;
      if (delayMs > 0) {
        window.setTimeout(() => setEndSummary(summary), delayMs);
      } else {
        setEndSummary(summary);
      }
    },
    [bot.quotes.draw, bot.quotes.lose, bot.quotes.win, onFinishMatch, profile.soundEnabled]
  );

  const checkTerminalState = useCallback(
    (chess: Chess, totalMoves: number) => {
      if (chess.isCheckmate()) {
        const winnerColor = chess.turn() === 'w' ? 'b' : 'w';
        const result = winnerColor === playerColor ? 'win' : 'loss';
        concludeGame(result, 'Checkmate', totalMoves);
        return true;
      }
      if (chess.isStalemate()) {
        concludeGame('draw', 'Stalemate', totalMoves);
        return true;
      }
      if (chess.isThreefoldRepetition()) {
        concludeGame('draw', 'Threefold repetition', totalMoves);
        return true;
      }
      if (chess.isInsufficientMaterial()) {
        concludeGame('draw', 'Insufficient material', totalMoves);
        return true;
      }
      if (chess.isDraw()) {
        concludeGame('draw', '50-move draw', totalMoves);
        return true;
      }
      return false;
    },
    [concludeGame, playerColor]
  );

  useEffect(() => {
    if (timeControl.initialSeconds === null || endSummary) return;

    const interval = window.setInterval(() => {
      if (matchEndedRef.current) return;
      const currentTurn = gameRef.current.turn();
      if (moves.length === 0 && currentTurn === 'w') return;

      if (currentTurn === 'w') {
        setWhiteTime((prev) => {
          if (prev <= 0.1) {
            concludeGame(
              playerColor === 'w' ? 'loss' : 'win',
              'White ran out of time',
              gameRef.current.history().length
            );
            return 0;
          }
          return prev - 0.1;
        });
      } else {
        setBlackTime((prev) => {
          if (prev <= 0.1) {
            concludeGame(
              playerColor === 'b' ? 'loss' : 'win',
              'Black ran out of time',
              gameRef.current.history().length
            );
            return 0;
          }
          return prev - 0.1;
        });
      }
    }, 100);

    return () => window.clearInterval(interval);
  }, [concludeGame, endSummary, moves.length, playerColor, timeControl.initialSeconds]);

  useEffect(() => {
    if (matchEndedRef.current || endSummary) return;
    const chess = gameRef.current;
    if (chess.isGameOver()) return;
    if (chess.turn() === playerColor) return;

    let cancelled = false;
    setIsBotThinking(true);
    const reqId = ++workerReqIdRef.current;
    const startMs = performance.now();
    const fenSnapshot = chess.fen();

    const applyResult = (res: ReturnType<typeof chooseBotMove>) => {
      if (cancelled || matchEndedRef.current || reqId !== workerReqIdRef.current) return;
      if (!res) {
        setIsBotThinking(false);
        return;
      }

      const elapsed = performance.now() - startMs;
      const remainingDelay = Math.max(0, bot.engine.minDelayMs - elapsed);

      window.setTimeout(() => {
        if (cancelled || matchEndedRef.current || reqId !== workerReqIdRef.current) return;
        const liveChess = gameRef.current;
        if (liveChess.turn() === playerColor || liveChess.isGameOver()) {
          setIsBotThinking(false);
          return;
        }

        const played = liveChess.move({
          from: res.from as Square,
          to: res.to as Square,
          promotion: res.promotion as PieceSymbol | undefined,
        });

        if (!played) {
          setIsBotThinking(false);
          return;
        }

        if (timeControl.initialSeconds !== null && timeControl.incrementSeconds > 0) {
          if (played.color === 'w') setWhiteTime((t) => t + timeControl.incrementSeconds);
          else setBlackTime((t) => t + timeControl.incrementSeconds);
        }

        const newFen = liveChess.fen();
        const history = liveChess.history({ verbose: true });
        setFen(newFen);
        setMoves(history);
        setFenSnapshots((prev) => [...prev, newFen]);
        setViewIndex(null);
        setEvalCp(evaluatePositionCp(liveChess));
        setIsBotThinking(false);

        if (liveChess.isCheck()) {
          playChessSound('check', profile.soundEnabled);
          setBotQuote(pickRandomQuote(bot.quotes.check));
        } else if (played.san.includes('O-O')) {
          playChessSound('castle', profile.soundEnabled);
        } else if (played.captured) {
          playChessSound('capture', profile.soundEnabled);
          setBotQuote(pickRandomQuote(bot.quotes.capture));
        } else {
          playChessSound('move', profile.soundEnabled);
          if (res.wasBlunder) {
            setBotQuote(pickRandomQuote(bot.quotes.blunder));
          }
        }

        checkTerminalState(liveChess, history.length);
      }, remainingDelay);
    };

    if (workerRef.current) {
      const worker = workerRef.current;
      const handleMsg = (
        e: MessageEvent<{
          type?: string;
          requestId: number;
          result?: ReturnType<typeof chooseBotMove>;
        }>
      ) => {
        if (e.data.requestId === reqId && e.data.result !== undefined) {
          worker.removeEventListener('message', handleMsg);
          applyResult(e.data.result);
        }
      };
      worker.addEventListener('message', handleMsg);
      worker.postMessage({ type: 'botMove', requestId: reqId, fen: fenSnapshot, config: bot.engine });
    } else {
      window.setTimeout(() => {
        const res = chooseBotMove(fenSnapshot, bot.engine);
        applyResult(res);
      }, 40);
    }

    return () => {
      cancelled = true;
    };
  }, [
    bot,
    checkTerminalState,
    endSummary,
    fen,
    playerColor,
    profile.soundEnabled,
    timeControl.incrementSeconds,
    timeControl.initialSeconds,
  ]);

  const handlePlayerMove = (from: Square, to: Square, promotion?: PieceSymbol): boolean => {
    if (matchEndedRef.current || endSummary || isBotThinking) return false;
    const liveChess = gameRef.current;
    if (liveChess.turn() !== playerColor) return false;

    try {
      const move = liveChess.move({ from, to, promotion });
      if (!move) return false;

      if (timeControl.initialSeconds !== null && timeControl.incrementSeconds > 0) {
        if (move.color === 'w') setWhiteTime((t) => t + timeControl.incrementSeconds);
        else setBlackTime((t) => t + timeControl.incrementSeconds);
      }

      const newFen = liveChess.fen();
      const history = liveChess.history({ verbose: true });
      setFen(newFen);
      setMoves(history);
      setFenSnapshots((prev) => [...prev, newFen]);
      setViewIndex(null);
      setEvalCp(evaluatePositionCp(liveChess));

      if (liveChess.isCheck()) {
        playChessSound('check', profile.soundEnabled);
      } else if (move.san.includes('O-O')) {
        playChessSound('castle', profile.soundEnabled);
      } else if (move.captured) {
        playChessSound('capture', profile.soundEnabled);
      } else {
        playChessSound('move', profile.soundEnabled);
      }

      checkTerminalState(liveChess, history.length);
      return true;
    } catch {
      return false;
    }
  };

  const handleUndo = () => {
    if (isBotThinking || matchEndedRef.current || endSummary) return;
    const chess = gameRef.current;
    if (chess.history().length === 0) return;

    if (chess.turn() === playerColor && chess.history().length >= 2) {
      chess.undo();
      chess.undo();
      setFenSnapshots((prev) => prev.slice(0, Math.max(1, prev.length - 2)));
    } else if (chess.history().length === 1 && playerColor === 'w') {
      chess.undo();
      setFenSnapshots((prev) => prev.slice(0, Math.max(1, prev.length - 1)));
    } else {
      return;
    }

    const newFen = chess.fen();
    setFen(newFen);
    setMoves(chess.history({ verbose: true }));
    setViewIndex(null);
    setEvalCp(evaluatePositionCp(chess));
  };

  const handleResign = () => {
    if (matchEndedRef.current || endSummary) return;
    concludeGame('loss', 'You resigned', moves.length);
  };

  const activeDisplayIndex = viewIndex ?? fenSnapshots.length - 1;
  const displayedFen = fenSnapshots[activeDisplayIndex] ?? fen;
  const isViewingLive = viewIndex === null || viewIndex === fenSnapshots.length - 1;

  const jumpToSnapshot = useCallback(
    (target: number) => {
      const lastIdx = fenSnapshots.length - 1;
      const clamped = Math.max(0, Math.min(lastIdx, target));
      setViewIndex(clamped >= lastIdx ? null : clamped);
    },
    [fenSnapshots.length]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        jumpToSnapshot(activeDisplayIndex - 1);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        jumpToSnapshot(activeDisplayIndex + 1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeDisplayIndex, jumpToSnapshot]);

  const displayedMove =
    activeDisplayIndex > 0 ? moves[activeDisplayIndex - 1] ?? null : null;
  const lastMoveHighlight = displayedMove
    ? { from: displayedMove.from, to: displayedMove.to }
    : null;

  const material = useMemo(() => getCapturedAndMaterial(displayedFen), [displayedFen]);

  const botColor: 'w' | 'b' = playerColor === 'w' ? 'b' : 'w';
  const botTime = botColor === 'w' ? whiteTime : blackTime;
  const playerTime = playerColor === 'w' ? whiteTime : blackTime;

  const botCaptured = botColor === 'w' ? material.capturedByWhite : material.capturedByBlack;
  const playerCaptured =
    playerColor === 'w' ? material.capturedByWhite : material.capturedByBlack;
  const botAdv =
    botColor === 'w' ? material.whiteAdvantage : -material.whiteAdvantage;
  const playerAdv =
    playerColor === 'w' ? material.whiteAdvantage : -material.whiteAdvantage;

  const clampedCp = Math.max(-900, Math.min(900, evalCp));
  const whiteEvalPct = Math.round(50 + (clampedCp / 900) * 44);
  const evalLabel =
    Math.abs(evalCp) > 50000
      ? evalCp > 0
        ? 'M'
        : '-M'
      : `${evalCp >= 0 ? '+' : ''}${(evalCp / 100).toFixed(1)}`;

  const movePairs = useMemo(() => {
    const pairs: { num: number; white?: Move; black?: Move; wIdx: number; bIdx: number }[] = [];
    for (let i = 0; i < moves.length; i += 2) {
      pairs.push({
        num: Math.floor(i / 2) + 1,
        white: moves[i],
        black: moves[i + 1],
        wIdx: i + 1,
        bIdx: i + 2,
      });
    }
    return pairs;
  }, [moves]);

  const topIsBot = !flipped ? playerColor === 'w' : playerColor === 'b';

  const renderPlayerStrip = (isBotStrip: boolean) => {
    const color = isBotStrip ? botColor : playerColor;
    const isTurn = !endSummary && gameRef.current.turn() === color;
    const captured = isBotStrip ? botCaptured : playerCaptured;
    const adv = isBotStrip ? botAdv : playerAdv;
    const clockSec = isBotStrip ? botTime : playerTime;

    return (
      <div
        className={`flex items-center justify-between gap-3 px-4 py-3 rounded-xl border transition-colors ${
          isTurn
            ? 'bg-[#1C2129] border-emerald-500/40'
            : 'bg-[#171A1F] border-white/10'
        }`}
      >
        <div className="flex items-center gap-3 min-w-0">
          {isBotStrip ? (
            <BotAvatar bot={bot} sizeClass="w-11 h-11" roundedClass="rounded-lg" />
          ) : (
            <div className="w-11 h-11 rounded-lg bg-[#252A33] border border-white/10 flex items-center justify-center font-display font-bold text-sm text-white shrink-0">
              YOU
            </div>
          )}

          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="font-display font-semibold text-sm sm:text-base text-white truncate">
                {isBotStrip ? bot.name : 'You'}
              </span>
              <span className="font-mono text-xs tabular-nums text-slate-400 shrink-0">
                {isBotStrip ? bot.elo : profile.elo} Elo
              </span>
              {isBotStrip && isBotThinking && (
                <span className="text-xs text-emerald-400 whitespace-nowrap">
                  thinking...
                </span>
              )}
            </div>

            <div className="flex items-center gap-1 mt-0.5 min-h-[18px]">
              {captured.map((p, idx) => (
                <div key={`${p}-${idx}`} className="w-4 h-4 -ml-0.5 first:ml-0">
                  <ChessPiece type={p} color={color === 'w' ? 'b' : 'w'} />
                </div>
              ))}
              {adv > 0 && (
                <span className="ml-1 font-mono text-[11px] font-semibold tabular-nums text-slate-300">
                  +{adv}
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <span className="text-xs text-slate-400 hidden sm:inline">
            {color === 'w' ? 'White' : 'Black'}
          </span>
          {timeControl.initialSeconds !== null && (
            <div
              className={`px-3 py-1.5 rounded-lg font-mono text-sm font-bold tabular-nums border ${
                isTurn
                  ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
                  : 'bg-[#22262E] text-slate-300 border-white/10'
              }`}
            >
              {formatClock(clockSec)}
            </div>
          )}
        </div>
      </div>
    );
  };

  const isBotBelowMyElo = bot.elo < profile.elo;
  const winDeltaPreview = calculateEloDelta(
    profile.elo,
    bot.elo,
    'win',
    profile.gamesPlayed,
    'bot'
  );
  const lossDeltaPreview = calculateEloDelta(
    profile.elo,
    bot.elo,
    'loss',
    profile.gamesPlayed,
    'bot'
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onExitArena}
          className="inline-flex items-center gap-2 text-sm text-slate-300 hover:text-white transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Bots
        </button>

        <div className="text-xs font-mono tabular-nums text-slate-400">
          Elo Stakes: Win{' '}
          <span className={winDeltaPreview > 0 ? 'text-emerald-400' : 'text-slate-400'}>
            +{winDeltaPreview}
          </span>
          {isBotBelowMyElo ? ' (below your Elo)' : ''} · Loss{' '}
          <span className={lossDeltaPreview < 0 ? 'text-rose-400' : 'text-slate-400'}>
            {lossDeltaPreview > 0 ? `+${lossDeltaPreview}` : lossDeltaPreview}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 xl:col-span-8 flex flex-col gap-3 max-w-[660px] w-full mx-auto">
          {renderPlayerStrip(topIsBot)}

          <div className="flex items-stretch gap-2.5">
            {profile.showEvalBar && (
              <div
                className="w-6 rounded-lg overflow-hidden border border-white/10 bg-[#262930] flex flex-col justify-between relative shrink-0"
                title={`Evaluation: ${evalLabel}`}
              >
                <div
                  className="w-full bg-[#262930] transition-all duration-300"
                  style={{ height: `${flipped ? whiteEvalPct : 100 - whiteEvalPct}%` }}
                />
                <div
                  className="w-full bg-[#F2F0EA] transition-all duration-300"
                  style={{ height: `${flipped ? 100 - whiteEvalPct : whiteEvalPct}%` }}
                />
                <span className="absolute inset-x-0 top-1.5 text-center font-mono text-[9px] font-bold text-slate-300 pointer-events-none">
                  {evalLabel}
                </span>
              </div>
            )}

            <div className="flex-1 min-w-0 relative">
              <ChessBoard
                fen={displayedFen}
                playerColor={playerColor}
                flipped={flipped}
                isInteractive={
                  !endSummary &&
                  !isBotThinking &&
                  isViewingLive &&
                  gameRef.current.turn() === playerColor
                }
                lastMove={lastMoveHighlight}
                themeId={effectiveBoardTheme}
                onMove={handlePlayerMove}
              />

              {endSummary && !modalDismissed && (
                <div className="absolute inset-0 z-40 bg-black/70 backdrop-blur-[2px] flex items-center justify-center p-4 rounded-lg">
                  <div className="relative bg-[#181B20] border border-white/15 rounded-2xl p-6 max-w-sm w-full shadow-2xl text-center space-y-5">
                    <button
                      type="button"
                      onClick={() => setModalDismissed(true)}
                      aria-label="Inspect board"
                      title="Inspect board & step through moves"
                      className="absolute top-3.5 right-3.5 p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>

                    <div>
                      <p className="text-xs font-medium text-slate-400">
                        {endSummary.reason} · {endSummary.movesCount} ply
                      </p>
                      <h2 className="mt-1 text-2xl font-display font-bold text-white">
                        {endSummary.result === 'win'
                          ? 'Victory!'
                          : endSummary.result === 'draw'
                          ? 'Draw'
                          : 'Defeat'}
                      </h2>
                    </div>

                    <div className="bg-[#111317] border border-white/10 rounded-xl p-4">
                      <p className="text-xs text-slate-400">Elo Rating Update</p>
                      <div className="mt-1 flex items-baseline justify-center gap-3">
                        <span className="font-mono text-2xl font-bold tabular-nums text-white">
                          {endSummary.eloAfter}
                        </span>
                        <span
                          className={`font-mono text-sm font-bold tabular-nums ${
                            endSummary.delta > 0
                              ? 'text-emerald-400'
                              : endSummary.delta < 0
                              ? 'text-rose-400'
                              : 'text-slate-400'
                          }`}
                        >
                          {endSummary.delta >= 0 ? `+${endSummary.delta}` : endSummary.delta} Elo
                        </span>
                      </div>
                      {endSummary.result === 'win' && bot.elo < endSummary.eloBefore && (
                        <p className="mt-1.5 text-[11px] text-slate-400">
                          No Elo gained — challenge bots at {endSummary.eloBefore}+ Elo to earn rating.
                        </p>
                      )}
                    </div>

                    <p className="text-sm text-slate-300 italic">&ldquo;{botQuote}&rdquo;</p>

                    {isDoomEventMatch && endSummary.result === 'win' && (
                      <div className="rounded-xl bg-emerald-500/15 border border-emerald-500/35 p-3 text-left space-y-2">
                        <p className="text-xs font-semibold text-emerald-300">
                          Victory Rewards Unlocked!
                        </p>
                        <p className="text-xs text-slate-200 leading-relaxed">
                          Dr. Doom Pieces, Latveria Citadel Board &amp; Latveria Fortress Page Theme are now yours in Me.
                        </p>
                        {onEquipDoomRewards && (
                          <button
                            type="button"
                            onClick={onEquipDoomRewards}
                            className="w-full py-1.5 px-3 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-[#091510] text-xs font-semibold transition-colors cursor-pointer"
                          >
                            Equip Dr. Doom Set Now
                          </button>
                        )}
                      </div>
                    )}

                    <div className="space-y-2">
                      {endSummary.movesStr && (
                        <button
                          type="button"
                          onClick={() => onAnalyzeGame(endSummary.movesStr)}
                          className="w-full py-2.5 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-[#091510] text-sm font-semibold transition-colors cursor-pointer"
                        >
                          Analyze Game
                        </button>
                      )}
                      <div className="flex gap-2.5">
                        <button
                          type="button"
                          onClick={onStartRematch}
                          className="flex-1 py-2.5 px-4 rounded-xl bg-[#262B34] hover:bg-[#313742] text-white text-sm font-medium transition-colors cursor-pointer whitespace-nowrap"
                        >
                          Rematch
                        </button>
                        <button
                          type="button"
                          onClick={onExitArena}
                          className="flex-1 py-2.5 px-4 rounded-xl bg-[#262B34] hover:bg-[#313742] text-white text-sm font-medium transition-colors cursor-pointer whitespace-nowrap"
                        >
                          Other Bot
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => setModalDismissed(true)}
                        className="w-full py-1.5 text-xs text-slate-400 hover:text-slate-200 transition-colors cursor-pointer"
                      >
                        Inspect Board Moves
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          {renderPlayerStrip(!topIsBot)}

          {/* Post-Game Banner & Under-Board Move Arrows */}
          {(moves.length > 0 || endSummary) && (
            <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#181B20] border border-white/10">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => jumpToSnapshot(0)}
                  disabled={activeDisplayIndex === 0}
                  aria-label="Start of game"
                  className="h-8 px-2.5 rounded-lg bg-[#22262E] hover:bg-[#2C313C] disabled:opacity-35 text-slate-200 inline-flex items-center cursor-pointer disabled:cursor-default"
                >
                  <ChevronFirst className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => jumpToSnapshot(activeDisplayIndex - 1)}
                  disabled={activeDisplayIndex === 0}
                  aria-label="Previous move"
                  className="h-8 px-3 rounded-lg bg-[#22262E] hover:bg-[#2C313C] disabled:opacity-35 text-white inline-flex items-center gap-1 text-xs font-semibold cursor-pointer disabled:cursor-default"
                >
                  <ChevronLeft className="w-4 h-4" />
                  Back
                </button>
                <button
                  type="button"
                  onClick={() => jumpToSnapshot(activeDisplayIndex + 1)}
                  disabled={isViewingLive}
                  aria-label="Next move"
                  className="h-8 px-3 rounded-lg bg-[#22262E] hover:bg-[#2C313C] disabled:opacity-35 text-white inline-flex items-center gap-1 text-xs font-semibold cursor-pointer disabled:cursor-default"
                >
                  Next
                  <ChevronRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => jumpToSnapshot(fenSnapshots.length - 1)}
                  disabled={isViewingLive}
                  aria-label="Latest position"
                  className="h-8 px-2.5 rounded-lg bg-[#22262E] hover:bg-[#2C313C] disabled:opacity-35 text-slate-200 inline-flex items-center cursor-pointer disabled:cursor-default"
                >
                  <ChevronLast className="w-4 h-4" />
                </button>
              </div>

              <div className="flex items-center gap-2">
                <span className="font-mono text-xs tabular-nums text-slate-400">
                  Move {activeDisplayIndex}/{Math.max(0, fenSnapshots.length - 1)}
                </span>
                {endSummary && modalDismissed && (
                  <>
                    {endSummary.movesStr && (
                      <button
                        type="button"
                        onClick={() => onAnalyzeGame(endSummary.movesStr)}
                        className="h-8 px-3 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-[#091510] text-xs font-semibold cursor-pointer whitespace-nowrap"
                      >
                        Analyze Game
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setModalDismissed(false)}
                      className="h-8 px-3 rounded-lg bg-[#22262E] hover:bg-[#2C313C] text-xs font-medium text-slate-200 cursor-pointer whitespace-nowrap"
                    >
                      Result
                    </button>
                  </>
                )}
              </div>
            </div>
          )}
        </div>

        <aside className="lg:col-span-5 xl:col-span-4 bg-[#181B20] border border-white/10 rounded-2xl p-5 space-y-5">
          <div className="space-y-3 pb-4 border-b border-white/10">
            <div className="flex items-center gap-3">
              <BotAvatar bot={bot} sizeClass="w-12 h-12" roundedClass="rounded-xl" />
              <div className="min-w-0">
                <div className="flex items-baseline gap-2">
                  <h2 className="font-display font-bold text-lg text-white truncate">
                    {bot.name}
                  </h2>
                  <span className="font-mono text-xs font-semibold tabular-nums text-emerald-400">
                    {bot.elo} Elo
                  </span>
                </div>
                <p className="text-xs text-slate-400 truncate">{bot.title}</p>
              </div>
            </div>

            <div className="bg-[#121418] border border-white/10 rounded-xl px-3.5 py-2.5 text-sm text-slate-200 leading-relaxed">
              &ldquo;{botQuote}&rdquo;
            </div>

            {isDoomEventMatch && (
              <p className="text-xs text-emerald-300 leading-relaxed">
                {isDoomAlreadyUnlocked
                  ? 'Event match using Latveria Citadel board & Dr. Doom pieces. All Doom rewards unlocked!'
                  : 'Win this match to unlock Dr. Doom Pieces, Latveria Citadel Board & Latveria Fortress Page Theme.'}
              </p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setFlipped((f) => !f)}
              className="flex items-center justify-center gap-2 py-2 px-3 rounded-lg bg-[#22262E] hover:bg-[#2B303A] text-xs font-medium text-slate-200 transition-colors cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Flip Board
            </button>

            <button
              type="button"
              onClick={onToggleEvalBar}
              className={`flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                profile.showEvalBar
                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                  : 'bg-[#22262E] hover:bg-[#2B303A] text-slate-200'
              }`}
            >
              <Scale className="w-3.5 h-3.5" />
              Eval Bar
            </button>

            <button
              type="button"
              onClick={onToggleSound}
              className="flex items-center justify-center gap-2 py-2 px-3 rounded-lg bg-[#22262E] hover:bg-[#2B303A] text-xs font-medium text-slate-200 transition-colors cursor-pointer"
            >
              {profile.soundEnabled ? (
                <>
                  <Volume2 className="w-3.5 h-3.5" />
                  Sound On
                </>
              ) : (
                <>
                  <VolumeX className="w-3.5 h-3.5" />
                  Sound Off
                </>
              )}
            </button>

            <div className="relative">
              <label className="sr-only" htmlFor="board-theme-select">
                Board Theme
              </label>
              {isDoomEventMatch ? (
                <div className="flex items-center gap-1.5 py-2 px-3 rounded-lg bg-[#22262E] text-xs font-medium text-emerald-300 truncate">
                  <Palette className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">Latveria Citadel</span>
                </div>
              ) : (
                <div className="flex items-center gap-1.5 py-2 px-3 rounded-lg bg-[#22262E] text-xs font-medium text-slate-200">
                  <Palette className="w-3.5 h-3.5 shrink-0" />
                  <select
                    id="board-theme-select"
                    value={profile.boardTheme}
                    onChange={(e) => onChangeBoardTheme(e.target.value as BoardThemeId)}
                    className="bg-transparent text-xs text-slate-200 focus:outline-none w-full cursor-pointer"
                  >
                    {(Object.keys(BOARD_THEMES) as BoardThemeId[])
                      .filter((key) => {
                        const theme = BOARD_THEMES[key];
                        if (theme.exclusive !== 'doctor-doom') return true;
                        return isDoomAlreadyUnlocked;
                      })
                      .map((key) => (
                        <option key={key} value={key} className="bg-[#181B20] text-white">
                          {BOARD_THEMES[key].name}
                        </option>
                      ))}
                  </select>
                </div>
              )}
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold text-slate-400">Move Notation</h3>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setViewIndex(0)}
                  disabled={activeDisplayIndex === 0}
                  aria-label="Start of game"
                  className="p-1.5 rounded-md bg-[#22262E] hover:bg-[#2B303A] disabled:opacity-35 text-slate-200 cursor-pointer disabled:cursor-default"
                >
                  <ChevronFirst className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setViewIndex(Math.max(0, activeDisplayIndex - 1))}
                  disabled={activeDisplayIndex === 0}
                  aria-label="Previous move"
                  className="p-1.5 rounded-md bg-[#22262E] hover:bg-[#2B303A] disabled:opacity-35 text-slate-200 cursor-pointer disabled:cursor-default"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const next = activeDisplayIndex + 1;
                    setViewIndex(next >= fenSnapshots.length - 1 ? null : next);
                  }}
                  disabled={isViewingLive}
                  aria-label="Next move"
                  className="p-1.5 rounded-md bg-[#22262E] hover:bg-[#2B303A] disabled:opacity-35 text-slate-200 cursor-pointer disabled:cursor-default"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setViewIndex(null)}
                  disabled={isViewingLive}
                  aria-label="Current position"
                  className="p-1.5 rounded-md bg-[#22262E] hover:bg-[#2B303A] disabled:opacity-35 text-slate-200 cursor-pointer disabled:cursor-default"
                >
                  <ChevronLast className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {!isViewingLive && (
              <p className="text-xs text-amber-300">
                Inspecting move history. Jump to the latest move to continue playing.
              </p>
            )}

            <div
              ref={moveListContainerRef}
              className="h-56 overflow-y-auto rounded-xl bg-[#121418] border border-white/10 p-2 font-mono text-xs tabular-nums"
            >
              {movePairs.length === 0 ? (
                <p className="text-slate-500 text-center py-8 font-sans">
                  Game started. Make your opening move.
                </p>
              ) : (
                <div className="space-y-0.5">
                  {movePairs.map((pair) => (
                    <div
                      key={pair.num}
                      className="grid grid-cols-[36px_1fr_1fr] items-center rounded-md px-1.5 py-1 hover:bg-white/5"
                    >
                      <span className="text-slate-500">{pair.num}.</span>
                      <button
                        type="button"
                        onClick={() =>
                          setViewIndex(
                            pair.wIdx >= fenSnapshots.length - 1 ? null : pair.wIdx
                          )
                        }
                        className={`text-left px-1.5 py-0.5 rounded cursor-pointer ${
                          activeDisplayIndex === pair.wIdx
                            ? 'bg-emerald-500/25 text-emerald-300 font-semibold'
                            : 'text-slate-200 hover:text-white'
                        }`}
                      >
                        {pair.white?.san ?? ''}
                      </button>
                      {pair.black ? (
                        <button
                          type="button"
                          onClick={() =>
                            setViewIndex(
                              pair.bIdx >= fenSnapshots.length - 1 ? null : pair.bIdx
                            )
                          }
                          className={`text-left px-1.5 py-0.5 rounded cursor-pointer ${
                            activeDisplayIndex === pair.bIdx
                              ? 'bg-emerald-500/25 text-emerald-300 font-semibold'
                              : 'text-slate-200 hover:text-white'
                          }`}
                        >
                          {pair.black.san}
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

          <div className="pt-2 border-t border-white/10 flex items-center gap-2.5">
            <button
              type="button"
              onClick={handleUndo}
              disabled={isBotThinking || Boolean(endSummary) || moves.length === 0}
              className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-[#22262E] hover:bg-[#2B303A] disabled:opacity-40 text-xs font-medium text-slate-200 transition-colors cursor-pointer disabled:cursor-default whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Undo Move
            </button>
            <button
              type="button"
              onClick={handleResign}
              disabled={Boolean(endSummary)}
              className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 disabled:opacity-40 text-xs font-medium text-rose-300 transition-colors cursor-pointer disabled:cursor-default whitespace-nowrap"
            >
              <Flag className="w-3.5 h-3.5" />
              Resign
            </button>
          </div>
        </aside>
      </div>
    </div>
  );
};
