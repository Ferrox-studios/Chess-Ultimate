import { Chess, PieceSymbol, Color } from 'chess.js';
import { AnalyzedMove, MoveClassification } from '../types/chess';
import { FastBoard, evaluateMoveDeep, PIECE_VALUE_MG } from './fastEngine';

const MATERIAL_VALUE: Record<PieceSymbol, number> = {
  p: 100,
  n: 320,
  b: 335,
  r: 500,
  q: 900,
  k: 0,
};

// Opening theory sequences (SAN prefixes) for Book move detection
const BOOK_SEQUENCES: { name: string; moves: string[] }[] = [
  { name: 'Ruy Lopez (Morphy Defense)', moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5', 'a6', 'Ba4', 'Nf6', 'O-O', 'Be7'] },
  { name: 'Ruy Lopez (Berlin Defense)', moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5', 'Nf6', 'O-O', 'Nxe4'] },
  { name: 'Italian Game (Giuoco Piano)', moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'c3', 'Nf6', 'd3', 'd6'] },
  { name: 'Italian Game (Two Knights)', moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Nf6', 'd3', 'Be7', 'O-O', 'O-O'] },
  { name: 'Italian Game (Fried Liver)', moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Nf6', 'Ng5', 'd5', 'exd5', 'Nxd5'] },
  { name: 'Scotch Game', moves: ['e4', 'e5', 'Nf3', 'Nc6', 'd4', 'exd4', 'Nxd4', 'Bc5'] },
  { name: 'Vienna Game', moves: ['e4', 'e5', 'Nc3', 'Nf6', 'f4', 'd5', 'fxe5', 'Nxe4'] },
  { name: 'King’s Gambit', moves: ['e4', 'e5', 'f4', 'exf4', 'Nf3', 'g5'] },
  { name: 'Petrov’s Defense', moves: ['e4', 'e5', 'Nf3', 'Nf6', 'Nxe5', 'd6', 'Nf3', 'Nxe4'] },
  { name: 'Philidor Defense', moves: ['e4', 'e5', 'Nf3', 'd6', 'd4', 'exd4', 'Nxd4'] },
  { name: 'Sicilian Defense (Open / Najdorf)', moves: ['e4', 'c5', 'Nf3', 'd6', 'd4', 'cxd4', 'Nxd4', 'Nf6', 'Nc3', 'a6'] },
  { name: 'Sicilian Defense (Dragon)', moves: ['e4', 'c5', 'Nf3', 'd6', 'd4', 'cxd4', 'Nxd4', 'Nf6', 'Nc3', 'g6'] },
  { name: 'Sicilian Defense (Classical / Sveshnikov)', moves: ['e4', 'c5', 'Nf3', 'Nc6', 'd4', 'cxd4', 'Nxd4', 'Nf6', 'Nc3', 'e5'] },
  { name: 'Sicilian Defense (Alapin)', moves: ['e4', 'c5', 'c3', 'Nf6', 'e5', 'Nd5', 'd4', 'cxd4'] },
  { name: 'Sicilian Defense (Closed)', moves: ['e4', 'c5', 'Nc3', 'Nc6', 'g3', 'g6', 'Bg2', 'Bg7'] },
  { name: 'French Defense (Winawer)', moves: ['e4', 'e6', 'd4', 'd5', 'Nc3', 'Bb4', 'e5', 'c5'] },
  { name: 'French Defense (Advance)', moves: ['e4', 'e6', 'd4', 'd5', 'e5', 'c5', 'c3', 'Nc6'] },
  { name: 'French Defense (Tarrasch)', moves: ['e4', 'e6', 'd4', 'd5', 'Nd2', 'Nf6', 'e5', 'Nfd7'] },
  { name: 'Caro-Kann Defense (Classical)', moves: ['e4', 'c6', 'd4', 'd5', 'Nc3', 'dxe4', 'Nxe4', 'Bf5'] },
  { name: 'Caro-Kann Defense (Advance)', moves: ['e4', 'c6', 'd4', 'd5', 'e5', 'Bf5', 'Nf3', 'e6'] },
  { name: 'Scandinavian Defense', moves: ['e4', 'd5', 'exd5', 'Qxd5', 'Nc3', 'Qa5', 'd4'] },
  { name: 'Pirc Defense', moves: ['e4', 'd6', 'd4', 'Nf6', 'Nc3', 'g6', 'Nf3', 'Bg7'] },
  { name: 'Alekhine’s Defense', moves: ['e4', 'Nf6', 'e5', 'Nd5', 'd4', 'd6', 'Nf3'] },
  { name: 'Queen’s Gambit Declined', moves: ['d4', 'd5', 'c4', 'e6', 'Nc3', 'Nf6', 'Bg5', 'Be7'] },
  { name: 'Queen’s Gambit Accepted', moves: ['d4', 'd5', 'c4', 'dxc4', 'Nf3', 'Nf6', 'e3', 'e6'] },
  { name: 'Slav Defense', moves: ['d4', 'd5', 'c4', 'c6', 'Nf3', 'Nf6', 'Nc3', 'dxc4'] },
  { name: 'London System', moves: ['d4', 'd5', 'Bf4', 'Nf6', 'e3', 'c5', 'c3', 'Nc6'] },
  { name: 'London System (vs Nf6)', moves: ['d4', 'Nf6', 'Bf4', 'd5', 'e3', 'e6', 'Nd2', 'c5'] },
  { name: 'Nimzo-Indian Defense', moves: ['d4', 'Nf6', 'c4', 'e6', 'Nc3', 'Bb4', 'e3', 'O-O'] },
  { name: 'Queen’s Indian Defense', moves: ['d4', 'Nf6', 'c4', 'e6', 'Nf3', 'b6', 'g3', 'Bb7'] },
  { name: 'King’s Indian Defense', moves: ['d4', 'Nf6', 'c4', 'g6', 'Nc3', 'Bg7', 'e4', 'd6', 'Nf3', 'O-O'] },
  { name: 'Grünfeld Defense', moves: ['d4', 'Nf6', 'c4', 'g6', 'Nc3', 'd5', 'cxd5', 'Nxd5'] },
  { name: 'Benoni Defense', moves: ['d4', 'Nf6', 'c4', 'c5', 'd5', 'e6', 'Nc3', 'exd5', 'cxd5', 'd6'] },
  { name: 'Dutch Defense', moves: ['d4', 'f5', 'g3', 'Nf6', 'Bg2', 'e6', 'Nf3', 'Be7'] },
  { name: 'Catalan Opening', moves: ['d4', 'Nf6', 'c4', 'e6', 'g3', 'd5', 'Bg2', 'Be7'] },
  { name: 'English Opening (Symmetrical)', moves: ['c4', 'c5', 'Nc3', 'Nc6', 'g3', 'g6', 'Bg2', 'Bg7'] },
  { name: 'English Opening (Reversed Sicilian)', moves: ['c4', 'e5', 'Nc3', 'Nf6', 'Nf3', 'Nc6'] },
  { name: 'Réti Opening', moves: ['Nf3', 'd5', 'c4', 'd4', 'b4'] },
  { name: 'Bird’s Opening', moves: ['f4', 'd5', 'Nf3', 'Nf6', 'e3'] },
];

const BOOK_POSITION_MAP: Map<string, Map<string, string>> = (() => {
  const map = new Map<string, Map<string, string>>();
  for (const line of BOOK_SEQUENCES) {
    const c = new Chess();
    for (const san of line.moves) {
      const parts = c.fen().split(' ');
      const key = `${parts[0]} ${parts[1]}`;
      if (!map.has(key)) map.set(key, new Map());
      map.get(key)!.set(san, line.name);
      try {
        c.move(san);
      } catch {
        break;
      }
    }
  }
  return map;
})();

export function getBookOpeningName(fenBefore: string, san: string): string | null {
  const parts = fenBefore.split(' ');
  const key = `${parts[0]} ${parts[1]}`;
  return BOOK_POSITION_MAP.get(key)?.get(san) ?? null;
}

export function cpToWhiteWinPct(cp: number): number {
  if (cp > 50000) return 100;
  if (cp < -50000) return 0;
  const clamped = Math.max(-2000, Math.min(2000, cp));
  return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * clamped)) - 1);
}

