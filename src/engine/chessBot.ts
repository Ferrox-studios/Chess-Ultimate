import { Chess, Move, PieceSymbol, Color } from 'chess.js';
import { BotEngineConfig } from '../types/chess';

const PIECE_VALUES: Record<PieceSymbol, number> = {
  p: 100,
  n: 320,
  b: 335,
  r: 500,
  q: 900,
  k: 20000,
};

// Piece-square tables from White's perspective (rank 8 at index 0 .. rank 1 at index 7)
const PAWN_PST = [
  [0, 0, 0, 0, 0, 0, 0, 0],
  [55, 55, 55, 55, 55, 55, 55, 55],
  [12, 14, 22, 32, 32, 22, 14, 12],
  [6, 8, 14, 28, 28, 14, 8, 6],
  [2, 4, 10, 24, 24, 10, 4, 2],
  [4, -4, -6, 0, 0, -6, -4, 4],
  [6, 10, 10, -22, -22, 10, 10, 6],
  [0, 0, 0, 0, 0, 0, 0, 0],
];

const KNIGHT_PST = [
  [-50, -40, -30, -30, -30, -30, -40, -50],
  [-40, -20, 0, 0, 0, 0, -20, -40],
  [-30, 0, 12, 16, 16, 12, 0, -30],
  [-30, 6, 16, 22, 22, 16, 6, -30],
  [-30, 0, 16, 22, 22, 16, 0, -30],
  [-30, 8, 12, 16, 16, 12, 8, -30],
  [-40, -20, 0, 6, 6, 0, -20, -40],
  [-50, -35, -30, -30, -30, -30, -35, -50],
];

const BISHOP_PST = [
  [-20, -10, -10, -10, -10, -10, -10, -20],
  [-10, 0, 0, 0, 0, 0, 0, -10],
  [-10, 0, 8, 12, 12, 8, 0, -10],
  [-10, 8, 8, 12, 12, 8, 8, -10],
  [-10, 0, 12, 12, 12, 12, 0, -10],
  [-10, 10, 10, 10, 10, 10, 10, -10],
  [-10, 8, 0, 0, 0, 0, 8, -10],
  [-20, -10, -10, -10, -10, -10, -10, -20],
];

const ROOK_PST = [
  [0, 0, 0, 4, 4, 0, 0, 0],
  [8, 14, 14, 14, 14, 14, 14, 8],
  [-5, 0, 0, 0, 0, 0, 0, -5],
  [-5, 0, 0, 0, 0, 0, 0, -5],
  [-5, 0, 0, 0, 0, 0, 0, -5],
  [-5, 0, 0, 0, 0, 0, 0, -5],
  [-5, 0, 0, 0, 0, 0, 0, -5],
  [0, 0, 4, 10, 10, 6, 0, 0],
];

const QUEEN_PST = [
  [-20, -10, -10, -5, -5, -10, -10, -20],
  [-10, 0, 0, 0, 0, 0, 0, -10],
  [-10, 0, 6, 6, 6, 6, 0, -10],
  [-5, 0, 6, 6, 6, 6, 0, -5],
  [0, 0, 6, 6, 6, 6, 0, -5],
  [-10, 6, 6, 6, 6, 6, 0, -10],
  [-10, 0, 6, 0, 0, 0, 0, -10],
  [-20, -10, -10, -5, -5, -10, -10, -20],
];

const KING_MID_PST = [
  [-30, -40, -40, -50, -50, -40, -40, -30],
  [-30, -40, -40, -50, -50, -40, -40, -30],
  [-30, -40, -40, -50, -50, -40, -40, -30],
  [-30, -40, -40, -50, -50, -40, -40, -30],
  [-20, -30, -30, -40, -40, -30, -30, -20],
  [-10, -20, -20, -20, -20, -20, -20, -10],
  [18, 18, 0, 0, 0, 0, 18, 18],
  [22, 32, 12, 0, 0, 12, 32, 22],
];

