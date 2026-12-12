// High-speed 0x88 Chess Search & Evaluation Engine for Chess.com-accurate move analysis
// Zero-allocation typed arrays during search, Zobrist TT, PVS, Null-Move, LMR, Check Extensions, Quiescence + SEE.

const EMPTY = 0;
const WP = 1;
const WN = 2;
const WB = 3;
const WR = 4;
const WQ = 5;
const WK = 6;
const BP = -1;
const BN = -2;
const BB = -3;
const BR = -4;
const BQ = -5;
const BK = -6;

// Move bit-packing (fits cleanly in 32-bit signed/unsigned int):
// bits 0..6   : from (0..127)
// bits 7..13  : to (0..127)
// bits 14..16 : promo piece type (0, 2=N, 3=B, 4=R, 5=Q)
// bits 17..19 : flags (0=quiet, 1=capture, 2=ep, 3=castle, 4=doublePush)
const FLAG_QUIET = 0;
const FLAG_CAPTURE = 1;
const FLAG_EP = 2;
const FLAG_CASTLE = 3;
const FLAG_DOUBLE_PUSH = 4;

const encodeMove = (from: number, to: number, promo = 0, flag = 0): number =>
  (from & 0x7f) | ((to & 0x7f) << 7) | ((promo & 0x7) << 14) | ((flag & 0x7) << 17);

const moveFrom = (m: number): number => m & 0x7f;
const moveTo = (m: number): number => (m >> 7) & 0x7f;
const movePromo = (m: number): number => (m >> 14) & 0x7;
const moveFlag = (m: number): number => (m >> 17) & 0x7;

export const PIECE_VALUE_MG = [0, 100, 320, 335, 500, 900, 20000];
export const PIECE_VALUE_EG = [0, 115, 305, 340, 525, 930, 20000];

const SEE_VALUES = [0, 100, 320, 335, 500, 900, 20000];

// PeSTO-inspired tapered PSTs (White perspective, index 0 = rank 8, index 7 = rank 1)
const PST_PAWN_MG = [
  0, 0, 0, 0, 0, 0, 0, 0,
  75, 85, 90, 95, 95, 90, 85, 75,
  18, 22, 30, 42, 42, 30, 22, 18,
  8, 12, 18, 32, 32, 18, 12, 8,
  2, 6, 14, 28, 28, 14, 6, 2,
  4, -4, -6, 2, 2, -6, -4, 4,
  6, 10, 10, -24, -24, 10, 10, 6,
  0, 0, 0, 0, 0, 0, 0, 0,
];

const PST_PAWN_EG = [
  0, 0, 0, 0, 0, 0, 0, 0,
  130, 130, 130, 130, 130, 130, 130, 130,
  65, 65, 65, 65, 65, 65, 65, 65,
  32, 32, 30, 30, 30, 30, 32, 32,
  14, 14, 12, 12, 12, 12, 14, 14,
  0, 0, 0, 0, 0, 0, 0, 0,
  -8, -8, -8, -8, -8, -8, -8, -8,
  0, 0, 0, 0, 0, 0, 0, 0,
];

const PST_KNIGHT_MG = [
  -55, -40, -30, -28, -28, -30, -40, -55,
  -40, -20, 0, 6, 6, 0, -20, -40,
  -28, 6, 14, 20, 20, 14, 6, -28,
  -26, 8, 18, 26, 26, 18, 8, -26,
  -28, 4, 18, 26, 26, 18, 4, -28,
  -30, 8, 14, 18, 18, 14, 8, -30,
  -40, -20, 0, 6, 6, 0, -20, -40,
  -55, -36, -30, -28, -28, -30, -36, -55,
];

const PST_BISHOP_MG = [
  -22, -10, -10, -10, -10, -10, -10, -22,
  -10, 4, 0, 0, 0, 0, 4, -10,
  -10, 4, 10, 14, 14, 10, 4, -10,
  -10, 10, 10, 14, 14, 10, 10, -10,
  -10, 2, 14, 14, 14, 14, 2, -10,
  -10, 12, 12, 10, 10, 12, 12, -10,
  -10, 12, 2, 0, 0, 2, 12, -10,
  -22, -10, -12, -10, -10, -12, -10, -22,
];

const PST_ROOK_MG = [
  4, 4, 6, 10, 10, 6, 4, 4,
  16, 24, 24, 24, 24, 24, 24, 16,
  -4, 0, 0, 4, 4, 0, 0, -4,
  -4, 0, 0, 4, 4, 0, 0, -4,
  -4, 0, 0, 4, 4, 0, 0, -4,
  -4, 0, 0, 4, 4, 0, 0, -4,
  -4, 0, 0, 2, 2, 0, 0, -4,
  0, 0, 4, 12, 12, 8, 0, 0,
];

const PST_QUEEN_MG = [
  -20, -10, -10, -4, -4, -10, -10, -20,
  -10, 0, 4, 4, 4, 4, 0, -10,
  -10, 2, 8, 8, 8, 8, 2, -10,
  -4, 2, 8, 8, 8, 8, 2, -4,
  0, 2, 8, 8, 8, 8, 2, -4,
  -10, 6, 8, 8, 8, 8, 0, -10,
  -10, 0, 6, 2, 2, 0, 0, -10,
  -20, -10, -10, -4, -4, -10, -10, -20,
];

const PST_KING_MG = [
  -35, -45, -45, -55, -55, -45, -45, -35,
  -35, -45, -45, -55, -55, -45, -45, -35,
  -35, -45, -45, -55, -55, -45, -45, -35,
  -35, -45, -45, -55, -55, -45, -45, -35,
  -25, -35, -35, -45, -45, -35, -35, -25,
  -12, -22, -22, -26, -26, -22, -22, -12,
  18, 20, 4, -2, -2, 4, 20, 18,
  24, 34, 14, -4, 0, 10, 34, 24,
];

const PST_KING_EG = [
  -50, -35, -25, -18, -18, -25, -35, -50,
  -30, -16, -6, 6, 6, -6, -16, -30,
  -25, -6, 18, 28, 28, 18, -6, -25,
  -25, -4, 26, 36, 36, 26, -4, -25,
  -25, -4, 26, 36, 36, 26, -4, -25,
  -25, -8, 16, 24, 24, 16, -8, -25,
  -30, -22, -4, 2, 2, -4, -22, -30,
  -50, -32, -26, -22, -22, -26, -32, -50,
];

const PHASE_WEIGHTS = [0, 0, 1, 1, 2, 4, 0];

const KNIGHT_DIRS = [-33, -31, -18, -14, 14, 18, 31, 33];
const BISHOP_DIRS = [-17, -15, 15, 17];
const ROOK_DIRS = [-16, -1, 1, 16];
const QUEEN_DIRS = [-17, -16, -15, -1, 1, 15, 16, 17];

const CASTLING_MASK = new Uint8Array(128).fill(15);
CASTLING_MASK[0x70] = 15 ^ 2; // a1
CASTLING_MASK[0x74] = 15 ^ 3; // e1
CASTLING_MASK[0x77] = 15 ^ 1; // h1
CASTLING_MASK[0x00] = 15 ^ 8; // a8
CASTLING_MASK[0x04] = 15 ^ 12; // e8
CASTLING_MASK[0x07] = 15 ^ 4; // h8

// Deterministic PRNG for Zobrist keys
const ZOBRIST_PIECE_LO = new Int32Array(13 * 128);
const ZOBRIST_PIECE_HI = new Int32Array(13 * 128);
const ZOBRIST_CASTLE_LO = new Int32Array(16);
const ZOBRIST_CASTLE_HI = new Int32Array(16);
const ZOBRIST_EP_LO = new Int32Array(8);
const ZOBRIST_EP_HI = new Int32Array(8);
let ZOBRIST_TURN_LO = 0;
let ZOBRIST_TURN_HI = 0;

