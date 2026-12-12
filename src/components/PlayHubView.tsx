import React, { useState } from 'react';
import { Bot, Check, Swords, Users, X } from 'lucide-react';
import {
  BotProfile,
  CloudUserProfile,
  FriendGameDoc,
  FriendshipDoc,
  PlayerProfile,
  PlayerSideChoice,
  TimeControlOption,
} from '../types/chess';
import { TIME_CONTROLS } from '../data/bots';
import { BotSelector } from './BotSelector';
import {
  acceptFriendGameInvite,
  declineFriendGameInvite,
} from '../services/chessService';

export type PlayMode = 'bots' | 'friend';

interface PlayHubViewProps {
  mode: PlayMode;
  onChangeMode: (mode: PlayMode) => void;
  isGuest: boolean;
  cloudProfile: CloudUserProfile | null;
  profile: PlayerProfile;
  friendships: FriendshipDoc[];
  friendGames: FriendGameDoc[];
  selectedSide: PlayerSideChoice;
  selectedTimeId: string;
  onChangeSide: (side: PlayerSideChoice) => void;
  onChangeTimeId: (id: string) => void;
  onStartBotMatch: (bot: BotProfile) => void;
  onChallengeFriend: (friendUid: string, friendUsername: string) => void;
  onOpenFriendGame: (gameId: string) => void;
  onGoToFriends: () => void;
  onPromptSignIn: () => void;
}