const KING_END_PST = [
  [-50, -40, -30, -20, -20, -30, -40, -50],
  [-30, -20, -10, 0, 0, -10, -20, -30],
  [-30, -10, 20, 30, 30, 20, -10, -30],
  [-30, -10, 30, 40, 40, 30, -10, -30],
  [-30, -10, 30, 40, 40, 30, -10, -30],
  [-30, -10, 20, 30, 30, 20, -10, -30],
  [-30, -30, 0, 0, 0, 0, -30, -30],
  [-50, -30, -30, -30, -30, -30, -30, -50],
];

// Compact opening book keyed by normalized FEN piece placement + turn (first 2 fields of FEN)
const OPENING_BOOK: Record<string, string[]> = {
  'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w': ['e4', 'd4', 'Nf3', 'c4'],
  'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b': ['e5', 'c5', 'c6', 'e6'],
  'rnbqkbnr/pppppppp/8/8/3P4/8/PPP1PPPP/RNBQKBNR b': ['Nf6', 'd5'],
  'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w': ['Nf3', 'Nc3', 'Bc4'],
  'rnbqkbnr/pppp1ppp/8/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R b': ['Nc6', 'Nf6'],
  'r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w': ['Bb5', 'Bc4', 'd4'],
  'rnbqkbnr/pp1ppppp/8/2p5/4P3/8/PPPP1PPP/RNBQKBNR w': ['Nf3', 'Nc3', 'c3'],
  'rnbqkbnr/pp1ppppp/8/2p5/4P3/5N2/PPPP1PPP/RNBQKB1R b': ['d6', 'Nc6', 'e6'],
  'rnbqkbnr/pp2pppp/2p5/3p4/3PP3/8/PPP2PPP/RNBQKBNR w': ['Nc3', 'Nd2', 'e5'],
  'rnbqkbnr/ppp1pppp/8/3p4/3P4/8/PPP1PPPP/RNBQKBNR w': ['c4', 'Nf3', 'Bf4'],
  'rnbqkbnr/ppp1pppp/8/3p4/2PP4/8/PP2PPPP/RNBQKBNR b': ['e6', 'c6', 'dxc4'],
  'rnbqkb1r/pppppppp/5n2/8/3P4/8/PPP1PPPP/RNBQKBNR w': ['c4', 'Nf3', 'Bg5'],
  'rnbqkb1r/pppppppp/5n2/8/2PP4/8/PP2PPPP/RNBQKBNR b': ['e6', 'g6'],
};

function getOpeningBookKey(fen: string): string {
  const parts = fen.split(' ');
  return `${parts[0]} ${parts[1]}`;
}

function getPstScore(
  piece: PieceSymbol,
  color: Color,
  row: number,
  col: number,
  isEndgame: boolean
): number {
  const r = color === 'w' ? row : 7 - row;
  switch (piece) {
    case 'p':
      return PAWN_PST[r][col];
    case 'n':
      return KNIGHT_PST[r][col];
    case 'b':
      return BISHOP_PST[r][col];
    case 'r':
      return ROOK_PST[r][col];
    case 'q':
      return QUEEN_PST[r][col];
    case 'k':
      return isEndgame ? KING_END_PST[r][col] : KING_MID_PST[r][col];
  }
}

/**
 * Evaluates the board strictly from White's perspective in centipawns (+ = White advantage).
 */
