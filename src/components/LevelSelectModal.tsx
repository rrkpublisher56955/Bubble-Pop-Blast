import React, { useState } from 'react';
import { Crown, Star, X } from 'lucide-react';
import { CHAPTER_THEMES, LEVELS } from '../data/levels';
import { LevelProgress } from '../types';

interface LevelSelectModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentLevelIndex: number;
  levelProgress: Record<number, LevelProgress>;
  onSelectLevel: (index: number) => void;
}

export default function LevelSelectModal({
  isOpen,
  onClose,
  currentLevelIndex,
  levelProgress,
  onSelectLevel,
}: LevelSelectModalProps) {
  const initialChapter = Math.floor(currentLevelIndex / 11) + 1;
  const [selectedChapter, setSelectedChapter] = useState<number>(initialChapter);

  if (!isOpen) return null;

  const totalStars = LEVELS.reduce((sum, _, i) => sum + (levelProgress[i]?.stars || 0), 0);
  const chapterLevels = LEVELS.map((lvl, idx) => ({ lvl, idx })).filter(
    (entry) => entry.lvl.chapter === selectedChapter
  );
  const activeTheme = CHAPTER_THEMES[selectedChapter - 1];

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(4, 8, 18, 0.82)' }}
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl rounded-2xl border border-white/15 bg-[#0b1222] text-slate-100 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/10">
          <div>
            <h2 className="font-display text-lg font-bold text-white leading-tight">
              Select Level
            </h2>
            <p className="text-xs text-slate-400 tabular-nums mt-0.5">
              55 levels · {totalStars} / {LEVELS.length * 3} stars earned
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            aria-label="Close level selector"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Chapter Tabs */}
        <div className="flex items-center gap-1 px-6 pt-4 pb-2 overflow-x-auto">
          {CHAPTER_THEMES.map((theme, idx) => {
            const chapterNum = idx + 1;
            const isActive = chapterNum === selectedChapter;
            const chapterStars = LEVELS.reduce((sum, lvl, li) => {
              return lvl.chapter === chapterNum ? sum + (levelProgress[li]?.stars || 0) : sum;
            }, 0);
            return (
              <button
                key={theme.id}
                onClick={() => setSelectedChapter(chapterNum)}
                className={`px-3 py-2 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-white/15 text-white'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-white/5'
                }`}
                style={isActive ? { borderBottom: `2px solid ${theme.accentCss}` } : undefined}
              >
                {chapterNum}. {theme.chapterName}
                <span className="ml-1.5 font-mono tabular-nums text-[11px] text-amber-300">
                  {chapterStars}/33
                </span>
              </button>
            );
          })}
        </div>

        {/* Level Grid */}
        <div className="p-6 pt-3 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5 max-h-[58vh] overflow-y-auto">
          {chapterLevels.map(({ lvl, idx }) => {
            const prog = levelProgress[idx];
            const stars = prog?.stars || 0;
            const isCurrent = idx === currentLevelIndex;
            return (
              <button
                key={lvl.levelNumber}
                onClick={() => {
                  onSelectLevel(idx);
                  onClose();
                }}
                className={`p-3 rounded-xl border text-left transition-all cursor-pointer hover:bg-white/10 ${
                  isCurrent
                    ? 'bg-white/12 border-sky-400/70'
                    : lvl.isBoss
                    ? 'bg-[#171226] border-rose-500/45'
                    : 'bg-[#0f172a] border-white/10'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1">
                    <span
                      className="font-mono text-sm font-bold tabular-nums"
                      style={{ color: isCurrent ? activeTheme.accentCss : lvl.isBoss ? '#fb7185' : '#e2e8f0' }}
                    >
                      {String(lvl.levelNumber).padStart(2, '0')}
                    </span>
                    {lvl.isBoss && (
                      <Crown className="w-3.5 h-3.5 text-rose-400" />
                    )}
                  </div>
                  <div className="flex items-center gap-0.5">
                    {[1, 2, 3].map((s) => (
                      <Star
                        key={s}
                        className={`w-3 h-3 ${
                          s <= stars
                            ? 'fill-amber-400 text-amber-400'
                            : 'text-slate-700'
                        }`}
                      />
                    ))}
                  </div>
                </div>
                <div className="text-xs font-medium text-slate-200 truncate mt-1.5">
                  {lvl.name}
                </div>
                <div className="text-[11px] font-mono tabular-nums text-slate-400 mt-0.5">
                  {prog?.bestScore
                    ? `Best ${prog.bestScore.toLocaleString()}`
                    : lvl.isBoss
                    ? `Boss · ${lvl.timeLimit}s`
                    : `${lvl.timeLimit}s · ${lvl.maxAmmo} shots`}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
