import React, { useState } from 'react';
import { Check, Swords, UserCheck, UserPlus, UserX, X } from 'lucide-react';
import { CloudUserProfile, FriendshipDoc } from '../types/chess';
import {
  acceptFriendRequest,
  removeOrDeclineFriendship,
  sendFriendRequestByUsername,
} from '../services/chessService';

interface FriendsViewProps {
  isGuest: boolean;
  cloudProfile: CloudUserProfile | null;
  friendships: FriendshipDoc[];
  onChallengeFriend: (friendUid: string, friendUsername: string) => void;
  onPromptSignIn: () => void;
}

export const FriendsView: React.FC<FriendsViewProps> = ({
  isGuest,
  cloudProfile,
  friendships,
  onChallengeFriend,
  onPromptSignIn,
}) => {
  const [targetUsername, setTargetUsername] = useState('');
  const [statusMsg, setStatusMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (isGuest || !cloudProfile) {
    return (
      <div className="max-w-2xl mx-auto bg-[#181B20] border border-white/10 rounded-2xl p-8 text-center space-y-4">
        <UserPlus className="w-8 h-8 text-emerald-400 mx-auto" />
        <h1 className="text-2xl font-display font-bold text-white">
          Sign in to add friends
        </h1>
        <p className="text-sm text-slate-400 leading-relaxed">
          You are currently playing as a Guest. Create a free Chess Ultimate account to add players by username, accept friend requests, and play live online matches together.
        </p>
        <button
          type="button"
          onClick={onPromptSignIn}
          className="px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-[#091510] text-sm font-semibold transition-colors cursor-pointer"
        >
          Create Account / Sign In
        </button>
      </div>
    );
  }

  const incomingRequests = friendships.filter(
    (f) => f.status === 'pending' && f.recipientUid === cloudProfile.uid
  );
  const outgoingRequests = friendships.filter(
    (f) => f.status === 'pending' && f.requesterUid === cloudProfile.uid
  );
  const acceptedFriends = friendships.filter((f) => f.status === 'accepted');

  const getFriendIdentity = (f: FriendshipDoc) => {
    const isUser1 = f.user1Uid === cloudProfile.uid;
    return {
      uid: isUser1 ? f.user2Uid : f.user1Uid,
      username: isUser1 ? f.user2Username : f.user1Username,
    };
  };

  const handleSendRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetUsername.trim()) return;
    setStatusMsg(null);
    setSubmitting(true);
    try {
      const sentTo = await sendFriendRequestByUsername(cloudProfile, targetUsername);
      setTargetUsername('');
      setStatusMsg({
        type: 'ok',
        text: `Friend request sent to ${sentTo}. Waiting for them to accept.`,
      });
    } catch (err) {
      setStatusMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'Could not send friend request.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      <div>
        <h1 className="text-3xl font-display font-bold text-white tracking-tight">Friends</h1>
        <p className="text-sm text-slate-400 mt-1">
          Your username:{' '}
          <span className="font-mono font-semibold text-emerald-400">
            @{cloudProfile.username}
          </span>{' '}
          · Share it with friends so they can add you.
        </p>
      </div>

      {/* Add Friend by Username */}
      <section className="bg-[#181B20] border border-white/10 rounded-2xl p-6 space-y-4">
        <h2 className="text-base font-display font-semibold text-white">
          Add a Friend by Username
        </h2>
        <form onSubmit={handleSendRequest} className="flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            value={targetUsername}
            onChange={(e) => setTargetUsername(e.target.value)}
            placeholder="Enter exact username (e.g. alex_chess)"
            maxLength={20}
            className="flex-1 px-4 py-2.5 rounded-xl bg-[#111317] border border-white/15 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-400"
          />
          <button
            type="submit"
            disabled={submitting || !targetUsername.trim()}
            className="px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-[#091510] text-sm font-semibold transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <UserPlus className="w-4 h-4" />
            {submitting ? 'Sending...' : 'Send Request'}
          </button>
        </form>

        {statusMsg && (
          <p
            className={`text-xs ${
              statusMsg.type === 'ok' ? 'text-emerald-400' : 'text-rose-400'
            }`}
          >
            {statusMsg.text}
          </p>
        )}
      </section>

      {/* Incoming Friend Requests */}
      {incomingRequests.length > 0 && (
        <section className="bg-[#181B20] border border-emerald-500/30 rounded-2xl p-6 space-y-4">
          <h2 className="text-base font-display font-semibold text-white">
            Incoming Requests ({incomingRequests.length})
          </h2>
          <div className="divide-y divide-white/10">
            {incomingRequests.map((req) => {
              const sender = getFriendIdentity(req);
              return (
                <div
                  key={req.id}
                  className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-4"
                >
                  <div>
                    <p className="text-sm font-semibold text-white">@{sender.username}</p>
                    <p className="text-xs text-slate-400">Wants to add you as a friend</p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => acceptFriendRequest(req.id)}
                      className="px-3.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-[#091510] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" />
                      Accept
                    </button>
                    <button
                      type="button"
                      onClick={() => removeOrDeclineFriendship(req.id)}
                      className="px-3 py-1.5 rounded-lg bg-[#242932] hover:bg-rose-500/20 text-slate-300 hover:text-rose-300 text-xs font-medium inline-flex items-center gap-1 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                      Decline
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Accepted Friends List */}
      <section className="bg-[#181B20] border border-white/10 rounded-2xl p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-display font-semibold text-white inline-flex items-center gap-2">
            <UserCheck className="w-4 h-4 text-emerald-400" />
            Your Friends ({acceptedFriends.length})
          </h2>
        </div>

        {acceptedFriends.length === 0 ? (
          <p className="text-sm text-slate-400 py-4">
            No accepted friends yet. Send a request above using their username.
          </p>
        ) : (
          <div className="divide-y divide-white/10">
            {acceptedFriends.map((f) => {
              const friend = getFriendIdentity(f);
              return (
                <div
                  key={f.id}
                  className="py-3.5 first:pt-0 last:pb-0 flex items-center justify-between gap-4"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-[#242932] border border-white/10 flex items-center justify-center font-display font-bold text-sm text-emerald-300">
                      {friend.username.slice(0, 2).toUpperCase()}
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-white">@{friend.username}</p>
                      <p className="text-xs text-slate-400">Accepted friend</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onChallengeFriend(friend.uid, friend.username)}
                      className="px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-[#091510] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Swords className="w-3.5 h-3.5" />
                      Play
                    </button>
                    <button
                      type="button"
                      onClick={() => removeOrDeclineFriendship(f.id)}
                      title="Remove friend"
                      aria-label={`Remove ${friend.username}`}
                      className="p-2 rounded-lg bg-[#242932] hover:bg-rose-500/20 text-slate-400 hover:text-rose-300 transition-colors cursor-pointer"
                    >
                      <UserX className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Outgoing Pending Requests */}
      {outgoingRequests.length > 0 && (
        <section className="bg-[#181B20] border border-white/10 rounded-2xl p-6 space-y-3">
          <h2 className="text-sm font-semibold text-slate-300">
            Pending Sent Requests ({outgoingRequests.length})
          </h2>
          <div className="divide-y divide-white/10">
            {outgoingRequests.map((req) => {
              const target = getFriendIdentity(req);
              return (
                <div
                  key={req.id}
                  className="py-2.5 first:pt-0 last:pb-0 flex items-center justify-between gap-4"
                >
                  <span className="text-sm text-slate-300">
                    @{target.username} · Waiting for acceptance
                  </span>
                  <button
                    type="button"
                    onClick={() => removeOrDeclineFriendship(req.id)}
                    className="text-xs text-slate-400 hover:text-rose-300 cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
};
