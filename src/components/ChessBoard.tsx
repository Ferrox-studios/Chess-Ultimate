import React, { useState, useEffect, useLayoutEffect, useRef } from 'react';
import { Chess, Square, PieceSymbol } from 'chess.js';
import { motion, useAnimationControls } from 'motion/react';
import { ArrowRight, BookOpen, Crown, X } from 'lucide-react';
import { BoardThemeId, MoveClassification } from '../types/chess';
import { BOARD_THEMES } from '../data/bots';
import { getSquareSurfaceStyle } from '../data/themes';
import { ChessPiece } from './ChessPieces';

export interface BoardBadgeOverlay {
  square: string;
  classification: MoveClassification;
}

interface ChessBoardProps {
  fen: string;
  playerColor: 'w' | 'b';
  flipped: boolean;
  isInteractive: boolean;
  allowBothSides?: boolean;
  lastMove: { from: string; to: string } | null;
  bestMoveHint?: { from: string; to: string } | null;
  guidedMoveHint?: { from: string; to: string } | null;
  moveBadge?: BoardBadgeOverlay | null;
  showCheckmateOverlay?: boolean;
  themeId: BoardThemeId;
  onMove: (from: Square, to: Square, promotion?: PieceSymbol) => boolean;
}

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
const RANKS = ['8', '7', '6', '5', '4', '3', '2', '1'];

const BADGE_STYLE: Record<MoveClassification, { symbol: string; bg: string; fg: string }> = {
  brilliant: { symbol: '!!', bg: '#26C2A3', fg: '#06211B' },
  great: { symbol: '!', bg: '#38BDF8', fg: '#082032' },
  best: { symbol: '★', bg: '#81B64C', fg: '#0C1E05' },
  excellent: { symbol: '✓', bg: '#96BC4B', fg: '#0C1E05' },
  good: { symbol: '○', bg: '#95AF8A', fg: '#0F1A0E' },
  book: { symbol: 'B', bg: '#A88B65', fg: '#1F160A' },
  forced: { symbol: '→', bg: '#94A3B8', fg: '#0F172A' },
  inaccuracy: { symbol: '?!', bg: '#F7C631', fg: '#261A00' },
  mistake: { symbol: '?', bg: '#E6912C', fg: '#241100' },
  miss: { symbol: '✕', bg: '#FF7769', fg: '#290806' },
  blunder: { symbol: '??', bg: '#CA3431', fg: '#FFFFFF' },
};

interface PieceMotionEntry {
  from: string;
  to: string;
}

interface CapturedGhost {
  sq: string;
  type: PieceSymbol;
  color: 'w' | 'b';
}

interface ActiveBoardAnim {
  nonce: number;
  kind: 'slide' | 'place';
  entries: PieceMotionEntry[];
  captured: CapturedGhost[];
}

interface SpecialClassificationFx {
  nonce: number;
  square: string;
  kind: 'great' | 'brilliant';
}

const GREAT_SPARKS = Array.from({ length: 8 }, (_, idx) => {
  const angle = (idx * Math.PI * 2) / 8 + Math.PI / 8;
  const dist = idx % 2 === 0 ? 54 : 42;
  return {
    dx: Math.round(Math.cos(angle) * dist),
    dy: Math.round(Math.sin(angle) * dist),
    deg: Math.round((angle * 180) / Math.PI),
    size: idx % 2 === 0 ? 7 : 5,
  };
});

const BRILLIANT_SPARKS = Array.from({ length: 24 }, (_, idx) => {
  const angle = (idx * Math.PI * 2) / 24 + (idx % 2) * 0.08;
  const dist = idx % 4 === 0 ? 132 : idx % 3 === 0 ? 104 : idx % 2 === 0 ? 78 : 56;
  const color =
    idx % 4 === 0
      ? '#FEF08A'
      : idx % 3 === 0
      ? '#FFFFFF'
      : idx % 2 === 0
      ? '#26C2A3'
      : '#5EEAD4';
  return {
    dx: Math.round(Math.cos(angle) * dist),
    dy: Math.round(Math.sin(angle) * dist),
    deg: Math.round((angle * 180) / Math.PI),
    size: idx % 4 === 0 ? 10 : idx % 2 === 0 ? 8 : 6,
    color,
    delay: (idx % 5) * 0.025,
  };
});

function computeBoardTransition(
  prevFen: string,
  nextFen: string,
  lastMove: { from: string; to: string } | null
): { entries: PieceMotionEntry[]; captured: CapturedGhost[] } {
  try {
    const prevChess = new Chess(prevFen);
    const nextChess = new Chess(nextFen);
    const prevBoard = prevChess.board();
    const nextBoard = nextChess.board();

    let diffCount = 0;
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const a = prevBoard[r][c];
        const b = nextBoard[r][c];
        if (a?.type !== b?.type || a?.color !== b?.color) diffCount++;
      }
    }

    // Large jumps (reset / jump to start or end) should not slide across the whole board
    if (diffCount === 0 || diffCount > 6) {
      return { entries: [], captured: [] };
    }

    // 1. Check if lastMove describes a forward move from prevFen -> nextFen
    if (lastMove && lastMove.from && lastMove.to) {
      const fromSq = lastMove.from as Square;
      const toSq = lastMove.to as Square;
      const pFrom = prevChess.get(fromSq);
      const pTo = nextChess.get(toSq);
      const pFromAfter = nextChess.get(fromSq);

      if (pFrom && pTo && pFrom.color === pTo.color && !pFromAfter) {
        const entries: PieceMotionEntry[] = [{ from: lastMove.from, to: lastMove.to }];
        const captured: CapturedGhost[] = [];

        // Check normal capture on destination square
        const prevDestPiece = prevChess.get(toSq);
        if (prevDestPiece && prevDestPiece.color !== pTo.color) {
          captured.push({ sq: lastMove.to, type: prevDestPiece.type, color: prevDestPiece.color });
        } else if (
          pTo.type === 'p' &&
          lastMove.from[0] !== lastMove.to[0] &&
          !prevDestPiece
        ) {
          // En passant capture
          const epSq = `${lastMove.to[0]}${lastMove.from[1]}` as Square;
          const epPiece = prevChess.get(epSq);
          if (epPiece && epPiece.color !== pTo.color) {
            captured.push({ sq: epSq, type: epPiece.type, color: epPiece.color });
          }
        }

        // Dual-animate Rook on Castling
        if (pTo.type === 'k') {
          const fromCol = FILES.indexOf(lastMove.from[0]);
          const toCol = FILES.indexOf(lastMove.to[0]);
          const rank = lastMove.to[1];
          if (toCol - fromCol === 2) {
            entries.push({ from: `h${rank}`, to: `f${rank}` });
          } else if (fromCol - toCol === 2) {
            entries.push({ from: `a${rank}`, to: `d${rank}` });
          }
        }
        return { entries, captured };
      }
    }

    // 2. Fallback diff (handles stepping backward in Analysis / Undo Move)
    const disappeared: { sq: string; type: PieceSymbol; color: 'w' | 'b' }[] = [];
    const appeared: { sq: string; type: PieceSymbol; color: 'w' | 'b' }[] = [];

    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const sq = `${FILES[c]}${RANKS[r]}`;
        const a = prevBoard[r][c];
        const b = nextBoard[r][c];
        if (a && (!b || a.color !== b.color || a.type !== b.type)) {
          disappeared.push({ sq, type: a.type, color: a.color });
        }
        if (b && (!a || a.color !== b.color || a.type !== b.type)) {
          appeared.push({ sq, type: b.type, color: b.color });
        }
      }
    }

    const entries: PieceMotionEntry[] = [];
    const usedFrom = new Set<string>();

    for (const dest of appeared) {
      const exactMatch = disappeared.find(
        (src) =>
          !usedFrom.has(src.sq) &&
          src.color === dest.color &&
          src.type === dest.type
      );
      const promoMatch =
        exactMatch ??
        disappeared.find(
          (src) =>
            !usedFrom.has(src.sq) &&
            src.color === dest.color &&
            src.type === 'p'
        );
      if (promoMatch) {
        usedFrom.add(promoMatch.sq);
        entries.push({ from: promoMatch.sq, to: dest.sq });
      }
    }

    return { entries, captured: [] };
  } catch {
    return { entries: [], captured: [] };
  }
}