export function evaluatePositionCp(
  chess: Chess,
  bishopPairBonus = 30,
  aggression = 0
): number {
  if (chess.isCheckmate()) {
    return chess.turn() === 'w' ? -99999 : 99999;
  }
  if (chess.isDraw() || chess.isStalemate() || chess.isThreefoldRepetition() || chess.isInsufficientMaterial()) {
    return 0;
  }

  const board = chess.board();
  let whiteMaterial = 0;
  let blackMaterial = 0;
  let whiteBishops = 0;
  let blackBishops = 0;
  let whiteKingRow = 7;
  let whiteKingCol = 4;
  let blackKingRow = 0;
  let blackKingCol = 4;

  // Count non-king material first for endgame detection
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const sq = board[r][c];
      if (!sq) continue;
      if (sq.type === 'k') {
        if (sq.color === 'w') {
          whiteKingRow = r;
          whiteKingCol = c;
        } else {
          blackKingRow = r;
          blackKingCol = c;
        }
        continue;
      }
      const val = PIECE_VALUES[sq.type];
      if (sq.color === 'w') {
        whiteMaterial += val;
        if (sq.type === 'b') whiteBishops++;
      } else {
        blackMaterial += val;
        if (sq.type === 'b') blackBishops++;
      }
    }
  }

  const isEndgame = whiteMaterial <= 1300 && blackMaterial <= 1300;
  let score = whiteMaterial - blackMaterial;

  if (whiteBishops >= 2) score += bishopPairBonus;
  if (blackBishops >= 2) score -= bishopPairBonus;

  const whitePassedFiles = new Array(8).fill(0);
  const blackPassedFiles = new Array(8).fill(0);

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const sq = board[r][c];
      if (!sq) continue;
      const pst = getPstScore(sq.type, sq.color, r, c, isEndgame);
      if (sq.color === 'w') {
        score += pst;
        if (sq.type === 'p') whitePassedFiles[c]++;
        // Aggression bonus for advanced non-king pieces near enemy king
        if (aggression > 0 && sq.type !== 'k' && sq.type !== 'p') {
          const distToEnemyKing = Math.abs(r - blackKingRow) + Math.abs(c - blackKingCol);
          if (distToEnemyKing <= 4) {
            score += Math.round((5 - distToEnemyKing) * (aggression / 8));
          }
        }
      } else {
        score -= pst;
        if (sq.type === 'p') blackPassedFiles[c]++;
        if (aggression > 0 && sq.type !== 'k' && sq.type !== 'p') {
          const distToEnemyKing = Math.abs(r - whiteKingRow) + Math.abs(c - whiteKingCol);
          if (distToEnemyKing <= 4) {
            score -= Math.round((5 - distToEnemyKing) * (aggression / 8));
          }
        }
      }
    }
  }

  // Doubled pawn penalty
  for (let c = 0; c < 8; c++) {
    if (whitePassedFiles[c] > 1) score -= 14 * (whitePassedFiles[c] - 1);
    if (blackPassedFiles[c] > 1) score += 14 * (blackPassedFiles[c] - 1);
  }

  // Check bonus
  if (chess.isCheck()) {
    score += chess.turn() === 'w' ? -28 : 28;
  }

  return score;
}

function scoreMoveOrdering(move: Move, rookSacBias = 0): number {
  let score = 0;
  if (move.captured) {
    // MVV-LVA: Most Valuable Victim - Least Valuable Attacker
    score += 10 * PIECE_VALUES[move.captured] - PIECE_VALUES[move.piece] + 1000;
  }
  if (move.promotion) {
    score += PIECE_VALUES[move.promotion] + 900;
  }
  if (move.san.includes('+')) {
    score += 120;
  }
  if (rookSacBias > 0 && move.piece === 'r' && move.captured) {
    score += rookSacBias;
  }
  // Center squares bonus
  if (move.to === 'd4' || move.to === 'e4' || move.to === 'd5' || move.to === 'e5') {
    score += 25;
  }
  return score;
}

function orderMoves(moves: Move[], preferredMoveSan?: string, rookSacBias = 0): Move[] {
  return moves.sort((a, b) => {
    if (preferredMoveSan) {
      if (a.san === preferredMoveSan) return -1;
      if (b.san === preferredMoveSan) return 1;
    }
    return scoreMoveOrdering(b, rookSacBias) - scoreMoveOrdering(a, rookSacBias);
  });
}

interface SearchContext {
  startTime: number;
  maxThinkMs: number;
  aborted: boolean;
  nodes: number;
  bishopPairBonus: number;
  aggression: number;
}