export function cpToMoverWinPct(cpWhite: number, moverColor: Color): number {
  const whitePct = cpToWhiteWinPct(cpWhite);
  return moverColor === 'w' ? whitePct : 100 - whitePct;
}

/**
 * Uses Static Exchange Evaluation (SEE) on the resulting position to determine
 * whether the played move leaves material (exchange or piece >= ~160cp) sacrificable
 * compared to the material state before the move.
 */
export function detectMaterialSacrifice(
  fenBefore: string,
  playedSan: string
): boolean {
  const afterChess = new Chess(fenBefore);
  const moveObj = afterChess.move(playedSan);
  if (!moveObj || afterChess.isCheckmate()) return false;

  const capturedByMover = moveObj.captured ? MATERIAL_VALUE[moveObj.captured] : 0;
  const promoGain = moveObj.promotion ? MATERIAL_VALUE[moveObj.promotion] - 100 : 0;
  const netImmediateGain = capturedByMover + promoGain;

  const fb = new FastBoard();
  fb.loadFen(afterChess.fen());

  const capCount = fb.generateMoves(0, true);
  let maxOppSeeGain = 0;

  for (let i = 0; i < capCount; i++) {
    const capMove = fb.moveLists[0][i];
    if (!fb.makeMove(capMove)) continue;
    fb.unmakeMove(capMove);

    const seeGain = fb.seeCapture(capMove);
    if (seeGain > maxOppSeeGain) {
      maxOppSeeGain = seeGain;
    }
  }

  // Net material sacrificed = what opponent can win via SEE minus what mover just captured
  // Catches piece sacs (220-900cp), quiet en-prise decoy sacs (320+cp), and exchange sacs (165-180cp)
  const netSacrificed = maxOppSeeGain - netImmediateGain;
  return netSacrificed >= 160;
}