(() => {
  let s = 0x9e3779b9 | 0;
  const nextRand = (): number => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return s | 0;
  };
  for (let i = 0; i < 13 * 128; i++) {
    ZOBRIST_PIECE_LO[i] = nextRand();
    ZOBRIST_PIECE_HI[i] = nextRand();
  }
  for (let i = 0; i < 16; i++) {
    ZOBRIST_CASTLE_LO[i] = nextRand();
    ZOBRIST_CASTLE_HI[i] = nextRand();
  }
  for (let i = 0; i < 8; i++) {
    ZOBRIST_EP_LO[i] = nextRand();
    ZOBRIST_EP_HI[i] = nextRand();
  }
  ZOBRIST_TURN_LO = nextRand();
  ZOBRIST_TURN_HI = nextRand();
})();

// Shared Transposition Table (262,144 slots)
const TT_SIZE = 1 << 18;
const TT_MASK = TT_SIZE - 1;
const TT_EXACT = 1;
const TT_LOWER = 2;
const TT_UPPER = 3;

const ttHashLo = new Int32Array(TT_SIZE);
const ttHashHi = new Int32Array(TT_SIZE);
const ttScore = new Int32Array(TT_SIZE);
const ttMove = new Int32Array(TT_SIZE);
const ttDepth = new Int8Array(TT_SIZE);
const ttFlag = new Uint8Array(TT_SIZE);

const MAX_PLY = 64;
const MAX_GAME_HIST = 256;

export function clearFastEngineTT(): void {
  ttFlag.fill(0);
}

export function sqNameTo0x88(sq: string): number {
  const file = sq.charCodeAt(0) - 97;
  const rank = 8 - (sq.charCodeAt(1) - 48);
  return (rank << 4) | file;
}

export function sq0x88ToName(sq: number): string {
  const file = String.fromCharCode(97 + (sq & 7));
  const rank = String.fromCharCode(48 + (8 - (sq >> 4)));
  return file + rank;
}

export function promoCharToCode(promo?: string): number {
  if (promo === 'q') return 5;
  if (promo === 'r') return 4;
  if (promo === 'b') return 3;
  if (promo === 'n') return 2;
  return 0;
}

export class FastBoard {
  board = new Int8Array(128);
  turn = 1; // 1 = White, -1 = Black
  castling = 0;
  epSquare = -1;
  halfMove = 0;
  whiteKingSq = 0x74;
  blackKingSq = 0x04;
  hashLo = 0;
  hashHi = 0;

  // Undo stacks
  undoCaptured = new Int8Array(MAX_GAME_HIST);
  undoCastle = new Uint8Array(MAX_GAME_HIST);
  undoEp = new Int16Array(MAX_GAME_HIST);
  undoHalf = new Int16Array(MAX_GAME_HIST);
  undoHashLo = new Int32Array(MAX_GAME_HIST);
  undoHashHi = new Int32Array(MAX_GAME_HIST);
  undoWKing = new Uint8Array(MAX_GAME_HIST);
  undoBKing = new Uint8Array(MAX_GAME_HIST);
  histPly = 0;

  repLo = new Int32Array(MAX_GAME_HIST);
  repHi = new Int32Array(MAX_GAME_HIST);

  // Move buffers per ply
  moveLists = Array.from({ length: MAX_PLY }, () => new Int32Array(256));
  moveScores = Array.from({ length: MAX_PLY }, () => new Int32Array(256));

  // Search heuristics
  killers = new Int32Array(MAX_PLY * 2);
  history = new Int32Array(13 * 128);

  loadFen(fen: string): void {
    this.board.fill(EMPTY);
    this.histPly = 0;
    this.killers.fill(0);
    this.history.fill(0);

    const parts = fen.trim().split(/\s+/);
    const placement = parts[0];
    let r = 0;
    let f = 0;

    for (let i = 0; i < placement.length; i++) {
      const ch = placement[i];
      if (ch === '/') {
        r++;
        f = 0;
      } else if (ch >= '1' && ch <= '8') {
        f += ch.charCodeAt(0) - 48;
      } else {
        const sq = (r << 4) | f;
        let code = 0;
        switch (ch) {
          case 'P': code = WP; break;
          case 'N': code = WN; break;
          case 'B': code = WB; break;
          case 'R': code = WR; break;
          case 'Q': code = WQ; break;
          case 'K': code = WK; this.whiteKingSq = sq; break;
          case 'p': code = BP; break;
          case 'n': code = BN; break;
          case 'b': code = BB; break;
          case 'r': code = BR; break;
          case 'q': code = BQ; break;
          case 'k': code = BK; this.blackKingSq = sq; break;
        }
        this.board[sq] = code;
        f++;
      }
    }

    this.turn = parts[1] === 'b' ? -1 : 1;

    const castleStr = parts[2] || '-';
    let c = 0;
    if (castleStr.includes('K')) c |= 1;
    if (castleStr.includes('Q')) c |= 2;
    if (castleStr.includes('k')) c |= 4;
    if (castleStr.includes('q')) c |= 8;
    this.castling = c;

    const epStr = parts[3] || '-';
    this.epSquare = epStr !== '-' && epStr.length === 2 ? sqNameTo0x88(epStr) : -1;

    this.halfMove = parts[4] ? parseInt(parts[4], 10) || 0 : 0;

    // Compute initial Zobrist hash
    let lo = 0;
    let hi = 0;
    for (let rr = 0; rr < 8; rr++) {
      for (let ff = 0; ff < 8; ff++) {
        const sq = (rr << 4) | ff;
        const p = this.board[sq];
        if (p !== 0) {
          const idx = (p + 6) * 128 + sq;
          lo ^= ZOBRIST_PIECE_LO[idx];
          hi ^= ZOBRIST_PIECE_HI[idx];
        }
      }
    }
    lo ^= ZOBRIST_CASTLE_LO[this.castling];
    hi ^= ZOBRIST_CASTLE_HI[this.castling];
    if (this.epSquare !== -1) {
      const epFile = this.epSquare & 7;
      lo ^= ZOBRIST_EP_LO[epFile];
      hi ^= ZOBRIST_EP_HI[epFile];
    }
    if (this.turn === -1) {
      lo ^= ZOBRIST_TURN_LO;
      hi ^= ZOBRIST_TURN_HI;
    }
    this.hashLo = lo;
    this.hashHi = hi;
    this.repLo[0] = lo;
    this.repHi[0] = hi;
  }

  private xorPiece(piece: number, sq: number): void {
    const idx = (piece + 6) * 128 + sq;
    this.hashLo ^= ZOBRIST_PIECE_LO[idx];
    this.hashHi ^= ZOBRIST_PIECE_HI[idx];
  }