export const ChessBoard: React.FC<ChessBoardProps> = ({
  fen,
  playerColor,
  flipped,
  isInteractive,
  allowBothSides = false,
  lastMove,
  bestMoveHint = null,
  guidedMoveHint = null,
  moveBadge = null,
  showCheckmateOverlay = true,
  themeId,
  onMove,
}) => {
  const [selectedSquare, setSelectedSquare] = useState<Square | null>(null);
  const [legalTargets, setLegalTargets] = useState<Map<string, boolean>>(new Map());
  const [pendingPromotion, setPendingPromotion] = useState<{
    from: Square;
    to: Square;
    color: 'w' | 'b';
  } | null>(null);
  const [dragFrom, setDragFrom] = useState<Square | null>(null);
  const [activeAnim, setActiveAnim] = useState<ActiveBoardAnim | null>(null);
  const [specialFx, setSpecialFx] = useState<SpecialClassificationFx | null>(null);
  const prevFenRef = useRef<string>(fen);
  const animNonceRef = useRef<number>(0);
  const wasDraggedRef = useRef<boolean>(false);
  const lastSpecialKeyRef = useRef<string>('');
  const boardControls = useAnimationControls();

  useLayoutEffect(() => {
    const prevFen = prevFenRef.current;
    if (fen === prevFen) return;
    prevFenRef.current = fen;

    const { entries, captured } = computeBoardTransition(prevFen, fen, lastMove);
    const wasDrag = wasDraggedRef.current;
    wasDraggedRef.current = false;

    if (entries.length > 0) {
      animNonceRef.current += 1;
      setActiveAnim({
        nonce: animNonceRef.current,
        kind: wasDrag ? 'place' : 'slide',
        entries,
        captured,
      });
    } else {
      setActiveAnim(null);
    }
  }, [fen, lastMove]);

  useLayoutEffect(() => {
    const cls = moveBadge?.classification;
    const badgeSq = moveBadge?.square;
    if (badgeSq && (cls === 'great' || cls === 'brilliant')) {
      const specialKey = `${fen}|${badgeSq}|${cls}`;
      if (lastSpecialKeyRef.current !== specialKey) {
        lastSpecialKeyRef.current = specialKey;
        animNonceRef.current += 1;
        setSpecialFx({
          nonce: animNonceRef.current,
          square: badgeSq,
          kind: cls,
        });
        if (cls === 'brilliant') {
          boardControls.set({ x: 0, y: 0, scale: 1, rotate: 0 });
          boardControls.start({
            x: [0, -7, 7, -5, 5, -3, 2, 0],
            y: [0, 5, -5, 4, -3, 2, -1, 0],
            rotate: [0, -0.75, 0.75, -0.45, 0.3, -0.15, 0, 0],
            scale: [1, 1.022, 0.992, 1.008, 0.998, 1.002, 1, 1],
            transition: { duration: 0.58, ease: 'easeOut' },
          });
        } else {
          boardControls.set({ x: 0, y: 0, scale: 1, rotate: 0 });
          boardControls.start({
            scale: [1, 1.008, 1],
            y: [0, 2, 0],
            transition: { duration: 0.26, ease: 'easeOut' },
          });
        }
      }
    } else {
      lastSpecialKeyRef.current = '';
      setSpecialFx(null);
    }
  }, [boardControls, fen, moveBadge?.classification, moveBadge?.square]);

  const chess = new Chess(fen);
  const board = chess.board();
  const theme = BOARD_THEMES[themeId];
  const isCheck = chess.isCheck();
  const isCheckmate = chess.isCheckmate();
  const turn = chess.turn();
  const winnerColor: 'w' | 'b' | null = isCheckmate ? (turn === 'w' ? 'b' : 'w') : null;

  useEffect(() => {
    setSelectedSquare(null);
    setLegalTargets(new Map());
    setPendingPromotion(null);
    setDragFrom(null);
  }, [fen]);

  const canControlPiece = (pieceColor: 'w' | 'b') => {
    if (!isInteractive) return false;
    if (allowBothSides) return pieceColor === turn;
    return pieceColor === playerColor && turn === playerColor;
  };

  const computeLegalTargets = (sq: Square) => {
    const moves = chess.moves({ square: sq, verbose: true });
    const map = new Map<string, boolean>();
    for (const m of moves) {
      map.set(m.to, Boolean(m.captured));
    }
    return map;
  };

  const attemptMove = (from: Square, to: Square) => {
    const moves = chess.moves({ square: from, verbose: true }).filter((m) => m.to === to);
    if (moves.length === 0) return false;

    const isPromotion = moves.some((m) => Boolean(m.promotion));
    if (isPromotion) {
      setPendingPromotion({ from, to, color: turn });
      return true;
    }

    return onMove(from, to);
  };

  const handleSquareClick = (sq: Square) => {
    if (!isInteractive || pendingPromotion) return;

    const piece = chess.get(sq);

    if (selectedSquare && legalTargets.has(sq)) {
      attemptMove(selectedSquare, sq);
      return;
    }

    if (piece && canControlPiece(piece.color)) {
      if (selectedSquare === sq) {
        setSelectedSquare(null);
        setLegalTargets(new Map());
      } else {
        setSelectedSquare(sq);
        setLegalTargets(computeLegalTargets(sq));
      }
      return;
    }

    setSelectedSquare(null);
    setLegalTargets(new Map());
  };

  const handleDragStart = (e: React.DragEvent, sq: Square) => {
    if (!isInteractive || pendingPromotion) {
      e.preventDefault();
      return;
    }
    const piece = chess.get(sq);
    if (!piece || !canControlPiece(piece.color)) {
      e.preventDefault();
      return;
    }
    setDragFrom(sq);
    setSelectedSquare(sq);
    setLegalTargets(computeLegalTargets(sq));
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', sq);
  };

  const handleDrop = (e: React.DragEvent, toSq: Square) => {
    e.preventDefault();
    const fromSq = (dragFrom || (e.dataTransfer.getData('text/plain') as Square)) as Square;
    setDragFrom(null);
    if (!fromSq || fromSq === toSq || !isInteractive) return;
    if (legalTargets.has(toSq)) {
      wasDraggedRef.current = true;
      const moved = attemptMove(fromSq, toSq);
      if (!moved) {
        wasDraggedRef.current = false;
      }
    }
  };

  const displayRanks = flipped ? [...RANKS].reverse() : RANKS;
  const displayFiles = flipped ? [...FILES].reverse() : FILES;

  const isDoomBoard = theme.surfacePattern === 'latveria-doom';

  return (
    <div
      className={`relative w-full aspect-square select-none rounded-lg overflow-hidden shadow-2xl border ${
        isDoomBoard
          ? 'border-emerald-400/50 shadow-[0_0_28px_rgba(16,185,129,0.22)] ring-1 ring-inset ring-emerald-300/20'
          : 'border-white/10'
      }`}
    >
      <motion.div
        animate={boardControls}
        className="grid grid-cols-8 grid-rows-8 w-full h-full relative"
      >
        {displayRanks.map((rankLabel, visualRowIdx) =>
          displayFiles.map((fileLabel, visualColIdx) => {
            const sq = `${fileLabel}${rankLabel}` as Square;
            const boardRow = RANKS.indexOf(rankLabel);
            const boardCol = FILES.indexOf(fileLabel);
            const isLight = (boardRow + boardCol) % 2 === 0;
            const piece = board[boardRow][boardCol];

            const isSelected = selectedSquare === sq;
            const isLastMove = lastMove?.from === sq || lastMove?.to === sq;
            const isBestHint = bestMoveHint?.from === sq || bestMoveHint?.to === sq;
            const isGuidedFrom = guidedMoveHint?.from === sq;
            const isGuidedTo = guidedMoveHint?.to === sq;
            const isLegalTarget = legalTargets.has(sq);
            const isCaptureTarget = legalTargets.get(sq) === true;
            const isKingInCheck = isCheck && piece?.type === 'k' && piece.color === turn;
            const isMatedKing = isCheckmate && piece?.type === 'k' && piece.color === turn;
            const isWinningKing = isCheckmate && piece?.type === 'k' && piece.color === winnerColor;

            const squareStyle = getSquareSurfaceStyle(
              theme,
              isLight,
              boardRow,
              boardCol,
              isLastMove,
              isSelected
            );

            const coordColor = isLight ? theme.lightCoord : theme.darkCoord;
            const showRankLabel = visualColIdx === 0;
            const showFileLabel = visualRowIdx === 7;
            const badge =
              moveBadge && moveBadge.square === sq
                ? BADGE_STYLE[moveBadge.classification]
                : null;

            const isAnimatingDest = activeAnim?.entries.some((e) => e.to === sq) ?? false;
            const isSpecialTarget = Boolean(specialFx && specialFx.square === sq);
            const waveCenterSq = specialFx?.square ?? activeAnim?.entries[0]?.to ?? null;
            const waveNonce = specialFx?.nonce ?? activeAnim?.nonce ?? 0;
            const waveMaxDist =
              specialFx?.kind === 'brilliant'
                ? 5.6
                : specialFx?.kind === 'great'
                ? 3.1
                : 2.3;
            const destCol = waveCenterSq ? displayFiles.indexOf(waveCenterSq[0]) : -1;
            const destRow = waveCenterSq ? displayRanks.indexOf(waveCenterSq[1]) : -1;
            const waveDx = destCol >= 0 ? visualColIdx - destCol : 0;
            const waveDy = destRow >= 0 ? visualRowIdx - destRow : 0;
            const euclidDist = waveCenterSq ? Math.hypot(waveDx, waveDy) : 99;
            const isWaveSquare = Boolean(
              (activeAnim || specialFx) && euclidDist <= waveMaxDist
            );
            const impactDelay = specialFx
              ? 0.02
              : activeAnim?.kind === 'slide'
              ? 0.21
              : 0.08;
            const waveDelay = impactDelay + euclidDist * (specialFx?.kind === 'brilliant' ? 0.055 : 0.048);
            const ux = euclidDist > 0 ? waveDx / euclidDist : 0;
            const uy = euclidDist > 0 ? waveDy / euclidDist : 0;

            return (
              <div
                key={sq}
                role="button"
                tabIndex={0}
                aria-label={`Square ${sq}${piece ? `, ${piece.color === 'w' ? 'white' : 'black'} ${piece.type}` : ''}`}
                onClick={() => handleSquareClick(sq)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    handleSquareClick(sq);
                  }
                }}
                onDragOver={(e) => {
                  if (isInteractive && legalTargets.has(sq)) {
                    e.preventDefault();
                  }
                }}
                onDrop={(e) => handleDrop(e, sq)}
                style={squareStyle}
                className={`relative flex items-center justify-center cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-emerald-400 ${
                  isSpecialTarget
                    ? 'z-40'
                    : isAnimatingDest || isSelected
                    ? 'z-30'
                    : isWaveSquare && euclidDist === 0
                    ? 'z-20'
                    : isWaveSquare && euclidDist <= 1.5
                    ? 'z-10'
                    : isWaveSquare
                    ? 'z-[5]'
                    : 'z-0'
                }`}
              >
                {/* Latveria Citadel Square Corner Etching & Armor Rivets */}
                {isDoomBoard && !isSelected && (
                  <svg
                    viewBox="0 0 100 100"
                    className="absolute inset-0 w-full h-full pointer-events-none z-0"
                    aria-hidden="true"
                  >
                    {!isLight ? (
                      <g
                        stroke="#34D399"
                        strokeWidth="1.25"
                        fill="none"
                        opacity={boardRow >= 2 && boardRow <= 5 && boardCol >= 2 && boardCol <= 5 ? 0.26 : 0.16}
                      >
                        <path d="M8 20V8h12M92 20V8H80M8 80v12h12M92 80v12H80" />
                        <circle cx="12" cy="12" r="1.4" fill="#34D399" stroke="none" />
                        <circle cx="88" cy="12" r="1.4" fill="#34D399" stroke="none" />
                        <circle cx="12" cy="88" r="1.4" fill="#34D399" stroke="none" />
                        <circle cx="88" cy="88" r="1.4" fill="#34D399" stroke="none" />
                      </g>
                    ) : (
                      <g
                        stroke="#0F3527"
                        strokeWidth="1.15"
                        fill="none"
                        opacity={boardRow >= 2 && boardRow <= 5 && boardCol >= 2 && boardCol <= 5 ? 0.18 : 0.11}
                      >
                        <path d="M50 8l6 6-6 6-6-6z" />
                        <circle cx="10" cy="10" r="1.3" fill="#0F3527" stroke="none" />
                        <circle cx="90" cy="90" r="1.3" fill="#0F3527" stroke="none" />
                      </g>
                    )}
                  </svg>
                )}

                {/* Seamless Outward Swelling Tile Wave (zero dark seams — never scales < 1) */}
                {isWaveSquare && waveNonce > 0 && (
                  <motion.div
                    key={`tile-wave-${waveNonce}-${sq}`}
                    style={squareStyle}
                    initial={{
                      scale: 1,
                      x: 0,
                      y: 0,
                      filter: 'brightness(1)',
                      boxShadow: '0px 0px 0px rgba(0,0,0,0)',
                    }}
                    animate={
                      specialFx?.kind === 'brilliant'
                        ? euclidDist === 0
                          ? {
                              scale: [1, 1.09, 1.02, 1.045, 1],
                              filter: [
                                'brightness(1)',
                                'brightness(1.32)',
                                'brightness(1.06)',
                                'brightness(1.16)',
                                'brightness(1)',
                              ],
                              boxShadow: [
                                '0px 0px 0px rgba(0,0,0,0)',
                                '0px 6px 18px rgba(38,194,163,0.45)',
                                '0px 1px 4px rgba(0,0,0,0.12)',
                                '0px 3px 10px rgba(38,194,163,0.25)',
                                '0px 0px 0px rgba(0,0,0,0)',
                              ],
                            }
                          : euclidDist <= 1.5
                          ? {
                              scale: [1, 1.068, 1.014, 1.032, 1],
                              x: [0, ux * 4.2, -ux * 0.6, ux * 1.4, 0],
                              y: [0, uy * 4.2, -uy * 0.6, uy * 1.4, 0],
                              filter: [
                                'brightness(1)',
                                'brightness(1.25)',
                                'brightness(1.04)',
                                'brightness(1.12)',
                                'brightness(1)',
                              ],
                              boxShadow: [
                                '0px 0px 0px rgba(0,0,0,0)',
                                '0px 4px 14px rgba(38,194,163,0.35)',
                                '0px 1px 3px rgba(0,0,0,0.08)',
                                '0px 2px 8px rgba(38,194,163,0.18)',
                                '0px 0px 0px rgba(0,0,0,0)',
                              ],
                            }
                          : {
                              scale: [1, 1.04, 1.006, 1.018, 1],
                              x: [0, ux * 2.4, 0, ux * 0.8, 0],
                              y: [0, uy * 2.4, 0, uy * 0.8, 0],
                              filter: [
                                'brightness(1)',
                                'brightness(1.16)',
                                'brightness(1.02)',
                                'brightness(1.08)',
                                'brightness(1)',
                              ],
                              boxShadow: [
                                '0px 0px 0px rgba(0,0,0,0)',
                                '0px 3px 9px rgba(38,194,163,0.22)',
                                '0px 0px 0px rgba(0,0,0,0)',
                                '0px 1px 4px rgba(38,194,163,0.12)',
                                '0px 0px 0px rgba(0,0,0,0)',
                              ],
                            }
                        : euclidDist === 0
                        ? {
                            scale: [1, 1.055, 1.012, 1],
                            filter: [
                              'brightness(1)',
                              'brightness(1.2)',
                              'brightness(1.04)',
                              'brightness(1)',
                            ],
                            boxShadow: [
                              '0px 0px 0px rgba(0,0,0,0)',
                              '0px 4px 12px rgba(0,0,0,0.28)',
                              '0px 1px 3px rgba(0,0,0,0.08)',
                              '0px 0px 0px rgba(0,0,0,0)',
                            ],
                          }
                        : euclidDist <= 1.5
                        ? {
                            scale: [1, 1.038, 1.008, 1],
                            x: [0, ux * 2.1, 0, 0],
                            y: [0, uy * 2.1, 0, 0],
                            filter: [
                              'brightness(1)',
                              'brightness(1.14)',
                              'brightness(1.02)',
                              'brightness(1)',
                            ],
                            boxShadow: [
                              '0px 0px 0px rgba(0,0,0,0)',
                              '0px 3px 9px rgba(0,0,0,0.2)',
                              '0px 1px 2px rgba(0,0,0,0.05)',
                              '0px 0px 0px rgba(0,0,0,0)',
                            ],
                          }
                        : {
                            scale: [1, 1.018, 1.002, 1],
                            x: [0, ux * 1.1, 0, 0],
                            y: [0, uy * 1.1, 0, 0],
                            filter: [
                              'brightness(1)',
                              'brightness(1.07)',
                              'brightness(1)',
                              'brightness(1)',
                            ],
                            boxShadow: [
                              '0px 0px 0px rgba(0,0,0,0)',
                              '0px 2px 5px rgba(0,0,0,0.12)',
                              '0px 0px 0px rgba(0,0,0,0)',
                              '0px 0px 0px rgba(0,0,0,0)',
                            ],
                          }
                    }
                    transition={
                      specialFx?.kind === 'brilliant'
                        ? {
                            duration: 0.72,
                            delay: waveDelay,
                            times: [0, 0.25, 0.52, 0.75, 1],
                            ease: [0.22, 1, 0.36, 1],
                          }
                        : {
                            duration: 0.36,
                            delay: waveDelay,
                            times: [0, 0.34, 0.72, 1],
                            ease: [0.22, 1, 0.36, 1],
                          }
                    }
                    className="absolute inset-0 pointer-events-none z-0"
                  />
                )}

                {/* Brilliant Turquoise Multi-Flicker / Great Shimmer on Surrounding Squares */}
                {isWaveSquare && specialFx && (
                  <motion.div
                    key={`fx-wave-tint-${specialFx.nonce}-${sq}`}
                    initial={{ opacity: 0 }}
                    animate={
                      specialFx.kind === 'brilliant'
                        ? {
                            opacity: [
                              0,
                              Math.max(0.18, 0.78 - euclidDist * 0.14),
                              0.06,
                              Math.max(0.14, 0.62 - euclidDist * 0.11),
                              0.04,
                              Math.max(0.08, 0.34 - euclidDist * 0.06),
                              0,
                            ],
                          }
                        : {
                            opacity: [0, Math.max(0.05, 0.28 - euclidDist * 0.07), 0],
                          }
                    }
                    transition={
                      specialFx.kind === 'brilliant'
                        ? {
                            duration: 0.92,
                            delay: euclidDist * 0.055,
                            times: [0, 0.16, 0.34, 0.52, 0.7, 0.85, 1],
                            ease: 'easeOut',
                          }
                        : {
                            duration: 0.42,
                            delay: euclidDist * 0.05,
                            ease: 'easeOut',
                          }
                    }
                    style={{
                      background:
                        specialFx.kind === 'brilliant'
                          ? 'radial-gradient(circle, rgba(94,234,212,0.85) 0%, rgba(38,194,163,0.72) 72%, rgba(20,184,166,0.5) 100%)'
                          : 'rgba(56, 189, 248, 0.7)',
                      boxShadow:
                        specialFx.kind === 'brilliant'
                          ? 'inset 0 0 12px rgba(94, 234, 212, 0.85)'
                          : undefined,
                    }}
                    className="absolute inset-0 pointer-events-none z-[1]"
                  />
                )}

                {/* SPECIAL "GREAT" IMPACT ANIMATION */}
                {isSpecialTarget && specialFx?.kind === 'great' && (
                  <div
                    key={`great-fx-${specialFx.nonce}`}
                    className="absolute inset-0 pointer-events-none z-30 flex items-center justify-center"
                  >
                    <motion.div
                      initial={{ opacity: 0.9, scale: 0.5 }}
                      animate={{ opacity: 0, scale: 1.45 }}
                      transition={{ duration: 0.5, ease: 'easeOut' }}
                      className="absolute inset-0 rounded-md"
                      style={{
                        background:
                          'radial-gradient(circle, rgba(56,189,248,0.65) 0%, rgba(56,189,248,0.18) 60%, transparent 100%)',
                      }}
                    />
                    <motion.div
                      initial={{ scale: 0.4, opacity: 0.95 }}
                      animate={{ scale: 2.1, opacity: 0 }}
                      transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
                      className="absolute inset-0 rounded-full border-[3px] border-sky-300 shadow-[0_0_16px_rgba(56,189,248,0.85)]"
                    />
                    <motion.div
                      initial={{ scale: 0.35, opacity: 0.85 }}
                      animate={{ scale: 1.7, opacity: 0 }}
                      transition={{ duration: 0.48, delay: 0.08, ease: 'easeOut' }}
                      className="absolute inset-0 rounded-full border-2 border-cyan-100"
                    />
                    {GREAT_SPARKS.map((sp, i) => (
                      <motion.span
                        key={i}
                        initial={{ x: 0, y: 0, scale: 0.4, opacity: 1 }}
                        animate={{
                          x: sp.dx,
                          y: sp.dy,
                          scale: [0.6, 1.15, 0],
                          opacity: [1, 0.95, 0],
                        }}
                        transition={{ duration: 0.52, ease: [0.16, 1, 0.3, 1] }}
                        style={{
                          width: sp.size,
                          height: sp.size,
                          rotate: `${sp.deg}deg`,
                        }}
                        className="absolute rounded-sm bg-sky-300 shadow-[0_0_8px_#38BDF8]"
                      />
                    ))}
                    <motion.div
                      initial={{ opacity: 0, y: 4, scale: 0.6 }}
                      animate={{ opacity: [0, 1, 1, 0], y: [4, -18, -24, -30], scale: [0.6, 1.1, 1, 0.92] }}
                      transition={{ duration: 0.95, times: [0, 0.2, 0.72, 1], ease: 'easeOut' }}
                      className="absolute -top-3 px-2 py-0.5 rounded bg-sky-500/95 text-[#041824] font-display font-extrabold text-[10px] tracking-wider uppercase shadow-[0_0_14px_rgba(56,189,248,0.8)] whitespace-nowrap"
                    >
                      Great !
                    </motion.div>
                  </div>
                )}

                {/* EXTREME "BRILLIANT" SUPERNOVA IMPACT ANIMATION */}
                {isSpecialTarget && specialFx?.kind === 'brilliant' && (
                  <div
                    key={`brilliant-fx-${specialFx.nonce}`}
                    className="absolute inset-0 pointer-events-none z-30 flex items-center justify-center"
                  >
                    {/* Core golden-emerald flash */}
                    <motion.div
                      initial={{ opacity: 1, scale: 0.35 }}
                      animate={{ opacity: [1, 0.92, 0], scale: [0.35, 2.25, 2.75] }}
                      transition={{ duration: 0.82, ease: 'easeOut' }}
                      className="absolute inset-[-25%] rounded-full"
                      style={{
                        background:
                          'radial-gradient(circle, rgba(255,255,255,0.98) 0%, rgba(254,240,138,0.9) 24%, rgba(38,194,163,0.82) 52%, rgba(38,194,163,0) 78%)',
                      }}
                    />
                    {/* Rotating 12-ray starburst */}
                    <motion.div
                      initial={{ scale: 0.2, rotate: 0, opacity: 1 }}
                      animate={{
                        scale: [0.2, 3.4, 2.6],
                        rotate: [0, 90, 145],
                        opacity: [1, 0.85, 0],
                      }}
                      transition={{ duration: 0.95, ease: [0.16, 1, 0.3, 1] }}
                      className="absolute inset-[-55%] rounded-full"
                      style={{
                        background:
                          'repeating-conic-gradient(from 0deg, rgba(94,234,212,0.72) 0deg 8deg, rgba(254,240,138,0.45) 8deg 14deg, transparent 14deg 30deg)',
                        WebkitMaskImage:
                          'radial-gradient(circle, rgba(0,0,0,1) 0%, rgba(0,0,0,0.5) 55%, transparent 76%)',
                        maskImage:
                          'radial-gradient(circle, rgba(0,0,0,1) 0%, rgba(0,0,0,0.5) 55%, transparent 76%)',
                      }}
                    />
                    {/* 4 Concentric Supernova Shockwaves */}
                    <motion.div
                      initial={{ scale: 0.25, opacity: 1 }}
                      animate={{ scale: 3.9, opacity: 0 }}
                      transition={{ duration: 0.85, ease: [0.12, 0.95, 0.28, 1] }}
                      className="absolute inset-0 rounded-full border-[4px] border-[#26C2A3] shadow-[0_0_28px_rgba(38,194,163,1)]"
                    />
                    <motion.div
                      initial={{ scale: 0.25, opacity: 0.95 }}
                      animate={{ scale: 3.2, opacity: 0 }}
                      transition={{ duration: 0.76, delay: 0.06, ease: 'easeOut' }}
                      className="absolute inset-0 rounded-full border-[3px] border-amber-200 shadow-[0_0_22px_rgba(254,240,138,0.95)]"
                    />
                    <motion.div
                      initial={{ scale: 0.25, opacity: 0.95 }}
                      animate={{ scale: 2.55, opacity: 0 }}
                      transition={{ duration: 0.66, delay: 0.12, ease: 'easeOut' }}
                      className="absolute inset-0 rounded-full border-[2.5px] border-teal-200"
                    />
                    <motion.div
                      initial={{ scale: 0.25, opacity: 0.9 }}
                      animate={{ scale: 1.95, opacity: 0 }}
                      transition={{ duration: 0.56, delay: 0.18, ease: 'easeOut' }}
                      className="absolute inset-0 rounded-full border-2 border-white"
                    />
                    {/* 24 Prism & Gold Sparks */}
                    {BRILLIANT_SPARKS.map((sp, i) => (
                      <motion.span
                        key={i}
                        initial={{ x: 0, y: 0, scale: 0.3, opacity: 1 }}
                        animate={{
                          x: sp.dx,
                          y: sp.dy,
                          scale: [0.5, 1.45, 0],
                          opacity: [1, 1, 0],
                        }}
                        transition={{
                          duration: 0.82,
                          delay: sp.delay,
                          ease: [0.12, 0.95, 0.25, 1],
                        }}
                        style={{
                          width: sp.size,
                          height: sp.size * 0.65,
                          backgroundColor: sp.color,
                          rotate: `${sp.deg}deg`,
                          boxShadow: `0 0 12px ${sp.color}`,
                        }}
                        className="absolute rounded-full"
                      />
                    ))}
                    {/* Floating BRILLIANT !! Callout */}
                    <motion.div
                      initial={{ opacity: 0, y: 8, scale: 0.45 }}
                      animate={{
                        opacity: [0, 1, 1, 0],
                        y: [8, -26, -34, -44],
                        scale: [0.45, 1.32, 1.08, 0.94],
                      }}
                      transition={{ duration: 1.45, times: [0, 0.15, 0.76, 1], ease: 'easeOut' }}
                      className="absolute -top-5 px-3 py-1 rounded-md bg-gradient-to-r from-[#26C2A3] via-[#5EEAD4] to-amber-300 text-[#041E18] font-display font-black text-xs tracking-widest uppercase shadow-[0_0_26px_rgba(38,194,163,1)] border border-white/75 whitespace-nowrap"
                    >
                      Brilliant !!
                    </motion.div>
                  </div>
                )}

                {isKingInCheck && (
                  <div
                    className="absolute inset-0 pointer-events-none"
                    style={{
                      background:
                        'radial-gradient(circle, rgba(220,38,38,0.92) 0%, rgba(220,38,38,0.5) 55%, rgba(220,38,38,0) 80%)',
                    }}
                  />
                )}

                {/* Checkmate Shockwave Pulse on Mated King Square */}
                {isMatedKing && (
                  <motion.div
                    initial={{ scale: 0.6, opacity: 0.95 }}
                    animate={{ scale: [0.7, 1.35, 0.7], opacity: [0.9, 0.25, 0.9] }}
                    transition={{ duration: 1.2, repeat: Infinity, ease: 'easeInOut' }}
                    className="absolute inset-[4%] rounded-full border-[3px] border-rose-500 pointer-events-none z-10"
                  />
                )}

                {isBestHint && (
                  <div className="absolute inset-0 ring-2 ring-inset ring-emerald-500/80 pointer-events-none z-10" />
                )}

                {isGuidedFrom && (
                  <div className="absolute inset-0 ring-[3px] ring-inset ring-emerald-400/90 pointer-events-none z-10" />
                )}

                {isGuidedTo && (
                  <motion.div
                    initial={{ scale: 0.85, opacity: 0.7 }}
                    animate={{ scale: [0.85, 1.05, 0.85], opacity: [0.75, 1, 0.75] }}
                    transition={{ duration: 1.4, repeat: Infinity }}
                    className="absolute inset-[10%] rounded-full border-[3px] border-emerald-400 bg-emerald-400/20 pointer-events-none z-10"
                  />
                )}

                {showRankLabel && (
                  <span
                    style={{ color: coordColor }}
                    className="absolute top-0.5 left-1 text-[10px] sm:text-[11px] font-mono font-semibold leading-none pointer-events-none opacity-85 z-10"
                  >
                    {rankLabel}
                  </span>
                )}

                {showFileLabel && (
                  <span
                    style={{ color: coordColor }}
                    className="absolute bottom-0.5 right-1 text-[10px] sm:text-[11px] font-mono font-semibold leading-none pointer-events-none opacity-85 z-10"
                  >
                    {fileLabel}
                  </span>
                )}

                {isLegalTarget && !isCaptureTarget && (
                  <div className="w-[28%] h-[28%] rounded-full bg-black/22 pointer-events-none z-10" />
                )}
                {isLegalTarget && isCaptureTarget && (
                  <div className="absolute inset-[6%] rounded-full border-[4px] border-black/25 pointer-events-none z-10" />
                )}

                {(() => {
                  const animEntry = activeAnim?.entries.find((e) => e.to === sq) ?? null;
                  const capturedGhost = activeAnim?.captured.find((c) => c.sq === sq) ?? null;
                  const deltaCol = animEntry
                    ? displayFiles.indexOf(animEntry.from[0]) - visualColIdx
                    : 0;
                  const deltaRow = animEntry
                    ? displayRanks.indexOf(animEntry.from[1]) - visualRowIdx
                    : 0;
                  const wasCaptureHere = Boolean(capturedGhost);
                  const isNeighborRipplePiece =
                    !animEntry &&
                    isWaveSquare &&
                    euclidDist > 0 &&
                    euclidDist <= 1.6 &&
                    !isMatedKing &&
                    !isWinningKing &&
                    !isSelected;

                  return (
                    <>
                      {/* Captured Piece Dissolve Ghost */}
                      {capturedGhost && activeAnim && (
                        <motion.div
                          key={`captured-${activeAnim.nonce}-${sq}`}
                          initial={{ scale: 0.95, opacity: 0.9, rotate: 0 }}
                          animate={{ scale: 0.28, opacity: 0, rotate: 16 }}
                          transition={{ duration: 0.25, ease: 'easeOut' }}
                          className="absolute inset-0 flex items-center justify-center pointer-events-none z-10"
                        >
                          <div className="w-[82%] h-[82%]">
                            <ChessPiece type={capturedGhost.type} color={capturedGhost.color} />
                          </div>
                        </motion.div>
                      )}

                      {/* Landing Placement Impact Ripple */}
                      {animEntry && activeAnim && (
                        <motion.div
                          key={`ripple-${activeAnim.nonce}-${sq}`}
                          initial={{ scale: 0.45, opacity: wasCaptureHere ? 0.75 : 0.55 }}
                          animate={{ scale: 1.35, opacity: 0 }}
                          transition={{
                            duration: 0.4,
                            delay: impactDelay * 0.75,
                            ease: 'easeOut',
                          }}
                          className={`absolute inset-[6%] rounded-full border-2 pointer-events-none z-10 ${
                            wasCaptureHere ? 'border-amber-300/80' : 'border-white/65'
                          }`}
                        />
                      )}

                      {piece && (
                        <motion.div
                          key={
                            animEntry && activeAnim
                              ? `move-${activeAnim.nonce}-${sq}`
                              : isNeighborRipplePiece && activeAnim
                              ? `bob-${activeAnim.nonce}-${sq}`
                              : `static-${sq}`
                          }
                          initial={
                            animEntry && activeAnim
                              ? activeAnim.kind === 'slide'
                                ? {
                                    x: `${deltaCol * 100}%`,
                                    y: `${deltaRow * 100}%`,
                                    scale: 1.06,
                                    filter: 'drop-shadow(0 12px 14px rgba(0, 0, 0, 0.5))',
                                  }
                                : {
                                    x: '0%',
                                    y: '-12%',
                                    scale: 1.22,
                                    filter: 'drop-shadow(0 14px 16px rgba(0, 0, 0, 0.52))',
                                  }
                              : isNeighborRipplePiece
                              ? { x: 0, y: 0, scale: 1 }
                              : false
                          }
                          animate={
                            animEntry
                              ? {
                                  x: '0%',
                                  y: '0%',
                                  scale:
                                    activeAnim?.kind === 'slide'
                                      ? [1.06, 1.16, 1.05, 0.94, 1]
                                      : [1.22, 0.93, 1.02, 1],
                                  filter: [
                                    'drop-shadow(0 12px 14px rgba(0, 0, 0, 0.48))',
                                    'drop-shadow(0 14px 16px rgba(0, 0, 0, 0.45))',
                                    'drop-shadow(0 2px 3px rgba(0, 0, 0, 0.18))',
                                    'drop-shadow(0 0px 0px rgba(0, 0, 0, 0))',
                                  ],
                                }
                              : isNeighborRipplePiece
                              ? specialFx?.kind === 'brilliant'
                                ? {
                                    x: [0, ux * 3.0, -ux * 0.8, ux * 1.0, 0],
                                    y: [0, uy * 2.6 + 2.4, -0.8, 0.6, 0],
                                    scale: [1, 0.94, 1.03, 0.99, 1],
                                  }
                                : {
                                    x: [0, ux * 1.1, 0, 0],
                                    y: [0, uy * 1.0 + 0.9, -0.25, 0],
                                    scale: [1, 0.982, 1.004, 1],
                                  }
                              : {
                                  x: '0%',
                                  y: '0%',
                                  scale: 1,
                                  filter: 'drop-shadow(0 0px 0px rgba(0, 0, 0, 0))',
                                }
                          }
                          transition={
                            animEntry && activeAnim
                              ? activeAnim.kind === 'slide'
                                ? {
                                    duration: 0.32,
                                    ease: [0.2, 0.9, 0.3, 1],
                                    scale: {
                                      duration: 0.38,
                                      times: [0, 0.42, 0.72, 0.88, 1],
                                    },
                                    filter: { duration: 0.36, times: [0, 0.5, 0.85, 1] },
                                  }
                                : {
                                    duration: 0.26,
                                    ease: [0.22, 1, 0.36, 1],
                                    scale: { duration: 0.28, times: [0, 0.58, 0.84, 1] },
                                    filter: { duration: 0.26, times: [0, 0.45, 0.8, 1] },
                                  }
                              : isNeighborRipplePiece
                              ? specialFx?.kind === 'brilliant'
                                ? {
                                    duration: 0.52,
                                    delay: waveDelay,
                                    times: [0, 0.28, 0.58, 0.8, 1],
                                    ease: [0.22, 1, 0.36, 1],
                                  }
                                : {
                                    duration: 0.28,
                                    delay: waveDelay,
                                    times: [0, 0.36, 0.74, 1],
                                    ease: [0.22, 1, 0.36, 1],
                                  }
                              : { duration: 0 }
                          }
                          className={`w-full h-full flex items-center justify-center ${
                            animEntry ? 'z-40' : 'z-20'
                          }`}
                        >
                          <motion.div
                            key={
                              isSpecialTarget && specialFx
                                ? `piece-fx-${specialFx.nonce}-${sq}`
                                : `piece-steady-${sq}`
                            }
                            initial={
                              isSpecialTarget && specialFx
                                ? {
                                    scale: 1,
                                    y: '0%',
                                    rotate: 0,
                                    filter: 'drop-shadow(0 0 0px rgba(0, 0, 0, 0))',
                                  }
                                : false
                            }
                            animate={
                              isMatedKing
                                ? { rotate: -26, y: '4%', scale: 0.94 }
                                : isWinningKing
                                ? { scale: [1, 1.08, 1] }
                                : isSpecialTarget && specialFx?.kind === 'brilliant'
                                ? {
                                    scale: [1, 1.38, 0.9, 1.12, 1],
                                    y: ['0%', '-20%', '3%', '-5%', '0%'],
                                    rotate: [0, -8, 8, -3, 0],
                                    filter: [
                                      'drop-shadow(0 0 0px rgba(38,194,163,0))',
                                      'drop-shadow(0 0 24px rgba(38,194,163,0.95))',
                                      'drop-shadow(0 0 14px rgba(254,240,138,0.85))',
                                      'drop-shadow(0 0 6px rgba(38,194,163,0.5))',
                                      'drop-shadow(0 0 0px rgba(38,194,163,0))',
                                    ],
                                  }
                                : isSpecialTarget && specialFx?.kind === 'great'
                                ? {
                                    scale: [1, 1.24, 0.94, 1.06, 1],
                                    y: ['0%', '-11%', '2%', '0%', '0%'],
                                    rotate: [0, -4, 3, 0, 0],
                                    filter: [
                                      'drop-shadow(0 0 0px rgba(56,189,248,0))',
                                      'drop-shadow(0 0 18px rgba(56,189,248,0.9))',
                                      'drop-shadow(0 0 8px rgba(56,189,248,0.45))',
                                      'drop-shadow(0 0 0px rgba(56,189,248,0))',
                                      'drop-shadow(0 0 0px rgba(56,189,248,0))',
                                    ],
                                  }
                                : isSelected
                                ? {
                                    y: '-7%',
                                    scale: 1.1,
                                    rotate: 0,
                                    filter: 'drop-shadow(0 10px 10px rgba(0, 0, 0, 0.42))',
                                  }
                                : {
                                    rotate: 0,
                                    y: '0%',
                                    scale: 1,
                                    filter: 'drop-shadow(0 0px 0px rgba(0, 0, 0, 0))',
                                  }
                            }
                            transition={
                              isSpecialTarget && specialFx?.kind === 'brilliant'
                                ? {
                                    duration: 0.68,
                                    times: [0, 0.28, 0.56, 0.8, 1],
                                    ease: [0.16, 1, 0.3, 1],
                                  }
                                : isSpecialTarget && specialFx?.kind === 'great'
                                ? {
                                    duration: 0.46,
                                    times: [0, 0.32, 0.62, 0.84, 1],
                                    ease: [0.16, 1, 0.3, 1],
                                  }
                                : { duration: 0.24, ease: [0.16, 1, 0.3, 1] }
                            }
                            draggable={isInteractive && canControlPiece(piece.color)}
                            onDragStart={(e) =>
                              handleDragStart(e as unknown as React.DragEvent, sq)
                            }
                            className={`w-[84%] h-[84%] ${
                              isInteractive && canControlPiece(piece.color)
                                ? 'cursor-grab active:cursor-grabbing hover:scale-[1.04] transition-transform duration-150'
                                : ''
                            }`}
                          >
                            <ChessPiece type={piece.type} color={piece.color} />
                          </motion.div>
                        </motion.div>
                      )}
                    </>
                  );
                })()}

                {/* Checkmate Hash Badge on Mated King */}
                {isMatedKing && (
                  <motion.div
                    initial={{ scale: 0, rotate: -20 }}
                    animate={{ scale: 1, rotate: 0 }}
                    transition={{ type: 'spring', stiffness: 420, damping: 18 }}
                    className="absolute top-0.5 right-0.5 z-30 w-5 h-5 rounded-full bg-rose-600 text-white border border-white/60 flex items-center justify-center font-mono text-[11px] font-bold shadow-lg pointer-events-none"
                  >
                    #
                  </motion.div>
                )}

                {/* Victory Crown Badge on Winning King */}
                {isWinningKing && (
                  <motion.div
                    initial={{ scale: 0, y: 4 }}
                    animate={{ scale: 1, y: 0 }}
                    transition={{ type: 'spring', stiffness: 360, damping: 18, delay: 0.1 }}
                    className="absolute top-0.5 right-0.5 z-30 w-5 h-5 rounded-full bg-amber-400 text-[#1F1500] border border-white/60 flex items-center justify-center shadow-lg pointer-events-none"
                  >
                    <Crown className="w-3 h-3" />
                  </motion.div>
                )}

                {!isMatedKing && !isWinningKing && badge && (() => {
                  const cls = moveBadge?.classification;
                  const isWarningClass =
                    cls === 'inaccuracy' ||
                    cls === 'mistake' ||
                    cls === 'miss' ||
                    cls === 'blunder';
                  const badgeKey =
                    isSpecialTarget && specialFx
                      ? `badge-fx-${specialFx.nonce}-${sq}`
                      : `badge-${fen}-${sq}-${cls}`;

                  return (
                    <>
                      {/* Expanding Aura Halo Behind Every Classification Badge */}
                      <motion.div
                        key={`halo-${badgeKey}`}
                        initial={{ scale: 0.4, opacity: 0.8 }}
                        animate={{ scale: 2.1, opacity: 0 }}
                        transition={{ duration: 0.48, ease: 'easeOut' }}
                        style={{ backgroundColor: badge.bg }}
                        className="absolute top-0.5 right-0.5 z-[39] w-6 h-6 sm:w-7 sm:h-7 rounded-full pointer-events-none"
                      />

                      <motion.div
                        key={badgeKey}
                        initial={
                          isSpecialTarget && specialFx?.kind === 'brilliant'
                            ? { scale: 0, rotate: -40, opacity: 0 }
                            : isSpecialTarget && specialFx?.kind === 'great'
                            ? { scale: 0, rotate: -22, opacity: 0 }
                            : isWarningClass
                            ? { scale: 0, rotate: -18, opacity: 0 }
                            : { scale: 0, rotate: -24, y: 6, opacity: 0 }
                        }
                        animate={
                          isSpecialTarget && specialFx?.kind === 'brilliant'
                            ? {
                                scale: [0, 1.8, 0.88, 1.18, 1],
                                rotate: [-40, 16, -8, 4, 0],
                                opacity: 1,
                                boxShadow: [
                                  '0 0 0px rgba(38,194,163,0)',
                                  '0 0 24px rgba(38,194,163,1)',
                                  '0 0 14px rgba(254,240,138,0.9)',
                                  '0 3px 10px rgba(0,0,0,0.45)',
                                ],
                              }
                            : isSpecialTarget && specialFx?.kind === 'great'
                            ? {
                                scale: [0, 1.55, 0.92, 1.08, 1],
                                rotate: [-22, 10, -4, 0, 0],
                                opacity: 1,
                                boxShadow: [
                                  '0 0 0px rgba(56,189,248,0)',
                                  '0 0 18px rgba(56,189,248,0.95)',
                                  '0 3px 10px rgba(0,0,0,0.45)',
                                ],
                              }
                            : isWarningClass
                            ? {
                                scale: [0, 1.38, 0.92, 1.06, 1],
                                rotate: [-18, 16, -12, 8, -4, 0],
                                opacity: 1,
                              }
                            : {
                                scale: [0, 1.34, 0.94, 1],
                                rotate: [-24, 8, 0],
                                y: [6, -2, 0],
                                opacity: 1,
                              }
                        }
                        transition={{
                          duration:
                            isSpecialTarget && specialFx?.kind === 'brilliant'
                              ? 0.56
                              : isWarningClass
                              ? 0.44
                              : 0.38,
                          ease: [0.16, 1, 0.3, 1],
                        }}
                        style={{ backgroundColor: badge.bg, color: badge.fg }}
                        className={`absolute top-0.5 right-0.5 z-40 min-w-[24px] h-[24px] sm:min-w-[28px] sm:h-[28px] px-1 rounded-full flex items-center justify-center font-mono text-xs sm:text-[13px] font-extrabold shadow-lg pointer-events-none ${
                          isSpecialTarget && specialFx?.kind === 'brilliant'
                            ? 'ring-2 ring-amber-200'
                            : isSpecialTarget && specialFx?.kind === 'great'
                            ? 'ring-2 ring-sky-200'
                            : 'ring-2 ring-[#121417]/80'
                        }`}
                      >
                        {cls === 'book' ? (
                          <BookOpen className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                        ) : cls === 'forced' ? (
                          <ArrowRight className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                        ) : cls === 'miss' ? (
                          <X className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                        ) : (
                          badge.symbol
                        )}
                      </motion.div>
                    </>
                  );
                })()}
              </div>
            );
          })
        )}
        {/* Latveria Citadel Full-Board Arcane Sanctum Crest Overlay */}
        {isDoomBoard && (
          <svg
            viewBox="0 0 800 800"
            className="absolute inset-0 w-full h-full pointer-events-none z-[2]"
            aria-hidden="true"
          >
            {/* Outer Steel & Emerald Armor Frame */}
            <rect
              x="4"
              y="4"
              width="792"
              height="792"
              fill="none"
              stroke="#34D399"
              strokeWidth="2"
              opacity="0.3"
            />
            {/* Corner Fortress Brackets */}
            <g stroke="#6EE7B7" strokeWidth="2.5" fill="none" opacity="0.45">
              <path d="M10 68V10h58M732 10h58v58M10 732v58h58M790 732v58h-58" />
            </g>
            {/* Central 4x4 Sanctum Perimeter & Arcane Octagon */}
            <rect
              x="200"
              y="200"
              width="400"
              height="400"
              fill="none"
              stroke="#34D399"
              strokeWidth="1.6"
              strokeDasharray="10 6"
              opacity="0.34"
            />
            <polygon
              points="400,192 608,400 400,608 192,400"
              fill="none"
              stroke="#6EE7B7"
              strokeWidth="1.4"
              opacity="0.22"
            />
            {/* Center Reactor Crest at d4/e4/d5/e5 Junction */}
            <g transform="translate(400 400)" opacity="0.38">
              <circle r="22" fill="#0B2219" stroke="#34D399" strokeWidth="1.8" />
              <polygon points="0,-13 13,0 0,13 -13,0" fill="none" stroke="#A7F3D0" strokeWidth="1.5" />
              <circle r="4.5" fill="#34D399" />
            </g>
          </svg>
        )}
      </motion.div>

      {/* Epic Full-Board Brilliant Vignette & Prismatic Border Flash */}
      {specialFx?.kind === 'brilliant' && (
        <motion.div
          key={`board-flash-${specialFx.nonce}`}
          initial={{ opacity: 0.48 }}
          animate={{ opacity: [0.48, 0.18, 0.32, 0] }}
          transition={{ duration: 0.85, times: [0, 0.3, 0.55, 1], ease: 'easeOut' }}
          className="absolute inset-0 pointer-events-none z-30 rounded-lg ring-4 ring-inset ring-[#5EEAD4]/85"
          style={{
            background:
              'radial-gradient(circle at center, rgba(94,234,212,0.16) 0%, rgba(38,194,163,0.55) 100%)',
          }}
        />
      )}

      {/* Dramatic Checkmate Banner */}
      {isCheckmate && showCheckmateOverlay && (
        <motion.div
          initial={{ opacity: 0, y: 14, scale: 0.94 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
          className="absolute inset-x-0 bottom-4 z-30 flex justify-center px-4 pointer-events-none"
        >
          <div className="px-5 py-2.5 rounded-xl bg-[#121417]/95 border border-rose-500/60 shadow-2xl flex items-center gap-3">
            <span className="w-6 h-6 rounded-full bg-rose-600 text-white font-mono text-xs font-bold flex items-center justify-center">
              #
            </span>
            <div className="text-left">
              <p className="font-display font-bold text-sm text-white tracking-wide">
                CHECKMATE · {winnerColor === 'w' ? 'White Wins' : 'Black Wins'}
              </p>
            </div>
          </div>
        </motion.div>
      )}

      {pendingPromotion && (
        <div className="absolute inset-0 z-30 bg-black/60 backdrop-blur-[2px] flex items-center justify-center p-4">
          <div className="bg-[#1C1F26] border border-white/15 rounded-xl p-4 shadow-2xl max-w-xs w-full">
            <p className="text-sm font-medium text-slate-200 text-center mb-3">
              Promote pawn to
            </p>
            <div className="grid grid-cols-4 gap-2">
              {(['q', 'r', 'b', 'n'] as PieceSymbol[]).map((promo) => (
                <button
                  key={promo}
                  type="button"
                  onClick={() => {
                    const { from, to } = pendingPromotion;
                    setPendingPromotion(null);
                    onMove(from, to, promo);
                  }}
                  className="aspect-square rounded-lg bg-[#272B34] hover:bg-emerald-600/30 border border-white/10 hover:border-emerald-400/50 p-2 flex items-center justify-center transition-colors cursor-pointer"
                  title={
                    promo === 'q'
                      ? 'Queen'
                      : promo === 'r'
                      ? 'Rook'
                      : promo === 'b'
                      ? 'Bishop'
                      : 'Knight'
                  }
                >
                  <ChessPiece type={promo} color={pendingPromotion.color} />
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setPendingPromotion(null)}
              className="mt-3 w-full py-1.5 text-xs text-slate-400 hover:text-slate-200 transition-colors cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
