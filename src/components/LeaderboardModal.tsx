import React, { useState } from 'react';
import { Crown, Star, Trophy, X } from 'lucide-react';
import { CHAPTER_THEMES, LEVELS } from '../data/levels';
import { GameMode, LeaderboardEntry, LevelProgress } from '../types';

interface LeaderboardModalProps {
  isOpen: boolean;
  onClose: () => void;
  leaderboard: LeaderboardEntry[];
  levelProgress: Record<number, LevelProgress>;
  bestClearTime: number | null;
  endlessBestScore: number;
}

export default function LeaderboardModal({
  isOpen,
  onClose,
  leaderboard,
  levelProgress,
  bestClearTime,
  endlessBestScore,
}: LeaderboardModalProps) {
  const [tab, setTab] = useState<'all' | GameMode>('all');

  if (!isOpen) return null;

  const totalStars = LEVELS.reduce((sum, _, i) => sum + (levelProgress[i]?.stars || 0), 0);
  const maxStars = LEVELS.length * 3;
  const levelsCleared = LEVELS.reduce((sum, _, i) => sum + ((levelProgress[i]?.stars || 0) > 0 ? 1 : 0), 0);

  const filtered = leaderboard
    .filter((entry) => (tab === 'all' ? true : entry.mode === tab))
    .slice(0, 8);

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(4, 8, 18, 0.84)' }}
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-2xl border border-white/15 bg-[#0b1222] text-slate-100 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/10">
          <div className="flex items-center gap-2.5">
            <Trophy className="w-5 h-5 text-amber-400" />
            <div>
              <h2 className="font-display text-lg font-bold text-white leading-tight">
                Top Scores
              </h2>
              <p className="text-xs text-slate-400 tabular-nums mt-0.5">
                {levelsCleared}/{LEVELS.length} cleared · {totalStars}/{maxStars} stars
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            aria-label="Close top scores"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Summary Metrics */}
        <div className="grid grid-cols-3 gap-2.5 px-6 pt-4">
          <div className="rounded-xl bg-[#0f172a] border border-white/8 p-3 text-center">
            <div className="text-[10px] uppercase tracking-wider text-slate-400">Stars</div>
            <div className="flex items-center justify-center gap-1 font-mono text-base font-bold tabular-nums text-amber-300 mt-0.5">
              <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
              {totalStars}
            </div>
          </div>
          <div className="rounded-xl bg-[#0f172a] border border-white/8 p-3 text-center">
            <div className="text-[10px] uppercase tracking-wider text-slate-400">Endless Best</div>
            <div className="font-mono text-base font-bold tabular-nums text-sky-300 mt-0.5">
              {endlessBestScore.toLocaleString()}
            </div>
          </div>
          <div className="rounded-xl bg-[#0f172a] border border-white/8 p-3 text-center">
            <div className="text-[10px] uppercase tracking-wider text-slate-400">Fastest Clear</div>
            <div className="font-mono text-base font-bold tabular-nums text-emerald-300 mt-0.5">
              {bestClearTime !== null ? `${bestClearTime}s` : '—'}
            </div>
          </div>
        </div>

        {/* Mode Filter Tabs */}
        <div className="flex items-center gap-1 px-6 pt-4 pb-2">
          {(
            [
              { id: 'all', label: 'All Runs' },
              { id: 'campaign', label: 'Campaign' },
              { id: 'endless', label: 'Endless' },
            ] as const
          ).map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setTab(item.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                  active
                    ? 'bg-white/15 text-white'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-white/5'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        {/* Score List */}
        <div className="px-6 pb-5 max-h-[42vh] overflow-y-auto">
          {filtered.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-400">
              No saved runs yet. Finish a level or an Endless run to record your score.
            </div>
          ) : (
            <div className="space-y-1.5">
              {filtered.map((entry, idx) => {
                const isTop = idx === 0;
                const chapterIdx = Math.floor((entry.levelNumber - 1) / 11);
                const theme = CHAPTER_THEMES[chapterIdx] || CHAPTER_THEMES[0];
                return (
                  <div
                    key={`${entry.timestamp}-${idx}`}
                    className={`flex items-center justify-between px-3.5 py-2.5 rounded-xl border ${
                      isTop
                        ? 'bg-amber-500/10 border-amber-400/40'
                        : 'bg-[#0f172a] border-white/8'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={`w-6 text-center font-mono text-xs font-bold tabular-nums ${
                          isTop ? 'text-amber-300' : 'text-slate-500'
                        }`}
                      >
                        {isTop ? <Crown className="w-4 h-4 mx-auto text-amber-400" /> : `#${idx + 1}`}
                      </span>
                      <div className="min-w-0">
                        <div className="text-xs font-medium text-slate-200 truncate">
                          {entry.mode === 'endless'
                            ? `Endless · Wave ${entry.wave || 1}`
                            : `Level ${entry.levelNumber} · ${LEVELS[entry.levelNumber - 1]?.name || 'Stage'}`}
                        </div>
                        <div
                          className="text-[10px] font-medium mt-0.5"
                          style={{ color: entry.mode === 'endless' ? '#38bdf8' : theme.accentCss }}
                        >
                          {entry.mode === 'endless' ? 'Endless Arcade' : theme.chapterName}
                        </div>
                      </div>
                    </div>
                    <div className="font-mono text-sm font-bold tabular-nums text-white shrink-0 ml-3">
                      {entry.score.toLocaleString()}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
