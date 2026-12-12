import { Chess } from 'chess.js';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  CloudUserProfile,
  FriendGameDoc,
  FriendshipDoc,
  MatchHistoryEntry,
  PlayerSideChoice,
} from '../types/chess';
import { INITIAL_PLAYER_ELO, TIME_CONTROLS } from '../data/bots';

export const USERNAME_REGEX = /^[a-zA-Z0-9_]{3,20}$/;

export function getDeterministicFriendshipId(uidA: string, uidB: string): string {
  return uidA < uidB ? `${uidA}_${uidB}` : `${uidB}_${uidA}`;
}

export async function fetchUserProfile(uid: string): Promise<CloudUserProfile | null> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) return null;
    const d = snap.data();
    return {
      uid: String(d.uid),
      username: String(d.username),
      usernameLower: String(d.usernameLower),
      elo: Number(d.elo ?? INITIAL_PLAYER_ELO),
      peakElo: Number(d.peakElo ?? INITIAL_PLAYER_ELO),
      gamesPlayed: Number(d.gamesPlayed ?? 0),
      wins: Number(d.wins ?? 0),
      draws: Number(d.draws ?? 0),
      losses: Number(d.losses ?? 0),
      beatenBotIds: Array.isArray(d.beatenBotIds) ? d.beatenBotIds.map(String) : [],
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function claimUsernameAndCreateProfile(
  uid: string,
  rawUsername: string
): Promise<CloudUserProfile> {
  const username = rawUsername.trim();
  if (!USERNAME_REGEX.test(username)) {
    throw new Error('Username must be 3-20 characters using letters, numbers, or underscores.');
  }
  const usernameLower = username.toLowerCase();

  try {
    const existingClaim = await getDoc(doc(db, 'usernames', usernameLower));
    if (existingClaim.exists()) {
      throw new Error('That username is already taken. Please choose another one.');
    }

    const batch = writeBatch(db);
    batch.set(doc(db, 'usernames', usernameLower), {
      uid,
      username,
      createdAt: serverTimestamp(),
    });
    batch.set(doc(db, 'users', uid), {
      uid,
      username,
      usernameLower,
      elo: INITIAL_PLAYER_ELO,
      peakElo: INITIAL_PLAYER_ELO,
      gamesPlayed: 0,
      wins: 0,
      draws: 0,
      losses: 0,
      beatenBotIds: [],
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    await batch.commit();
    return {
      uid,
      username,
      usernameLower,
      elo: INITIAL_PLAYER_ELO,
      peakElo: INITIAL_PLAYER_ELO,
      gamesPlayed: 0,
      wins: 0,
      draws: 0,
      losses: 0,
      beatenBotIds: [],
    };
  } catch (err) {
    if (err instanceof Error && err.message.includes('already taken')) {
      throw err;
    }
    handleFirestoreError(err, OperationType.WRITE, `users/${uid}`);
  }
}

export async function saveCloudMatchAndElo(
  uid: string,
  nextStats: {
    elo: number;
    peakElo: number;
    gamesPlayed: number;
    wins: number;
    draws: number;
    losses: number;
    beatenBotIds: string[];
  },
  entry: MatchHistoryEntry
): Promise<void> {
  try {
    await updateDoc(doc(db, 'users', uid), {
      elo: nextStats.elo,
      peakElo: nextStats.peakElo,
      gamesPlayed: nextStats.gamesPlayed,
      wins: nextStats.wins,
      draws: nextStats.draws,
      losses: nextStats.losses,
      beatenBotIds: nextStats.beatenBotIds.slice(0, 20),
      updatedAt: serverTimestamp(),
    });

    const matchRef = doc(collection(db, 'users', uid, 'matches'));
    await setDoc(matchRef, {
      ownerUid: uid,
      opponentName: entry.opponentName.slice(0, 40),
      opponentType: entry.opponentType,
      opponentElo: entry.opponentElo,
      playerColor: entry.playerColor,
      result: entry.result,
      reason: entry.reason.slice(0, 80),
      eloBefore: entry.eloBefore,
      eloAfter: entry.eloAfter,
      delta: Math.max(-200, Math.min(200, entry.delta)),
      movesStr: entry.movesStr.slice(0, 4000),
      movesCount: entry.movesCount,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `users/${uid}/matches`);
  }
}

export async function fetchCloudMatches(uid: string): Promise<MatchHistoryEntry[]> {
  const path = `users/${uid}/matches`;
  try {
    const q = query(
      collection(db, 'users', uid, 'matches'),
      where('ownerUid', '==', uid),
      limit(50)
    );
    const snap = await getDocs(q);
    const list: MatchHistoryEntry[] = snap.docs.map((d) => {
      const data = d.data();
      const ts = data.createdAt?.toMillis ? data.createdAt.toMillis() : Date.now();
      return {
        id: d.id,
        timestamp: ts,
        opponentName: String(data.opponentName ?? 'Opponent'),
        opponentType: data.opponentType === 'friend' ? 'friend' : 'bot',
        opponentElo: Number(data.opponentElo ?? 400),
        playerColor: data.playerColor === 'b' ? 'b' : 'w',
        result:
          data.result === 'win' || data.result === 'draw' ? data.result : 'loss',
        reason: String(data.reason ?? 'Game Over'),
        eloBefore: Number(data.eloBefore ?? 400),
        eloAfter: Number(data.eloAfter ?? 400),
        delta: Number(data.delta ?? 0),
        movesStr: String(data.movesStr ?? ''),
        movesCount: Number(data.movesCount ?? 0),
      };
    });
    return list.sort((a, b) => b.timestamp - a.timestamp);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function sendFriendRequestByUsername(
  myProfile: CloudUserProfile,
  targetUsernameRaw: string
): Promise<string> {
  const clean = targetUsernameRaw.trim();
  if (!USERNAME_REGEX.test(clean)) {
    throw new Error('Enter a valid username (3-20 letters, numbers, or underscores).');
  }
  const targetLower = clean.toLowerCase();
  if (targetLower === myProfile.usernameLower) {
    throw new Error('You cannot add yourself as a friend.');
  }

  try {
    const claimSnap = await getDoc(doc(db, 'usernames', targetLower));
    if (!claimSnap.exists()) {
      throw new Error(`No player found with username "${clean}".`);
    }
    const targetUid = String(claimSnap.data().uid);
    const targetUsername = String(claimSnap.data().username);

    const friendshipId = getDeterministicFriendshipId(myProfile.uid, targetUid);
    const existingSnap = await getDoc(doc(db, 'friendships', friendshipId));
    if (existingSnap.exists()) {
      const status = existingSnap.data().status;
      if (status === 'accepted') {
        throw new Error(`You are already friends with ${targetUsername}.`);
      }
      throw new Error(`A friend request with ${targetUsername} is already pending.`);
    }

    const user1IsMe = myProfile.uid < targetUid;
    await setDoc(doc(db, 'friendships', friendshipId), {
      user1Uid: user1IsMe ? myProfile.uid : targetUid,
      user2Uid: user1IsMe ? targetUid : myProfile.uid,
      user1Username: user1IsMe ? myProfile.username : targetUsername,
      user2Username: user1IsMe ? targetUsername : myProfile.username,
      participants: user1IsMe
        ? [myProfile.uid, targetUid]
        : [targetUid, myProfile.uid],
      requesterUid: myProfile.uid,
      recipientUid: targetUid,
      status: 'pending',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    return targetUsername;
  } catch (err) {
    if (
      err instanceof Error &&
      (err.message.includes('No player found') ||
        err.message.includes('already friends') ||
        err.message.includes('already pending') ||
        err.message.includes('yourself'))
    ) {
      throw err;
    }
    handleFirestoreError(err, OperationType.WRITE, 'friendships');
  }
}

export async function acceptFriendRequest(friendshipId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'friendships', friendshipId), {
      status: 'accepted',
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `friendships/${friendshipId}`);
  }
}

export async function removeOrDeclineFriendship(friendshipId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'friendships', friendshipId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `friendships/${friendshipId}`);
  }
}

export async function createFriendGameInvite(params: {
  myProfile: CloudUserProfile;
  friendUid: string;
  friendUsername: string;
  sideChoice: PlayerSideChoice;
  timeControlId: string;
}): Promise<string> {
  const { myProfile, friendUid, friendUsername, sideChoice, timeControlId } = params;
  const friendshipId = getDeterministicFriendshipId(myProfile.uid, friendUid);

  try {
    const friendSnap = await getDoc(doc(db, 'users', friendUid));
    const friendElo = friendSnap.exists()
      ? Number(friendSnap.data().elo ?? INITIAL_PLAYER_ELO)
      : INITIAL_PLAYER_ELO;

    const myIsWhite =
      sideChoice === 'w' ? true : sideChoice === 'b' ? false : Math.random() < 0.5;

    const tc = TIME_CONTROLS.find((t) => t.id === timeControlId) ?? TIME_CONTROLS[0];
    const startMs = tc.initialSeconds ? tc.initialSeconds * 1000 : 0;

    const gameRef = doc(collection(db, 'games'));
    await setDoc(gameRef, {
      creatorUid: myProfile.uid,
      opponentUid: friendUid,
      friendshipId,
      participants: [myProfile.uid, friendUid],
      whiteUid: myIsWhite ? myProfile.uid : friendUid,
      blackUid: myIsWhite ? friendUid : myProfile.uid,
      whiteUsername: myIsWhite ? myProfile.username : friendUsername,
      blackUsername: myIsWhite ? friendUsername : myProfile.username,
      whiteElo: myIsWhite ? myProfile.elo : friendElo,
      blackElo: myIsWhite ? friendElo : myProfile.elo,
      status: 'invited',
      fen: new Chess().fen(),
      turn: 'w',
      movesStr: '',
      lastMoveFrom: '',
      lastMoveTo: '',
      timeControlId,
      whiteTimeMs: startMs,
      blackTimeMs: startMs,
      winnerUid: '',
      result: 'ongoing',
      endReason: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    return gameRef.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'games');
  }
}

export async function acceptFriendGameInvite(gameId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'games', gameId), {
      status: 'active',
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `games/${gameId}`);
  }
}

export async function declineFriendGameInvite(gameId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'games', gameId), {
      status: 'declined',
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `games/${gameId}`);
  }
}

export async function submitFriendGameMove(
  game: FriendGameDoc,
  payload: {
    fen: string;
    turn: 'w' | 'b';
    movesStr: string;
    lastMoveFrom: string;
    lastMoveTo: string;
    whiteTimeMs: number;
    blackTimeMs: number;
    status: 'active' | 'finished';
    result: 'ongoing' | 'white' | 'black' | 'draw';
    winnerUid: string;
    endReason: string;
  }
): Promise<void> {
  try {
    await updateDoc(doc(db, 'games', game.id), {
      ...payload,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `games/${game.id}`);
  }
}

export async function finishFriendGameEarly(
  gameId: string,
  payload: {
    result: 'white' | 'black' | 'draw';
    winnerUid: string;
    endReason: string;
  }
): Promise<void> {
  try {
    await updateDoc(doc(db, 'games', gameId), {
      status: 'finished',
      result: payload.result,
      winnerUid: payload.winnerUid,
      endReason: payload.endReason.slice(0, 80),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `games/${gameId}`);
  }
}
