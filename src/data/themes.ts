import { BoardThemeId, PageThemeId, PieceStyleId } from '../types/chess';

export interface BoardThemeSpec {
  id: BoardThemeId;
  name: string;
  lightSquare: string;
  darkSquare: string;
  lightSquareAlt?: string;
  darkSquareAlt?: string;
  lightCoord: string;
  darkCoord: string;
  lastMoveLight: string;
  lastMoveDark: string;
  surfacePattern?: 'latveria-doom';
  exclusive?: 'doctor-doom';
}

export const BOARD_THEMES: Record<BoardThemeId, BoardThemeSpec> = {
  emerald: {
    id: 'emerald',
    name: 'Tournament Green',
    lightSquare: '#EEEED2',
    darkSquare: '#6E9455',
    lightCoord: '#5A7D43',
    darkCoord: '#EEEED2',
    lastMoveLight: '#F6F669',
    lastMoveDark: '#BACA2B',
  },
  walnut: {
    id: 'walnut',
    name: 'Classic Walnut',
    lightSquare: '#EADBC8',
    darkSquare: '#9D7351',
    lightCoord: '#8A6040',
    darkCoord: '#EADBC8',
    lastMoveLight: '#F3D678',
    lastMoveDark: '#C9A449',
  },
  slate: {
    id: 'slate',
    name: 'Graphite Slate',
    lightSquare: '#CBD5E1',
    darkSquare: '#55657B',
    lightCoord: '#475569',
    darkCoord: '#CBD5E1',
    lastMoveLight: '#93C5FD',
    lastMoveDark: '#3B82F6',
  },
  mahogany: {
    id: 'mahogany',
    name: 'Royal Mahogany',
    lightSquare: '#F0D9B5',
    darkSquare: '#7C3F2C',
    lightCoord: '#693424',
    darkCoord: '#F0D9B5',
    lastMoveLight: '#F5CB70',
    lastMoveDark: '#B87A35',
  },
  oak: {
    id: 'oak',
    name: 'Nordic Oak',
    lightSquare: '#F3E8D6',
    darkSquare: '#B58863',
    lightCoord: '#8E6647',
    darkCoord: '#F3E8D6',
    lastMoveLight: '#F7DF84',
    lastMoveDark: '#C9A347',
  },
  ebony: {
    id: 'ebony',
    name: 'Ebony & Ivory',
    lightSquare: '#E8E4DC',
    darkSquare: '#3D3B38',
    lightCoord: '#3D3B38',
    darkCoord: '#E8E4DC',
    lastMoveLight: '#FDE68A',
    lastMoveDark: '#A16207',
  },
  ocean: {
    id: 'ocean',
    name: 'Deep Ocean',
    lightSquare: '#DCE8F2',
    darkSquare: '#4B7399',
    lightCoord: '#3C5E7E',
    darkCoord: '#DCE8F2',
    lastMoveLight: '#7DD3FC',
    lastMoveDark: '#0284C7',
  },
  midnight: {
    id: 'midnight',
    name: 'Midnight Steel',
    lightSquare: '#B8C4D4',
    darkSquare: '#2E3B4E',
    lightCoord: '#2E3B4E',
    darkCoord: '#B8C4D4',
    lastMoveLight: '#93C5FD',
    lastMoveDark: '#2563EB',
  },
  sandstone: {
    id: 'sandstone',
    name: 'Desert Sandstone',
    lightSquare: '#F5E9D3',
    darkSquare: '#C49A6C',
    lightCoord: '#946E46',
    darkCoord: '#F5E9D3',
    lastMoveLight: '#FDE68A',
    lastMoveDark: '#D97706',
  },
  forest: {
    id: 'forest',
    name: 'Pine Forest',
    lightSquare: '#E2EAD8',
    darkSquare: '#4A6B4E',
    lightCoord: '#3B563E',
    darkCoord: '#E2EAD8',
    lastMoveLight: '#D9F99D',
    lastMoveDark: '#65A30D',
  },
  burgundy: {
    id: 'burgundy',
    name: 'Grandmaster Burgundy',
    lightSquare: '#F0DCD8',
    darkSquare: '#8C3B4A',
    lightCoord: '#742D3B',
    darkCoord: '#F0DCD8',
    lastMoveLight: '#FCA5A5',
    lastMoveDark: '#BE123C',
  },
  cobalt: {
    id: 'cobalt',
    name: 'Cobalt Club',
    lightSquare: '#DEE6F7',
    darkSquare: '#3E5C9A',
    lightCoord: '#31497C',
    darkCoord: '#DEE6F7',
    lastMoveLight: '#93C5FD',
    lastMoveDark: '#2563EB',
  },
  marble: {
    id: 'marble',
    name: 'Carrara Marble',
    lightSquare: '#F1F5F9',
    darkSquare: '#64748B',
    lightCoord: '#475569',
    darkCoord: '#F1F5F9',
    lastMoveLight: '#BAE6FD',
    lastMoveDark: '#0EA5E9',
  },
  olive: {
    id: 'olive',
    name: 'Mediterranean Olive',
    lightSquare: '#EAEAD4',
    darkSquare: '#7D8556',
    lightCoord: '#626942',
    darkCoord: '#EAEAD4',
    lastMoveLight: '#FEF08A',
    lastMoveDark: '#84CC16',
  },
  plum: {
    id: 'plum',
    name: 'Imperial Plum',
    lightSquare: '#EAE2EE',
    darkSquare: '#6D4C7D',
    lightCoord: '#563964',
    darkCoord: '#EAE2EE',
    lastMoveLight: '#DDD6FE',
    lastMoveDark: '#7C3AED',
  },
  copper: {
    id: 'copper',
    name: 'Burnished Copper',
    lightSquare: '#F1DFD2',
    darkSquare: '#A85D43',
    lightCoord: '#8A4933',
    darkCoord: '#F1DFD2',
    lastMoveLight: '#FDBA74',
    lastMoveDark: '#C2410C',
  },
  teal: {
    id: 'teal',
    name: 'Arctic Teal',
    lightSquare: '#DFF1EF',
    darkSquare: '#3B7A7A',
    lightCoord: '#2D6060',
    darkCoord: '#DFF1EF',
    lastMoveLight: '#99F6E4',
    lastMoveDark: '#0D9488',
  },
  charcoal: {
    id: 'charcoal',
    name: 'Obsidian Matte',
    lightSquare: '#9CA3AF',
    darkSquare: '#374151',
    lightCoord: '#1F2937',
    darkCoord: '#D1D5DB',
    lastMoveLight: '#A7F3D0',
    lastMoveDark: '#059669',
  },
  rosewood: {
    id: 'rosewood',
    name: 'Aged Rosewood',
    lightSquare: '#ECDAD3',
    darkSquare: '#7F4B45',
    lightCoord: '#663A35',
    darkCoord: '#ECDAD3',
    lastMoveLight: '#FDE68A',
    lastMoveDark: '#B45309',
  },
  amber: {
    id: 'amber',
    name: 'Amber Honey',
    lightSquare: '#F7EBD2',
    darkSquare: '#B8863B',
    lightCoord: '#8E6528',
    darkCoord: '#F7EBD2',
    lastMoveLight: '#FDE047',
    lastMoveDark: '#CA8A04',
  },
  latveria: {
    id: 'latveria',
    name: 'Latveria Citadel',
    lightSquare: '#D6E2DA',
    darkSquare: '#1C4B38',
    lightSquareAlt: '#B7C8BF',
    darkSquareAlt: '#112E22',
    lightCoord: '#133326',
    darkCoord: '#D9E8DE',
    lastMoveLight: '#6EE7B7',
    lastMoveDark: '#059669',
    surfacePattern: 'latveria-doom',
    exclusive: 'doctor-doom',
  },
};