  isSquareAttacked(sq: number, byColor: number): boolean {
    const b = this.board;
    // Pawns
    if (byColor === 1) {
      const s1 = sq + 15;
      if ((s1 & 0x88) === 0 && b[s1] === WP) return true;
      const s2 = sq + 17;
      if ((s2 & 0x88) === 0 && b[s2] === WP) return true;
    } else {
      const s1 = sq - 15;
      if ((s1 & 0x88) === 0 && b[s1] === BP) return true;
      const s2 = sq - 17;
      if ((s2 & 0x88) === 0 && b[s2] === BP) return true;
    }

    // Knights
    const targetKnight = byColor * WN;
    for (let i = 0; i < 8; i++) {
      const to = sq + KNIGHT_DIRS[i];
      if ((to & 0x88) === 0 && b[to] === targetKnight) return true;
    }

    // Kings
    const targetKing = byColor * WK;
    for (let i = 0; i < 8; i++) {
      const to = sq + QUEEN_DIRS[i];
      if ((to & 0x88) === 0 && b[to] === targetKing) return true;
    }

    // Bishops / Queens (diagonals)
    const targetBishop = byColor * WB;
    const targetQueen = byColor * WQ;
    for (let i = 0; i < 4; i++) {
      const dir = BISHOP_DIRS[i];
      let cur = sq + dir;
      while ((cur & 0x88) === 0) {
        const p = b[cur];
        if (p !== 0) {
          if (p === targetBishop || p === targetQueen) return true;
          break;
        }
        cur += dir;
      }
    }

    // Rooks / Queens (orthogonals)
    const targetRook = byColor * WR;
    for (let i = 0; i < 4; i++) {
      const dir = ROOK_DIRS[i];
      let cur = sq + dir;
      while ((cur & 0x88) === 0) {
        const p = b[cur];
        if (p !== 0) {
          if (p === targetRook || p === targetQueen) return true;
          break;
        }
        cur += dir;
      }
    }

    return false;
  }

  inCheck(color = this.turn): boolean {
    const kSq = color === 1 ? this.whiteKingSq : this.blackKingSq;
    return this.isSquareAttacked(kSq, -color);
  }

  makeMove(move: number): boolean {
    const from = moveFrom(move);
    const to = moveTo(move);
    const promo = movePromo(move);
    const flag = moveFlag(move);

    const hp = this.histPly;
    this.undoCastle[hp] = this.castling;
    this.undoEp[hp] = this.epSquare;
    this.undoHalf[hp] = this.halfMove;
    this.undoHashLo[hp] = this.hashLo;
    this.undoHashHi[hp] = this.hashHi;
    this.undoWKing[hp] = this.whiteKingSq;
    this.undoBKing[hp] = this.blackKingSq;

    const us = this.turn;
    const movedPiece = this.board[from];
    const absPiece = movedPiece > 0 ? movedPiece : -movedPiece;

    let captured = EMPTY;
    if (flag === FLAG_EP) {
      const capSq = us === 1 ? to + 16 : to - 16;
      captured = this.board[capSq];
      this.board[capSq] = EMPTY;
      this.xorPiece(captured, capSq);
    } else {
      captured = this.board[to];
      if (captured !== EMPTY) {
        this.xorPiece(captured, to);
      }
    }
    this.undoCaptured[hp] = captured;

    // Move piece
    this.xorPiece(movedPiece, from);
    this.board[from] = EMPTY;

    const placedPiece = promo > 0 ? us * promo : movedPiece;
    this.board[to] = placedPiece;
    this.xorPiece(placedPiece, to);

    if (absPiece === 6) {
      if (us === 1) this.whiteKingSq = to;
      else this.blackKingSq = to;
    }

    // Castling rook move
    if (flag === FLAG_CASTLE) {
      if (to === 0x76) {
        this.xorPiece(WR, 0x77);
        this.xorPiece(WR, 0x75);
        this.board[0x77] = EMPTY;
        this.board[0x75] = WR;
      } else if (to === 0x72) {
        this.xorPiece(WR, 0x70);
        this.xorPiece(WR, 0x73);
        this.board[0x70] = EMPTY;
        this.board[0x73] = WR;
      } else if (to === 0x06) {
        this.xorPiece(BR, 0x07);
        this.xorPiece(BR, 0x05);
        this.board[0x07] = EMPTY;
        this.board[0x05] = BR;
      } else if (to === 0x02) {
        this.xorPiece(BR, 0x00);
        this.xorPiece(BR, 0x03);
        this.board[0x00] = EMPTY;
        this.board[0x03] = BR;
      }
    }

    // Update EP Zobrist
    if (this.epSquare !== -1) {
      const epFile = this.epSquare & 7;
      this.hashLo ^= ZOBRIST_EP_LO[epFile];
      this.hashHi ^= ZOBRIST_EP_HI[epFile];
    }
    if (flag === FLAG_DOUBLE_PUSH) {
      this.epSquare = us === 1 ? to + 16 : to - 16;
      const epFile = this.epSquare & 7;
      this.hashLo ^= ZOBRIST_EP_LO[epFile];
      this.hashHi ^= ZOBRIST_EP_HI[epFile];
    } else {
      this.epSquare = -1;
    }

    // Update Castling Zobrist
    const newCastle = this.castling & CASTLING_MASK[from] & CASTLING_MASK[to];
    if (newCastle !== this.castling) {
      this.hashLo ^= ZOBRIST_CASTLE_LO[this.castling] ^ ZOBRIST_CASTLE_LO[newCastle];
      this.hashHi ^= ZOBRIST_CASTLE_HI[this.castling] ^ ZOBRIST_CASTLE_HI[newCastle];
      this.castling = newCastle;
    }

    // Halfmove clock
    if (absPiece === 1 || captured !== EMPTY) {
      this.halfMove = 0;
    } else {
      this.halfMove++;
    }

    // Flip turn
    this.turn = -us;
    this.hashLo ^= ZOBRIST_TURN_LO;
    this.hashHi ^= ZOBRIST_TURN_HI;

    this.histPly = hp + 1;
    this.repLo[this.histPly] = this.hashLo;
    this.repHi[this.histPly] = this.hashHi;

    // Verify king not left in check
    if (this.inCheck(us)) {
      this.unmakeMove(move);
      return false;
    }
    return true;
  }

  unmakeMove(move: number): void {
    const hp = --this.histPly;
    const from = moveFrom(move);
    const to = moveTo(move);
    const promo = movePromo(move);
    const flag = moveFlag(move);

    this.turn = -this.turn;
    const us = this.turn;

    this.castling = this.undoCastle[hp];
    this.epSquare = this.undoEp[hp];
    this.halfMove = this.undoHalf[hp];
    this.hashLo = this.undoHashLo[hp];
    this.hashHi = this.undoHashHi[hp];
    this.whiteKingSq = this.undoWKing[hp];
    this.blackKingSq = this.undoBKing[hp];

    const movedPiece = promo > 0 ? us * WP : this.board[to];
    this.board[from] = movedPiece;
    this.board[to] = EMPTY;

    const captured = this.undoCaptured[hp];
    if (flag === FLAG_EP) {
      const capSq = us === 1 ? to + 16 : to - 16;
      this.board[capSq] = captured;
    } else if (captured !== EMPTY) {
      this.board[to] = captured;
    }

    if (flag === FLAG_CASTLE) {
      if (to === 0x76) {
        this.board[0x77] = WR;
        this.board[0x75] = EMPTY;
      } else if (to === 0x72) {
        this.board[0x70] = WR;
        this.board[0x73] = EMPTY;
      } else if (to === 0x06) {
        this.board[0x07] = BR;
        this.board[0x05] = EMPTY;
      } else if (to === 0x02) {
        this.board[0x00] = BR;
        this.board[0x03] = EMPTY;
      }
    }
  }