export interface EngineScoreInput {
  fenBefore: string;
  playedSan: string;
  moverColor: Color;
  ply: number;
  moveNumber: number;
  bestFrom: string;
  bestTo: string;
  bestPromo?: string;
  bestMoverCp: number;
  secondBestMoverCp: number | null;
  playedMoverCp: number;
  legalMoveCount: number;
  depth?: number;
  seldepth?: number;
}

export function classifyMoveFromScores(input: EngineScoreInput): AnalyzedMove {
  const {
    fenBefore,
    playedSan,
    moverColor,
    ply,
    moveNumber,
    bestFrom,
    bestTo,
    bestPromo,
    bestMoverCp,
    secondBestMoverCp,
    playedMoverCp,
    legalMoveCount,
    depth,
    seldepth,
  } = input;

  const beforeChess = new Chess(fenBefore);
  const afterChess = new Chess(fenBefore);
  const playedMoveObj = afterChess.move(playedSan);
  if (!playedMoveObj) {
    throw new Error(`Invalid SAN move "${playedSan}" for FEN "${fenBefore}"`);
  }
  const fenAfter = afterChess.fen();

  const legalMovesBefore = beforeChess.moves({ verbose: true });
  const bestMoveObj =
    legalMovesBefore.find(
      (m) =>
        m.from === bestFrom &&
        m.to === bestTo &&
        (m.promotion ?? undefined) === (bestPromo || undefined)
    ) ??
    legalMovesBefore.find((m) => m.from === bestFrom && m.to === bestTo) ??
    playedMoveObj;

  const isBestMovePlayed =
    playedMoveObj.from === bestMoveObj.from &&
    playedMoveObj.to === bestMoveObj.to &&
    (playedMoveObj.promotion ?? undefined) === (bestMoveObj.promotion ?? undefined);

  const bestWhiteCp = moverColor === 'w' ? bestMoverCp : -bestMoverCp;
  const playedWhiteCp = moverColor === 'w' ? playedMoverCp : -playedMoverCp;

  const winBeforePct = cpToMoverWinPct(bestWhiteCp, moverColor);
  const winAfterPct = cpToMoverWinPct(playedWhiteCp, moverColor);
  const winDropPct = Math.max(0, winBeforePct - winAfterPct);

  const secondBestWhiteCp =
    secondBestMoverCp !== null
      ? moverColor === 'w'
        ? secondBestMoverCp
        : -secondBestMoverCp
      : null;

  const secondBestWinPct =
    secondBestWhiteCp !== null ? cpToMoverWinPct(secondBestWhiteCp, moverColor) : 0;
  const secondBestGapPct =
    secondBestWhiteCp !== null ? Math.max(0, winBeforePct - secondBestWinPct) : 0;

  const isSacrifice = detectMaterialSacrifice(fenBefore, playedSan);
  const bookName = getBookOpeningName(fenBefore, playedSan);
  const isForced = legalMoveCount === 1;

  let classification: MoveClassification = 'good';
  let explanation = '';

  const deliveredMate = afterChess.isCheckmate();
  const hadForcedMate = bestMoverCp > 50000;
  const playedMaintainsMate = playedMoverCp > 50000;
  const walkedIntoMate = playedMoverCp < -50000 && bestMoverCp > -50000;

  // Check if player missed a clear winning tactic / free piece capture
  const bestWasCrushing = bestMoverCp >= 280 && winBeforePct >= 75;
  const missedPunishment =
    bestWasCrushing &&
    playedMoverCp >= -40 &&
    playedMoverCp < bestMoverCp - 200 &&
    winDropPct >= 13.5 &&
    !playedMaintainsMate;

  // Compute raw piece-value material diff to filter out already trivially up-a-queen positions for Brilliant
  const fbBefore = new FastBoard();
  fbBefore.loadFen(fenBefore);
  let rawMatWhite = 0;
  for (let r = 0; r < 8; r++) {
    for (let f = 0; f < 8; f++) {
      const p = fbBefore.board[(r << 4) | f];
      if (p !== 0 && Math.abs(p) !== 6) {
        rawMatWhite += (p > 0 ? 1 : -1) * PIECE_VALUE_MG[Math.abs(p)];
      }
    }
  }
  const rawMatMover = moverColor === 'w' ? rawMatWhite : -rawMatWhite;

  if (isForced) {
    classification = 'forced';
    explanation = 'Forced move — the only legal move available in this position.';
  } else if (bookName) {
    classification = 'book';
    explanation = `Standard opening theory (${bookName}).`;
  } else if (deliveredMate) {
    classification = isSacrifice ? 'brilliant' : 'best';
    explanation = 'Checkmate! Decisive winning finish.';
  } else if (walkedIntoMate) {
    classification = 'blunder';
    explanation = `Allows forced checkmate. Best was ${bestMoveObj.san}.`;
  } else if (hadForcedMate && !playedMaintainsMate) {
    if (playedMoverCp < 120) {
      classification = 'blunder';
      explanation = `Missed forced checkmate (${bestMoveObj.san}) and lost the winning advantage.`;
    } else {
      classification = 'miss';
      explanation = `Miss! You missed a forced checkmate with ${bestMoveObj.san}.`;
    }
  } else if (
    isSacrifice &&
    (isBestMovePlayed ||
      winDropPct <= 3.5 ||
      (winAfterPct >= 75 && winDropPct <= 5.0) ||
      playedMaintainsMate) &&
    winAfterPct >= 38 &&
    ((winBeforePct < 97.5 && rawMatMover < 700) || (playedMaintainsMate && rawMatMover < 850))
  ) {
    classification = 'brilliant';
    explanation =
      'Brilliant sacrifice! Gives up material for a devastating tactical or winning attack.';
  } else if (missedPunishment) {
    classification = 'miss';
    explanation = `Miss! Missed a clear winning tactic or free piece (${bestMoveObj.san}).`;
  } else if (
    (isBestMovePlayed || winDropPct <= 2.2) &&
    secondBestWhiteCp !== null &&
    secondBestGapPct >= 12.0 &&
    winBeforePct < 93 &&
    winAfterPct >= 38
  ) {
    classification = 'great';
    explanation =
      'Great move! The only strong move in a critical position to keep or seize the advantage.';
  } else if (isBestMovePlayed || winDropPct <= 1.2) {
    classification = 'best';
    explanation = 'The strongest engine move in the position.';
  } else if (winDropPct <= 3.5) {
    classification = 'excellent';
    explanation = `Very accurate choice. Top engine preference was ${bestMoveObj.san}.`;
  } else if (winDropPct <= 6.5) {
    classification = 'good';
    explanation = `Solid move, though ${bestMoveObj.san} kept slightly more pressure.`;
  } else if (winDropPct <= 12.0) {
    classification = 'inaccuracy';
    explanation = `Inaccuracy (-${winDropPct.toFixed(1)}% win chance). ${bestMoveObj.san} was stronger.`;
  } else if (winDropPct <= 22.0) {
    classification = 'mistake';
    explanation = `Mistake (-${winDropPct.toFixed(1)}% win chance). Missing ${bestMoveObj.san} hurts your position.`;
  } else {
    classification = 'blunder';
    explanation = `Blunder! Drops ${winDropPct.toFixed(1)}% win probability. ${bestMoveObj.san} was required.`;
  }

  const accuracyPct =
    classification === 'book' || classification === 'forced'
      ? 100
      : Math.max(
          0,
          Math.min(100, 103.1668 * Math.exp(-0.04354 * winDropPct) - 3.1669)
        );

  return {
    ply,
    moveNumber,
    color: moverColor,
    san: playedSan,
    from: playedMoveObj.from,
    to: playedMoveObj.to,
    fenBefore,
    fenAfter,
    classification,
    evalBeforeWhiteCp: bestWhiteCp,
    evalAfterWhiteCp: playedWhiteCp,
    bestMoveSan: bestMoveObj.san,
    bestMoveFrom: bestMoveObj.from,
    bestMoveTo: bestMoveObj.to,
    winBeforePct,
    winAfterPct,
    winDropPct,
    accuracyPct,
    explanation,
    depth,
    seldepth,
  };
}

