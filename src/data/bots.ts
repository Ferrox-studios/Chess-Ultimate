import {
  BotProfile,
  MatchHistoryEntry,
  PlayerProfile,
  TimeControlOption,
} from '../types/chess';
import {
  BOARD_THEMES,
  isValidBoardThemeId,
  isValidPageThemeId,
  isValidPieceStyleId,
  loadSavedAppearancePrefs,
} from './themes';

export { BOARD_THEMES };

// Doctor Doom movie special runs for 21 days from 2026-12-11
export const DOCTOR_DOOM_END_ISO = '2027-01-01T19:52:09Z';

export const BOTS: BotProfile[] = [
  {
    id: 'jack',
    name: 'Jack',
    elo: 200,
    title: 'Coffeehouse Beginner',
    tier: 'beginner',
    tagline: 'Plays on impulse and frequently leaves pieces undefended.',
    description:
      'Jack learned the rules just a few weeks ago. He loves pushing random pawns and sometimes misses free queens.',
    accentHex: '#84CC16',
    engine: {
      searchDepth: 1,
      noiseCp: 480,
      blunderChance: 0.62,
      topMovePool: 8,
      quiescenceDepth: 0,
      bishopPairBonus: 0,
      aggression: 0,
      rookSacBias: 0,
      useOpeningBook: false,
      maxThinkMs: 200,
      minDelayMs: 420,
    },
    quotes: {
      start: [
        'Hey! I just learned how the knight moves, let us play!',
        'Coffee is ready, make your best opening move!',
      ],
      capture: [
        'Oh nice, that piece was just sitting there!',
        'Sweet, I grabbed a free piece!',
      ],
      blunder: [
        'Wait... I probably should not have moved that there, right?',
        'Oops, I completely forgot about that bishop!',
      ],
      check: ['Check! Look at that move!', 'Watch your king!'],
      win: ['Wait, I won?! I have to tell everyone at the cafe!'],
      lose: ['Great game! Next time I will watch out for those forks.'],
      draw: ['A draw! That feels like a huge win to me!'],
    },
  },
  {
    id: 'lisa',
    name: 'Lisa',
    elo: 350,
    title: 'Eager Novice',
    tier: 'beginner',
    tagline: 'Spots one-move captures, but ignores threats two moves ahead.',
    description:
      'Lisa knows piece values and loves early queen attacks, though often without support from her other pieces.',
    accentHex: '#38BDF8',
    engine: {
      searchDepth: 1,
      noiseCp: 290,
      blunderChance: 0.38,
      topMovePool: 5,
      quiescenceDepth: 0,
      bishopPairBonus: 5,
      aggression: 10,
      rookSacBias: 0,
      useOpeningBook: false,
      maxThinkMs: 220,
      minDelayMs: 440,
    },
    quotes: {
      start: [
        'Good luck! Today I am trying an early queen attack.',
        'Curious to see how you handle the opening!',
      ],
      capture: ['Adding that piece to my collection.', 'Thanks for the extra material!'],
      blunder: ['Oh no, that square was defended...', 'Ah, I missed the recapture.'],
      check: ['Check! Where does your king go now?', 'Careful, I am attacking!'],
      win: ['Yes! That attack worked out just like I hoped!'],
      lose: ['Nice game, you played much more solidly than I did.'],
      draw: ['Fair draw, thanks for the game!'],
    },
  },
  {
    id: 'david',
    name: 'David',
    elo: 500,
    title: 'Casual Player',
    tier: 'beginner',
    tagline: 'Develops minor pieces and castles, but falls for basic tactics.',
    description:
      'David plays evening games with friends. He follows opening basics, though pins and discovered checks still catch him off guard.',
    accentHex: '#60A5FA',
    engine: {
      searchDepth: 1,
      noiseCp: 175,
      blunderChance: 0.22,
      topMovePool: 4,
      quiescenceDepth: 1,
      bishopPairBonus: 10,
      aggression: 12,
      rookSacBias: 0,
      useOpeningBook: false,
      maxThinkMs: 250,
      minDelayMs: 450,
    },
    quotes: {
      start: [
        'Knights out, castle early, and see what develops.',
        'Let us enjoy a clean evening match!',
      ],
      capture: ['A clean trade in my favor.', 'I know how to punish that slip.'],
      blunder: ['Ouch, that pin is going to cost me the game.', 'Miscalculated that exchange.'],
      check: ['Check, trying to gain a tempo.', 'Your king is under fire!'],
      win: ['Solid win, thanks for the match!'],
      lose: ['Well played. That tactic completely dismantled my position.'],
      draw: ['Dead even in the center. Good game!'],
    },
  },
  {
    id: 'sarah',
    name: 'Sarah',
    elo: 750,
    title: 'Club Prospect',
    tier: 'intermediate',
    tagline: 'Active knight play; actively hunts for double attacks and checks.',
    description:
      'Sarah trains at her local chess club. She spots undefended pieces quickly and punishes passive openings.',
    accentHex: '#A78BFA',
    engine: {
      searchDepth: 2,
      noiseCp: 105,
      blunderChance: 0.12,
      topMovePool: 3,
      quiescenceDepth: 1,
      bishopPairBonus: 15,
      aggression: 16,
      rookSacBias: 0,
      useOpeningBook: false,
      maxThinkMs: 320,
      minDelayMs: 480,
    },
    quotes: {
      start: [
        'Rule number one: no free pieces on the e-file!',
        'Let us test our skills in a classic opening.',
      ],
      capture: ['That is how you build a lead!', 'One small slip and the material is mine.'],
      blunder: ['Hmm, I just opened a highway to my king...', 'Missed that resource.'],
      check: ['Check! You only have a couple of legal squares.', 'Pressure is building!'],
      win: ['My endgame prep paid off!'],
      lose: ['Great move! Hard to defend against that kind of accuracy.'],
      draw: ['A tight battle right to the end.'],
    },
  },
  {
    id: 'paul',
    name: 'Paul',
    elo: 1000,
    title: 'Solid Amateur',
    tier: 'intermediate',
    tagline: 'Fights for central control and rarely forgives major blunders.',
    description:
      'Paul broke past 1000 Elo through discipline. He guards his back rank and converts material leads in the endgame.',
    accentHex: '#F59E0B',
    engine: {
      searchDepth: 2,
      noiseCp: 58,
      blunderChance: 0.05,
      topMovePool: 2,
      quiescenceDepth: 2,
      bishopPairBonus: 20,
      aggression: 15,
      rookSacBias: 0,
      useOpeningBook: false,
      maxThinkMs: 400,
      minDelayMs: 500,
    },
    quotes: {
      start: [
        'Control the center, control the game. Let us begin.',
        'Going for tactics or positional maneuvering today?',
      ],
      capture: ['Material advantage wins endgames.', 'I will not let this lead slip.'],
      blunder: ['Darn, I missed that in-between check!', 'Wrong move order.'],
      check: ['Check. Think carefully about your defense.', 'No room to breathe now.'],
      win: ['Discipline carried the day. Good game!'],
      lose: ['Respect, you found the exact combination.'],
      draw: ['Balanced game without major mistakes.'],
    },
  },
  {
    id: 'brandon',
    name: 'Brandon',
    elo: 1250,
    title: 'Club Strategist',
    tier: 'intermediate',
    tagline: 'Plans flank attacks and seizes open files with connected rooks.',
    description:
      'Brandon coordinates his rooks well, targets weak pawns, and calculates two-to-three-move combinations reliably.',
    accentHex: '#F97316',
    engine: {
      searchDepth: 2,
      noiseCp: 32,
      blunderChance: 0.02,
      topMovePool: 2,
      quiescenceDepth: 3,
      bishopPairBonus: 25,
      aggression: 22,
      rookSacBias: 0,
      useOpeningBook: true,
      maxThinkMs: 500,
      minDelayMs: 520,
    },
    quotes: {
      start: [
        'Get ready for a sharp fight for the initiative.',
        'My rooks will claim those open files soon enough.',
      ],
      capture: ['That exchange favors my structure.', 'Tactic executed cleanly.'],
      blunder: ['I underestimated your counterplay there.', 'Unpleasant surprise...'],
      check: ['Check! Your defense is starting to crack.', 'Turning up the heat!'],
      win: ['The kingside attack was unstoppable.'],
      lose: ['Good lesson. Need to guard my weaknesses better next time.'],
      draw: ['Hard-fought battle from both sides.'],
    },
  },
  {
    id: 'mr-bishop',
    name: 'Mr. Bishop',
    elo: 1500,
    title: 'Master of Diagonals',
    tier: 'advanced',
    tagline: 'Builds every plan around the bishop pair and hidden pins.',
    description:
      'Mr. Bishop sees the board as a web of long diagonals. Never underestimate his fianchettos and quiet bishop retreats.',
    accentHex: '#D97706',
    engine: {
      searchDepth: 3,
      noiseCp: 18,
      blunderChance: 0,
      topMovePool: 2,
      quiescenceDepth: 3,
      bishopPairBonus: 65,
      aggression: 20,
      rookSacBias: 0,
      useOpeningBook: true,
      maxThinkMs: 650,
      minDelayMs: 550,
    },
    quotes: {
      start: [
        'The bishop pair in an open position is worth its weight in gold.',
        'The a8-h1 diagonal is my domain. Show me what you have.',
      ],
      capture: ['A clean slice right across the board.', 'Your structure is splitting apart.'],
      blunder: ['Impressive, you found a flaw in my geometry.', 'Cleverly hidden move.'],
      check: ['Check from across the board!', 'Escape squares are running out.'],
      win: ['The elegance of the bishops decided it once again.'],
      lose: ['Hats off. You managed to lock down my diagonals.'],
      draw: ['Opposite-colored bishops? A draw was inevitable.'],
    },
  },
  {
    id: 'doctor-doom',
    name: 'Doctor Doom',
    elo: 1750,
    title: 'Movie Special · Latveria',
    tier: 'advanced',
    tagline: 'Limited-time movie release boss. Relentless king-side assault.',
    description:
      'Limited-time event boss available for 21 days for the new movie release! Doctor Doom punishes every hesitation with ruthless counterattacks.',
    accentHex: '#10B981',
    isLimitedEvent: true,
    eventLabel: 'Limited Movie Event',
    eventEndIso: DOCTOR_DOOM_END_ISO,
    engine: {
      searchDepth: 3,
      noiseCp: 10,
      blunderChance: 0,
      topMovePool: 1,
      quiescenceDepth: 4,
      bishopPairBonus: 32,
      aggression: 42,
      rookSacBias: 15,
      useOpeningBook: true,
      maxThinkMs: 750,
      minDelayMs: 580,
    },
    quotes: {
      start: [
        'Your king will soon kneel before the will of Doom.',
        'No mortal breaks the defenses of Latveria. Make your move.',
      ],
      capture: [
        'Feeble resistance. Your army vanishes from the board.',
        'Doom claims what is rightfully his.',
      ],
      blunder: ['A trick?! Doom did not anticipate that...', 'Merely a temporary deviation.'],
      check: ['Check! Your defeat is inevitable!', 'Doom closes in on your throne.'],
      win: ['The triumph of Doom was foreordained!'],
      lose: ['Impossible... You bested Doom?! This debt will be remembered.'],
      draw: ['You survived by mere fortune. Next time you fall.'],
    },
  },
  {
    id: 'levy-rozman',
    name: 'Levy Rozman',
    elo: 2000,
    title: 'International Master',
    tier: 'master',
    tagline: 'Sharp gambits, dynamic initiative, and fearless ROOK sacrifices.',
    description:
      'A charismatic master who thrives in tactical chaos, loves the Vienna Game, and sacrifices THE ROOK for an unstoppable attack.',
    accentHex: '#EC4899',
    engine: {
      searchDepth: 3,
      noiseCp: 5,
      blunderChance: 0,
      topMovePool: 1,
      quiescenceDepth: 4,
      bishopPairBonus: 35,
      aggression: 38,
      rookSacBias: 35,
      useOpeningBook: true,
      maxThinkMs: 850,
      minDelayMs: 600,
    },
    quotes: {
      start: [
        'Get ready — today we sacrifice THE ROOK!',
        'Solid theory or absolute chaos in the center? Let us go!',
      ],
      capture: [
        'And THAT is why you never take the poisoned pawn!',
        'BOOM! Material and initiative are both mine.',
      ],
      blunder: ['Wait... was that actually a brilliant move?!', 'Ouch. Missed that fork.'],
      check: ['Check! Nowhere left to run!', 'A king stuck in the center never ends well!'],
      win: ['And that is checkmate! Thanks for the great content!'],
      lose: ['Unbelievable! You played like a grandmaster today!'],
      draw: ['Perpetual check in a wild position. Respect!'],
    },
  },
  {
    id: 'megatron',
    name: 'MegaTron',
    elo: 2500,
    title: 'Grandmaster Machine',
    tier: 'master',
    tagline: 'Cold machine precision and unforgiving positional pressure.',
    description:
      'A cybernetic grandmaster calculated down to the last tempo. Makes zero tactical blunders and converts tiny edges relentlessly.',
    accentHex: '#F43F5E',
    engine: {
      searchDepth: 4,
      noiseCp: 2,
      blunderChance: 0,
      topMovePool: 1,
      quiescenceDepth: 5,
      bishopPairBonus: 40,
      aggression: 28,
      rookSacBias: 0,
      useOpeningBook: true,
      maxThinkMs: 950,
      minDelayMs: 620,
    },
    quotes: {
      start: [
        'Calculation core calibrated. Error probability: 0.02%.',
        'Initiating optimal opening tree.',
      ],
      capture: ['Optimal trade confirmed.', 'Material imbalance widening.'],
      blunder: ['Unexpected variation detected.', 'Recalculating defensive tree...'],
      check: ['King under direct pressure.', 'Escape vectors restricted.'],
      win: ['Checkmate sequence finalized.'],
      lose: ['Anomaly. You defeated a grandmaster algorithm.'],
      draw: ['Position evaluated as theoretical draw.'],
    },
  },
  {
    id: 'mr-brilliant',
    name: 'Mr. Brilliant',
    elo: 3000,
    title: 'Chess Legend · 3000 Elo',
    tier: 'master',
    tagline: 'Deep calculation, brilliant sacrifices, and total board control.',
    description:
      'The pinnacle of chess mastery. Mr. Brilliant sees hidden tactical motifs beyond the horizon and turns quiet moves into lethal threats.',
    accentHex: '#22D3EE',
    engine: {
      searchDepth: 5,
      noiseCp: 0,
      blunderChance: 0,
      topMovePool: 1,
      quiescenceDepth: 6,
      bishopPairBonus: 45,
      aggression: 32,
      rookSacBias: 10,
      useOpeningBook: true,
      maxThinkMs: 1200,
      minDelayMs: 650,
    },
    quotes: {
      start: [
        'Chess is the art of precision. Show me your finest move.',
        'Every square on this board carries weight.',
      ],
      capture: ['Brilliant geometry.', 'That sacrifice pays off five moves from now.'],
      blunder: ['An intriguing idea... Truly sharp vision.', 'I acknowledge the quality of that move.'],
      check: ['A quiet check. Look across the whole board.', 'The net is closing.'],
      win: ['Perfect harmony of pieces. Thank you for the game.'],
      lose: ['Extraordinary performance. Beating 3000 Elo deserves applause.'],
      draw: ['Holding a draw against 3000 Elo is grandmaster-caliber chess.'],
    },
  },
];