export const BOARD_THEME_LIST: BoardThemeSpec[] = Object.values(BOARD_THEMES);

export type PieceSilhouetteVariant =
  | 'staunton'
  | 'neo'
  | 'modern'
  | 'spatial'
  | 'outline'
  | 'doom';

export interface PieceStyleSpec {
  id: PieceStyleId;
  name: string;
  variant: PieceSilhouetteVariant;
  whiteFill: string;
  whiteFillEnd: string;
  whiteStroke: string;
  whiteDetail: string;
  blackFill: string;
  blackFillEnd: string;
  blackStroke: string;
  blackDetail: string;
  strokeWidth: number;
  exclusive?: 'doctor-doom';
}

export const PIECE_STYLES: Record<PieceStyleId, PieceStyleSpec> = {
  classic: {
    id: 'classic',
    name: 'Classic Staunton',
    variant: 'staunton',
    whiteFill: '#F9F7F2',
    whiteFillEnd: '#ECE7DC',
    whiteStroke: '#1F2329',
    whiteDetail: '#1F2329',
    blackFill: '#262930',
    blackFillEnd: '#17191E',
    blackStroke: '#101216',
    blackDetail: '#CBD2DC',
    strokeWidth: 1.6,
  },
  tournament: {
    id: 'tournament',
    name: 'Tournament Ivory',
    variant: 'staunton',
    whiteFill: '#FFF6E0',
    whiteFillEnd: '#EAD8B1',
    whiteStroke: '#3E2723',
    whiteDetail: '#3E2723',
    blackFill: '#4A2E1B',
    blackFillEnd: '#2B180E',
    blackStroke: '#1A0F08',
    blackDetail: '#EED9B7',
    strokeWidth: 1.65,
  },
  neo: {
    id: 'neo',
    name: 'Neo Modern',
    variant: 'neo',
    whiteFill: '#F8FAFC',
    whiteFillEnd: '#E2E8F0',
    whiteStroke: '#0F172A',
    whiteDetail: '#334155',
    blackFill: '#1E293B',
    blackFillEnd: '#0F172A',
    blackStroke: '#020617',
    blackDetail: '#94A3B8',
    strokeWidth: 1.85,
  },
  wood: {
    id: 'wood',
    name: 'Carved Rosewood',
    variant: 'spatial',
    whiteFill: '#F5DEB3',
    whiteFillEnd: '#C89E65',
    whiteStroke: '#4A2B13',
    whiteDetail: '#4A2B13',
    blackFill: '#8B3E2F',
    blackFillEnd: '#4A1D15',
    blackStroke: '#250D09',
    blackDetail: '#F3D0B8',
    strokeWidth: 1.55,
  },
  marble: {
    id: 'marble',
    name: 'Royal Marble',
    variant: 'spatial',
    whiteFill: '#FFFFFF',
    whiteFillEnd: '#CBD5E1',
    whiteStroke: '#334155',
    whiteDetail: '#475569',
    blackFill: '#334155',
    blackFillEnd: '#0F172A',
    blackStroke: '#020617',
    blackDetail: '#E2E8F0',
    strokeWidth: 1.5,
  },
  nordic: {
    id: 'nordic',
    name: 'Nordic Minimal',
    variant: 'modern',
    whiteFill: '#F5EFE6',
    whiteFillEnd: '#E6DDD0',
    whiteStroke: '#1E2D24',
    whiteDetail: '#1E2D24',
    blackFill: '#2C3E35',
    blackFillEnd: '#1B2822',
    blackStroke: '#0E1713',
    blackDetail: '#D8E5DD',
    strokeWidth: 1.9,
  },
  alpha: {
    id: 'alpha',
    name: 'Club Alpha',
    variant: 'neo',
    whiteFill: '#EFECE6',
    whiteFillEnd: '#DCD6CA',
    whiteStroke: '#241B12',
    whiteDetail: '#241B12',
    blackFill: '#2B2118',
    blackFillEnd: '#17110C',
    blackStroke: '#0A0704',
    blackDetail: '#DDD2C0',
    strokeWidth: 1.9,
  },
  glass: {
    id: 'glass',
    name: 'Frosted Glass',
    variant: 'spatial',
    whiteFill: '#F0F9FF',
    whiteFillEnd: '#BAE6FD',
    whiteStroke: '#0369A1',
    whiteDetail: '#0369A1',
    blackFill: '#1E40AF',
    blackFillEnd: '#0F172A',
    blackStroke: '#091124',
    blackDetail: '#BAE6FD',
    strokeWidth: 1.55,
  },
  gold: {
    id: 'gold',
    name: 'Gilded Crown',
    variant: 'spatial',
    whiteFill: '#FEF3C7',
    whiteFillEnd: '#D97706',
    whiteStroke: '#451A03',
    whiteDetail: '#78350F',
    blackFill: '#27272A',
    blackFillEnd: '#09090B',
    blackStroke: '#000000',
    blackDetail: '#FCD34D',
    strokeWidth: 1.6,
  },
  emerald: {
    id: 'emerald',
    name: 'Emerald Jade',
    variant: 'spatial',
    whiteFill: '#ECFDF5',
    whiteFillEnd: '#A7F3D0',
    whiteStroke: '#064E3B',
    whiteDetail: '#065F46',
    blackFill: '#047857',
    blackFillEnd: '#022C22',
    blackStroke: '#011B15',
    blackDetail: '#A7F3D0',
    strokeWidth: 1.6,
  },
  ruby: {
    id: 'ruby',
    name: 'Imperial Ruby',
    variant: 'spatial',
    whiteFill: '#FFF1F2',
    whiteFillEnd: '#FECDD3',
    whiteStroke: '#881337',
    whiteDetail: '#9F1239',
    blackFill: '#9F1239',
    blackFillEnd: '#4C0519',
    blackStroke: '#2E020F',
    blackDetail: '#FECDD3',
    strokeWidth: 1.6,
  },
  bronze: {
    id: 'bronze',
    name: 'Antique Bronze',
    variant: 'spatial',
    whiteFill: '#FDE6C4',
    whiteFillEnd: '#C49A6C',
    whiteStroke: '#3E2723',
    whiteDetail: '#4E342E',
    blackFill: '#5D4037',
    blackFillEnd: '#2B1B17',
    blackStroke: '#140B09',
    blackDetail: '#F5CBA7',
    strokeWidth: 1.6,
  },
  monochrome: {
    id: 'monochrome',
    name: 'Ink Monochrome',
    variant: 'modern',
    whiteFill: '#FFFFFF',
    whiteFillEnd: '#FFFFFF',
    whiteStroke: '#09090B',
    whiteDetail: '#09090B',
    blackFill: '#09090B',
    blackFillEnd: '#09090B',
    blackStroke: '#000000',
    blackDetail: '#FAFAFA',
    strokeWidth: 2.0,
  },
  blueprint: {
    id: 'blueprint',
    name: 'Tactical Blueprint',
    variant: 'outline',
    whiteFill: '#E0F2FE',
    whiteFillEnd: '#BAE6FD',
    whiteStroke: '#0C4A6E',
    whiteDetail: '#0284C7',
    blackFill: '#0F172A',
    blackFillEnd: '#0F172A',
    blackStroke: '#38BDF8',
    blackDetail: '#7DD3FC',
    strokeWidth: 1.65,
  },
  sakura: {
    id: 'sakura',
    name: 'Blossom Ivory',
    variant: 'neo',
    whiteFill: '#FFF1F2',
    whiteFillEnd: '#FFE4E6',
    whiteStroke: '#4C1D42',
    whiteDetail: '#BE185D',
    blackFill: '#3B1D36',
    blackFillEnd: '#230F20',
    blackStroke: '#140812',
    blackDetail: '#F9A8D4',
    strokeWidth: 1.75,
  },
  midnight: {
    id: 'midnight',
    name: 'Midnight Steel',
    variant: 'spatial',
    whiteFill: '#F1F5F9',
    whiteFillEnd: '#94A3B8',
    whiteStroke: '#0F172A',
    whiteDetail: '#1E293B',
    blackFill: '#1E293B',
    blackFillEnd: '#020617',
    blackStroke: '#000000',
    blackDetail: '#CBD5E1',
    strokeWidth: 1.55,
  },
  sand: {
    id: 'sand',
    name: 'Desert Terracotta',
    variant: 'modern',
    whiteFill: '#FAF3E0',
    whiteFillEnd: '#EDE0C4',
    whiteStroke: '#5C2616',
    whiteDetail: '#7C2D12',
    blackFill: '#8A3B24',
    blackFillEnd: '#5E2414',
    blackStroke: '#3B140A',
    blackDetail: '#FDE6C4',
    strokeWidth: 1.85,
  },
  amber: {
    id: 'amber',
    name: 'Amber Resin',
    variant: 'spatial',
    whiteFill: '#FEF9C3',
    whiteFillEnd: '#FBBF24',
    whiteStroke: '#713F12',
    whiteDetail: '#854D0E',
    blackFill: '#78350F',
    blackFillEnd: '#451A03',
    blackStroke: '#270E02',
    blackDetail: '#FDE68A',
    strokeWidth: 1.6,
  },
  violet: {
    id: 'violet',
    name: 'Amethyst Velvet',
    variant: 'neo',
    whiteFill: '#F5F3FF',
    whiteFillEnd: '#DDD6FE',
    whiteStroke: '#3B0764',
    whiteDetail: '#6D28D9',
    blackFill: '#311B5B',
    blackFillEnd: '#1B0D36',
    blackStroke: '#0E061E',
    blackDetail: '#C4B5FD',
    strokeWidth: 1.8,
  },
  sketch: {
    id: 'sketch',
    name: 'Engraved Sketch',
    variant: 'outline',
    whiteFill: '#F8F4EC',
    whiteFillEnd: '#EFE8DA',
    whiteStroke: '#292524',
    whiteDetail: '#57534E',
    blackFill: '#292524',
    blackFillEnd: '#1C1917',
    blackStroke: '#D6D3D1',
    blackDetail: '#E7E5E4',
    strokeWidth: 1.7,
  },
  'dr-doom': {
    id: 'dr-doom',
    name: 'Dr. Doom',
    variant: 'doom',
    whiteFill: '#EDF2F7',
    whiteFillEnd: '#8B9AA8',
    whiteStroke: '#0B1310',
    whiteDetail: '#059669',
    blackFill: '#24312C',
    blackFillEnd: '#080C0A',
    blackStroke: '#020605',
    blackDetail: '#34D399',
    strokeWidth: 1.65,
    exclusive: 'doctor-doom',
  },
};