  generateMoves(ply: number, capturesOnly: boolean): number {
    const list = this.moveLists[ply];
    let count = 0;
    const us = this.turn;
    const b = this.board;

    for (let r = 0; r < 8; r++) {
      const rowBase = r << 4;
      for (let f = 0; f < 8; f++) {
        const sq = rowBase | f;
        const p = b[sq];
        if (p === 0 || (p > 0 ? 1 : -1) !== us) continue;

        const absP = p > 0 ? p : -p;

        if (absP === 1) {
          // Pawn
          const fwd = us === 1 ? -16 : 16;
          const promoRank = us === 1 ? 0 : 7;
          const startRank = us === 1 ? 6 : 1;

          // Captures
          const capOffsets = us === 1 ? [-17, -15] : [15, 17];
          for (let ci = 0; ci < 2; ci++) {
            const to = sq + capOffsets[ci];
            if ((to & 0x88) !== 0) continue;
            const target = b[to];
            if (target !== 0 && (target > 0 ? 1 : -1) === -us) {
              if ((to >> 4) === promoRank) {
                list[count++] = encodeMove(sq, to, 5, FLAG_CAPTURE);
                list[count++] = encodeMove(sq, to, 4, FLAG_CAPTURE);
                list[count++] = encodeMove(sq, to, 3, FLAG_CAPTURE);
                list[count++] = encodeMove(sq, to, 2, FLAG_CAPTURE);
              } else {
                list[count++] = encodeMove(sq, to, 0, FLAG_CAPTURE);
              }
            } else if (to === this.epSquare) {
              list[count++] = encodeMove(sq, to, 0, FLAG_EP);
            }
          }

          // Pushes
          const to1 = sq + fwd;
          if ((to1 & 0x88) === 0 && b[to1] === 0) {
            if ((to1 >> 4) === promoRank) {
              list[count++] = encodeMove(sq, to1, 5, FLAG_QUIET);
              list[count++] = encodeMove(sq, to1, 4, FLAG_QUIET);
              list[count++] = encodeMove(sq, to1, 3, FLAG_QUIET);
              list[count++] = encodeMove(sq, to1, 2, FLAG_QUIET);
            } else if (!capturesOnly) {
              list[count++] = encodeMove(sq, to1, 0, FLAG_QUIET);
              if (r === startRank) {
                const to2 = to1 + fwd;
                if (b[to2] === 0) {
                  list[count++] = encodeMove(sq, to2, 0, FLAG_DOUBLE_PUSH);
                }
              }
            }
          }
        } else if (absP === 2) {
          // Knight
          for (let i = 0; i < 8; i++) {
            const to = sq + KNIGHT_DIRS[i];
            if ((to & 0x88) !== 0) continue;
            const target = b[to];
            if (target === 0) {
              if (!capturesOnly) list[count++] = encodeMove(sq, to, 0, FLAG_QUIET);
            } else if ((target > 0 ? 1 : -1) === -us) {
              list[count++] = encodeMove(sq, to, 0, FLAG_CAPTURE);
            }
          }
        } else if (absP === 3 || absP === 4 || absP === 5) {
          // Bishop / Rook / Queen
          const dirs =
            absP === 3 ? BISHOP_DIRS : absP === 4 ? ROOK_DIRS : QUEEN_DIRS;
          const dirLen = dirs.length;
          for (let di = 0; di < dirLen; di++) {
            const dir = dirs[di];
            let to = sq + dir;
            while ((to & 0x88) === 0) {
              const target = b[to];
              if (target === 0) {
                if (!capturesOnly) list[count++] = encodeMove(sq, to, 0, FLAG_QUIET);
              } else {
                if ((target > 0 ? 1 : -1) === -us) {
                  list[count++] = encodeMove(sq, to, 0, FLAG_CAPTURE);
                }
                break;
              }
              to += dir;
            }
          }
        } else if (absP === 6) {
          // King
          for (let i = 0; i < 8; i++) {
            const to = sq + QUEEN_DIRS[i];
            if ((to & 0x88) !== 0) continue;
            const target = b[to];
            if (target === 0) {
              if (!capturesOnly) list[count++] = encodeMove(sq, to, 0, FLAG_QUIET);
            } else if ((target > 0 ? 1 : -1) === -us) {
              list[count++] = encodeMove(sq, to, 0, FLAG_CAPTURE);
            }
          }

          if (!capturesOnly) {
            if (us === 1 && sq === 0x74) {
              if (
                (this.castling & 1) !== 0 &&
                b[0x75] === 0 &&
                b[0x76] === 0 &&
                b[0x77] === WR &&
                !this.isSquareAttacked(0x74, -1) &&
                !this.isSquareAttacked(0x75, -1) &&
                !this.isSquareAttacked(0x76, -1)
              ) {
                list[count++] = encodeMove(0x74, 0x76, 0, FLAG_CASTLE);
              }
              if (
                (this.castling & 2) !== 0 &&
                b[0x73] === 0 &&
                b[0x72] === 0 &&
                b[0x71] === 0 &&
                b[0x70] === WR &&
                !this.isSquareAttacked(0x74, -1) &&
                !this.isSquareAttacked(0x73, -1) &&
                !this.isSquareAttacked(0x72, -1)
              ) {
                list[count++] = encodeMove(0x74, 0x72, 0, FLAG_CASTLE);
              }
            } else if (us === -1 && sq === 0x04) {
              if (
                (this.castling & 4) !== 0 &&
                b[0x05] === 0 &&
                b[0x06] === 0 &&
                b[0x07] === BR &&
                !this.isSquareAttacked(0x04, 1) &&
                !this.isSquareAttacked(0x05, 1) &&
                !this.isSquareAttacked(0x06, 1)
              ) {
                list[count++] = encodeMove(0x04, 0x06, 0, FLAG_CASTLE);
              }
              if (
                (this.castling & 8) !== 0 &&
                b[0x03] === 0 &&
                b[0x02] === 0 &&
                b[0x01] === 0 &&
                b[0x00] === BR &&
                !this.isSquareAttacked(0x04, 1) &&
                !this.isSquareAttacked(0x03, 1) &&
                !this.isSquareAttacked(0x02, 1)
              ) {
                list[count++] = encodeMove(0x04, 0x02, 0, FLAG_CASTLE);
              }
            }
          }
        }
      }
    }

    return count;
  }

  // Static Exchange Evaluation on target square for a move (positive = winning/equal capture)
  seeCapture(move: number): number {
    const from = moveFrom(move);
    const to = moveTo(move);
    const flag = moveFlag(move);
    const b = this.board;

    const us = this.turn;
    const attackerPiece = b[from];
    const absAttacker = attackerPiece > 0 ? attackerPiece : -attackerPiece;
    const victimPiece = flag === FLAG_EP ? WP : Math.abs(b[to]);
    const promo = movePromo(move);

    const gain = new Int32Array(32);
    let d = 0;
    gain[0] = SEE_VALUES[victimPiece] + (promo > 0 ? SEE_VALUES[promo] - 100 : 0);

    // Temporarily remove initial attacker from board for x-ray discovery
    const savedFrom = b[from];
    b[from] = EMPTY;
    let currentValue = SEE_VALUES[promo > 0 ? promo : absAttacker];
    let side = -us;

    const removedSq: number[] = [];
    const removedVal: number[] = [];

    while (d < 30) {
      d++;
      gain[d] = currentValue - gain[d - 1];

      // Find least valuable attacker of `to` by `side`
      const lva = this.findLeastValuableAttacker(to, side);
      if (lva === -1) break;

      const lvaPiece = b[lva];
      const absLva = lvaPiece > 0 ? lvaPiece : -lvaPiece;
      removedSq.push(lva);
      removedVal.push(lvaPiece);
      b[lva] = EMPTY;

      currentValue = SEE_VALUES[absLva];
      side = -side;
    }

    // Restore board
    b[from] = savedFrom;
    for (let i = 0; i < removedSq.length; i++) {
      b[removedSq[i]] = removedVal[i];
    }

    while (--d > 0) {
      gain[d - 1] = -Math.max(-gain[d - 1], gain[d]);
    }
    return gain[0];
  }