export const TIME_CONTROLS: TimeControlOption[] = [
  { id: 'unlimited', label: 'No Clock', initialSeconds: null, incrementSeconds: 0 },
  { id: 'rapid10', label: '10 min', initialSeconds: 600, incrementSeconds: 0 },
  { id: 'blitz5_3', label: '5 | 3', initialSeconds: 300, incrementSeconds: 3 },
  { id: 'blitz3_2', label: '3 | 2', initialSeconds: 180, incrementSeconds: 2 },
];

export const INITIAL_PLAYER_ELO = 400;
const GUEST_STORAGE_KEY = 'chess_ultimate_guest_v2';

export const DEFAULT_PLAYER_PROFILE: PlayerProfile = {
  elo: INITIAL_PLAYER_ELO,
  peakElo: INITIAL_PLAYER_ELO,
  gamesPlayed: 0,
  wins: 0,
  draws: 0,
  losses: 0,
  beatenBotIds: [],
  botRecords: {},
  matchHistory: [],
  boardTheme: 'emerald',
  pieceStyle: 'classic',
  pageTheme: 'obsidian',
  unlockedDoomReward: false,
  soundEnabled: true,
  showEvalBar: false,
};

export function loadGuestProfile(): PlayerProfile {
  try {
    const savedAppearance = loadSavedAppearancePrefs();
    const raw = localStorage.getItem(GUEST_STORAGE_KEY);
    if (!raw) {
      return {
        ...DEFAULT_PLAYER_PROFILE,
        ...(savedAppearance ?? {}),
      };
    }
    const parsed = JSON.parse(raw) as Partial<PlayerProfile>;
    return {
      ...DEFAULT_PLAYER_PROFILE,
      ...parsed,
      boardTheme: isValidBoardThemeId(parsed.boardTheme)
        ? parsed.boardTheme
        : savedAppearance?.boardTheme ?? DEFAULT_PLAYER_PROFILE.boardTheme,
      pieceStyle: isValidPieceStyleId(parsed.pieceStyle)
        ? parsed.pieceStyle
        : savedAppearance?.pieceStyle ?? DEFAULT_PLAYER_PROFILE.pieceStyle,
      pageTheme: isValidPageThemeId(parsed.pageTheme)
        ? parsed.pageTheme
        : savedAppearance?.pageTheme ?? DEFAULT_PLAYER_PROFILE.pageTheme,
      unlockedDoomReward: Boolean(
        parsed.unlockedDoomReward ?? savedAppearance?.unlockedDoomReward
      ),
      beatenBotIds: Array.isArray(parsed.beatenBotIds) ? parsed.beatenBotIds : [],
      botRecords: parsed.botRecords ?? {},
      matchHistory: Array.isArray(parsed.matchHistory) ? parsed.matchHistory : [],
    };
  } catch {
    return DEFAULT_PLAYER_PROFILE;
  }
}