export const PIECE_STYLE_LIST: PieceStyleSpec[] = Object.values(PIECE_STYLES);

export function verifyPromoteCode(rawInput: string): boolean {
  try {
    const trimmed = rawInput.trim();
    if (!trimmed) return false;
    return btoa(trimmed) === 'RHJEb29tMTQ3NTI2';
  } catch {
    return false;
  }
}

export function isValidBoardThemeId(val: unknown): val is BoardThemeId {
  return typeof val === 'string' && val in BOARD_THEMES;
}

export function isValidPieceStyleId(val: unknown): val is PieceStyleId {
  return typeof val === 'string' && val in PIECE_STYLES;
}

export function getSquareSurfaceStyle(
  theme: BoardThemeSpec,
  isLight: boolean,
  boardRow: number,
  boardCol: number,
  isLastMove = false,
  isSelected = false
): { backgroundColor: string; backgroundImage?: string; boxShadow?: string } {
  let baseColor = isLight ? theme.lightSquare : theme.darkSquare;
  if (isLastMove) {
    baseColor = isLight ? theme.lastMoveLight : theme.lastMoveDark;
  }
  if (isSelected) {
    baseColor = isLight ? '#F6E58D' : '#D4B747';
  }

  if (theme.surfacePattern !== 'latveria-doom') {
    return { backgroundColor: baseColor };
  }

  // Multi-tone alternating forged metal & emerald obsidian patterns
  const isAltTone = (Math.floor(boardRow / 2) + Math.floor(boardCol / 2)) % 2 === 1;
  const isSanctumCore =
    boardRow >= 2 && boardRow <= 5 && boardCol >= 2 && boardCol <= 5;
  const isBorderRim =
    boardRow === 0 || boardRow === 7 || boardCol === 0 || boardCol === 7;

  if (isSelected) {
    return {
      backgroundColor: baseColor,
      backgroundImage:
        'linear-gradient(135deg, rgba(255,255,255,0.22) 0%, transparent 55%, rgba(0,0,0,0.16) 100%)',
      boxShadow: 'inset 0 0 0 1.5px rgba(250, 204, 21, 0.7)',
    };
  }

  if (isLastMove) {
    return {
      backgroundColor: baseColor,
      backgroundImage: isLight
        ? 'repeating-linear-gradient(135deg, rgba(255,255,255,0.18) 0px, rgba(255,255,255,0.18) 2px, transparent 2px, transparent 7px), linear-gradient(145deg, rgba(255,255,255,0.25), rgba(5,150,105,0.22))'
        : 'repeating-linear-gradient(45deg, rgba(255,255,255,0.08) 0px, rgba(255,255,255,0.08) 2px, transparent 2px, transparent 7px), linear-gradient(145deg, rgba(52,211,153,0.28), rgba(6,78,59,0.4))',
      boxShadow: 'inset 0 0 0 1px rgba(167, 243, 208, 0.45)',
    };
  }

  if (isLight) {
    const toneA = isAltTone
      ? theme.lightSquareAlt ?? '#B7C8BF'
      : theme.lightSquare;
    const toneB = isAltTone ? '#9EB4A8' : '#BACAC0';
    const sanctumTint = isSanctumCore
      ? 'radial-gradient(circle at 50% 50%, rgba(16, 185, 129, 0.16) 0%, rgba(16, 185, 129, 0.04) 60%, transparent 100%), '
      : '';
    const rimAccent = isBorderRim
      ? 'linear-gradient(180deg, rgba(15, 23, 42, 0.08) 0%, transparent 45%), '
      : '';

    return {
      backgroundColor: toneA,
      backgroundImage: `${sanctumTint}${rimAccent}repeating-linear-gradient(135deg, rgba(255,255,255,0.2) 0px, rgba(255,255,255,0.2) 1.5px, transparent 1.5px, transparent 6px), linear-gradient(145deg, ${toneA} 0%, ${toneB} 100%)`,
      boxShadow: isSanctumCore
        ? 'inset 0 1px 0 rgba(255,255,255,0.55), inset 0 0 0 1px rgba(16,185,129,0.24)'
        : 'inset 0 1px 0 rgba(255,255,255,0.48), inset 0 -1px 0 rgba(15,35,26,0.22)',
    };
  }

  // Dark Squares: Emerald Armor vs Obsidian Ironweave
  const darkA = isAltTone ? theme.darkSquareAlt ?? '#112E22' : theme.darkSquare;
  const darkB = isAltTone ? '#091A13' : '#0F2E21';
  const sanctumGlow = isSanctumCore
    ? 'radial-gradient(circle at 50% 50%, rgba(52, 211, 153, 0.22) 0%, rgba(16, 185, 129, 0.05) 58%, transparent 100%), '
    : 'radial-gradient(circle at 30% 25%, rgba(52, 211, 153, 0.09) 0%, transparent 65%), ';

  return {
    backgroundColor: darkA,
    backgroundImage: `${sanctumGlow}repeating-linear-gradient(45deg, rgba(52,211,153,0.06) 0px, rgba(52,211,153,0.06) 1.5px, transparent 1.5px, transparent 7px), repeating-linear-gradient(-45deg, rgba(0,0,0,0.18) 0px, rgba(0,0,0,0.18) 1.5px, transparent 1.5px, transparent 7px), linear-gradient(145deg, ${darkA} 0%, ${darkB} 100%)`,
    boxShadow: isSanctumCore
      ? 'inset 0 0 0 1px rgba(52, 211, 153, 0.28), inset 0 1px 0 rgba(110, 231, 183, 0.14)'
      : 'inset 0 0 0 1px rgba(52, 211, 153, 0.14), inset 0 -1px 0 rgba(0, 0, 0, 0.4)',
  };
}