  private findLeastValuableAttacker(sq: number, byColor: number): number {
    const b = this.board;

    // 1. Pawns
    if (byColor === 1) {
      const s1 = sq + 15;
      if ((s1 & 0x88) === 0 && b[s1] === WP) return s1;
      const s2 = sq + 17;
      if ((s2 & 0x88) === 0 && b[s2] === WP) return s2;
    } else {
      const s1 = sq - 15;
      if ((s1 & 0x88) === 0 && b[s1] === BP) return s1;
      const s2 = sq - 17;
      if ((s2 & 0x88) === 0 && b[s2] === BP) return s2;
    }

    // 2. Knights
    const targetKnight = byColor * WN;
    for (let i = 0; i < 8; i++) {
      const to = sq + KNIGHT_DIRS[i];
      if ((to & 0x88) === 0 && b[to] === targetKnight) return to;
    }

    // 3. Bishops
    const targetBishop = byColor * WB;
    for (let i = 0; i < 4; i++) {
      const dir = BISHOP_DIRS[i];
      let cur = sq + dir;
      while ((cur & 0x88) === 0) {
        const p = b[cur];
        if (p !== 0) {
          if (p === targetBishop) return cur;
          break;
        }
        cur += dir;
      }
    }

    // 4. Rooks
    const targetRook = byColor * WR;
    for (let i = 0; i < 4; i++) {
      const dir = ROOK_DIRS[i];
      let cur = sq + dir;
      while ((cur & 0x88) === 0) {
        const p = b[cur];
        if (p !== 0) {
          if (p === targetRook) return cur;
          break;
        }
        cur += dir;
      }
    }

    // 5. Queens (diagonal + orthogonal)
    const targetQueen = byColor * WQ;
    for (let i = 0; i < 8; i++) {
      const dir = QUEEN_DIRS[i];
      let cur = sq + dir;
      while ((cur & 0x88) === 0) {
        const p = b[cur];
        if (p !== 0) {
          if (p === targetQueen) return cur;
          break;
        }
        cur += dir;
      }
    }

    // 6. King
    const targetKing = byColor * WK;
    for (let i = 0; i < 8; i++) {
      const to = sq + QUEEN_DIRS[i];
      if ((to & 0x88) === 0 && b[to] === targetKing) return to;
    }

    return -1;
  }

  evaluate(): number {
    const b = this.board;
    let mg = 0;
    let eg = 0;
    let phase = 0;
    let wBishops = 0;
    let bBishops = 0;

    const wPawnsOnFile = [0, 0, 0, 0, 0, 0, 0, 0];
    const bPawnsOnFile = [0, 0, 0, 0, 0, 0, 0, 0];
    const wHighestPawnRank = [8, 8, 8, 8, 8, 8, 8, 8];
    const bLowestPawnRank = [-1, -1, -1, -1, -1, -1, -1, -1];

    for (let r = 0; r < 8; r++) {
      const rowBase = r << 4;
      for (let f = 0; f < 8; f++) {
        const sq = rowBase | f;
        const p = b[sq];
        if (p === 0) continue;

        const isW = p > 0;
        const absP = isW ? p : -p;
        const pstIdx = isW ? (r << 3) | f : ((7 - r) << 3) | f;

        phase += PHASE_WEIGHTS[absP];

        let pMg = PIECE_VALUE_MG[absP];
        let pEg = PIECE_VALUE_EG[absP];

        switch (absP) {
          case 1: // Pawn
            pMg += PST_PAWN_MG[pstIdx];
            pEg += PST_PAWN_EG[pstIdx];
            if (isW) {
              wPawnsOnFile[f]++;
              if (r < wHighestPawnRank[f]) wHighestPawnRank[f] = r;
            } else {
              bPawnsOnFile[f]++;
              if (r > bLowestPawnRank[f]) bLowestPawnRank[f] = r;
            }
            break;
          case 2: // Knight
            pMg += PST_KNIGHT_MG[pstIdx];
            pEg += PST_KNIGHT_MG[pstIdx] - 8;
            break;
          case 3: // Bishop
            pMg += PST_BISHOP_MG[pstIdx];
            pEg += PST_BISHOP_MG[pstIdx] + 8;
            if (isW) wBishops++;
            else bBishops++;
            break;
          case 4: // Rook
            pMg += PST_ROOK_MG[pstIdx];
            pEg += PST_ROOK_MG[pstIdx] + 6;
            break;
          case 5: // Queen
            pMg += PST_QUEEN_MG[pstIdx];
            pEg += PST_QUEEN_MG[pstIdx];
            break;
          case 6: // King
            pMg += PST_KING_MG[pstIdx];
            pEg += PST_KING_EG[pstIdx];
            break;
        }

        if (isW) {
          mg += pMg;
          eg += pEg;
        } else {
          mg -= pMg;
          eg -= pEg;
        }
      }
    }

    // Bishop pair
    if (wBishops >= 2) {
      mg += 32;
      eg += 48;
    }
    if (bBishops >= 2) {
      mg -= 32;
      eg -= 48;
    }

    // Pawn structure: doubled, isolated, passed + rook open files
    for (let f = 0; f < 8; f++) {
      if (wPawnsOnFile[f] > 1) {
        mg -= 12 * (wPawnsOnFile[f] - 1);
        eg -= 18 * (wPawnsOnFile[f] - 1);
      }
      if (bPawnsOnFile[f] > 1) {
        mg += 12 * (bPawnsOnFile[f] - 1);
        eg += 18 * (bPawnsOnFile[f] - 1);
      }

      const leftW = f > 0 ? wPawnsOnFile[f - 1] : 0;
      const rightW = f < 7 ? wPawnsOnFile[f + 1] : 0;
      if (wPawnsOnFile[f] > 0 && leftW === 0 && rightW === 0) {
        mg -= 14;
        eg -= 16;
      }

      const leftB = f > 0 ? bPawnsOnFile[f - 1] : 0;
      const rightB = f < 7 ? bPawnsOnFile[f + 1] : 0;
      if (bPawnsOnFile[f] > 0 && leftB === 0 && rightB === 0) {
        mg += 14;
        eg += 16;
      }

      // Passed pawn detection
      if (wPawnsOnFile[f] > 0) {
        const rW = wHighestPawnRank[f];
        const blockedCenter = bLowestPawnRank[f] > -1 && bLowestPawnRank[f] < rW;
        const blockedLeft = f > 0 && bLowestPawnRank[f - 1] > -1 && bLowestPawnRank[f - 1] < rW;
        const blockedRight = f < 7 && bLowestPawnRank[f + 1] > -1 && bLowestPawnRank[f + 1] < rW;
        if (!blockedCenter && !blockedLeft && !blockedRight) {
          const advance = 7 - rW; // 1..6
          const bonus = advance * advance * 4;
          mg += bonus;
          eg += bonus * 2;
        }
      }
      if (bPawnsOnFile[f] > 0) {
        const rB = bLowestPawnRank[f];
        const blockedCenter = wHighestPawnRank[f] < 8 && wHighestPawnRank[f] > rB;
        const blockedLeft = f > 0 && wHighestPawnRank[f - 1] < 8 && wHighestPawnRank[f - 1] > rB;
        const blockedRight = f < 7 && wHighestPawnRank[f + 1] < 8 && wHighestPawnRank[f + 1] > rB;
        if (!blockedCenter && !blockedLeft && !blockedRight) {
          const advance = rB; // 1..6
          const bonus = advance * advance * 4;
          mg -= bonus;
          eg -= bonus * 2;
        }
      }
    }

    // Rook open / semi-open files + basic king pawn shield
    for (let r = 0; r < 8; r++) {
      const rowBase = r << 4;
      for (let f = 0; f < 8; f++) {
        const p = b[rowBase | f];
        if (p === WR) {
          if (wPawnsOnFile[f] === 0) {
            mg += bPawnsOnFile[f] === 0 ? 24 : 12;
            eg += bPawnsOnFile[f] === 0 ? 18 : 8;
          }
        } else if (p === BR) {
          if (bPawnsOnFile[f] === 0) {
            mg -= wPawnsOnFile[f] === 0 ? 24 : 12;
            eg -= wPawnsOnFile[f] === 0 ? 18 : 8;
          }
        }
      }
    }

    // King safety & exposed king evaluation (middlegame)
    const wkFile = this.whiteKingSq & 7;
    const wkRank = this.whiteKingSq >> 4;
    const bkFile = this.blackKingSq & 7;
    const bkRank = this.blackKingSq >> 4;

    if (phase >= 6) {
      // Penalty for king exposed in ranks 2..5 (e.g., Ke6 / Kh7 / Kg6)
      if (wkRank >= 2 && wkRank <= 5) {
        mg -= 75;
      } else if (wkRank >= 6) {
        for (let df = -1; df <= 1; df++) {
          const nf = wkFile + df;
          if (nf >= 0 && nf <= 7) {
            if (b[((wkRank - 1) << 4) | nf] === WP) mg += 16;
            else if (wkRank - 2 >= 0 && b[((wkRank - 2) << 4) | nf] === WP) mg += 7;
            else if (wPawnsOnFile[nf] === 0) mg -= 18;
          }
        }
      }

      if (bkRank >= 2 && bkRank <= 5) {
        mg += 75;
      } else if (bkRank <= 1) {
        for (let df = -1; df <= 1; df++) {
          const nf = bkFile + df;
          if (nf >= 0 && nf <= 7) {
            if (b[((bkRank + 1) << 4) | nf] === BP) mg -= 16;
            else if (bkRank + 2 <= 7 && b[((bkRank + 2) << 4) | nf] === BP) mg -= 7;
            else if (bPawnsOnFile[nf] === 0) mg += 18;
          }
        }
      }

      // Enemy attackers near king zone (Queen/Rook/Bishop/Knight pressure)
      let blackAttackersWeight = 0;
      let whiteAttackersWeight = 0;
      for (let r = 0; r < 8; r++) {
        const rb = r << 4;
        for (let f = 0; f < 8; f++) {
          const p = b[rb | f];
          if (p === 0) continue;
          const absP = p > 0 ? p : -p;
          if (absP < 2 || absP > 5) continue;
          const w = absP === 5 ? 36 : absP === 4 ? 20 : 14;
          if (p > 0) {
            const dist = Math.max(Math.abs(r - bkRank), Math.abs(f - bkFile));
            if (dist <= 3) whiteAttackersWeight += w * (4 - dist);
          } else {
            const dist = Math.max(Math.abs(r - wkRank), Math.abs(f - wkFile));
            if (dist <= 3) blackAttackersWeight += w * (4 - dist);
          }
        }
      }
      mg += (whiteAttackersWeight >> 2) - (blackAttackersWeight >> 2);
    }

    const clampedPhase = Math.min(24, phase);
    const whitePerspective = Math.round(
      (mg * clampedPhase + eg * (24 - clampedPhase)) / 24
    );

    // Return score from side-to-move perspective (negamax) + small tempo
    return (this.turn === 1 ? whitePerspective : -whitePerspective) + 10;
  }

