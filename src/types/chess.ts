export type BotTier = 'beginner' | 'intermediate' | 'advanced' | 'master';

export type BoardThemeId =
  | 'emerald'
  | 'walnut'
  | 'slate'
  | 'mahogany'
  | 'oak'
  | 'ebony'
  | 'ocean'
  | 'midnight'
  | 'sandstone'
  | 'forest'
  | 'burgundy'
  | 'cobalt'
  | 'marble'
  | 'olive'
  | 'plum'
  | 'copper'
  | 'teal'
  | 'charcoal'
  | 'rosewood'
  | 'amber'
  | 'latveria';

export type PieceStyleId =
  | 'classic'
  | 'tournament'
  | 'neo'
  | 'wood'
  | 'marble'
  | 'nordic'
  | 'alpha'
  | 'glass'
  | 'gold'
  | 'emerald'
  | 'ruby'
  | 'bronze'
  | 'monochrome'
  | 'blueprint'
  | 'sakura'
  | 'midnight'
  | 'sand'
  | 'amber'
  | 'violet'
  | 'sketch'
  | 'dr-doom';

export type PageThemeId =
  | 'obsidian'
  | 'cobalt'
  | 'crimson'
  | 'amber-gold'
  | 'amethyst'
  | 'glacier'
  | 'latveria-doom';

export type PlayerSideChoice = 'w' | 'b' | 'random';

export interface TimeControlOption {
  id: string;
  label: string;
  initialSeconds: number | null;
  incrementSeconds: number;
}

export interface BotQuotes {
  start: string[];
  capture: string[];
  blunder: string[];
  check: string[];
  win: string[];
  lose: string[];
  draw: string[];
}

export interface BotEngineConfig {
  searchDepth: number;
  noiseCp: number;
  blunderChance: number;
  topMovePool: number;
  quiescenceDepth: number;
  bishopPairBonus: number;
  aggression: number;
  rookSacBias: number;
  useOpeningBook: boolean;
  maxThinkMs: number;
  minDelayMs: number;
}

export interface BotProfile {
  id: string;
  name: string;
  elo: number;
  title: string;
  tier: BotTier;
  tagline: string;
  description: string;
  accentHex: string;
  isLimitedEvent?: boolean;
  eventLabel?: string;
  eventEndIso?: string;
  engine: BotEngineConfig;
  quotes: BotQuotes;
}

export interface BotRecord {
  wins: number;
  draws: number;
  losses: number;
}

export interface MatchHistoryEntry {
  id: string;
  timestamp: number;
  opponentName: string;
  opponentType: 'bot' | 'friend';
  opponentElo: number;
  playerColor: 'w' | 'b';
  result: 'win' | 'draw' | 'loss';
  reason: string;
  eloBefore: number;
  eloAfter: number;
  delta: number;
  movesStr: string;
  movesCount: number;
}

export interface PlayerProfile {
  elo: number;
  peakElo: number;
  gamesPlayed: number;
  wins: number;
  draws: number;
  losses: number;
  beatenBotIds: string[];
  botRecords: Record<string, BotRecord>;
  matchHistory: MatchHistoryEntry[];
  boardTheme: BoardThemeId;
  pieceStyle: PieceStyleId;
  pageTheme: PageThemeId;
  unlockedDoomReward?: boolean;
  soundEnabled: boolean;
  showEvalBar: boolean;
}

export interface CloudUserProfile {
  uid: string;
  username: string;
  usernameLower: string;
  elo: number;
  peakElo: number;
  gamesPlayed: number;
  wins: number;
  draws: number;
  losses: number;
  beatenBotIds: string[];
}

export interface FriendshipDoc {
  id: string;
  user1Uid: string;
  user2Uid: string;
  user1Username: string;
  user2Username: string;
  participants: string[];
  requesterUid: string;
  recipientUid: string;
  status: 'pending' | 'accepted';
  createdAtMs: number;
}

export interface FriendGameDoc {
  id: string;
  creatorUid: string;
  opponentUid: string;
  friendshipId: string;
  participants: string[];
  whiteUid: string;
  blackUid: string;
  whiteUsername: string;
  blackUsername: string;
  whiteElo: number;
  blackElo: number;
  status: 'invited' | 'active' | 'finished' | 'declined';
  fen: string;
  turn: 'w' | 'b';
  movesStr: string;
  lastMoveFrom: string;
  lastMoveTo: string;
  timeControlId: string;
  whiteTimeMs: number;
  blackTimeMs: number;
  winnerUid: string;
  result: 'ongoing' | 'white' | 'black' | 'draw';
  endReason: string;
}

export interface GameEndSummary {
  result: 'win' | 'draw' | 'loss';
  reason: string;
  eloBefore: number;
  eloAfter: number;
  delta: number;
  movesCount: number;
  opponentName: string;
  movesStr: string;
}

export type MoveClassification =
  | 'brilliant'
  | 'great'
  | 'best'
  | 'excellent'
  | 'good'
  | 'book'
  | 'forced'
  | 'inaccuracy'
  | 'mistake'
  | 'miss'
  | 'blunder';

export interface AnalyzedMove {
  ply: number;
  moveNumber: number;
  color: 'w' | 'b';
  san: string;
  from: string;
  to: string;
  fenBefore: string;
  fenAfter: string;
  classification: MoveClassification;
  evalBeforeWhiteCp: number;
  evalAfterWhiteCp: number;
  bestMoveSan: string;
  bestMoveFrom: string;
  bestMoveTo: string;
  winBeforePct: number;
  winAfterPct: number;
  winDropPct: number;
  accuracyPct: number;
  explanation: string;
  depth?: number;
  seldepth?: number;
}

export interface OpeningLessonStep {
  san: string;
  explanation: string;
}

export interface OpeningLesson {
  id: string;
  name: string;
  eco: string;
  side: 'w' | 'b';
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced';
  summary: string;
  steps: OpeningLessonStep[];
}
