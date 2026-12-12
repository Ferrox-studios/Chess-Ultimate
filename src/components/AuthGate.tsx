import React, { useState } from 'react';
import { LogIn, ShieldCheck, UserPlus } from 'lucide-react';
import { signInWithPopup } from 'firebase/auth';
import { auth, googleProvider } from '../firebase';
import { claimUsernameAndCreateProfile, USERNAME_REGEX } from '../services/chessService';
import { CloudUserProfile } from '../types/chess';

interface AuthGateProps {
  needsUsernameSetup: boolean;
  firebaseUid: string | null;
  onProfileCreated: (profile: CloudUserProfile) => void;
  onContinueAsGuest: () => void;
  onCancelUsernameSetup: () => void;
}

export const AuthGate: React.FC<AuthGateProps> = ({
  needsUsernameSetup,
  firebaseUid,
  onProfileCreated,
  onContinueAsGuest,
  onCancelUsernameSetup,
}) => {
  const [username, setUsername] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleGoogleSignIn = async () => {
    setError(null);
    setLoading(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Unable to complete sign-in. Please try again.';
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateUsername = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUid) return;
    setError(null);

    const trimmed = username.trim();
    if (!USERNAME_REGEX.test(trimmed)) {
      setError('Use 3-20 characters: letters, numbers, or underscores only.');
      return;
    }

    setLoading(true);
    try {
      const created = await claimUsernameAndCreateProfile(firebaseUid, trimmed);
      onProfileCreated(created);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create profile.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#121417] text-[#F1F3F5] flex items-center justify-center p-4 sm:p-6">
      <div className="max-w-lg w-full bg-[#181B20] border border-white/10 rounded-2xl p-7 sm:p-9 shadow-2xl space-y-7">
        <div className="space-y-2 text-center">
          <img
            src="/assets/aistudio/N_vrh_bez_n_zvu_1__418ed86d.jpg"
            alt="Chess Ultimate logo"
            referrerPolicy="no-referrer"
            className="w-16 h-16 rounded-2xl object-cover mx-auto border border-white/15 shadow-lg"
          />
          <h1 className="text-3xl font-display font-bold text-white tracking-tight">
            Chess Ultimate
          </h1>
          <p className="text-sm text-slate-400 leading-relaxed">
            {needsUsernameSetup
              ? 'Choose a unique username so your friends can find and challenge you.'
              : 'Create an account to add friends and sync your Elo, or jump right in as a guest.'}
          </p>
        </div>

        {error && (
          <div className="rounded-xl bg-rose-500/10 border border-rose-500/30 px-4 py-3 text-xs text-rose-300">
            {error}
          </div>
        )}

        {needsUsernameSetup ? (
          <form onSubmit={handleCreateUsername} className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="username-input" className="block text-xs font-medium text-slate-300">
                Choose your username
              </label>
              <input
                id="username-input"
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="e.g. grandmaster_99"
                maxLength={20}
                autoFocus
                className="w-full px-4 py-2.5 rounded-xl bg-[#111317] border border-white/15 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-400"
              />
              <p className="text-xs text-slate-500">
                3-20 characters · letters, numbers, underscores (`_`)
              </p>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-[#091510] text-sm font-semibold transition-colors flex items-center justify-center gap-2 cursor-pointer"
            >
              <UserPlus className="w-4 h-4" />
              {loading ? 'Creating account...' : 'Complete Account Setup'}
            </button>

            <button
              type="button"
              onClick={onCancelUsernameSetup}
              className="w-full py-2 text-xs text-slate-400 hover:text-slate-200 transition-colors cursor-pointer"
            >
              Sign out and go back
            </button>
          </form>
        ) : (
          <div className="space-y-4">
            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={loading}
              className="w-full py-3 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-[#091510] text-sm font-semibold transition-colors flex items-center justify-center gap-2 cursor-pointer"
            >
              <LogIn className="w-4 h-4" />
              {loading ? 'Signing in...' : 'Create Account / Sign In with Google'}
            </button>

            <div className="relative flex items-center py-1">
              <div className="flex-grow border-t border-white/10" />
              <span className="px-3 text-xs text-slate-500">or</span>
              <div className="flex-grow border-t border-white/10" />
            </div>

            <button
              type="button"
              onClick={onContinueAsGuest}
              className="w-full py-3 px-4 rounded-xl bg-[#242932] hover:bg-[#2E3440] border border-white/10 text-sm font-semibold text-white transition-colors cursor-pointer"
            >
              Play as Guest (No Sign-In)
            </button>

            <div className="pt-2 grid grid-cols-2 gap-3 text-xs text-slate-400">
              <div className="rounded-xl bg-[#13161B] border border-white/5 p-3 space-y-1">
                <p className="font-semibold text-slate-200 inline-flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                  With Account
                </p>
                <p>Add friends, challenge them live, and sync your Elo across devices.</p>
              </div>
              <div className="rounded-xl bg-[#13161B] border border-white/5 p-3 space-y-1">
                <p className="font-semibold text-slate-200">Guest Mode</p>
                <p>Play all 11 bots (200-3000 Elo) &amp; use Game Analysis locally.</p>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