  private isRepetition(searchPly: number): boolean {
    if (this.halfMove < 4 || searchPly === 0) return false;
    const end = this.histPly;
    const start = Math.max(0, end - this.halfMove);
    for (let i = end - 2; i >= start; i -= 2) {
      if (this.repLo[i] === this.hashLo && this.repHi[i] === this.hashHi) {
        return true;
      }
    }
    return false;
  }

  private scoreMoves(ply: number, count: number, ttBestMove: number, capturesOnly: boolean): void {
    const list = this.moveLists[ply];
    const scores = this.moveScores[ply];
    const b = this.board;
    const k1 = this.killers[ply * 2];
    const k2 = this.killers[ply * 2 + 1];

    for (let i = 0; i < count; i++) {
      const m = list[i];
      if (m === ttBestMove) {
        scores[i] = 2000000;
        continue;
      }
      const flag = moveFlag(m);
      const promo = movePromo(m);
      if (flag === FLAG_CAPTURE || flag === FLAG_EP) {
        const victim = flag === FLAG_EP ? 1 : Math.abs(b[moveTo(m)]);
        const attacker = Math.abs(b[moveFrom(m)]);
        const mvvLva = victim * 100 - attacker;
        if (!capturesOnly) {
          const see = this.seeCapture(m);
          scores[i] = see >= 0 ? 1000000 + see + mvvLva : 50000 + see;
        } else {
          scores[i] = 1000000 + mvvLva;
        }
      } else if (promo > 0) {
        scores[i] = 900000 + SEE_VALUES[promo];
      } else if (m === k1) {
        scores[i] = 400000;
      } else if (m === k2) {
        scores[i] = 350000;
      } else {
        const piece = b[moveFrom(m)];
        scores[i] = this.history[(piece + 6) * 128 + moveTo(m)];
      }
    }
  }

  private pickBestMove(ply: number, startIdx: number, count: number): number {
    const list = this.moveLists[ply];
    const scores = this.moveScores[ply];
    let bestIdx = startIdx;
    let bestScore = scores[startIdx];
    for (let i = startIdx + 1; i < count; i++) {
      if (scores[i] > bestScore) {
        bestScore = scores[i];
        bestIdx = i;
      }
    }
    if (bestIdx !== startIdx) {
      const tm = list[startIdx];
      list[startIdx] = list[bestIdx];
      list[bestIdx] = tm;
      const ts = scores[startIdx];
      scores[startIdx] = scores[bestIdx];
      scores[bestIdx] = ts;
    }
    return list[startIdx];
  }

  private isInsufficientMaterial(): boolean {
    let minorCount = 0;
    for (let r = 0; r < 8; r++) {
      const rowBase = r << 4;
      for (let f = 0; f < 8; f++) {
        const p = Math.abs(this.board[rowBase | f]);
        if (p === 1 || p === 4 || p === 5) return false;
        if (p === 2 || p === 3) {
          minorCount++;
          if (minorCount > 1) return false;
        }
      }
    }
    return true;
  }

  quiescence(
    alpha: number,
    beta: number,
    ply: number,
    qPly: number,
    ctx: { nodes: number; startTime: number; maxMs: number; aborted: boolean }
  ): number {
    ctx.nodes++;
    if ((ctx.nodes & 1023) === 0 && performance.now() - ctx.startTime > ctx.maxMs) {
      ctx.aborted = true;
      return 0;
    }

    if (ply >= MAX_PLY - 2) {
      return this.evaluate();
    }

    const inCheckNow = this.inCheck();
    let bestScore = -100000;

    if (!inCheckNow) {
      const standPat = this.evaluate();
      if (standPat >= beta) return beta;
      if (standPat > alpha) alpha = standPat;
      bestScore = standPat;
    }

    // Generate all moves if in check (evasions), else captures & promotions
    const count = this.generateMoves(ply, !inCheckNow);
    this.scoreMoves(ply, count, 0, !inCheckNow);

    let legalCount = 0;
    for (let i = 0; i < count; i++) {
      const m = this.pickBestMove(ply, i, count);
      const flag = moveFlag(m);
      const promo = movePromo(m);

      // Prune clearly losing captures in quiescence unless in check or promotion
      if (!inCheckNow && qPly > 0 && promo === 0 && (flag === FLAG_CAPTURE || flag === FLAG_EP)) {
        if (this.seeCapture(m) < -60) continue;
      }

      if (!this.makeMove(m)) continue;
      legalCount++;

      const score = -this.quiescence(-beta, -alpha, ply + 1, qPly + 1, ctx);
      this.unmakeMove(m);
      if (ctx.aborted) return 0;

      if (score > bestScore) bestScore = score;
      if (score >= beta) return beta;
      if (score > alpha) alpha = score;
    }

    if (inCheckNow && legalCount === 0) {
      return -99000 + ply;
    }

    return alpha;
  }

