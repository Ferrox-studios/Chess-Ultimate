import React, { useState } from 'react';
import {
  Award,
  Check,
  KeyRound,
  Lock,
  LogIn,
  LogOut,
  RotateCcw,
  Shield,
  User,
} from 'lucide-react';
import { PieceSymbol } from 'chess.js';
import {
  BoardThemeId,
  CloudUserProfile,
  PageThemeId,
  PieceStyleId,
  PlayerProfile,
} from '../types/chess';
import { BOTS, getPlayerRankTitle } from '../data/bots';
import {
  BOARD_THEMES,
  BOARD_THEME_LIST,
  PAGE_THEMES,
  PAGE_THEME_LIST,
  PIECE_STYLES,
  PIECE_STYLE_LIST,
  getSquareSurfaceStyle,
  verifyPromoteCode,
} from '../data/themes';
import { ChessPiece } from './ChessPieces';

interface MeProfileViewProps {
  isGuest: boolean;
  cloudProfile: CloudUserProfile | null;
  profile: PlayerProfile;
  friendsCount: number;
  onPromptSignIn: () => void;
  onSignOut: () => void;
  onResetGuestProfile: () => void;
  onGoToPlay: () => void;
  onChangeBoardTheme: (theme: BoardThemeId) => void;
  onChangePieceStyle: (style: PieceStyleId) => void;
  onChangePageTheme: (theme: PageThemeId) => void;
  onUnlockDoomReward: () => void;
}

const PREVIEW_PIECES: PieceSymbol[] = ['k', 'q', 'r', 'b', 'n', 'p'];