export interface PageThemeSpec {
  id: PageThemeId;
  name: string;
  tagline: string;
  bgHex: string;
  headerHex: string;
  surfaceHex: string;
  accentHex: string;
  accentLightHex: string;
  borderHex: string;
  exclusive?: 'doctor-doom';
}

export const PAGE_THEMES: Record<PageThemeId, PageThemeSpec> = {
  obsidian: {
    id: 'obsidian',
    name: 'Obsidian Emerald',
    tagline: 'Signature dark graphite',
    bgHex: '#121417',
    headerHex: '#15181C',
    surfaceHex: '#181B20',
    accentHex: '#10B981',
    accentLightHex: '#34D399',
    borderHex: 'rgba(255,255,255,0.1)',
  },
  cobalt: {
    id: 'cobalt',
    name: 'Midnight Cobalt',
    tagline: 'Deep tournament navy',
    bgHex: '#0B111E',
    headerHex: '#0F172A',
    surfaceHex: '#152036',
    accentHex: '#3B82F6',
    accentLightHex: '#60A5FA',
    borderHex: 'rgba(147,197,253,0.16)',
  },
  crimson: {
    id: 'crimson',
    name: 'Crimson Velvet',
    tagline: 'Oxblood & ruby',
    bgHex: '#160E12',
    headerHex: '#1E1218',
    surfaceHex: '#25171E',
    accentHex: '#E11D48',
    accentLightHex: '#FB7185',
    borderHex: 'rgba(253,164,175,0.16)',
  },
  'amber-gold': {
    id: 'amber-gold',
    name: 'Royal Onyx & Gold',
    tagline: 'Warm obsidian brass',
    bgHex: '#14110C',
    headerHex: '#1C1710',
    surfaceHex: '#231D14',
    accentHex: '#F59E0B',
    accentLightHex: '#FBBF24',
    borderHex: 'rgba(253,230,138,0.16)',
  },
  amethyst: {
    id: 'amethyst',
    name: 'Arcane Violet',
    tagline: 'Twilight indigo',
    bgHex: '#110E1B',
    headerHex: '#171226',
    surfaceHex: '#1F1833',
    accentHex: '#8B5CF6',
    accentLightHex: '#A78BFA',
    borderHex: 'rgba(196,181,253,0.16)',
  },
  glacier: {
    id: 'glacier',
    name: 'Arctic Cyan',
    tagline: 'Crisp storm slate',
    bgHex: '#0D151B',
    headerHex: '#121D26',
    surfaceHex: '#172530',
    accentHex: '#06B6D4',
    accentLightHex: '#22D3EE',
    borderHex: 'rgba(165,243,252,0.16)',
  },
  'latveria-doom': {
    id: 'latveria-doom',
    name: 'Latveria Fortress',
    tagline: 'Armored emerald citadel',
    bgHex: '#091712',
    headerHex: '#0B1C15',
    surfaceHex: '#10241C',
    accentHex: '#10B981',
    accentLightHex: '#34D399',
    borderHex: 'rgba(52,211,153,0.34)',
    exclusive: 'doctor-doom',
  },
};