  negamax(
    depth: number,
    alpha: number,
    beta: number,
    ply: number,
    allowNull: boolean,
    ctx: { nodes: number; startTime: number; maxMs: number; aborted: boolean }
  ): number {
    ctx.nodes++;
    if ((ctx.nodes & 1023) === 0 && performance.now() - ctx.startTime > ctx.maxMs) {
      ctx.aborted = true;
      return 0;
    }

    if (this.halfMove >= 100 || this.isRepetition(ply) || this.isInsufficientMaterial()) {
      return 0;
    }

    const inCheckNow = this.inCheck();

    // Check extension (keeps tactical lines & sacrifices accurate)
    if (inCheckNow && ply < 20) {
      depth++;
    }

    if (depth <= 0 || ply >= MAX_PLY - 4) {
      return this.quiescence(alpha, beta, ply, 0, ctx);
    }

    // TT Lookup
    const ttIdx = (this.hashLo >>> 0) & TT_MASK;
    let ttBest = 0;
    if (
      ttFlag[ttIdx] !== 0 &&
      ttHashLo[ttIdx] === this.hashLo &&
      ttHashHi[ttIdx] === this.hashHi
    ) {
      ttBest = ttMove[ttIdx];
      if (ttDepth[ttIdx] >= depth) {
        let cached = ttScore[ttIdx];
        if (cached > 90000) cached -= ply;
        else if (cached < -90000) cached += ply;

        const flag = ttFlag[ttIdx];
        if (flag === TT_EXACT) return cached;
        if (flag === TT_LOWER && cached >= beta) return cached;
        if (flag === TT_UPPER && cached <= alpha) return cached;
      }
    }

    // Null-move pruning (only when not in check, depth >= 3, and static eval >= beta)
    if (allowNull && !inCheckNow && depth >= 3 && beta < 90000 && this.evaluate() >= beta) {
      let hasNonPawn = false;
      const us = this.turn;
      for (let r = 0; r < 8 && !hasNonPawn; r++) {
        const rb = r << 4;
        for (let f = 0; f < 8; f++) {
          const p = this.board[rb | f];
          if (p !== 0 && (p > 0 ? 1 : -1) === us) {
            const absP = p > 0 ? p : -p;
            if (absP >= 2 && absP <= 5) {
              hasNonPawn = true;
              break;
            }
          }
        }
      }
      if (hasNonPawn) {
        const savedEp = this.epSquare;
        const savedLo = this.hashLo;
        const savedHi = this.hashHi;
        if (this.epSquare !== -1) {
          const epFile = this.epSquare & 7;
          this.hashLo ^= ZOBRIST_EP_LO[epFile];
          this.hashHi ^= ZOBRIST_EP_HI[epFile];
          this.epSquare = -1;
        }
        this.turn = -this.turn;
        this.hashLo ^= ZOBRIST_TURN_LO;
        this.hashHi ^= ZOBRIST_TURN_HI;

        const R = depth >= 6 ? 3 : 2;
        const nullScore = -this.negamax(depth - 1 - R, -beta, -beta + 1, ply + 1, false, ctx);

        this.turn = -this.turn;
        this.epSquare = savedEp;
        this.hashLo = savedLo;
        this.hashHi = savedHi;

        if (ctx.aborted) return 0;
        if (nullScore >= beta) return beta;
      }
    }

    const count = this.generateMoves(ply, false);
    this.scoreMoves(ply, count, ttBest, false);

    const origAlpha = alpha;
    let bestScore = -100000;
    let bestMove = 0;
    let legalCount = 0;

    for (let i = 0; i < count; i++) {
      const m = this.pickBestMove(ply, i, count);
      const isQuiet = moveFlag(m) === FLAG_QUIET && movePromo(m) === 0;
      const movedPiece = this.board[moveFrom(m)];

      if (!this.makeMove(m)) continue;
      legalCount++;

      let score: number;
      if (legalCount === 1) {
        score = -this.negamax(depth - 1, -beta, -alpha, ply + 1, true, ctx);
      } else {
        // Conservative LMR on late quiet non-checking moves
        let reduction = 0;
        if (
          depth >= 4 &&
          legalCount >= 6 &&
          isQuiet &&
          !inCheckNow &&
          !this.inCheck() &&
          m !== this.killers[ply * 2] &&
          m !== this.killers[ply * 2 + 1]
        ) {
          reduction = legalCount >= 12 && depth >= 6 ? 2 : 1;
        }

        score = -this.negamax(depth - 1 - reduction, -alpha - 1, -alpha, ply + 1, true, ctx);

        if (!ctx.aborted && reduction > 0 && score > alpha) {
          score = -this.negamax(depth - 1, -alpha - 1, -alpha, ply + 1, true, ctx);
        }
        if (!ctx.aborted && score > alpha && score < beta) {
          score = -this.negamax(depth - 1, -beta, -alpha, ply + 1, true, ctx);
        }
      }

      this.unmakeMove(m);
      if (ctx.aborted) return 0;

      if (score > bestScore) {
        bestScore = score;
        bestMove = m;
        if (score > alpha) {
          alpha = score;
          if (alpha >= beta) {
            if (isQuiet) {
              if (this.killers[ply * 2] !== m) {
                this.killers[ply * 2 + 1] = this.killers[ply * 2];
                this.killers[ply * 2] = m;
              }
              const hIdx = (movedPiece + 6) * 128 + moveTo(m);
              this.history[hIdx] = Math.min(250000, this.history[hIdx] + depth * depth);
            }
            break;
          }
        }
      }
    }

    if (legalCount === 0) {
      return inCheckNow ? -99000 + ply : 0;
    }

    // Store in TT
    let storeScore = bestScore;
    if (storeScore > 90000) storeScore += ply;
    else if (storeScore < -90000) storeScore -= ply;

    ttHashLo[ttIdx] = this.hashLo;
    ttHashHi[ttIdx] = this.hashHi;
    ttScore[ttIdx] = storeScore;
    ttMove[ttIdx] = bestMove;
    ttDepth[ttIdx] = depth;
    ttFlag[ttIdx] =
      bestScore <= origAlpha ? TT_UPPER : bestScore >= beta ? TT_LOWER : TT_EXACT;

    return bestScore;
  }
}

export interface FastAnalyzeOutput {
  bestFrom: string;
  bestTo: string;
  bestPromo?: string;
  bestMoverCp: number;
  bestWhiteCp: number;
  playedMoverCp: number;
  playedWhiteCp: number;
  secondBestMoverCp: number | null;
  legalMoveCount: number;
  searchDepthReached: number;
}

const PROMO_CHARS = ['', '', 'n', 'b', 'r', 'q'];