function quiescence(
  chess: Chess,
  alpha: number,
  beta: number,
  maximizing: boolean,
  qDepth: number,
  ctx: SearchContext
): number {
  ctx.nodes++;
  if ((ctx.nodes & 511) === 0 && performance.now() - ctx.startTime > ctx.maxThinkMs) {
    ctx.aborted = true;
    return 0;
  }

  const standPat = evaluatePositionCp(chess, ctx.bishopPairBonus, ctx.aggression);
  if (qDepth <= 0 || chess.isGameOver()) {
    return standPat;
  }

  if (maximizing) {
    if (standPat >= beta) return beta;
    if (alpha < standPat) alpha = standPat;

    const captures = orderMoves(
      chess.moves({ verbose: true }).filter((m) => m.captured || m.promotion)
    );
    for (const move of captures) {
      chess.move(move);
      const score = quiescence(chess, alpha, beta, false, qDepth - 1, ctx);
      chess.undo();
      if (ctx.aborted) return 0;
      if (score >= beta) return beta;
      if (score > alpha) alpha = score;
    }
    return alpha;
  } else {
    if (standPat <= alpha) return alpha;
    if (beta > standPat) beta = standPat;

    const captures = orderMoves(
      chess.moves({ verbose: true }).filter((m) => m.captured || m.promotion)
    );
    for (const move of captures) {
      chess.move(move);
      const score = quiescence(chess, alpha, beta, true, qDepth - 1, ctx);
      chess.undo();
      if (ctx.aborted) return 0;
      if (score <= alpha) return alpha;
      if (score < beta) beta = score;
    }
    return beta;
  }
}

function alphaBeta(
  chess: Chess,
  depth: number,
  alpha: number,
  beta: number,
  maximizing: boolean,
  qDepth: number,
  ctx: SearchContext
): number {
  ctx.nodes++;
  if ((ctx.nodes & 511) === 0 && performance.now() - ctx.startTime > ctx.maxThinkMs) {
    ctx.aborted = true;
    return 0;
  }

  if (chess.isCheckmate()) {
    // Prefer faster mates (+depth)
    return maximizing ? -99000 - depth * 10 : 99000 + depth * 10;
  }
  if (chess.isDraw() || chess.isStalemate() || chess.isThreefoldRepetition() || chess.isInsufficientMaterial()) {
    return 0;
  }
  if (depth <= 0) {
    return qDepth > 0
      ? quiescence(chess, alpha, beta, maximizing, qDepth, ctx)
      : evaluatePositionCp(chess, ctx.bishopPairBonus, ctx.aggression);
  }

  const moves = orderMoves(chess.moves({ verbose: true }));
  if (maximizing) {
    let best = -Infinity;
    for (const move of moves) {
      chess.move(move);
      const val = alphaBeta(chess, depth - 1, alpha, beta, false, qDepth, ctx);
      chess.undo();
      if (ctx.aborted) return 0;
      if (val > best) best = val;
      if (val > alpha) alpha = val;
      if (beta <= alpha) break;
    }
    return best;
  } else {
    let best = Infinity;
    for (const move of moves) {
      chess.move(move);
      const val = alphaBeta(chess, depth - 1, alpha, beta, true, qDepth, ctx);
      chess.undo();
      if (ctx.aborted) return 0;
      if (val < best) best = val;
      if (val < beta) beta = val;
      if (beta <= alpha) break;
    }
    return best;
  }
}

export interface BotMoveResult {
  san: string;
  from: string;
  to: string;
  promotion?: string;
  evalCp: number;
  wasBlunder: boolean;
}

