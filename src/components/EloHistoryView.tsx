import React from 'react';
import { Microscope, TrendingUp } from 'lucide-react';
import { PlayerProfile } from '../types/chess';
import { INITIAL_PLAYER_ELO, getPlayerRankTitle } from '../data/bots';

interface MatchHistoryViewProps {
  profile: PlayerProfile;
  onAnalyzeMatch: (movesStr: string) => void;
  onJumpToPlay: () => void;
}

export const EloHistoryView: React.FC<MatchHistoryViewProps> = ({
  profile,
  onAnalyzeMatch,
  onJumpToPlay,
}) => {
  const chronological = [...profile.matchHistory].reverse();
  const points = [
    INITIAL_PLAYER_ELO,
    ...chronological.map((entry) => entry.eloAfter),
  ];

  const minElo = Math.min(...points) - 40;
  const maxElo = Math.max(...points) + 40;
  const range = Math.max(100, maxElo - minElo);

  const svgWidth = 640;
  const svgHeight = 180;
  const padX = 16;
  const padY = 18;

  const coords = points.map((val, idx) => {
    const x =
      points.length === 1
        ? svgWidth / 2
        : padX + (idx / (points.length - 1)) * (svgWidth - padX * 2);
    const y =
      svgHeight - padY - ((val - minElo) / range) * (svgHeight - padY * 2);
    return { x, y, val };
  });

  const polylinePoints = coords.map((c) => `${c.x},${c.y}`).join(' ');

  return (
    <div className="space-y-8 max-w-5xl mx-auto">
      <div>
        <h1 className="text-3xl font-display font-bold text-white tracking-tight">
          Match History
        </h1>
        <p className="text-sm text-slate-400 mt-1">
          Current Elo {profile.elo} · {getPlayerRankTitle(profile.elo)} ·{' '}
          {profile.gamesPlayed} games played
        </p>
      </div>

      {/* Elo Trajectory Chart */}
      <section className="bg-[#181B20] border border-white/10 rounded-2xl p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-sm font-semibold text-slate-200 inline-flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-emerald-400" />
            Elo Progression
          </h2>
          <span className="font-mono text-xs tabular-nums text-slate-400">
            Start: {INITIAL_PLAYER_ELO} · Peak: {profile.peakElo}
          </span>
        </div>

        {points.length <= 1 ? (
          <div className="py-10 text-center space-y-3">
            <p className="text-sm text-slate-400">
              No completed matches yet. Play against a bot or a friend to track your Elo rating.
            </p>
            <button
              type="button"
              onClick={onJumpToPlay}
              className="px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-[#091510] text-xs font-semibold transition-colors cursor-pointer"
            >
              Go to Play
            </button>
          </div>
        ) : (
          <div className="w-full overflow-hidden">
            <svg
              viewBox={`0 0 ${svgWidth} ${svgHeight}`}
              className="w-full h-44"
              role="img"
              aria-label="Player Elo rating progression chart"
            >
              <line
                x1={padX}
                y1={svgHeight / 2}
                x2={svgWidth - padX}
                y2={svgHeight / 2}
                stroke="rgba(255,255,255,0.08)"
                strokeDasharray="4 4"
              />
              <polyline
                fill="none"
                stroke="#10B981"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                points={polylinePoints}
              />
              {coords.map((pt, i) => (
                <circle
                  key={i}
                  cx={pt.x}
                  cy={pt.y}
                  r={i === coords.length - 1 ? 4.5 : 3}
                  fill={i === coords.length - 1 ? '#34D399' : '#10B981'}
                  stroke="#181B20"
                  strokeWidth="1.5"
                />
              ))}
            </svg>
          </div>
        )}
      </section>

      {/* Match History Table */}
      <section className="bg-[#181B20] border border-white/10 rounded-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-white/10">
          <h2 className="text-sm font-semibold text-slate-200">Recent Matches</h2>
        </div>

        {profile.matchHistory.length === 0 ? (
          <p className="px-6 py-8 text-sm text-slate-400 text-center">
            No games recorded yet.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-white/10 text-xs text-slate-400">
                  <th className="py-3 px-6 font-medium">Opponent</th>
                  <th className="py-3 px-4 font-medium">Rating</th>
                  <th className="py-3 px-4 font-medium">Result</th>
                  <th className="py-3 px-4 font-medium">Reason</th>
                  <th className="py-3 px-4 font-medium text-right">Elo</th>
                  <th className="py-3 px-6 font-medium text-right">Review</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5 text-sm">
                {profile.matchHistory.map((item) => (
                  <tr key={item.id} className="hover:bg-white/[0.02]">
                    <td className="py-3 px-6 font-medium text-white">
                      {item.opponentType === 'friend' ? `@${item.opponentName}` : item.opponentName}
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums text-slate-300">
                      {item.opponentElo}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`font-medium ${
                          item.result === 'win'
                            ? 'text-emerald-400'
                            : item.result === 'draw'
                            ? 'text-amber-300'
                            : 'text-rose-400'
                        }`}
                      >
                        {item.result === 'win'
                          ? 'Win'
                          : item.result === 'draw'
                          ? 'Draw'
                          : 'Loss'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-400">
                      {item.reason}
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums text-right">
                      <span
                        className={
                          item.delta > 0
                            ? 'text-emerald-400'
                            : item.delta < 0
                            ? 'text-rose-400'
                            : 'text-slate-400'
                        }
                      >
                        {item.delta >= 0 ? `+${item.delta}` : item.delta}
                      </span>{' '}
                      <span className="text-slate-400">({item.eloAfter})</span>
                    </td>
                    <td className="py-3 px-6 text-right">
                      {item.movesStr ? (
                        <button
                          type="button"
                          onClick={() => onAnalyzeMatch(item.movesStr)}
                          className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#242932] hover:bg-emerald-500 hover:text-[#091510] text-xs font-medium text-slate-200 transition-colors cursor-pointer"
                        >
                          <Microscope className="w-3.5 h-3.5" />
                          Analyze
                        </button>
                      ) : (
                        <span className="text-xs text-slate-500">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