export const MeProfileView: React.FC<MeProfileViewProps> = ({
  isGuest,
  cloudProfile,
  profile,
  friendsCount,
  onPromptSignIn,
  onSignOut,
  onResetGuestProfile,
  onGoToPlay,
  onChangeBoardTheme,
  onChangePieceStyle,
  onChangePageTheme,
  onUnlockDoomReward,
}) => {
  const [confirmReset, setConfirmReset] = useState(false);
  const [showPromoBox, setShowPromoBox] = useState(false);
  const [promoCodeInput, setPromoCodeInput] = useState('');
  const [promoFeedback, setPromoFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  const isDoomUnlocked = Boolean(
    profile.unlockedDoomReward ||
      profile.beatenBotIds.includes('doctor-doom') ||
      (profile.botRecords['doctor-doom']?.wins ?? 0) > 0
  );

  const beatenCount = BOTS.filter(
    (b) => profile.beatenBotIds.includes(b.id) || (profile.botRecords[b.id]?.wins ?? 0) > 0
  ).length;

  const winRate =
    profile.gamesPlayed > 0
      ? Math.round((profile.wins / profile.gamesPlayed) * 100)
      : 0;

  const activeBoardSpec = BOARD_THEMES[profile.boardTheme] ?? BOARD_THEMES.emerald;
  const activePiecesSpec = PIECE_STYLES[profile.pieceStyle] ?? PIECE_STYLES.classic;
  const activePageSpec = PAGE_THEMES[profile.pageTheme] ?? PAGE_THEMES.obsidian;

  const activeBoard =
    activeBoardSpec.exclusive === 'doctor-doom' && !isDoomUnlocked
      ? BOARD_THEMES.emerald
      : activeBoardSpec;
  const activePieces =
    activePiecesSpec.exclusive === 'doctor-doom' && !isDoomUnlocked
      ? PIECE_STYLES.classic
      : activePiecesSpec;
  const activePageTheme =
    activePageSpec.exclusive === 'doctor-doom' && !isDoomUnlocked
      ? PAGE_THEMES.obsidian
      : activePageSpec;

  const handlePromoSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (verifyPromoteCode(promoCodeInput)) {
      onUnlockDoomReward();
      setPromoCodeInput('');
      setPromoFeedback({
        type: 'success',
        message: 'Exclusive Dr. Doom pieces, board, and page theme unlocked and equipped.',
      });
    } else {
      setPromoFeedback({
        type: 'error',
        message: 'Code not recognized.',
      });
    }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-8">
      {/* Header Identity Card */}
      <section className="bg-[#181B20] border border-white/10 rounded-2xl p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
        <div className="flex items-center gap-5">
          <div className="w-16 h-16 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shrink-0">
            <User className="w-8 h-8" />
          </div>
          <div>
            <div className="flex flex-wrap items-baseline gap-2.5">
              <h1 className="text-2xl sm:text-3xl font-display font-bold text-white">
                {isGuest || !cloudProfile ? 'Guest Player' : `@${cloudProfile.username}`}
              </h1>
              <span className="text-xs font-medium text-emerald-400">
                {getPlayerRankTitle(profile.elo)}
              </span>
            </div>
            <p className="text-sm text-slate-400 mt-1">
              {isGuest || !cloudProfile
                ? 'Playing locally without an account · Sign in to add friends & sync Elo'
                : `Signed-in Chess Ultimate account · ${friendsCount} accepted friends`}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          {isGuest || !cloudProfile ? (
            <button
              type="button"
              onClick={onPromptSignIn}
              className="px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-[#091510] text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
            >
              <LogIn className="w-4 h-4" />
              Create Account / Sign In
            </button>
          ) : (
            <button
              type="button"
              onClick={onSignOut}
              className="px-4 py-2.5 rounded-xl bg-[#242932] hover:bg-[#2E3440] border border-white/10 text-sm font-medium text-slate-200 inline-flex items-center gap-2 cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              Sign Out
            </button>
          )}
        </div>
      </section>

      {/* Core Stats */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[#181B20] border border-white/10 rounded-xl p-5">
          <p className="text-xs text-slate-400">Current Elo</p>
          <p className="mt-1.5 text-3xl font-display font-bold tabular-nums text-white">
            {profile.elo}
          </p>
        </div>

        <div className="bg-[#181B20] border border-white/10 rounded-xl p-5">
          <p className="text-xs text-slate-400">Peak Elo</p>
          <p className="mt-1.5 text-3xl font-display font-bold tabular-nums text-white">
            {profile.peakElo}
          </p>
        </div>

        <div className="bg-[#181B20] border border-white/10 rounded-xl p-5">
          <p className="text-xs text-slate-400">Win Rate</p>
          <p className="mt-1.5 text-3xl font-display font-bold tabular-nums text-white">
            {winRate}%
          </p>
          <p className="text-xs font-mono tabular-nums text-slate-400 mt-0.5">
            {profile.wins}W · {profile.draws}D · {profile.losses}L
          </p>
        </div>

        <div className="bg-[#181B20] border border-white/10 rounded-xl p-5">
          <p className="text-xs text-slate-400">Bots Defeated</p>
          <p className="mt-1.5 text-3xl font-display font-bold tabular-nums text-white">
            {beatenCount} / {BOTS.length}
          </p>
        </div>
      </section>

      {/* Pieces & Board Customization */}
      <section className="border-t border-white/10 pt-8 space-y-7">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div className="space-y-2.5">
            <div>
              <h2 className="text-xl font-display font-bold text-white">
                Pieces, Board &amp; Page Customization
              </h2>
              <p className="text-sm text-slate-400 mt-1">
                <span>{activePieces.name}</span>
                <span className="mx-1.5" aria-hidden="true">·</span>
                <span>{activeBoard.name}</span>
                <span className="mx-1.5" aria-hidden="true">·</span>
                <span>{activePageTheme.name}</span>
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  setShowPromoBox((prev) => !prev);
                  setPromoFeedback(null);
                }}
                className="px-3.5 py-2 rounded-lg bg-[#20242B] hover:bg-[#282D36] border border-white/10 text-xs font-medium text-slate-200 inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <KeyRound className="w-3.5 h-3.5 text-emerald-400" />
                Promote Code
              </button>
              {isDoomUnlocked && (
                <span className="text-xs font-medium text-emerald-400">
                  Dr. Doom Reward Unlocked
                </span>
              )}
            </div>
          </div>

          {/* Live Combined Preview */}
          <div
            className={`relative grid grid-cols-6 rounded-xl overflow-hidden border shadow-lg shrink-0 w-full sm:w-72 ${
              activeBoard.surfacePattern === 'latveria-doom'
                ? 'border-emerald-400/50 shadow-[0_0_20px_rgba(16,185,129,0.2)]'
                : 'border-white/15'
            }`}
            aria-label={`Live preview: ${activePieces.name} pieces on ${activeBoard.name} board`}
          >
            {PREVIEW_PIECES.map((type, idx) => (
              <div
                key={`b-${type}`}
                style={getSquareSurfaceStyle(activeBoard, idx % 2 === 0, 2, idx + 1)}
                className="aspect-square flex items-center justify-center p-1"
              >
                <ChessPiece type={type} color="b" styleId={activePieces.id} />
              </div>
            ))}
            {PREVIEW_PIECES.map((type, idx) => (
              <div
                key={`w-${type}`}
                style={getSquareSurfaceStyle(activeBoard, idx % 2 === 1, 3, idx + 1)}
                className="aspect-square flex items-center justify-center p-1"
              >
                <ChessPiece type={type} color="w" styleId={activePieces.id} />
              </div>
            ))}
          </div>
        </div>

        {showPromoBox && (
          <form
            onSubmit={handlePromoSubmit}
            className="bg-[#181B20] border border-white/10 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center gap-3"
          >
            <input
              type="text"
              value={promoCodeInput}
              onChange={(e) => {
                setPromoCodeInput(e.target.value);
                if (promoFeedback) setPromoFeedback(null);
              }}
              placeholder="Enter code..."
              autoComplete="off"
              spellCheck={false}
              aria-label="Promote Code"
              className="flex-1 bg-[#121417] border border-white/10 focus:border-emerald-500 rounded-lg px-3.5 py-2 text-sm text-white placeholder-slate-500 focus:outline-none"
            />
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-[#091510] text-xs font-semibold transition-colors cursor-pointer"
              >
                Redeem
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowPromoBox(false);
                  setPromoCodeInput('');
                  setPromoFeedback(null);
                }}
                className="px-3.5 py-2 rounded-lg bg-[#242932] hover:bg-[#2E3440] text-xs font-medium text-slate-300 transition-colors cursor-pointer"
              >
                Cancel
              </button>
            </div>
            {promoFeedback && (
              <p
                className={`text-xs font-medium ${
                  promoFeedback.type === 'success' ? 'text-emerald-400' : 'text-rose-400'
                }`}
              >
                {promoFeedback.message}
              </p>
            )}
          </form>
        )}

        {/* Piece Styles */}
        <div className="space-y-3">
          <div className="flex items-baseline justify-between">
            <h3 className="text-sm font-display font-semibold text-white">
              Piece Styles
            </h3>
            <span className="text-xs font-mono tabular-nums text-slate-400">
              {isDoomUnlocked ? `${PIECE_STYLE_LIST.length} styles` : '20 + 1 exclusive'}
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-5 gap-2.5">
            {PIECE_STYLE_LIST.map((style) => {
              const isExclusiveLocked =
                style.exclusive === 'doctor-doom' && !isDoomUnlocked;
              const selected = !isExclusiveLocked && activePieces.id === style.id;
              const isDoomReward = style.exclusive === 'doctor-doom';

              return (
                <button
                  key={style.id}
                  type="button"
                  disabled={isExclusiveLocked}
                  onClick={() => {
                    if (!isExclusiveLocked) onChangePieceStyle(style.id);
                  }}
                  aria-pressed={selected}
                  className={`group text-left rounded-xl p-2.5 border transition-colors ${
                    isExclusiveLocked
                      ? 'bg-[#14171C] border-white/10 opacity-75 cursor-not-allowed'
                      : selected
                      ? 'bg-[#20262E] border-emerald-500 cursor-pointer'
                      : isDoomReward
                      ? 'bg-[#17211C] hover:bg-[#1D2A23] border-emerald-500/35 cursor-pointer'
                      : 'bg-[#181B20] hover:bg-[#1F232A] border-white/10 cursor-pointer'
                  }`}
                >
                  <div className="relative grid grid-cols-2 rounded-lg overflow-hidden border border-black/25 mb-2">
                    <div
                      style={getSquareSurfaceStyle(activeBoard, false, 3, 2)}
                      className="aspect-square flex items-center justify-center p-1.5"
                    >
                      <ChessPiece type="n" color="w" styleId={style.id} />
                    </div>
                    <div
                      style={getSquareSurfaceStyle(activeBoard, true, 3, 3)}
                      className="aspect-square flex items-center justify-center p-1.5"
                    >
                      <ChessPiece type="q" color="b" styleId={style.id} />
                    </div>
                    {isExclusiveLocked && (
                      <div className="absolute inset-0 bg-[#0D1014]/55 flex items-center justify-center">
                        <Lock className="w-5 h-5 text-emerald-300" />
                      </div>
                    )}
                  </div>
                  <div className="flex items-center justify-between gap-1.5">
                    <div className="min-w-0">
                      <span
                        className={`block text-xs font-medium truncate ${
                          selected ? 'text-white' : 'text-slate-200'
                        }`}
                      >
                        {style.name}
                      </span>
                      {isExclusiveLocked && (
                        <span className="block text-[11px] text-emerald-400/90 truncate">
                          Beat Doctor Doom
                        </span>
                      )}
                      {!isExclusiveLocked && isDoomReward && (
                        <span className="block text-[11px] text-emerald-400 truncate">
                          Special Reward
                        </span>
                      )}
                    </div>
                    {selected && <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Board Surfaces */}
        <div className="space-y-3 pt-2">
          <div className="flex items-baseline justify-between">
            <h3 className="text-sm font-display font-semibold text-white">
              Board Surfaces
            </h3>
            <span className="text-xs font-mono tabular-nums text-slate-400">
              {isDoomUnlocked ? `${BOARD_THEME_LIST.length} boards` : '20 + 1 exclusive'}
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-5 gap-2.5">
            {BOARD_THEME_LIST.map((board) => {
              const isExclusiveLocked =
                board.exclusive === 'doctor-doom' && !isDoomUnlocked;
              const selected = !isExclusiveLocked && activeBoard.id === board.id;
              const isDoomReward = board.exclusive === 'doctor-doom';

              return (
                <button
                  key={board.id}
                  type="button"
                  disabled={isExclusiveLocked}
                  onClick={() => {
                    if (!isExclusiveLocked) onChangeBoardTheme(board.id);
                  }}
                  aria-pressed={selected}
                  className={`group text-left rounded-xl p-2.5 border transition-colors ${
                    isExclusiveLocked
                      ? 'bg-[#14171C] border-white/10 opacity-75 cursor-not-allowed'
                      : selected
                      ? 'bg-[#20262E] border-emerald-500 cursor-pointer'
                      : isDoomReward
                      ? 'bg-[#17211C] hover:bg-[#1D2A23] border-emerald-500/35 cursor-pointer'
                      : 'bg-[#181B20] hover:bg-[#1F232A] border-white/10 cursor-pointer'
                  }`}
                >
                  <div
                    className={`relative grid grid-cols-2 rounded-lg overflow-hidden border mb-2 ${
                      board.surfacePattern === 'latveria-doom'
                        ? 'border-emerald-400/40'
                        : 'border-black/25'
                    }`}
                  >
                    <div
                      style={getSquareSurfaceStyle(board, true, 1, 1)}
                      className="aspect-[2/1]"
                    />
                    <div
                      style={getSquareSurfaceStyle(board, false, 1, 2)}
                      className="aspect-[2/1]"
                    />
                    <div
                      style={getSquareSurfaceStyle(board, false, 2, 1)}
                      className="aspect-[2/1]"
                    />
                    <div
                      style={getSquareSurfaceStyle(board, true, 2, 2)}
                      className="aspect-[2/1]"
                    />
                    {board.surfacePattern === 'latveria-doom' && (
                      <svg
                        viewBox="0 0 120 60"
                        className="absolute inset-0 w-full h-full pointer-events-none"
                        aria-hidden="true"
                      >
                        <rect
                          x="2"
                          y="2"
                          width="116"
                          height="56"
                          fill="none"
                          stroke="#34D399"
                          strokeWidth="1.2"
                          opacity="0.45"
                        />
                        <polygon
                          points="60,12 78,30 60,48 42,30"
                          fill="none"
                          stroke="#6EE7B7"
                          strokeWidth="1.4"
                          opacity="0.65"
                        />
                        <circle cx="60" cy="30" r="6.5" fill="#0B2219" stroke="#34D399" strokeWidth="1.2" opacity="0.85" />
                        <circle cx="60" cy="30" r="2.2" fill="#34D399" opacity="0.9" />
                      </svg>
                    )}
                    {isExclusiveLocked && (
                      <div className="absolute inset-0 bg-[#0D1014]/55 flex items-center justify-center">
                        <Lock className="w-4 h-4 text-emerald-300" />
                      </div>
                    )}
                  </div>
                  <div className="flex items-center justify-between gap-1.5">
                    <div className="min-w-0">
                      <span
                        className={`block text-xs font-medium truncate ${
                          selected ? 'text-white' : 'text-slate-200'
                        }`}
                      >
                        {board.name}
                      </span>
                      {isExclusiveLocked && (
                        <span className="block text-[11px] text-emerald-400/90 truncate">
                          Beat Doctor Doom
                        </span>
                      )}
                      {!isExclusiveLocked && isDoomReward && (
                        <span className="block text-[11px] text-emerald-400 truncate">
                          Special Reward
                        </span>
                      )}
                    </div>
                    {selected && <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Page Appearance Themes */}
        <div className="space-y-3 pt-2">
          <div className="flex items-baseline justify-between">
            <h3 className="text-sm font-display font-semibold text-white">
              Page Appearance
            </h3>
            <span className="text-xs font-mono tabular-nums text-slate-400">
              {isDoomUnlocked ? `${PAGE_THEME_LIST.length} themes` : '6 + 1 exclusive'}
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5">
            {PAGE_THEME_LIST.map((theme) => {
              const isExclusiveLocked =
                theme.exclusive === 'doctor-doom' && !isDoomUnlocked;
              const selected = !isExclusiveLocked && activePageTheme.id === theme.id;
              const isDoomReward = theme.exclusive === 'doctor-doom';

              return (
                <button
                  key={theme.id}
                  type="button"
                  disabled={isExclusiveLocked}
                  onClick={() => {
                    if (!isExclusiveLocked) onChangePageTheme(theme.id);
                  }}
                  aria-pressed={selected}
                  className={`group text-left rounded-xl p-2.5 border transition-colors ${
                    isExclusiveLocked
                      ? 'bg-[#14171C] border-white/10 opacity-75 cursor-not-allowed'
                      : selected
                      ? 'bg-[#20262E] border-emerald-500 cursor-pointer'
                      : isDoomReward
                      ? 'bg-[#17211C] hover:bg-[#1D2A23] border-emerald-500/35 cursor-pointer'
                      : 'bg-[#181B20] hover:bg-[#1F232A] border-white/10 cursor-pointer'
                  }`}
                >
                  {/* Mini Page UI Preview */}
                  <div
                    style={{
                      backgroundColor: theme.bgHex,
                      borderColor: theme.borderHex,
                      backgroundImage: isDoomReward
                        ? 'radial-gradient(ellipse 90% 60% at 50% 0%, rgba(16,185,129,0.42) 0%, transparent 75%), repeating-linear-gradient(135deg, rgba(52,211,153,0.09) 0px, rgba(52,211,153,0.09) 1.5px, transparent 1.5px, transparent 8px)'
                        : undefined,
                    }}
                    className="relative rounded-lg overflow-hidden border mb-2 p-2 space-y-1.5"
                  >
                    <div
                      style={{
                        backgroundColor: theme.headerHex,
                        borderColor: theme.borderHex,
                      }}
                      className="flex items-center justify-between px-1.5 py-1 rounded border"
                    >
                      <span
                        style={{ backgroundColor: theme.accentLightHex }}
                        className="w-4 h-1 rounded-full"
                      />
                      <span
                        style={{ backgroundColor: theme.accentHex }}
                        className="w-3 h-1.5 rounded-sm"
                      />
                    </div>
                    <div
                      style={{
                        backgroundColor: theme.surfaceHex,
                        borderColor: theme.borderHex,
                      }}
                      className="rounded border p-1.5 flex items-center justify-between gap-1.5"
                    >
                      <div className="space-y-1 flex-1">
                        <div className="h-1 w-3/4 rounded-full bg-white/30" />
                        <div className="h-1 w-1/2 rounded-full bg-white/15" />
                      </div>
                      <span
                        style={{ backgroundColor: theme.accentHex }}
                        className="w-3.5 h-3.5 rounded-md shrink-0"
                      />
                    </div>
                    {isExclusiveLocked && (
                      <div className="absolute inset-0 bg-[#0D1014]/60 flex items-center justify-center">
                        <Lock className="w-4 h-4 text-emerald-300" />
                      </div>
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-1.5">
                    <div className="min-w-0">
                      <span
                        className={`block text-xs font-medium truncate ${
                          selected ? 'text-white' : 'text-slate-200'
                        }`}
                      >
                        {theme.name}
                      </span>
                      <span
                        className={`block text-[11px] truncate ${
                          isExclusiveLocked || isDoomReward
                            ? 'text-emerald-400'
                            : 'text-slate-400'
                        }`}
                      >
                        {isExclusiveLocked
                          ? 'Beat Doctor Doom'
                          : isDoomReward
                          ? 'Special Reward'
                          : theme.tagline}
                      </span>
                    </div>
                    {selected && <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Account / Elo Details */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-white/10">
        <div className="bg-[#181B20] border border-white/10 rounded-2xl p-6 space-y-3">
          <h2 className="text-base font-display font-semibold text-white inline-flex items-center gap-2">
            <Award className="w-4 h-4 text-emerald-400" />
            Elo Progression System
          </h2>
          <p className="text-sm text-slate-400 leading-relaxed">
            Every player starts at 400 Elo. Defeating stronger bots or friends grants substantial rating gains, while losses against top masters like MegaTron (2500) or Mr. Brilliant (3000) cost minimal rating.
          </p>
          <button
            type="button"
            onClick={onGoToPlay}
            className="mt-2 px-4 py-2 rounded-lg bg-[#242932] hover:bg-emerald-500 hover:text-[#091510] text-xs font-semibold text-white transition-colors cursor-pointer"
          >
            Find a Match
          </button>
        </div>

        <div className="bg-[#181B20] border border-white/10 rounded-2xl p-6 space-y-3">
          <h2 className="text-base font-display font-semibold text-white inline-flex items-center gap-2">
            <Shield className="w-4 h-4 text-emerald-400" />
            {isGuest ? 'Guest Data Controls' : 'Account & Cloud Sync'}
          </h2>
          <p className="text-sm text-slate-400 leading-relaxed">
            {isGuest
              ? 'Guest matches are saved locally in your browser. You can reset your local guest stats at any time or sign in to preserve your progress in the cloud.'
              : 'Your username, Elo rating, friends list, and match history are securely synced to your Chess Ultimate account.'}
          </p>
          {isGuest && (
            <div>
              {!confirmReset ? (
                <button
                  type="button"
                  onClick={() => setConfirmReset(true)}
                  className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#242932] hover:bg-rose-500/20 text-xs font-medium text-slate-300 hover:text-rose-300 transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Reset Guest Stats
                </button>
              ) : (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onResetGuestProfile();
                      setConfirmReset(false);
                    }}
                    className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-xs font-semibold text-white cursor-pointer"
                  >
                    Confirm Reset
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmReset(false)}
                    className="px-3 py-1.5 rounded-lg bg-[#242932] text-xs text-slate-300 cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