export function evaluateMoveDeep(params: {
  fenBefore: string;
  playedFrom: string;
  playedTo: string;
  playedPromo?: string;
  maxTimeMs: number;
}): FastAnalyzeOutput {
  const { fenBefore, playedFrom, playedTo, playedPromo, maxTimeMs } = params;
  const fb = new FastBoard();
  fb.loadFen(fenBefore);
  const isWhite = fb.turn === 1;

  // Collect legal root moves
  const rawCount = fb.generateMoves(0, false);
  const rootMoves: number[] = [];
  for (let i = 0; i < rawCount; i++) {
    const m = fb.moveLists[0][i];
    if (fb.makeMove(m)) {
      rootMoves.push(m);
      fb.unmakeMove(m);
    }
  }

  if (rootMoves.length === 0) {
    return {
      bestFrom: playedFrom,
      bestTo: playedTo,
      bestPromo: playedPromo,
      bestMoverCp: 0,
      bestWhiteCp: 0,
      playedMoverCp: 0,
      playedWhiteCp: 0,
      secondBestMoverCp: null,
      legalMoveCount: 0,
      searchDepthReached: 0,
    };
  }

  const pFrom0x88 = sqNameTo0x88(playedFrom);
  const pTo0x88 = sqNameTo0x88(playedTo);
  const pPromoCode = promoCharToCode(playedPromo);

  const playedMoveInt =
    rootMoves.find(
      (m) =>
        moveFrom(m) === pFrom0x88 &&
        moveTo(m) === pTo0x88 &&
        movePromo(m) === pPromoCode
    ) ?? rootMoves[0];

  if (rootMoves.length === 1) {
    fb.makeMove(playedMoveInt);
    const ctx1 = {
      nodes: 0,
      startTime: performance.now(),
      maxMs: Math.min(200, maxTimeMs),
      aborted: false,
    };
    const s = -fb.negamax(4, -100000, 100000, 1, true, ctx1);
    fb.unmakeMove(playedMoveInt);
    const whiteCp = isWhite ? s : -s;
    return {
      bestFrom: playedFrom,
      bestTo: playedTo,
      bestPromo: playedPromo,
      bestMoverCp: s,
      bestWhiteCp: whiteCp,
      playedMoverCp: s,
      playedWhiteCp: whiteCp,
      secondBestMoverCp: null,
      legalMoveCount: 1,
      searchDepthReached: 5,
    };
  }

  const startTime = performance.now();
  // Reserve ~65% of time budget for finding the best move, ~35% for exact played-move & 2nd-best verification
  const bestBudgetMs = Math.max(180, Math.round(maxTimeMs * 0.65));
  const ctxBest = { nodes: 0, startTime, maxMs: bestBudgetMs, aborted: false };

  let bestMove = rootMoves[0];
  let bestScore = 0;
  let reachedDepth = 0;

  // Initial root ordering using SEE / MVV-LVA
  let orderedRoot = [...rootMoves].sort((a, b) => {
    const fa = moveFlag(a);
    const fbFlag = moveFlag(b);
    const sa =
      fa === FLAG_CAPTURE || fa === FLAG_EP
        ? 10000 + fb.seeCapture(a)
        : movePromo(a) * 1000;
    const sb =
      fbFlag === FLAG_CAPTURE || fbFlag === FLAG_EP
        ? 10000 + fb.seeCapture(b)
        : movePromo(b) * 1000;
    return sb - sa;
  });

  // 1. Iterative Deepening (depth 1 .. 10) for true Best Move
  for (let depth = 1; depth <= 10; depth++) {
    let alpha = depth >= 4 ? bestScore - 55 : -100000;
    let beta = depth >= 4 ? bestScore + 55 : 100000;
    let iterBestMove = orderedRoot[0];
    let iterBestScore = -100000;

    // Put previous bestMove first
    const idxPrev = orderedRoot.indexOf(bestMove);
    if (idxPrev > 0) {
      orderedRoot.splice(idxPrev, 1);
      orderedRoot.unshift(bestMove);
    }

    const searchPass = (a0: number, b0: number): { m: number; s: number; ok: boolean } => {
      let a = a0;
      let b = b0;
      let localBestMove = orderedRoot[0];
      let localBestScore = -100000;

      for (let i = 0; i < orderedRoot.length; i++) {
        const m = orderedRoot[i];
        fb.makeMove(m);
        let s: number;
        if (i === 0) {
          s = -fb.negamax(depth - 1, -b, -a, 1, true, ctxBest);
        } else {
          s = -fb.negamax(depth - 1, -a - 1, -a, 1, true, ctxBest);
          if (!ctxBest.aborted && s > a && s < b) {
            s = -fb.negamax(depth - 1, -b, -a, 1, true, ctxBest);
          }
        }
        fb.unmakeMove(m);
        if (ctxBest.aborted) return { m: localBestMove, s: localBestScore, ok: false };

        if (s > localBestScore) {
          localBestScore = s;
          localBestMove = m;
          if (s > a) a = s;
          if (a >= b) break;
        }
      }
      return { m: localBestMove, s: localBestScore, ok: true };
    };

    let res = searchPass(alpha, beta);
    if (res.ok && (res.s <= alpha || res.s >= beta) && depth >= 4) {
      res = searchPass(-100000, 100000);
    }

    if (!res.ok) break;
    iterBestMove = res.m;
    iterBestScore = res.s;
    bestMove = iterBestMove;
    bestScore = iterBestScore;
    reachedDepth = depth;

    if (bestScore > 90000 && depth >= 3) break;
    if (performance.now() - startTime >= bestBudgetMs * 0.88) break;
  }

  // 2. Exact score of playedMove (if different from bestMove) using warm TT!
  let playedScore = bestScore;
  const verifyDepth = Math.max(2, reachedDepth);

  if (playedMoveInt !== bestMove) {
    const remainingMs = Math.max(120, maxTimeMs - (performance.now() - startTime));
    const ctxPlayed = {
      nodes: 0,
      startTime: performance.now(),
      maxMs: Math.round(remainingMs * 0.65),
      aborted: false,
    };

    fb.makeMove(playedMoveInt);
    // Iterative deepening up to verifyDepth so timeout always leaves a solid score
    let lastCompletedScore = -fb.evaluate();
    for (let d = 1; d <= verifyDepth; d++) {
      const s = -fb.negamax(d - 1, -100000, 100000, 1, true, ctxPlayed);
      if (ctxPlayed.aborted) break;
      lastCompletedScore = s;
      if (Math.abs(s) > 90000 && d >= 3) break;
    }
    fb.unmakeMove(playedMoveInt);
    playedScore = lastCompletedScore;
  }

  // 3. Find second-best move score accurately (for Chess.com "Great !" single-good-move detection)
  let secondBestScore: number | null = null;
  const otherMoves = orderedRoot.filter((m) => m !== bestMove);
  if (otherMoves.length > 0) {
    const remMs = Math.max(70, maxTimeMs - (performance.now() - startTime));
    const ctxSecond = {
      nodes: 0,
      startTime: performance.now(),
      maxMs: remMs,
      aborted: false,
    };
    const checkDepth = Math.max(2, Math.min(verifyDepth, 5));
    let bestAlt = -100000;
    let a = -100000;

    for (let i = 0; i < otherMoves.length; i++) {
      const m = otherMoves[i];
      fb.makeMove(m);
      let s = -fb.negamax(checkDepth - 1, -a - 1, -a, 1, true, ctxSecond);
      if (!ctxSecond.aborted && s > a) {
        s = -fb.negamax(checkDepth - 1, -100000, -a, 1, true, ctxSecond);
      }
      fb.unmakeMove(m);
      if (ctxSecond.aborted) break;
      if (s > bestAlt) {
        bestAlt = s;
        if (s > a) a = s;
      }
    }
    if (bestAlt > -100000) {
      secondBestScore = bestAlt;
    }
  }

  const bPromo = movePromo(bestMove);
  return {
    bestFrom: sq0x88ToName(moveFrom(bestMove)),
    bestTo: sq0x88ToName(moveTo(bestMove)),
    bestPromo: bPromo > 0 ? PROMO_CHARS[bPromo] : undefined,
    bestMoverCp: bestScore,
    bestWhiteCp: isWhite ? bestScore : -bestScore,
    playedMoverCp: playedScore,
    playedWhiteCp: isWhite ? playedScore : -playedScore,
    secondBestMoverCp: secondBestScore,
    legalMoveCount: rootMoves.length,
    searchDepthReached: reachedDepth,
  };
}