export const PAGE_THEME_LIST: PageThemeSpec[] = Object.values(PAGE_THEMES);

export function isValidPageThemeId(val: unknown): val is PageThemeId {
  return typeof val === 'string' && val in PAGE_THEMES;
}

export interface AppearancePreferences {
  boardTheme: BoardThemeId;
  pieceStyle: PieceStyleId;
  pageTheme: PageThemeId;
  unlockedDoomReward?: boolean;
  soundEnabled: boolean;
  showEvalBar: boolean;
}

const APPEARANCE_KEY_PREFIX = 'chess_ultimate_appearance_v1';

export function loadSavedAppearancePrefs(
  uid?: string | null
): Partial<AppearancePreferences> | null {
  try {
    const key = uid ? `${APPEARANCE_KEY_PREFIX}_${uid}` : `${APPEARANCE_KEY_PREFIX}_shared`;
    const raw = localStorage.getItem(key) ?? localStorage.getItem(`${APPEARANCE_KEY_PREFIX}_shared`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const out: Partial<AppearancePreferences> = {};
    if (isValidBoardThemeId(parsed.boardTheme)) out.boardTheme = parsed.boardTheme;
    if (isValidPieceStyleId(parsed.pieceStyle)) out.pieceStyle = parsed.pieceStyle;
    if (isValidPageThemeId(parsed.pageTheme)) out.pageTheme = parsed.pageTheme;
    if (typeof parsed.unlockedDoomReward === 'boolean') {
      out.unlockedDoomReward = parsed.unlockedDoomReward;
    }
    if (typeof parsed.soundEnabled === 'boolean') out.soundEnabled = parsed.soundEnabled;
    if (typeof parsed.showEvalBar === 'boolean') out.showEvalBar = parsed.showEvalBar;
    return out;
  } catch {
    return null;
  }
}

export function saveAppearancePrefs(
  prefs: AppearancePreferences,
  uid?: string | null
): void {
  try {
    const serialized = JSON.stringify(prefs);
    localStorage.setItem(`${APPEARANCE_KEY_PREFIX}_shared`, serialized);
    if (uid) {
      localStorage.setItem(`${APPEARANCE_KEY_PREFIX}_${uid}`, serialized);
    }
  } catch {
    // ignore storage errors
  }
}