export function saveGuestProfile(profile: PlayerProfile): void {
  try {
    localStorage.setItem(GUEST_STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // Ignore quota errors
  }
}

export function calculateEloDelta(
  playerElo: number,
  opponentElo: number,
  result: 'win' | 'draw' | 'loss',
  gamesPlayed: number,
  opponentType: 'bot' | 'friend' = 'bot'
): number {
  const expected = 1 / (1 + Math.pow(10, (opponentElo - playerElo) / 400));
  const actual = result === 'win' ? 1 : result === 'draw' ? 0.5 : 0;

  let kFactor = 32;
  if (gamesPlayed < 10 || playerElo < 1000) {
    kFactor = 40;
  } else if (playerElo >= 2200) {
    kFactor = 24;
  }

  let bonus = 0;
  if (result === 'win' && opponentElo > playerElo + 300) {
    bonus = Math.min(24, Math.round((opponentElo - playerElo - 300) / 80));
  }

  let delta = Math.round(kFactor * (actual - expected)) + bonus;

  if (opponentType === 'bot' && opponentElo < playerElo) {
    if (delta > 0) {
      delta = 0;
    }
  } else if (result === 'win' && delta < 5) {
    delta = 5;
  }

  if (playerElo + delta < 100) {
    delta = 100 - playerElo;
  }

  return delta;
}

export function applyMatchResult(
  profile: PlayerProfile,
  opponent: { id?: string; name: string; elo: number; type: 'bot' | 'friend' },
  playerColor: 'w' | 'b',
  result: 'win' | 'draw' | 'loss',
  reason: string,
  movesStr: string,
  movesCount: number
): {
  updatedProfile: PlayerProfile;
  delta: number;
  eloBefore: number;
  eloAfter: number;
  entry: MatchHistoryEntry;
} {
  const eloBefore = profile.elo;
  const delta = calculateEloDelta(
    eloBefore,
    opponent.elo,
    result,
    profile.gamesPlayed,
    opponent.type
  );
  const eloAfter = Math.max(100, eloBefore + delta);

  const nextBotRecords = { ...profile.botRecords };
  let nextBeaten = [...profile.beatenBotIds];

  if (opponent.type === 'bot' && opponent.id) {
    const prevRec = nextBotRecords[opponent.id] ?? { wins: 0, draws: 0, losses: 0 };
    nextBotRecords[opponent.id] = {
      wins: prevRec.wins + (result === 'win' ? 1 : 0),
      draws: prevRec.draws + (result === 'draw' ? 1 : 0),
      losses: prevRec.losses + (result === 'loss' ? 1 : 0),
    };
    if (result === 'win' && !nextBeaten.includes(opponent.id)) {
      nextBeaten = [...nextBeaten, opponent.id];
    }
  }

  const entry: MatchHistoryEntry = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    timestamp: Date.now(),
    opponentName: opponent.name,
    opponentType: opponent.type,
    opponentElo: opponent.elo,
    playerColor,
    result,
    reason,
    eloBefore,
    eloAfter,
    delta,
    movesStr,
    movesCount,
  };

  const updatedProfile: PlayerProfile = {
    ...profile,
    elo: eloAfter,
    peakElo: Math.max(profile.peakElo, eloAfter),
    gamesPlayed: profile.gamesPlayed + 1,
    wins: profile.wins + (result === 'win' ? 1 : 0),
    draws: profile.draws + (result === 'draw' ? 1 : 0),
    losses: profile.losses + (result === 'loss' ? 1 : 0),
    beatenBotIds: nextBeaten,
    botRecords: nextBotRecords,
    matchHistory: [entry, ...profile.matchHistory].slice(0, 50),
  };

  return { updatedProfile, delta, eloBefore, eloAfter, entry };
}

export function getPlayerRankTitle(elo: number): string {
  if (elo < 500) return 'Beginner';
  if (elo < 800) return 'Club Novice';
  if (elo < 1100) return 'Amateur';
  if (elo < 1400) return 'Club Player';
  if (elo < 1700) return 'Tactician';
  if (elo < 2000) return 'Candidate Master';
  if (elo < 2300) return 'International Master';
  if (elo < 2700) return 'Grandmaster';
  return 'Chess Legend';
}

export function formatRemainingEventTime(endIso: string, nowMs: number): {
  expired: boolean;
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  label: string;
} {
  const target = new Date(endIso).getTime();
  const diff = Math.max(0, target - nowMs);
  if (diff <= 0) {
    return {
      expired: true,
      days: 0,
      hours: 0,
      minutes: 0,
      seconds: 0,
      label: 'Event ended',
    };
  }
  const totalSeconds = Math.floor(diff / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  const dayWord = days === 1 ? 'day' : 'days';
  return {
    expired: false,
    days,
    hours,
    minutes,
    seconds,
    label: `${days} ${dayWord} ${String(hours).padStart(2, '0')}h ${String(minutes).padStart(2, '0')}m`,
  };
}
