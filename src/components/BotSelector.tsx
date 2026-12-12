import React, { useEffect, useState } from 'react';
import { Clock, Crown, Swords, CheckCircle2, Flame } from 'lucide-react';
import {
  BotProfile,
  BotTier,
  PlayerProfile,
  PlayerSideChoice,
  TimeControlOption,
} from '../types/chess';
import {
  BOTS,
  DOCTOR_DOOM_END_ISO,
  TIME_CONTROLS,
  calculateEloDelta,
  formatRemainingEventTime,
} from '../data/bots';
import { BotAvatar } from './BotAvatar';

interface BotSelectorProps {
  profile: PlayerProfile;
  selectedSide: PlayerSideChoice;
  selectedTimeId: string;
  onChangeSide: (side: PlayerSideChoice) => void;
  onChangeTimeId: (id: string) => void;
  onStartMatch: (bot: BotProfile) => void;
}

type RosterFilter = 'all' | BotTier | 'undefeated';

const TIER_LABELS: Record<BotTier, string> = {
  beginner: 'Beginner',
  intermediate: 'Intermediate',
  advanced: 'Advanced',
  master: 'Master & Legend',
};

export const BotSelector: React.FC<BotSelectorProps> = ({
  profile,
  selectedSide,
  selectedTimeId,
  onChangeSide,
  onChangeTimeId,
  onStartMatch,
}) => {
  const [filter, setFilter] = useState<RosterFilter>('all');
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const doomBot = BOTS.find((b) => b.id === 'doctor-doom');
  const doomCountdown = formatRemainingEventTime(DOCTOR_DOOM_END_ISO, nowMs);

  const filteredBots = BOTS.filter((bot) => {
    if (filter === 'all') return true;
    if (filter === 'undefeated') {
      return !profile.beatenBotIds.includes(bot.id) && (profile.botRecords[bot.id]?.wins ?? 0) === 0;
    }
    return bot.tier === filter;
  });

  const renderEloStakes = (botElo: number) => {
    const winDelta = calculateEloDelta(profile.elo, botElo, 'win', profile.gamesPlayed, 'bot');
    const lossDelta = calculateEloDelta(profile.elo, botElo, 'loss', profile.gamesPlayed, 'bot');
    const isLowerElo = botElo < profile.elo;
    return (
      <span className="font-mono text-xs tabular-nums text-slate-400">
        Win{' '}
        <span className={winDelta > 0 ? 'text-emerald-400' : 'text-slate-400'}>
          +{winDelta}
        </span>
        {isLowerElo ? ' (lower Elo)' : ''}
        {' · '}
        Loss{' '}
        <span className={lossDelta < 0 ? 'text-rose-400' : 'text-slate-400'}>
          {lossDelta > 0 ? `+${lossDelta}` : lossDelta}
        </span>
      </span>
    );
  };

  return (
    <div className="space-y-8">
      {/* Limited-Time Doctor Doom Movie Special Spotlight */}
      {doomBot && !doomCountdown.expired && (
        <section
          aria-label="Limited Movie Event Doctor Doom"
          className="relative overflow-hidden rounded-2xl bg-[#131D1A] border border-emerald-500/30 p-6 sm:p-7"
        >
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="flex items-start sm:items-center gap-5">
              <BotAvatar
                bot={doomBot}
                sizeClass="w-20 h-20 sm:w-24 sm:h-24"
                roundedClass="rounded-xl"
              />
              <div className="space-y-2 max-w-2xl">
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-400">
                    <Flame className="w-3.5 h-3.5" />
                    Limited Movie Event
                  </span>
                  <span className="text-slate-500" aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums text-amber-300 font-medium inline-flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5" />
                    {doomCountdown.label} {String(doomCountdown.seconds).padStart(2, '0')}s left
                  </span>
                </div>

                <div className="flex flex-wrap items-baseline gap-3">
                  <h2 className="text-2xl sm:text-3xl font-display font-bold text-white tracking-tight">
                    Doctor Doom
                  </h2>
                  <span className="font-mono text-base font-semibold tabular-nums text-emerald-300">
                    1750 Elo
                  </span>
                </div>

                <p className="text-sm text-slate-300 leading-relaxed">
                  {doomBot.description}
                </p>

                <p className="text-xs font-medium text-emerald-300">
                  {profile.unlockedDoomReward ||
                  profile.beatenBotIds.includes(doomBot.id) ||
                  (profile.botRecords[doomBot.id]?.wins ?? 0) > 0
                    ? 'Reward Unlocked: Exclusive Dr. Doom Pieces, Latveria Citadel Board & Latveria Fortress Page Theme.'
                    : 'Win Reward: Beat Doctor Doom to unlock his Pieces, Latveria Citadel Board & Page Theme (this match uses his exclusive board & pieces).'}
                </p>

                <div className="pt-0.5 flex flex-wrap items-center gap-x-4 gap-y-1">
                  {renderEloStakes(doomBot.elo)}
                  {(profile.beatenBotIds.includes(doomBot.id) ||
                    (profile.botRecords[doomBot.id]?.wins ?? 0) > 0) && (
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-400">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Defeated
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="shrink-0 flex flex-col sm:flex-row lg:flex-col items-stretch sm:items-center lg:items-end gap-3">
              <button
                type="button"
                onClick={() => onStartMatch(doomBot)}
                className="px-6 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-[#091510] font-semibold text-sm transition-colors flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Swords className="w-4 h-4" />
                Challenge Doctor Doom
              </button>
            </div>
          </div>
        </section>
      )}

      {/* Workspace Controls: Match Settings + Roster Filter */}
      <section aria-label="Match settings and bot filter" className="space-y-4">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 pb-4 border-b border-white/10">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-[#181B20] border border-white/10 rounded-xl w-fit">
            {(
              [
                { id: 'all', label: 'All (11)' },
                { id: 'beginner', label: 'Beginner' },
                { id: 'intermediate', label: 'Intermediate' },
                { id: 'advanced', label: 'Advanced' },
                { id: 'master', label: 'Masters' },
                { id: 'undefeated', label: 'Unbeaten' },
              ] as { id: RosterFilter; label: string }[]
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  filter === tab.id
                    ? 'bg-[#262B34] text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-400 whitespace-nowrap">Side:</span>
              <div className="flex items-center gap-1 p-1 bg-[#181B20] border border-white/10 rounded-lg">
                {(
                  [
                    { id: 'w', label: 'White' },
                    { id: 'random', label: 'Random' },
                    { id: 'b', label: 'Black' },
                  ] as { id: PlayerSideChoice; label: string }[]
                ).map((side) => (
                  <button
                    key={side.id}
                    type="button"
                    onClick={() => onChangeSide(side.id)}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      selectedSide === side.id
                        ? 'bg-emerald-500 text-[#091510]'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    {side.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-400 whitespace-nowrap">Clock:</span>
              <div className="flex items-center gap-1 p-1 bg-[#181B20] border border-white/10 rounded-lg">
                {TIME_CONTROLS.map((tc: TimeControlOption) => (
                  <button
                    key={tc.id}
                    type="button"
                    onClick={() => onChangeTimeId(tc.id)}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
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
        </div>

        {/* Bot Ladder Grid */}
        {filteredBots.length === 0 ? (
          <div className="bg-[#181B20] border border-white/10 rounded-xl p-10 text-center">
            <Crown className="w-8 h-8 text-emerald-400 mx-auto mb-3" />
            <h3 className="text-lg font-display font-semibold text-white">
              You have defeated every bot in this tier
            </h3>
            <p className="text-sm text-slate-400 mt-1">
              Switch the filter back to All to keep climbing the Elo ladder.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {filteredBots.map((bot) => {
              const rec = profile.botRecords[bot.id] ?? { wins: 0, draws: 0, losses: 0 };
              const totalAgainst = rec.wins + rec.draws + rec.losses;
              const isBeaten = profile.beatenBotIds.includes(bot.id) || rec.wins > 0;
              const isDoom = bot.id === 'doctor-doom';

              return (
                <article
                  key={bot.id}
                  className={`flex flex-col justify-between rounded-xl p-5 transition-colors border ${
                    isDoom
                      ? 'bg-[#15201C] border-emerald-500/35 hover:border-emerald-400/60'
                      : 'bg-[#181B20] border-white/10 hover:border-white/20'
                  }`}
                >
                  <div>
                    <div className="flex items-start gap-4">
                      <BotAvatar bot={bot} sizeClass="w-16 h-16" roundedClass="rounded-xl" />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-baseline justify-between gap-2">
                          <h3 className="text-lg font-display font-semibold text-white truncate">
                            {bot.name}
                          </h3>
                          <span
                            style={{ color: bot.accentHex }}
                            className="font-mono text-sm font-bold tabular-nums shrink-0"
                          >
                            {bot.elo} Elo
                          </span>
                        </div>

                        <p className="text-xs text-slate-400 mt-0.5 truncate">
                          {bot.title} · {TIER_LABELS[bot.tier]}
                        </p>

                        {isDoom && !doomCountdown.expired && (
                          <p className="text-xs font-mono tabular-nums text-amber-300 mt-1">
                            Limited · {doomCountdown.label} left
                          </p>
                        )}
                      </div>
                    </div>

                    <p className="mt-4 text-sm text-slate-300 leading-relaxed">
                      {bot.tagline}
                    </p>
                    {isDoom && (
                      <p className="mt-2 text-xs font-medium text-emerald-400">
                        Win reward: Dr. Doom pieces, board &amp; page theme
                      </p>
                    )}
                  </div>

                  <div className="mt-5 pt-4 border-t border-white/10 flex items-center justify-between gap-3">
                    <div className="flex flex-col gap-0.5 min-w-0">
                      {renderEloStakes(bot.elo)}
                      <span className="text-xs text-slate-400 font-mono tabular-nums">
                        {isBeaten ? (
                          <span className="text-emerald-400 inline-flex items-center gap-1 font-sans font-medium">
                            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                            Defeated{totalAgainst > 0 ? ` (${rec.wins}W · ${rec.draws}D · ${rec.losses}L)` : ''}
                          </span>
                        ) : totalAgainst > 0 ? (
                          `Record: ${rec.wins}W · ${rec.draws}D · ${rec.losses}L`
                        ) : (
                          'Not played yet'
                        )}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => onStartMatch(bot)}
                      className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        isDoom
                          ? 'bg-emerald-500 hover:bg-emerald-400 text-[#091510]'
                          : 'bg-[#262B34] hover:bg-emerald-500 hover:text-[#091510] text-white'
                      }`}
                    >
                      Play
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