export const PlayHubView: React.FC<PlayHubViewProps> = ({
  mode,
  onChangeMode,
  isGuest,
  cloudProfile,
  profile,
  friendships,
  friendGames,
  selectedSide,
  selectedTimeId,
  onChangeSide,
  onChangeTimeId,
  onStartBotMatch,
  onChallengeFriend,
  onOpenFriendGame,
  onGoToFriends,
  onPromptSignIn,
}) => {
  const [busyGameId, setBusyGameId] = useState<string | null>(null);

  const acceptedFriends = friendships.filter((f) => f.status === 'accepted');
  const activeOrPendingGames = friendGames.filter(
    (g) => g.status === 'invited' || g.status === 'active'
  );

  const handleAcceptInvite = async (gameId: string) => {
    setBusyGameId(gameId);
    try {
      await acceptFriendGameInvite(gameId);
      onOpenFriendGame(gameId);
    } finally {
      setBusyGameId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Mode Switcher Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl sm:text-4xl font-display font-bold text-white tracking-tight text-balance">
            {mode === 'bots' ? 'Play vs Bots' : 'Play with a Friend'}
          </h1>
          <p className="mt-1.5 text-sm sm:text-base text-slate-400">
            {mode === 'bots'
              ? 'Climb the Elo ladder from Jack (200) to Mr. Brilliant (3000) or challenge limited-time Doctor Doom.'
              : 'Challenge an accepted friend to a real-time chess match.'}
          </p>
        </div>

        {/* Play Mode Toggle */}
        <div className="flex items-center gap-1 p-1 bg-[#181B20] border border-white/10 rounded-xl w-fit shrink-0">
          <button
            type="button"
            onClick={() => onChangeMode('bots')}
            className={`px-4 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap cursor-pointer ${
              mode === 'bots'
                ? 'bg-emerald-500 text-[#091510]'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <Bot className="w-4 h-4" />
            Play vs Bots
          </button>
          <button
            type="button"
            onClick={() => onChangeMode('friend')}
            className={`px-4 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap cursor-pointer ${
              mode === 'friend'
                ? 'bg-emerald-500 text-[#091510]'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <Users className="w-4 h-4" />
            Play with a Friend
          </button>
        </div>
      </div>

      {mode === 'bots' ? (
        <BotSelector
          profile={profile}
          selectedSide={selectedSide}
          selectedTimeId={selectedTimeId}
          onChangeSide={onChangeSide}
          onChangeTimeId={onChangeTimeId}
          onStartMatch={onStartBotMatch}
        />
      ) : isGuest || !cloudProfile ? (
        <div className="max-w-2xl mx-auto bg-[#181B20] border border-white/10 rounded-2xl p-8 text-center space-y-4">
          <Users className="w-8 h-8 text-emerald-400 mx-auto" />
          <h2 className="text-2xl font-display font-bold text-white">
            Sign in to play with friends
          </h2>
          <p className="text-sm text-slate-400 leading-relaxed">
            Guest mode lets you play all 11 bots and analyze games locally. Create a free account to add friends by username and play live matches together.
          </p>
          <button
            type="button"
            onClick={onPromptSignIn}
            className="px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-[#091510] text-sm font-semibold transition-colors cursor-pointer"
          >
            Create Account / Sign In
          </button>
        </div>
      ) : (
        <div className="space-y-6 max-w-4xl">
          {/* Match Setup Bar */}
          <div className="bg-[#181B20] border border-white/10 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-400">Your Side:</span>
              <div className="flex items-center gap-1 p-1 bg-[#121418] border border-white/10 rounded-lg">
                {(
                  [
                    { id: 'w', label: 'White' },
                    { id: 'random', label: 'Random' },
                    { id: 'b', label: 'Black' },
                  ] as { id: PlayerSideChoice; label: string }[]
                ).map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => onChangeSide(s.id)}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md cursor-pointer ${
                      selectedSide === s.id
                        ? 'bg-emerald-500 text-[#091510]'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-400">Clock:</span>
              <div className="flex items-center gap-1 p-1 bg-[#121418] border border-white/10 rounded-lg">
                {TIME_CONTROLS.map((tc: TimeControlOption) => (
                  <button
                    key={tc.id}
                    type="button"
                    onClick={() => onChangeTimeId(tc.id)}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md cursor-pointer ${
                      selectedTimeId === tc.id
                        ? 'bg-[#262B34] text-white'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {tc.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Incoming / Active Friend Games */}
          {activeOrPendingGames.length > 0 && (
            <section className="bg-[#181B20] border border-emerald-500/30 rounded-2xl p-6 space-y-4">
              <h2 className="text-base font-display font-semibold text-white">
                Active &amp; Pending Friend Matches
              </h2>
              <div className="divide-y divide-white/10">
                {activeOrPendingGames.map((g) => {
                  const isWhite = g.whiteUid === cloudProfile.uid;
                  const oppName = isWhite ? g.blackUsername : g.whiteUsername;
                  const isIncomingInvite =
                    g.status === 'invited' && g.opponentUid === cloudProfile.uid;

                  return (
                    <div
                      key={g.id}
                      className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-4"
                    >
                      <div>
                        <p className="text-sm font-semibold text-white">
                          vs @{oppName}
                        </p>
                        <p className="text-xs text-slate-400">
                          {g.status === 'active'
                            ? `In progress · ${g.turn === (isWhite ? 'w' : 'b') ? 'Your turn' : "Opponent's turn"}`
                            : isIncomingInvite
                            ? 'Incoming match challenge'
                            : 'Waiting for opponent to accept'}
                        </p>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {isIncomingInvite ? (
                          <>
                            <button
                              type="button"
                              disabled={busyGameId === g.id}
                              onClick={() => handleAcceptInvite(g.id)}
                              className="px-3.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-[#091510] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                            >
                              <Check className="w-3.5 h-3.5" />
                              Accept &amp; Play
                            </button>
                            <button
                              type="button"
                              onClick={() => declineFriendGameInvite(g.id)}
                              className="px-3 py-1.5 rounded-lg bg-[#242932] hover:bg-rose-500/20 text-xs text-slate-300 hover:text-rose-300 inline-flex items-center gap-1 cursor-pointer"
                            >
                              <X className="w-3.5 h-3.5" />
                              Decline
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            onClick={() => onOpenFriendGame(g.id)}
                            className="px-4 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-[#091510] text-xs font-semibold cursor-pointer"
                          >
                            Open Board
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* Accepted Friends Ready to Challenge */}
          <section className="bg-[#181B20] border border-white/10 rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-display font-semibold text-white">
                Challenge an Accepted Friend
              </h2>
              <button
                type="button"
                onClick={onGoToFriends}
                className="text-xs font-medium text-emerald-400 hover:underline cursor-pointer"
              >
                Manage Friends
              </button>
            </div>

            {acceptedFriends.length === 0 ? (
              <div className="py-6 text-center space-y-3">
                <p className="text-sm text-slate-400">
                  You do not have any accepted friends yet. Add a friend by username first!
                </p>
                <button
                  type="button"
                  onClick={onGoToFriends}
                  className="px-4 py-2 rounded-lg bg-[#242932] hover:bg-emerald-500 hover:text-[#091510] text-xs font-semibold text-white transition-colors cursor-pointer"
                >
                  Go to Friends
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {acceptedFriends.map((f) => {
                  const isUser1 = f.user1Uid === cloudProfile.uid;
                  const friendUid = isUser1 ? f.user2Uid : f.user1Uid;
                  const friendUsername = isUser1 ? f.user2Username : f.user1Username;

                  return (
                    <div
                      key={f.id}
                      className="flex items-center justify-between gap-3 p-4 rounded-xl bg-[#121418] border border-white/10"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-white truncate">
                          @{friendUsername}
                        </p>
                        <p className="text-xs text-slate-400">Ready to play</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onChallengeFriend(friendUid, friendUsername)}
                        className="px-3.5 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-[#091510] text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
                      >
                        <Swords className="w-3.5 h-3.5" />
                        Pair Up
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
};