export function classifyMoveChessCom(params: {
  fenBefore: string;
  playedSan: string;
  moverColor: Color;
  ply: number;
  moveNumber: number;
  maxTimeMs?: number;
}): AnalyzedMove {
  const { fenBefore, playedSan, moverColor, ply, moveNumber, maxTimeMs = 700 } = params;

  const afterChess = new Chess(fenBefore);
  const playedMoveObj = afterChess.move(playedSan);
  if (!playedMoveObj) {
    throw new Error(`Invalid SAN move "${playedSan}" for FEN "${fenBefore}"`);
  }

  const deepResult = evaluateMoveDeep({
    fenBefore,
    playedFrom: playedMoveObj.from,
    playedTo: playedMoveObj.to,
    playedPromo: playedMoveObj.promotion,
    maxTimeMs,
  });

  return classifyMoveFromScores({
    fenBefore,
    playedSan,
    moverColor,
    ply,
    moveNumber,
    bestFrom: deepResult.bestFrom,
    bestTo: deepResult.bestTo,
    bestPromo: deepResult.bestPromo,
    bestMoverCp: deepResult.bestMoverCp,
    secondBestMoverCp: deepResult.secondBestMoverCp,
    playedMoverCp: deepResult.playedMoverCp,
    legalMoveCount: deepResult.legalMoveCount,
    depth: deepResult.searchDepthReached,
  });
}
