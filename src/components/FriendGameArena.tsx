import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Chess, PieceSymbol, Square } from 'chess.js';
import {
  ArrowLeft,
  ChevronFirst,
  ChevronLast,
  ChevronLeft,
  ChevronRight,
  Flag,
  RefreshCw,
  X,
} from 'lucide-react';
import { doc, onSnapshot } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  BoardThemeId,
  CloudUserProfile,
  FriendGameDoc,
  TimeControlOption,
} from '../types/chess';
import { TIME_CONTROLS } from '../data/bots';
import { ChessBoard } from './ChessBoard';
import { ChessPiece } from './ChessPieces';
import {
  finishFriendGameEarly,
  submitFriendGameMove,
} from '../services/chessService';
import { playChessSound } from '../utils/sound';

interface FriendGameArenaProps {
  gameId: string;
  myProfile: CloudUserProfile;
  boardTheme: BoardThemeId;
  soundEnabled: boolean;
  onRecordCompletedGame: (game: FriendGameDoc) => void;
  onAnalyzeFinishedGame: (movesStr: string) => void;
  onExit: () => void;
}

function formatClockMs(ms: number): string {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export const FriendGameArena: React.FC<FriendGameArenaProps> = ({
  gameId,
  myProfile,
  boardTheme,
  soundEnabled,
  onRecordCompletedGame,
  onAnalyzeFinishedGame,
  onExit,
}) => {
  const [game, setGame] = useState<FriendGameDoc | null>(null);
  const [flipped, setFlipped] = useState<boolean>(false);
  const [localWhiteMs, setLocalWhiteMs] = useState<number>(0);
  const [localBlackMs, setLocalBlackMs] = useState<number>(0);
  const [showEndModal, setShowEndModal] = useState<boolean>(false);
  const [modalDismissed, setModalDismissed] = useState<boolean>(false);
  const [viewIndex, setViewIndex] = useState<number | null>(null);
  const lastMoveCountRef = useRef<number>(0);
  const recordedFinishRef = useRef<boolean>(false);

  useEffect(() => {
    const path = `games/${gameId}`;
    const unsub = onSnapshot(
      doc(db, 'games', gameId),
      (snap) => {
        if (!snap.exists()) return;
        const d = snap.data();
        const parsed: FriendGameDoc = {
          id: snap.id,
          creatorUid: String(d.creatorUid),
          opponentUid: String(d.opponentUid),
          friendshipId: String(d.friendshipId),
          participants: Array.isArray(d.participants) ? d.participants.map(String) : [],
          whiteUid: String(d.whiteUid),
          blackUid: String(d.blackUid),
          whiteUsername: String(d.whiteUsername),
          blackUsername: String(d.blackUsername),
          whiteElo: Number(d.whiteElo ?? 400),
          blackElo: Number(d.blackElo ?? 400),
          status: d.status,
          fen: String(d.fen),
          turn: d.turn === 'b' ? 'b' : 'w',
          movesStr: String(d.movesStr ?? ''),
          lastMoveFrom: String(d.lastMoveFrom ?? ''),
          lastMoveTo: String(d.lastMoveTo ?? ''),
          timeControlId: String(d.timeControlId ?? 'unlimited'),
          whiteTimeMs: Number(d.whiteTimeMs ?? 0),
          blackTimeMs: Number(d.blackTimeMs ?? 0),
          winnerUid: String(d.winnerUid ?? ''),
          result: d.result,
          endReason: String(d.endReason ?? ''),
        };

        const moveCount = parsed.movesStr ? parsed.movesStr.trim().split(/\s+/).length : 0;
        if (moveCount > lastMoveCountRef.current) {
          const c = new Chess(parsed.fen);
          if (c.isCheck()) {
            playChessSound('check', soundEnabled);
          } else {
            playChessSound('move', soundEnabled);
          }
        }
        lastMoveCountRef.current = moveCount;

        setGame(parsed);
        setLocalWhiteMs(parsed.whiteTimeMs);
        setLocalBlackMs(parsed.blackTimeMs);

        if (parsed.status === 'finished' && !recordedFinishRef.current) {
          recordedFinishRef.current = true;
          onRecordCompletedGame(parsed);
          const delayMs = parsed.endReason === 'Checkmate' ? 1350 : 0;
          if (delayMs > 0) {
            window.setTimeout(() => setShowEndModal(true), delayMs);
          } else {
            setShowEndModal(true);
          }
        }
      },
      (err) => handleFirestoreError(err, OperationType.GET, path)
    );
    return unsub;
  }, [gameId, onRecordCompletedGame, soundEnabled]);

  useEffect(() => {
    if (game) {
      setFlipped(game.blackUid === myProfile.uid);
    }
  }, [game?.id, game?.blackUid, myProfile.uid]);

  const tc: TimeControlOption = useMemo(
    () => TIME_CONTROLS.find((t) => t.id === game?.timeControlId) ?? TIME_CONTROLS[0],
    [game?.timeControlId]
  );

  // Local visual clock countdown
  useEffect(() => {
    if (!game || game.status !== 'active' || tc.initialSeconds === null) return;
    if (!game.movesStr) return;

    const timer = window.setInterval(() => {
      if (game.turn === 'w') {
        setLocalWhiteMs((prev) => Math.max(0, prev - 250));
      } else {
        setLocalBlackMs((prev) => Math.max(0, prev - 250));
      }
    }, 250);

    return () => window.clearInterval(timer);
  }, [game, tc.initialSeconds]);

  const timeline = useMemo(() => {
    const c = new Chess();
    const snaps: string[] = [c.fen()];
    const coords: { from: string; to: string; san: string }[] = [];
    const tokens = game?.movesStr ? game.movesStr.trim().split(/\s+/) : [];
    for (const san of tokens) {
      try {
        const m = c.move(san);
        if (m) {
          snaps.push(c.fen());
          coords.push({ from: m.from, to: m.to, san: m.san });
        }
      } catch {
        // Ignore malformed token
      }
    }
    return { snaps, coords };
  }, [game?.movesStr]);

  const totalPlies = Math.max(0, timeline.snaps.length - 1);
  const activeDisplayIndex =
    viewIndex === null ? totalPlies : Math.max(0, Math.min(totalPlies, viewIndex));
  const isViewingLive = viewIndex === null || activeDisplayIndex >= totalPlies;

  const jumpToPly = useCallback(
    (target: number) => {
      const clamped = Math.max(0, Math.min(totalPlies, target));
      setViewIndex(clamped >= totalPlies ? null : clamped);
    },
    [totalPlies]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        jumpToPly(activeDisplayIndex - 1);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        jumpToPly(activeDisplayIndex + 1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeDisplayIndex, jumpToPly]);

  if (!game) {
    return (
      <div className="py-16 text-center text-sm text-slate-400">
        Loading live match...
      </div>
    );
  }

  const myColor: 'w' | 'b' = game.whiteUid === myProfile.uid ? 'w' : 'b';
  const isMyTurn = game.status === 'active' && game.turn === myColor;
  const movesList = game.movesStr ? game.movesStr.trim().split(/\s+/) : [];

  const handleMove = (from: Square, to: Square, promotion?: PieceSymbol): boolean => {
    if (!isMyTurn) return false;
    const chess = new Chess(game.fen);
    try {
      const move = chess.move({ from, to, promotion });
      if (!move) return false;

      const nextMovesStr = game.movesStr ? `${game.movesStr} ${move.san}` : move.san;
      let status: 'active' | 'finished' = 'active';
      let result: 'ongoing' | 'white' | 'black' | 'draw' = 'ongoing';
      let winnerUid = '';
      let endReason = '';

      if (chess.isCheckmate()) {
        status = 'finished';
        result = myColor === 'w' ? 'white' : 'black';
        winnerUid = myProfile.uid;
        endReason = 'Checkmate';
      } else if (chess.isStalemate()) {
        status = 'finished';
        result = 'draw';
        endReason = 'Stalemate';
      } else if (chess.isThreefoldRepetition()) {
        status = 'finished';
        result = 'draw';
        endReason = 'Threefold repetition';
      } else if (chess.isInsufficientMaterial()) {
        status = 'finished';
        result = 'draw';
        endReason = 'Insufficient material';
      } else if (chess.isDraw()) {
        status = 'finished';
        result = 'draw';
        endReason = '50-move draw';
      }

      const incMs = tc.incrementSeconds * 1000;
      const nextWhiteMs =
        tc.initialSeconds === null
          ? 0
          : myColor === 'w'
          ? localWhiteMs + incMs
          : localWhiteMs;
      const nextBlackMs =
        tc.initialSeconds === null
          ? 0
          : myColor === 'b'
          ? localBlackMs + incMs
          : localBlackMs;

      submitFriendGameMove(game, {
        fen: chess.fen(),
        turn: chess.turn(),
        movesStr: nextMovesStr,
        lastMoveFrom: move.from,
        lastMoveTo: move.to,
        whiteTimeMs: nextWhiteMs,
        blackTimeMs: nextBlackMs,
        status,
        result,
        winnerUid,
        endReason,
      });

      return true;
    } catch {
      return false;
    }
  };

  const handleResign = () => {
    if (game.status !== 'active') return;
    const oppUid = myColor === 'w' ? game.blackUid : game.whiteUid;
    finishFriendGameEarly(game.id, {
      result: myColor === 'w' ? 'black' : 'white',
      winnerUid: oppUid,
      endReason: `${myProfile.username} resigned`,
    });
  };

  const oppName = myColor === 'w' ? game.blackUsername : game.whiteUsername;
  const oppElo = myColor === 'w' ? game.blackElo : game.whiteElo;
  const myElo = myColor === 'w' ? game.whiteElo : game.blackElo;

  const movePairs: { num: number; white?: string; black?: string; wIdx: number; bIdx: number }[] = [];
  for (let i = 0; i < movesList.length; i += 2) {
    movePairs.push({
      num: Math.floor(i / 2) + 1,
      white: movesList[i],
      black: movesList[i + 1],
      wIdx: i + 1,
      bIdx: i + 2,
    });
  }

  const displayedFen = timeline.snaps[activeDisplayIndex] ?? game.fen;
  const displayedMoveMeta =
    activeDisplayIndex > 0 ? timeline.coords[activeDisplayIndex - 1] ?? null : null;
  const displayedLastMove = displayedMoveMeta
    ? { from: displayedMoveMeta.from, to: displayedMoveMeta.to }
    : isViewingLive && game.lastMoveFrom && game.lastMoveTo
    ? { from: game.lastMoveFrom, to: game.lastMoveTo }
    : null;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={onExit}
          className="inline-flex items-center gap-2 text-sm text-slate-300 hover:text-white cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Play Hub
        </button>

        <span className="text-xs font-mono text-slate-400">
          {game.status === 'invited'
            ? `Waiting for @${oppName} to accept challenge...`
            : game.status === 'declined'
            ? 'Challenge was declined'
            : game.status === 'finished'
            ? `Finished · ${game.endReason}`
            : isMyTurn
            ? 'Your turn'
            : `Waiting for @${oppName}'s move`}
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 xl:col-span-8 space-y-3 max-w-[640px] w-full mx-auto">
          {/* Top Player Strip (Opponent unless flipped) */}
          <div className="flex items-center justify-between px-4 py-3 rounded-xl bg-[#181B20] border border-white/10">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-[#242932] border border-white/10 flex items-center justify-center font-display font-bold text-xs text-white">
                {oppName.slice(0, 2).toUpperCase()}
              </div>
              <div>
                <p className="text-sm font-semibold text-white">@{oppName}</p>
                <p className="text-xs font-mono tabular-nums text-slate-400">
                  {oppElo} Elo · {myColor === 'w' ? 'Black' : 'White'}
                </p>
              </div>
            </div>
            {tc.initialSeconds !== null && (
              <div className="px-3 py-1.5 rounded-lg bg-[#22262E] border border-white/10 font-mono text-sm font-bold tabular-nums text-white">
                {formatClockMs(myColor === 'w' ? localBlackMs : localWhiteMs)}
              </div>
            )}
          </div>

          <div className="relative">
            <ChessBoard
              fen={displayedFen}
              playerColor={myColor}
              flipped={flipped}
              isInteractive={isMyTurn && isViewingLive}
              lastMove={displayedLastMove}
              themeId={boardTheme}
              onMove={handleMove}
            />

            {game.status === 'finished' && showEndModal && !modalDismissed && (
              <div className="absolute inset-0 z-40 bg-black/70 backdrop-blur-[2px] flex items-center justify-center p-4 rounded-lg">
                <div className="relative bg-[#181B20] border border-white/15 rounded-2xl p-6 max-w-sm w-full text-center space-y-4">
                  <button
                    type="button"
                    onClick={() => setModalDismissed(true)}
                    aria-label="Inspect board"
                    title="Inspect board & step through moves"
                    className="absolute top-3.5 right-3.5 p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>

                  <p className="text-xs text-slate-400">{game.endReason}</p>
                  <h2 className="text-2xl font-display font-bold text-white">
                    {game.result === 'draw'
                      ? 'Draw'
                      : game.winnerUid === myProfile.uid
                      ? 'Victory!'
                      : 'Defeat'}
                  </h2>
                  <div className="flex flex-col sm:flex-row gap-2.5">
                    <button
                      type="button"
                      onClick={() => onAnalyzeFinishedGame(game.movesStr)}
                      className="flex-1 py-2.5 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-[#091510] text-sm font-semibold cursor-pointer"
                    >
                      Analyze Game
                    </button>
                    <button
                      type="button"
                      onClick={onExit}
                      className="flex-1 py-2.5 px-4 rounded-xl bg-[#262B34] hover:bg-[#313742] text-white text-sm font-medium cursor-pointer"
                    >
                      Done
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => setModalDismissed(true)}
                    className="w-full py-1 text-xs text-slate-400 hover:text-slate-200 transition-colors cursor-pointer"
                  >
                    Inspect Board Moves
                  </button>
                </div>
              </div>
            )}
          </div>

          {(totalPlies > 0 || game.status === 'finished') && (
            <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#181B20] border border-white/10">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => jumpToPly(0)}
                  disabled={activeDisplayIndex === 0}
                  aria-label="Start of game"
                  className="h-8 px-2.5 rounded-lg bg-[#22262E] hover:bg-[#2C313C] disabled:opacity-35 text-slate-200 inline-flex items-center cursor-pointer disabled:cursor-default"
                >
                  <ChevronFirst className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => jumpToPly(activeDisplayIndex - 1)}
                  disabled={activeDisplayIndex === 0}
                  aria-label="Previous move"
                  className="h-8 px-3 rounded-lg bg-[#22262E] hover:bg-[#2C313C] disabled:opacity-35 text-white inline-flex items-center gap-1 text-xs font-semibold cursor-pointer disabled:cursor-default"
                >
                  <ChevronLeft className="w-4 h-4" />
                  Back
                </button>
                <button
                  type="button"
                  onClick={() => jumpToPly(activeDisplayIndex + 1)}
                  disabled={isViewingLive}
                  aria-label="Next move"
                  className="h-8 px-3 rounded-lg bg-[#22262E] hover:bg-[#2C313C] disabled:opacity-35 text-white inline-flex items-center gap-1 text-xs font-semibold cursor-pointer disabled:cursor-default"
                >
                  Next
                  <ChevronRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => jumpToPly(totalPlies)}
                  disabled={isViewingLive}
                  aria-label="Latest position"
                  className="h-8 px-2.5 rounded-lg bg-[#22262E] hover:bg-[#2C313C] disabled:opacity-35 text-slate-200 inline-flex items-center cursor-pointer disabled:cursor-default"
                >
                  <ChevronLast className="w-4 h-4" />
                </button>
              </div>

              <div className="flex items-center gap-2">
                <span className="font-mono text-xs tabular-nums text-slate-400">
                  Move {activeDisplayIndex}/{totalPlies}
                </span>
                {game.status === 'finished' && modalDismissed && (
                  <>
                    <button
                      type="button"
                      onClick={() => onAnalyzeFinishedGame(game.movesStr)}
                      className="h-8 px-3 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-[#091510] text-xs font-semibold cursor-pointer whitespace-nowrap"
                    >
                      Analyze Game
                    </button>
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

          {/* Bottom Player Strip (Me) */}
          <div className="flex items-center justify-between px-4 py-3 rounded-xl bg-[#181B20] border border-white/10">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-emerald-500/20 border border-emerald-500/30 flex items-center justify-center">
                <ChessPiece type="k" color={myColor} className="w-7 h-7" />
              </div>
              <div>
                <p className="text-sm font-semibold text-white">@{myProfile.username} (You)</p>
                <p className="text-xs font-mono tabular-nums text-slate-400">
                  {myElo} Elo · {myColor === 'w' ? 'White' : 'Black'}
                </p>
              </div>
            </div>
            {tc.initialSeconds !== null && (
              <div className="px-3 py-1.5 rounded-lg bg-[#22262E] border border-white/10 font-mono text-sm font-bold tabular-nums text-white">
                {formatClockMs(myColor === 'w' ? localWhiteMs : localBlackMs)}
              </div>
            )}
          </div>
        </div>

        <aside className="lg:col-span-5 xl:col-span-4 bg-[#181B20] border border-white/10 rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-white">Live Match Moves</h2>
            <button
              type="button"
              onClick={() => setFlipped((f) => !f)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#22262E] hover:bg-[#2B303A] text-xs text-slate-200 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Flip
            </button>
          </div>

          <div className="h-64 overflow-y-auto rounded-xl bg-[#121418] border border-white/10 p-2.5 font-mono text-xs tabular-nums">
            {movePairs.length === 0 ? (
              <p className="text-slate-500 text-center py-8 font-sans">
                {game.status === 'invited'
                  ? 'Waiting for opponent to accept...'
                  : 'Game started! White to move.'}
              </p>
            ) : (
              <div className="space-y-1">
                {movePairs.map((p) => (
                  <div key={p.num} className="grid grid-cols-[32px_1fr_1fr] items-center px-1.5 py-0.5">
                    <span className="text-slate-500">{p.num}.</span>
                    <button
                      type="button"
                      onClick={() => jumpToPly(p.wIdx)}
                      className={`text-left px-1.5 py-0.5 rounded cursor-pointer ${
                        activeDisplayIndex === p.wIdx
                          ? 'bg-emerald-500/25 text-emerald-300 font-semibold'
                          : 'text-slate-200 hover:text-white'
                      }`}
                    >
                      {p.white ?? ''}
                    </button>
                    {p.black ? (
                      <button
                        type="button"
                        onClick={() => jumpToPly(p.bIdx)}
                        className={`text-left px-1.5 py-0.5 rounded cursor-pointer ${
                          activeDisplayIndex === p.bIdx
                            ? 'bg-emerald-500/25 text-emerald-300 font-semibold'
                            : 'text-slate-200 hover:text-white'
                        }`}
                      >
                        {p.black}
                      </button>
                    ) : (
                      <span />
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {game.status === 'active' && (
            <button
              type="button"
              onClick={handleResign}
              className="w-full py-2.5 px-4 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-xs font-semibold text-rose-300 inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Flag className="w-3.5 h-3.5" />
              Resign Match
            </button>
          )}
        </aside>
      </div>
    </div>
  );
};
