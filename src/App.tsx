import React, { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, signOut, User as FirebaseUser } from 'firebase/auth';
import { collection, limit, onSnapshot, query, where } from 'firebase/firestore';
import {
  auth,
  db,
  handleFirestoreError,
  OperationType,
  testFirestoreConnection,
} from './firebase';
import {
  BoardThemeId,
  BotProfile,
  CloudUserProfile,
  FriendGameDoc,
  FriendshipDoc,
  GameEndSummary,
  PageThemeId,
  PieceStyleId,
  PlayerProfile,
  PlayerSideChoice,
} from './types/chess';
import {
  BOTS,
  DEFAULT_PLAYER_PROFILE,
  applyMatchResult,
  loadGuestProfile,
  saveGuestProfile,
} from './data/bots';
import {
  PAGE_THEMES,
  loadSavedAppearancePrefs,
  saveAppearancePrefs,
} from './data/themes';
import {
  createFriendGameInvite,
  fetchCloudMatches,
  fetchUserProfile,
  saveCloudMatchAndElo,
} from './services/chessService';
import { AuthGate } from './components/AuthGate';
import { PieceStyleProvider } from './components/ChessPieces';
import { MeProfileView } from './components/MeProfileView';
import { PlayHubView, PlayMode } from './components/PlayHubView';
import { FriendsView } from './components/FriendsView';
import { LearnView } from './components/LearnView';
import { AnalysisView } from './components/AnalysisView';
import { EloHistoryView } from './components/EloHistoryView';
import { GameArena } from './components/GameArena';
import { FriendGameArena } from './components/FriendGameArena';

type TopTab = 'me' | 'play' | 'friends' | 'learn' | 'analysis' | 'history';