export function chooseBotMove(fen: string, config: BotEngineConfig): BotMoveResult | null {
  const chess = new Chess(fen);
  const legalMoves = chess.moves({ verbose: true });
  if (legalMoves.length === 0) return null;

  // Check opening book for stronger bots
  if (config.useOpeningBook) {
    const bookKey = getOpeningBookKey(fen);
    const bookOptions = OPENING_BOOK[bookKey];
    if (bookOptions && bookOptions.length > 0) {
      const validBookMoves = legalMoves.filter((m) => bookOptions.includes(m.san));
      if (validBookMoves.length > 0) {
        const picked = validBookMoves[Math.floor(Math.random() * validBookMoves.length)];
        chess.move(picked);
        const evalCp = evaluatePositionCp(chess, config.bishopPairBonus, config.aggression);
        return {
          san: picked.san,
          from: picked.from,
          to: picked.to,
          promotion: picked.promotion,
          evalCp,
          wasBlunder: false,
        };
      }
    }
  }

  const botIsWhite = chess.turn() === 'w';

  // Very low Elo (Jack 200): mostly random moves with occasional capture spot
  if (config.blunderChance >= 0.5 && Math.random() < config.blunderChance) {
    const captures = legalMoves.filter((m) => m.captured);
    const pool = captures.length > 0 && Math.random() < 0.35 ? captures : legalMoves;
    const picked = pool[Math.floor(Math.random() * pool.length)];
    chess.move(picked);
    const evalCp = evaluatePositionCp(chess, config.bishopPairBonus, config.aggression);
    return {
      san: picked.san,
      from: picked.from,
      to: picked.to,
      promotion: picked.promotion,
      evalCp,
      wasBlunder: true,
    };
  }

  const ctx: SearchContext = {
    startTime: performance.now(),
    maxThinkMs: config.maxThinkMs,
    aborted: false,
    nodes: 0,
    bishopPairBonus: config.bishopPairBonus,
    aggression: config.aggression,
  };

  let bestOrderedMoves = orderMoves([...legalMoves], undefined, config.rookSacBias);
  let scoredMoves: { move: Move; score: number }[] = [];

  // Iterative deepening from depth 1 up to config.searchDepth
  for (let d = 1; d <= config.searchDepth; d++) {
    const currentScored: { move: Move; score: number }[] = [];
    ctx.aborted = false;

    for (const move of bestOrderedMoves) {
      chess.move(move);
      const rawScore = alphaBeta(
        chess,
        d - 1,
        -Infinity,
        Infinity,
        !botIsWhite,
        config.quiescenceDepth,
        ctx
      );
      chess.undo();

      if (ctx.aborted) break;

      // Normalize score so positive is always good for the bot
      let botPerspectiveScore = botIsWhite ? rawScore : -rawScore;
      if (config.rookSacBias > 0 && move.piece === 'r' && move.captured) {
        botPerspectiveScore += config.rookSacBias;
      }
      currentScored.push({ move, score: botPerspectiveScore });
    }

    if (!ctx.aborted && currentScored.length === legalMoves.length) {
      currentScored.sort((a, b) => b.score - a.score);
      scoredMoves = currentScored;
      bestOrderedMoves = currentScored.map((s) => s.move);

      // Stop early if forced mate found
      if (scoredMoves[0].score > 90000) break;
    } else {
      break;
    }
  }

  // Fallback if depth 1 aborted (rare)
  if (scoredMoves.length === 0) {
    const picked = legalMoves[0];
    return {
      san: picked.san,
      from: picked.from,
      to: picked.to,
      promotion: picked.promotion,
      evalCp: 0,
      wasBlunder: false,
    };
  }

  // Apply Elo-calibrated noise & blunder selection
  const bestScore = scoredMoves[0].score;
  let chosen = scoredMoves[0];
  let wasBlunder = false;

  // Forced mate? Strong bots never miss mate in 1
  if (bestScore > 90000 && config.noiseCp < 150) {
    chosen = scoredMoves[0];
  } else if (config.blunderChance > 0 && Math.random() < config.blunderChance && scoredMoves.length > 1) {
    const poolLimit = Math.min(scoredMoves.length, config.topMovePool);
    const idx = Math.floor(Math.random() * poolLimit);
    chosen = scoredMoves[idx];
    if (bestScore - chosen.score > 140) {
      wasBlunder = true;
    }
  } else if (config.noiseCp > 0 && scoredMoves.length > 1) {
    const noisy = scoredMoves
      .map((entry) => ({
        ...entry,
        noisyScore: entry.score + (Math.random() * 2 - 1) * config.noiseCp,
      }))
      .sort((a, b) => b.noisyScore - a.noisyScore);
    chosen = noisy[0];
    if (bestScore - chosen.score > 160) {
      wasBlunder = true;
    }
  }

  const whiteEvalCp = botIsWhite ? chosen.score : -chosen.score;

  return {
    san: chosen.move.san,
    from: chosen.move.from,
    to: chosen.move.to,
    promotion: chosen.move.promotion,
    evalCp: whiteEvalCp,
    wasBlunder,
  };
}