function resolveSide(choice: PlayerSideChoice): 'w' | 'b' {
  if (choice === 'w' || choice === 'b') return choice;
  return Math.random() < 0.5 ? 'w' : 'b';
}

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [cloudProfile, setCloudProfile] = useState<CloudUserProfile | null>(null);
  const [isGuest, setIsGuest] = useState<boolean>(false);
  const [showAuthScreen, setShowAuthScreen] = useState<boolean>(true);

  const [profile, setProfile] = useState<PlayerProfile>(() => loadGuestProfile());
  const [friendships, setFriendships] = useState<FriendshipDoc[]>([]);
  const [friendGames, setFriendGames] = useState<FriendGameDoc[]>([]);

  const [activeTab, setActiveTab] = useState<TopTab>('play');
  const [playMode, setPlayMode] = useState<PlayMode>('bots');
  const [selectedSide, setSelectedSide] = useState<PlayerSideChoice>('w');
  const [selectedTimeId, setSelectedTimeId] = useState<string>('unlimited');

  const [activeBotMatch, setActiveBotMatch] = useState<{
    matchKey: number;
    bot: BotProfile;
    playerColor: 'w' | 'b';
    timeControlId: string;
  } | null>(null);

  const [activeFriendGameId, setActiveFriendGameId] = useState<string | null>(null);
  const [analysisSeedMoves, setAnalysisSeedMoves] = useState<string>('');
  const [analysisKey, setAnalysisKey] = useState<number>(1);

  // Test Firestore connectivity once on startup
  useEffect(() => {
    testFirestoreConnection();
  }, []);

  // Auth readiness gate
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (user) {
        setIsGuest(false);
        const cp = await fetchUserProfile(user.uid);
        setCloudProfile(cp);
        if (cp) {
          setShowAuthScreen(false);
          const cloudMatches = await fetchCloudMatches(user.uid);
          const savedPrefs = loadSavedAppearancePrefs(user.uid);
          setProfile((prev) => ({
            ...prev,
            ...(savedPrefs ?? {}),
            elo: cp.elo,
            peakElo: cp.peakElo,
            gamesPlayed: cp.gamesPlayed,
            wins: cp.wins,
            draws: cp.draws,
            losses: cp.losses,
            beatenBotIds: cp.beatenBotIds,
            matchHistory: cloudMatches,
          }));
        } else {
          setShowAuthScreen(true);
        }
      } else {
        setCloudProfile(null);
        setFriendships([]);
        setFriendGames([]);
      }
      setAuthReady(true);
    });
    return unsub;
  }, []);

  // Live Firestore listeners for friendships and friend games (authenticated users only)
  useEffect(() => {
    if (!authReady || !firebaseUser || !cloudProfile) return;
    const uid = firebaseUser.uid;

    const friendshipsPath = 'friendships';
    const fQuery = query(
      collection(db, friendshipsPath),
      where('participants', 'array-contains', uid),
      limit(50)
    );
    const unsubFriends = onSnapshot(
      fQuery,
      (snap) => {
        const list: FriendshipDoc[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            user1Uid: String(data.user1Uid),
            user2Uid: String(data.user2Uid),
            user1Username: String(data.user1Username),
            user2Username: String(data.user2Username),
            participants: Array.isArray(data.participants)
              ? data.participants.map(String)
              : [],
            requesterUid: String(data.requesterUid),
            recipientUid: String(data.recipientUid),
            status: data.status === 'accepted' ? 'accepted' : 'pending',
            createdAtMs: data.createdAt?.toMillis ? data.createdAt.toMillis() : 0,
          };
        });
        setFriendships(list.sort((a, b) => b.createdAtMs - a.createdAtMs));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, friendshipsPath)
    );

    const gamesPath = 'games';
    const gQuery = query(
      collection(db, gamesPath),
      where('participants', 'array-contains', uid),
      limit(30)
    );
    const unsubGames = onSnapshot(
      gQuery,
      (snap) => {
        const list: FriendGameDoc[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            creatorUid: String(data.creatorUid),
            opponentUid: String(data.opponentUid),
            friendshipId: String(data.friendshipId),
            participants: Array.isArray(data.participants)
              ? data.participants.map(String)
              : [],
            whiteUid: String(data.whiteUid),
            blackUid: String(data.blackUid),
            whiteUsername: String(data.whiteUsername),
            blackUsername: String(data.blackUsername),
            whiteElo: Number(data.whiteElo ?? 400),
            blackElo: Number(data.blackElo ?? 400),
            status: data.status,
            fen: String(data.fen),
            turn: data.turn === 'b' ? 'b' : 'w',
            movesStr: String(data.movesStr ?? ''),
            lastMoveFrom: String(data.lastMoveFrom ?? ''),
            lastMoveTo: String(data.lastMoveTo ?? ''),
            timeControlId: String(data.timeControlId ?? 'unlimited'),
            whiteTimeMs: Number(data.whiteTimeMs ?? 0),
            blackTimeMs: Number(data.blackTimeMs ?? 0),
            winnerUid: String(data.winnerUid ?? ''),
            result: data.result,
            endReason: String(data.endReason ?? ''),
          };
        });
        setFriendGames(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, gamesPath)
    );

    return () => {
      unsubFriends();
      unsubGames();
    };
  }, [authReady, firebaseUser, cloudProfile]);

  const updatePreferences = useCallback(
    (updater: (prev: PlayerProfile) => PlayerProfile) => {
      setProfile((prev) => {
        const next = updater(prev);
        saveAppearancePrefs(
          {
            boardTheme: next.boardTheme,
            pieceStyle: next.pieceStyle,
            pageTheme: next.pageTheme,
            unlockedDoomReward: Boolean(next.unlockedDoomReward),
            soundEnabled: next.soundEnabled,
            showEvalBar: next.showEvalBar,
          },
          cloudProfile?.uid ?? null
        );
        if (isGuest || !cloudProfile) {
          saveGuestProfile(next);
        }
        return next;
      });
    },
    [cloudProfile, isGuest]
  );

  const handleContinueAsGuest = () => {
    setIsGuest(true);
    setShowAuthScreen(false);
    setProfile(loadGuestProfile());
    setActiveTab('play');
  };

  const handleProfileCreated = (created: CloudUserProfile) => {
    setCloudProfile(created);
    setIsGuest(false);
    setShowAuthScreen(false);
    setProfile((prev) => ({
      ...DEFAULT_PLAYER_PROFILE,
      boardTheme: prev.boardTheme,
      pieceStyle: prev.pieceStyle,
      pageTheme: prev.pageTheme,
      unlockedDoomReward: prev.unlockedDoomReward,
      soundEnabled: prev.soundEnabled,
      showEvalBar: prev.showEvalBar,
    }));
    setActiveTab('play');
  };

  const handleSignOut = async () => {
    await signOut(auth);
    setCloudProfile(null);
    setIsGuest(false);
    setActiveBotMatch(null);
    setActiveFriendGameId(null);
    setShowAuthScreen(true);
  };

  const handleStartBotMatch = useCallback(
    (bot: BotProfile) => {
      setActiveFriendGameId(null);
      setActiveBotMatch({
        matchKey: Date.now(),
        bot,
        playerColor: resolveSide(selectedSide),
        timeControlId: selectedTimeId,
      });
      setActiveTab('play');
    },
    [selectedSide, selectedTimeId]
  );

  const handleQuickMatch = () => {
    const eligibleBots = BOTS.filter((b) => b.elo >= profile.elo);
    const pool = eligibleBots.length > 0 ? eligibleBots : BOTS;
    const sorted = [...pool].sort(
      (a, b) => Math.abs(a.elo - profile.elo) - Math.abs(b.elo - profile.elo)
    );
    const unbeatenNear = sorted.find(
      (b) => !profile.beatenBotIds.includes(b.id) && (profile.botRecords[b.id]?.wins ?? 0) === 0
    );
    handleStartBotMatch(unbeatenNear ?? sorted[0]);
  };

  const handleFinishBotMatch = useCallback(
    (
      result: 'win' | 'draw' | 'loss',
      reason: string,
      movesCount: number,
      movesStr: string
    ): GameEndSummary => {
      const match = activeBotMatch!;
      const applied = applyMatchResult(
        profile,
        { id: match.bot.id, name: match.bot.name, elo: match.bot.elo, type: 'bot' },
        match.playerColor,
        result,
        reason,
        movesStr,
        movesCount
      );

      setProfile(applied.updatedProfile);
      if (isGuest || !cloudProfile) {
        saveGuestProfile(applied.updatedProfile);
      } else {
        saveCloudMatchAndElo(
          cloudProfile.uid,
          {
            elo: applied.updatedProfile.elo,
            peakElo: applied.updatedProfile.peakElo,
            gamesPlayed: applied.updatedProfile.gamesPlayed,
            wins: applied.updatedProfile.wins,
            draws: applied.updatedProfile.draws,
            losses: applied.updatedProfile.losses,
            beatenBotIds: applied.updatedProfile.beatenBotIds,
          },
          applied.entry
        );
      }

      return {
        result,
        reason,
        eloBefore: applied.eloBefore,
        eloAfter: applied.eloAfter,
        delta: applied.delta,
        movesCount,
        opponentName: match.bot.name,
        movesStr,
      };
    },
    [activeBotMatch, cloudProfile, isGuest, profile]
  );

  const handleChallengeFriend = async (friendUid: string, friendUsername: string) => {
    if (!cloudProfile) return;
    const gameId = await createFriendGameInvite({
      myProfile: cloudProfile,
      friendUid,
      friendUsername,
      sideChoice: selectedSide,
      timeControlId: selectedTimeId,
    });
    setActiveBotMatch(null);
    setActiveFriendGameId(gameId);
    setActiveTab('play');
  };

  const handleRecordCompletedFriendGame = useCallback(
    (game: FriendGameDoc) => {
      if (!cloudProfile) return;
      const isWhite = game.whiteUid === cloudProfile.uid;
      const myColor: 'w' | 'b' = isWhite ? 'w' : 'b';
      const oppName = isWhite ? game.blackUsername : game.whiteUsername;
      const oppElo = isWhite ? game.blackElo : game.whiteElo;

      let result: 'win' | 'draw' | 'loss' = 'draw';
      if (game.result === 'white') result = isWhite ? 'win' : 'loss';
      else if (game.result === 'black') result = !isWhite ? 'win' : 'loss';

      const movesCount = game.movesStr ? game.movesStr.trim().split(/\s+/).length : 0;
      const applied = applyMatchResult(
        profile,
        { name: oppName, elo: oppElo, type: 'friend' },
        myColor,
        result,
        game.endReason || 'Game finished',
        game.movesStr,
        movesCount
      );

      setProfile(applied.updatedProfile);
      saveCloudMatchAndElo(
        cloudProfile.uid,
        {
          elo: applied.updatedProfile.elo,
          peakElo: applied.updatedProfile.peakElo,
          gamesPlayed: applied.updatedProfile.gamesPlayed,
          wins: applied.updatedProfile.wins,
          draws: applied.updatedProfile.draws,
          losses: applied.updatedProfile.losses,
          beatenBotIds: applied.updatedProfile.beatenBotIds,
        },
        applied.entry
      );
    },
    [cloudProfile, profile]
  );

  const openMovesInAnalysis = (movesStr: string) => {
    setActiveBotMatch(null);
    setActiveFriendGameId(null);
    setAnalysisSeedMoves(movesStr);
    setAnalysisKey((k) => k + 1);
    setActiveTab('analysis');
  };

  const isDoomUnlocked = Boolean(
    profile.unlockedDoomReward ||
      profile.beatenBotIds.includes('doctor-doom') ||
      (profile.botRecords['doctor-doom']?.wins ?? 0) > 0
  );

  const effectivePageTheme: PageThemeId =
    PAGE_THEMES[profile.pageTheme]?.exclusive === 'doctor-doom' && !isDoomUnlocked
      ? 'obsidian'
      : profile.pageTheme ?? 'obsidian';

  useEffect(() => {
    document.documentElement.setAttribute('data-page-theme', effectivePageTheme);
  }, [effectivePageTheme]);

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#121417] text-slate-400 flex items-center justify-center text-sm">
        Loading Chess Ultimate...
      </div>
    );
  }

  const needsUsernameSetup = Boolean(firebaseUser && !cloudProfile);

  if (showAuthScreen || needsUsernameSetup) {
    return (
      <AuthGate
        needsUsernameSetup={needsUsernameSetup}
        firebaseUid={firebaseUser?.uid ?? null}
        onProfileCreated={handleProfileCreated}
        onContinueAsGuest={handleContinueAsGuest}
        onCancelUsernameSetup={handleSignOut}
      />
    );
  }

  const incomingFriendRequestsCount = friendships.filter(
    (f) => f.status === 'pending' && cloudProfile && f.recipientUid === cloudProfile.uid
  ).length;

  const acceptedFriendsCount = friendships.filter((f) => f.status === 'accepted').length;

  const handleSelectNav = (tab: TopTab) => {
    if (tab !== 'play') {
      setActiveBotMatch(null);
      setActiveFriendGameId(null);
    }
    setActiveTab(tab);
  };

  return (
    <PieceStyleProvider styleId={profile.pieceStyle}>
      <div className="min-h-screen flex flex-col bg-[#121417] text-[#F1F3F5] theme-app-shell">
      {/* Strict 3-Zone Top Bar */}
      <header className="border-b border-white/10 bg-[#15181C]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Brand Logo & Wordmark */}
          <button
            type="button"
            onClick={() => {
              setActiveBotMatch(null);
              setActiveFriendGameId(null);
              setActiveTab('play');
            }}
            className="inline-flex items-center gap-2.5 text-lg font-display font-bold tracking-tight text-white whitespace-nowrap shrink-0 cursor-pointer"
          >
            <img
              src="/assets/aistudio/N_vrh_bez_n_zvu_1__418ed86d.jpg"
              alt="Chess Ultimate logo"
              referrerPolicy="no-referrer"
              className="w-8 h-8 rounded-lg object-cover border border-white/15 shrink-0"
            />
            <span>Chess Ultimate</span>
          </button>

          {/* Zone 2: 6 Requested Navigation Categories */}
          <nav className="hidden md:flex items-center gap-5 lg:gap-7 text-sm font-medium">
            <button
              type="button"
              onClick={() => handleSelectNav('me')}
              className={`whitespace-nowrap shrink-0 transition-colors cursor-pointer py-1 border-b-2 ${
                activeTab === 'me'
                  ? 'text-white border-emerald-400'
                  : 'text-slate-400 border-transparent hover:text-white'
              }`}
            >
              Me
            </button>

            <button
              type="button"
              onClick={() => handleSelectNav('play')}
              className={`whitespace-nowrap shrink-0 transition-colors cursor-pointer py-1 border-b-2 ${
                activeTab === 'play'
                  ? 'text-white border-emerald-400'
                  : 'text-slate-400 border-transparent hover:text-white'
              }`}
            >
              Play
            </button>

            <button
              type="button"
              onClick={() => handleSelectNav('friends')}
              className={`whitespace-nowrap shrink-0 transition-colors cursor-pointer py-1 border-b-2 ${
                activeTab === 'friends'
                  ? 'text-white border-emerald-400'
                  : 'text-slate-400 border-transparent hover:text-white'
              }`}
            >
              Friends{incomingFriendRequestsCount > 0 ? ` (${incomingFriendRequestsCount})` : ''}
            </button>

            <button
              type="button"
              onClick={() => handleSelectNav('learn')}
              className={`whitespace-nowrap shrink-0 transition-colors cursor-pointer py-1 border-b-2 ${
                activeTab === 'learn'
                  ? 'text-white border-emerald-400'
                  : 'text-slate-400 border-transparent hover:text-white'
              }`}
            >
              Learn
            </button>

            <button
              type="button"
              onClick={() => handleSelectNav('analysis')}
              className={`whitespace-nowrap shrink-0 transition-colors cursor-pointer py-1 border-b-2 ${
                activeTab === 'analysis'
                  ? 'text-white border-emerald-400'
                  : 'text-slate-400 border-transparent hover:text-white'
              }`}
            >
              Analysis
            </button>

            <button
              type="button"
              onClick={() => handleSelectNav('history')}
              className={`whitespace-nowrap shrink-0 transition-colors cursor-pointer py-1 border-b-2 ${
                activeTab === 'history'
                  ? 'text-white border-emerald-400'
                  : 'text-slate-400 border-transparent hover:text-white'
              }`}
            >
              Match History
            </button>
          </nav>

          {/* Zone 3: Single Primary Action */}
          <div className="shrink-0">
            <button
              type="button"
              onClick={handleQuickMatch}
              className="px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-[#091510] text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Quick Match
            </button>
          </div>
        </div>

        {/* Mobile Nav Strip */}
        <div className="md:hidden border-t border-white/5 px-4 py-2 flex items-center gap-5 overflow-x-auto text-xs font-medium">
          {(
            [
              { id: 'me', label: 'Me' },
              { id: 'play', label: 'Play' },
              {
                id: 'friends',
                label: `Friends${incomingFriendRequestsCount > 0 ? ` (${incomingFriendRequestsCount})` : ''}`,
              },
              { id: 'learn', label: 'Learn' },
              { id: 'analysis', label: 'Analysis' },
              { id: 'history', label: 'Match History' },
            ] as { id: TopTab; label: string }[]
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelectNav(item.id)}
              className={`whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === item.id ? 'text-emerald-400' : 'text-slate-400'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-8">
        {activeTab === 'me' && (
          <MeProfileView
            isGuest={isGuest}
            cloudProfile={cloudProfile}
            profile={profile}
            friendsCount={acceptedFriendsCount}
            onPromptSignIn={() => setShowAuthScreen(true)}
            onSignOut={handleSignOut}
            onResetGuestProfile={() => {
              saveGuestProfile(DEFAULT_PLAYER_PROFILE);
              saveAppearancePrefs({
                boardTheme: DEFAULT_PLAYER_PROFILE.boardTheme,
                pieceStyle: DEFAULT_PLAYER_PROFILE.pieceStyle,
                pageTheme: DEFAULT_PLAYER_PROFILE.pageTheme,
                unlockedDoomReward: false,
                soundEnabled: DEFAULT_PLAYER_PROFILE.soundEnabled,
                showEvalBar: DEFAULT_PLAYER_PROFILE.showEvalBar,
              });
              setProfile(DEFAULT_PLAYER_PROFILE);
            }}
            onGoToPlay={() => setActiveTab('play')}
            onChangeBoardTheme={(boardTheme: BoardThemeId) =>
              updatePreferences((p) => ({ ...p, boardTheme }))
            }
            onChangePieceStyle={(pieceStyle: PieceStyleId) =>
              updatePreferences((p) => ({ ...p, pieceStyle }))
            }
            onChangePageTheme={(pageTheme: PageThemeId) =>
              updatePreferences((p) => ({ ...p, pageTheme }))
            }
            onUnlockDoomReward={() =>
              updatePreferences((p) => ({
                ...p,
                unlockedDoomReward: true,
                pieceStyle: 'dr-doom',
                boardTheme: 'latveria',
                pageTheme: 'latveria-doom',
              }))
            }
          />
        )}

        {activeTab === 'play' && activeBotMatch && (
          <PieceStyleProvider
            styleId={
              activeBotMatch.bot.id === 'doctor-doom'
                ? 'dr-doom'
                : profile.pieceStyle
            }
          >
            <GameArena
              key={activeBotMatch.matchKey}
              bot={activeBotMatch.bot}
              playerColor={activeBotMatch.playerColor}
              timeControlId={activeBotMatch.timeControlId}
              profile={profile}
              onChangeBoardTheme={(boardTheme: BoardThemeId) =>
                updatePreferences((p) => ({ ...p, boardTheme }))
              }
              onToggleSound={() =>
                updatePreferences((p) => ({ ...p, soundEnabled: !p.soundEnabled }))
              }
              onToggleEvalBar={() =>
                updatePreferences((p) => ({ ...p, showEvalBar: !p.showEvalBar }))
              }
              onEquipDoomRewards={() =>
                updatePreferences((p) => ({
                  ...p,
                  unlockedDoomReward: true,
                  pieceStyle: 'dr-doom',
                  boardTheme: 'latveria',
                  pageTheme: 'latveria-doom',
                }))
              }
              onFinishMatch={handleFinishBotMatch}
              onAnalyzeGame={openMovesInAnalysis}
              onStartRematch={() =>
                setActiveBotMatch({
                  ...activeBotMatch,
                  matchKey: Date.now(),
                  playerColor: resolveSide(selectedSide),
                })
              }
              onExitArena={() => setActiveBotMatch(null)}
            />
          </PieceStyleProvider>
        )}

        {activeTab === 'play' && activeFriendGameId && cloudProfile && (
          <FriendGameArena
            gameId={activeFriendGameId}
            myProfile={cloudProfile}
            boardTheme={profile.boardTheme}
            soundEnabled={profile.soundEnabled}
            onRecordCompletedGame={handleRecordCompletedFriendGame}
            onAnalyzeFinishedGame={openMovesInAnalysis}
            onExit={() => setActiveFriendGameId(null)}
          />
        )}

        {activeTab === 'play' && !activeBotMatch && !activeFriendGameId && (
          <PlayHubView
            mode={playMode}
            onChangeMode={setPlayMode}
            isGuest={isGuest}
            cloudProfile={cloudProfile}
            profile={profile}
            friendships={friendships}
            friendGames={friendGames}
            selectedSide={selectedSide}
            selectedTimeId={selectedTimeId}
            onChangeSide={setSelectedSide}
            onChangeTimeId={setSelectedTimeId}
            onStartBotMatch={handleStartBotMatch}
            onChallengeFriend={handleChallengeFriend}
            onOpenFriendGame={(id) => {
              setActiveBotMatch(null);
              setActiveFriendGameId(id);
            }}
            onGoToFriends={() => setActiveTab('friends')}
            onPromptSignIn={() => setShowAuthScreen(true)}
          />
        )}

        {activeTab === 'friends' && (
          <FriendsView
            isGuest={isGuest}
            cloudProfile={cloudProfile}
            friendships={friendships}
            onChallengeFriend={handleChallengeFriend}
            onPromptSignIn={() => setShowAuthScreen(true)}
          />
        )}

        {activeTab === 'learn' && (
          <LearnView
            boardTheme={profile.boardTheme}
            soundEnabled={profile.soundEnabled}
          />
        )}

        {activeTab === 'analysis' && (
          <AnalysisView
            key={analysisKey}
            initialMovesStr={analysisSeedMoves}
            boardTheme={profile.boardTheme}
            soundEnabled={profile.soundEnabled}
          />
        )}

        {activeTab === 'history' && (
          <EloHistoryView
            profile={profile}
            onAnalyzeMatch={openMovesInAnalysis}
            onJumpToPlay={() => setActiveTab('play')}
          />
        )}
      </main>

      <footer className="border-t border-white/5 py-5 text-center text-xs text-slate-500">
        Chess Ultimate · 11 Bots (200–3000 Elo) · Online Friends &amp; Move Analysis
      </footer>
      </div>
    </PieceStyleProvider>
  );
}
