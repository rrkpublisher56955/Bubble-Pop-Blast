import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  ChevronDown,
  ChevronUp,
  Crown,
  Flame,
  Grid2x2,
  Home,
  Infinity as InfinityIcon,
  Layers,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Star,
  Trophy,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { Game3D, Game3DHandle } from './components/Game3D';
import LevelSelectModal from './components/LevelSelectModal';
import LeaderboardModal from './components/LeaderboardModal';
import { BUBBLE_COLORS, DIFFICULTY_SETTINGS, LEVELS } from './data/levels';
import { PlatformManager } from './platform';
import { isFullscreenActive, toggleGameFullscreen } from './utils/fullscreen';
import {
  CameraMode,
  DifficultyKey,
  GameMode,
  HudSnapshot,
  LeaderboardEntry,
  LevelProgress,
} from './types';

const STORAGE_KEYS = {
  muted: 'bubble_shooter_sound_muted',
  localBest: 'bubble_shooter_local_best',
  endlessBest: 'bubble_shooter_endless_best',
  leaderboardV2: 'bubble_shooter_leaderboard_v2',
  leaderboardLegacy: 'bubble_shooter_leaderboard',
  bestClearTime: 'bubble_shooter_best_clear_time',
  levelProgress: 'bubble_shooter_level_progress',
};

function readInitialProgress(): Record<number, LevelProgress> {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.levelProgress);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function readInitialLeaderboard(): LeaderboardEntry[] {
  try {
    const rawV2 = localStorage.getItem(STORAGE_KEYS.leaderboardV2);
    if (rawV2) {
      const parsed = JSON.parse(rawV2);
      if (Array.isArray(parsed)) return parsed;
    }
    const rawLegacy = localStorage.getItem(STORAGE_KEYS.leaderboardLegacy);
    if (rawLegacy) {
      const legacy = JSON.parse(rawLegacy);
      if (Array.isArray(legacy)) {
        return legacy
          .filter((n: unknown) => typeof n === 'number' && n > 0)
          .map((n: number) => ({
            score: n,
            levelNumber: 1,
            mode: 'campaign' as GameMode,
            timestamp: Date.now(),
          }));
      }
    }
    return [];
  } catch {
    return [];
  }
}

function readInitialNumber(key: string): number {
  try {
    const raw = localStorage.getItem(key);
    const val = raw ? Number(raw) : 0;
    return Number.isFinite(val) ? val : 0;
  } catch {
    return 0;
  }
}

function readInitialBestClearTime(): number | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.bestClearTime);
    if (!raw) return null;
    const val = Number(raw);
    return Number.isFinite(val) ? val : null;
  } catch {
    return null;
  }
}

function formatClock(seconds: number): string {
  const s = Math.max(0, Math.ceil(seconds));
  const mins = Math.floor(s / 60);
  const rem = s % 60;
  return mins > 0 ? `${mins}:${String(rem).padStart(2, '0')}` : `${s}s`;
}

function createInitialHud(): HudSnapshot {
  const first = LEVELS[0];
  return {
    status: 'title',
    mode: 'campaign',
    cameraMode: 'dynamic',
    levelIndex: 0,
    levelNumber: first.levelNumber,
    levelName: first.name,
    chapterName: first.theme.chapterName,
    score: 0,
    timeLeft: first.timeLimit,
    timeLimit: first.timeLimit,
    remainingAmmo: first.maxAmmo,
    maxAmmo: first.maxAmmo,
    bubblesPopped: 0,
    bubblesShot: 0,
    comboCount: 0,
    maxCombo: 0,
    currentColor: 'pink',
    nextColor: 'cyan',
    armedPowerUp: 'none',
    powerUpInventory: { rainbow: 2, bomb: 2, laser: 2 },
    powerUpCharge: 0,
    feverCharge: 0,
    feverActive: false,
    feverTimeLeft: 0,
    bossActive: false,
    bossTitle: '',
    bossHp: 0,
    bossMaxHp: 0,
    endlessWave: 1,
    endlessBestScore: readInitialNumber(STORAGE_KEYS.endlessBest),
    spawnPercent: 0,
    localBest: readInitialNumber(STORAGE_KEYS.localBest),
    lastEarnedStars: 0,
    lastTimeBonus: 0,
    lastAmmoBonus: 0,
    lastFinalScore: 0,
    lastClearSeconds: 0,
    gameOverReason: 'ammo',
    popups: [],
  };
}

const DIFFICULTY_KEYS: DifficultyKey[] = ['easy', 'medium', 'hard', 'nightmare'];
const CAMERA_LABELS: Record<CameraMode, string> = {
  dynamic: 'Dynamic',
  arcade: 'Classic',
  angled: 'Angled',
};

export interface App3DProps {
  onSwitchTo2D?: () => void;
  onWebGLError?: () => void;
}

export default function App3D({ onSwitchTo2D, onWebGLError }: App3DProps) {
  const gameRef = useRef<Game3DHandle | null>(null);
  const hudStatusRef = useRef<HudSnapshot['status']>('title');

  // Constant initial mute prop so toggling sound never re-mounts the WebGL scene
  const [initialMuted] = useState<boolean>(() => {
    try {
      return localStorage.getItem(STORAGE_KEYS.muted) === 'true';
    } catch {
      return false;
    }
  });

  const [isMuted, setIsMuted] = useState<boolean>(initialMuted);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(isFullscreenActive);
  const [difficulty, setDifficulty] = useState<DifficultyKey>('medium');
  const [dockOpen, setDockOpen] = useState<boolean>(true);
  const [levelsOpen, setLevelsOpen] = useState<boolean>(false);
  const [scoresOpen, setScoresOpen] = useState<boolean>(false);

  const [hud, setHud] = useState<HudSnapshot>(createInitialHud);
  const [levelProgress, setLevelProgress] = useState<Record<number, LevelProgress>>(readInitialProgress);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>(readInitialLeaderboard);
  const [bestClearTime, setBestClearTime] = useState<number | null>(readInitialBestClearTime);
  const [endlessBestScore, setEndlessBestScore] = useState<number>(() =>
    readInitialNumber(STORAGE_KEYS.endlessBest)
  );

  const totalStars = useMemo(
    () => LEVELS.reduce((sum, _, idx) => sum + (levelProgress[idx]?.stars || 0), 0),
    [levelProgress]
  );
  const maxStars = LEVELS.length * 3;
  const currentTheme = LEVELS[hud.levelIndex]?.theme ?? LEVELS[0].theme;

  // Next uncompleted level for "Continue" button on Title Screen
  const continueLevelIdx = useMemo(() => {
    const firstUnfinished = LEVELS.findIndex((_, idx) => !(levelProgress[idx]?.stars > 0));
    return firstUnfinished >= 0 ? firstUnfinished : 0;
  }, [levelProgress]);

  const handleProgressSaved = useCallback(
    (
      progress: Record<number, LevelProgress>,
      nextBoard: LeaderboardEntry[],
      nextBestTime: number | null,
      nextEndlessBest: number
    ) => {
      setLevelProgress(progress);
      setLeaderboard(nextBoard);
      setBestClearTime(nextBestTime);
      setEndlessBestScore(nextEndlessBest);
      const topScore = nextBoard[0]?.score || 0;
      if (topScore > 0) {
        PlatformManager.sendScore(topScore);
      }
    },
    []
  );

  const handleToggleMute = useCallback(() => {
    setIsMuted((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(STORAGE_KEYS.muted, String(next));
      } catch {
        // ignore
      }
      gameRef.current?.setMuted(next);
      return next;
    });
  }, []);

  const handleSelectDifficulty = useCallback((diff: DifficultyKey) => {
    setDifficulty(diff);
    gameRef.current?.setDifficulty(diff);
  }, []);

  const handleSelectLevel = useCallback(
    (index: number) => {
      setLevelsOpen(false);
      setScoresOpen(false);
      PlatformManager.gameReady();
      gameRef.current?.loadLevel(index, difficulty);
    },
    [difficulty]
  );

  const handleStartCampaign = useCallback(() => {
    setLevelsOpen(false);
    setScoresOpen(false);
    PlatformManager.gameReady();
    gameRef.current?.startCampaign(continueLevelIdx, difficulty);
  }, [continueLevelIdx, difficulty]);

  const handleStartEndless = useCallback(() => {
    setLevelsOpen(false);
    setScoresOpen(false);
    PlatformManager.gameReady();
    gameRef.current?.startEndless(difficulty);
  }, [difficulty]);

  const handleGoToTitle = useCallback(() => {
    setLevelsOpen(false);
    setScoresOpen(false);
    gameRef.current?.goToTitle();
  }, []);

  const handleRestart = useCallback(() => {
    gameRef.current?.restartLevel();
  }, []);

  const handleTogglePause = useCallback(() => {
    gameRef.current?.togglePause();
  }, []);

  const handleNextLevel = useCallback(() => {
    const nextIdx = (hud.levelIndex + 1) % LEVELS.length;
    gameRef.current?.loadLevel(nextIdx, difficulty);
  }, [hud.levelIndex, difficulty]);

  // Global HUD hotkeys: L = levels modal, T = top scores, H = bottom dock, Escape = close modals
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      const k = e.key.toLowerCase();
      if (k === 'l') {
        setScoresOpen(false);
        setLevelsOpen((prev) => !prev);
      } else if (k === 't') {
        setLevelsOpen(false);
        setScoresOpen((prev) => !prev);
      } else if (k === 'h') {
        setDockOpen((prev) => !prev);
      } else if (k === 'f') {
        toggleGameFullscreen().then(setIsFullscreen);
      } else if (e.key === 'Escape') {
        setLevelsOpen(false);
        setScoresOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    hudStatusRef.current = hud.status;
  }, [hud.status]);

  useEffect(() => {
    PlatformManager.init();
    PlatformManager.onPause(() => {
      if (hudStatusRef.current === 'playing') {
        gameRef.current?.togglePause();
      }
    });
    PlatformManager.onAudioEnabledChange((enabled) => {
      setIsMuted(!enabled);
      gameRef.current?.setMuted(!enabled);
    });
    const syncFullscreen = () => setIsFullscreen(isFullscreenActive());
    document.addEventListener('fullscreenchange', syncFullscreen);
    return () => document.removeEventListener('fullscreenchange', syncFullscreen);
  }, []);

  const nextSwatch = BUBBLE_COLORS[hud.nextColor] || BUBBLE_COLORS.cyan;
  const currentSwatch = BUBBLE_COLORS[hud.currentColor] || BUBBLE_COLORS.pink;
  const topHighScore = Math.max(hud.localBest, leaderboard[0]?.score || 0);
  const timeLow = hud.timeLeft <= 12 && hud.status === 'playing';
  const ammoLow = hud.mode !== 'endless' && hud.remainingAmmo <= 5 && hud.status === 'playing';
  const bossPercent = hud.bossMaxHp > 0 ? Math.max(0, (hud.bossHp / hud.bossMaxHp) * 100) : 0;

  const gameOverLabel =
    hud.gameOverReason === 'time'
      ? 'Time Up'
      : hud.gameOverReason === 'descent'
      ? 'Grid Reached Bottom'
      : 'Out of Ammo';

  const hasNextLevel = hud.levelIndex < LEVELS.length - 1;
  const anyModalOpen = levelsOpen || scoresOpen;

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#060b16] text-slate-100 select-none">
      {/* Full-viewport 3D WebGL Canvas */}
      <Game3D
        ref={gameRef}
        initialMuted={initialMuted}
        onHudUpdate={setHud}
        onProgressSaved={handleProgressSaved}
        onFirstFrame={() => PlatformManager.firstFrameReady()}
        onWebGLError={onWebGLError}
      />

      {/* Projected 3D-to-2D Floating Score Popups */}
      <div className="pointer-events-none absolute inset-0 z-10 overflow-hidden">
        {hud.popups.map((p) => (
          <div
            key={p.id}
            className="absolute -translate-x-1/2 -translate-y-1/2 font-display font-bold text-sm tracking-wide whitespace-nowrap"
            style={{
              left: `${p.screenX}%`,
              top: `${p.screenY}%`,
              color: p.color,
              textShadow: '0 2px 10px rgba(0,0,0,0.9)',
            }}
          >
            {p.text}
          </div>
        ))}
      </div>

      {/* Live 3D Title Screen Overlay (no heavy card blocking the orbiting 3D scene!) */}
      {hud.status === 'title' && !anyModalOpen && (
        <div className="pointer-events-none absolute inset-0 z-20 flex flex-col justify-between p-6 sm:p-10">
          {/* Quiet top utility buttons */}
          <div className="flex items-center justify-end gap-2 pointer-events-auto">
            <button
              onClick={() => gameRef.current?.cycleCameraMode()}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-slate-200 border border-white/15 transition-colors hover:bg-white/15 cursor-pointer"
              style={{ backgroundColor: 'rgba(6, 11, 22, 0.72)' }}
              title="Cycle Camera Angle (C)"
            >
              <Camera className="w-3.5 h-3.5" />
              <span>{CAMERA_LABELS[hud.cameraMode]}</span>
            </button>
            <button
              onClick={handleToggleMute}
              className="p-2 rounded-lg text-slate-200 border border-white/15 transition-colors hover:bg-white/15 cursor-pointer"
              style={{ backgroundColor: 'rgba(6, 11, 22, 0.72)' }}
              aria-label={isMuted ? 'Unmute audio' : 'Mute audio'}
            >
              {isMuted ? <VolumeX className="w-4 h-4 text-slate-400" /> : <Volume2 className="w-4 h-4" />}
            </button>
            <button
              onClick={() => {
                toggleGameFullscreen().then(setIsFullscreen);
              }}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-slate-100 border border-white/20 transition-colors hover:bg-white/15 cursor-pointer"
              style={{ backgroundColor: 'rgba(6, 11, 22, 0.78)' }}
              aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
              title="Toggle Fullscreen (F)"
            >
              {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
              <span>{isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}</span>
            </button>
          </div>

          {/* Center-bottom floating hero wordmark & CTAs */}
          <div className="flex flex-col items-center text-center mb-4 sm:mb-8">
            <h1
              className="font-display text-4xl sm:text-6xl font-extrabold tracking-tight text-white"
              style={{ textShadow: '0 8px 32px rgba(0, 0, 0, 0.85)' }}
            >
              Bubble Pop Blast{' '}
              <span style={{ color: currentTheme.accentCss }}>3D</span>
            </h1>
            <p
              className="mt-2 text-xs sm:text-sm font-medium text-slate-300 tabular-nums"
              style={{ textShadow: '0 2px 12px rgba(0, 0, 0, 0.9)' }}
            >
              55 Levels · 5 Chapters · Boss Battles · Endless Arcade
            </p>

            <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-3 mt-6">
              <button
                onClick={handleStartCampaign}
                className="flex items-center gap-2 px-7 py-3 rounded-xl font-display font-bold text-base text-slate-950 shadow-xl transition-transform hover:scale-[1.03] active:scale-[0.99] cursor-pointer"
                style={{ backgroundColor: currentTheme.accentCss }}
              >
                <Play className="w-4 h-4 fill-slate-950" />
                {continueLevelIdx > 0 ? `Continue Lv ${continueLevelIdx + 1}` : 'Play Campaign'}
              </button>

              <button
                onClick={handleStartEndless}
                className="flex items-center gap-2 px-5 py-3 rounded-xl font-display font-bold text-sm text-white border border-white/25 hover:bg-white/15 transition-colors cursor-pointer"
                style={{ backgroundColor: 'rgba(8, 13, 26, 0.82)' }}
              >
                <InfinityIcon className="w-4 h-4 text-sky-300" />
                Endless Mode
              </button>
            </div>

            <div className="pointer-events-auto flex items-center gap-2.5 mt-3">
              <button
                onClick={() => setLevelsOpen(true)}
                className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-medium text-slate-200 border border-white/15 hover:bg-white/12 transition-colors cursor-pointer"
                style={{ backgroundColor: 'rgba(8, 13, 26, 0.78)' }}
              >
                <Grid2x2 className="w-3.5 h-3.5" />
                Levels
                <span className="font-mono tabular-nums text-amber-300 ml-0.5">
                  {totalStars}/{maxStars}
                </span>
              </button>

              <button
                onClick={() => setScoresOpen(true)}
                className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-medium text-slate-200 border border-white/15 hover:bg-white/12 transition-colors cursor-pointer"
                style={{ backgroundColor: 'rgba(8, 13, 26, 0.78)' }}
              >
                <Trophy className="w-3.5 h-3.5 text-amber-400" />
                Top Scores
              </button>

              {onSwitchTo2D && (
                <button
                  onClick={onSwitchTo2D}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-medium text-indigo-200 border border-indigo-400/35 hover:bg-indigo-500/20 transition-colors cursor-pointer"
                  style={{ backgroundColor: 'rgba(18, 22, 48, 0.82)' }}
                  title="Switch to 2D Classic Arcade (120 Missions)"
                >
                  <Layers className="w-3.5 h-3.5 text-indigo-300" />
                  2D Classic (120 Levels)
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Minimal Top Bar during active play / pause */}
      {hud.status !== 'title' && (
        <>
          <header
            className="absolute top-0 left-0 right-0 z-20 flex items-center justify-between gap-3 px-4 sm:px-6 py-2.5 border-b border-white/10"
            style={{ backgroundColor: 'rgba(6, 11, 22, 0.86)' }}
          >
            {/* Brand & Level */}
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                onClick={handleGoToTitle}
                className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer shrink-0"
                title="Title Screen"
                aria-label="Title Screen"
              >
                <Home className="w-4 h-4" />
              </button>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 font-display text-sm sm:text-base font-extrabold tracking-tight text-white leading-none truncate">
                  {hud.bossActive && <Crown className="w-4 h-4 text-rose-400 shrink-0" />}
                  <span className="truncate">
                    {hud.mode === 'endless' ? `Wave ${hud.endlessWave}` : `Lv ${hud.levelNumber}/${LEVELS.length}`}
                  </span>
                  <span className="hidden sm:inline font-normal text-slate-400 text-xs truncate">
                    · {hud.mode === 'endless' ? 'Endless Arcade' : hud.levelName}
                  </span>
                </div>
                <div
                  className="text-[10px] font-medium mt-0.5 truncate"
                  style={{ color: hud.feverActive ? '#ffd400' : currentTheme.accentCss }}
                >
                  {hud.feverActive ? `FEVER 2x · ${Math.ceil(hud.feverTimeLeft)}s` : hud.chapterName}
                </div>
              </div>
            </div>

            {/* Center Unboxed Tabular Metrics */}
            <div className="hidden md:flex items-center gap-5">
              <div className="text-center">
                <div className="text-[10px] font-medium uppercase tracking-wider text-slate-400">
                  Score
                </div>
                <div
                  className={`font-mono text-base font-bold tabular-nums leading-tight ${
                    hud.feverActive ? 'text-amber-300' : 'text-white'
                  }`}
                >
                  {hud.score.toLocaleString()}
                </div>
              </div>

              <div className="text-center">
                <div className="text-[10px] font-medium uppercase tracking-wider text-slate-400">
                  Time
                </div>
                <div
                  className={`font-mono text-base font-bold tabular-nums leading-tight ${
                    timeLow ? 'text-rose-400' : 'text-white'
                  }`}
                >
                  {formatClock(hud.timeLeft)}
                </div>
              </div>

              <div className="text-center">
                <div className="text-[10px] font-medium uppercase tracking-wider text-slate-400">
                  Shots
                </div>
                <div
                  className={`font-mono text-base font-bold tabular-nums leading-tight ${
                    ammoLow ? 'text-amber-400' : 'text-white'
                  }`}
                >
                  {hud.mode === 'endless' ? '∞' : hud.remainingAmmo}
                </div>
              </div>

              <div className="text-center">
                <div className="text-[10px] font-medium uppercase tracking-wider text-slate-400">
                  Best
                </div>
                <div className="font-mono text-base font-bold tabular-nums text-slate-200 leading-tight">
                  {(hud.mode === 'endless' ? endlessBestScore : topHighScore).toLocaleString()}
                </div>
              </div>

              {hud.mode === 'campaign' && (
                <div className="text-center">
                  <div className="text-[10px] font-medium uppercase tracking-wider text-slate-400">
                    Stars
                  </div>
                  <div className="flex items-center justify-center gap-1 font-mono text-base font-bold tabular-nums text-amber-300 leading-tight">
                    <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                    {totalStars}/{maxStars}
                  </div>
                </div>
              )}

              {hud.comboCount > 1 && (
                <div className="text-center">
                  <div className="text-[10px] font-medium uppercase tracking-wider text-amber-300">
                    Combo
                  </div>
                  <div className="font-display text-base font-extrabold tabular-nums text-amber-300 leading-tight">
                    {hud.comboCount}x
                  </div>
                </div>
              )}
            </div>

            {/* Right Utility Controls */}
            <div className="flex items-center gap-1.5 shrink-0">
              {onSwitchTo2D && (
                <button
                  onClick={onSwitchTo2D}
                  className="hidden sm:flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-indigo-200 bg-indigo-500/15 hover:bg-indigo-500/25 border border-indigo-400/30 transition-colors cursor-pointer"
                  title="Switch to 2D Classic Arcade (120 Missions)"
                >
                  <Layers className="w-3.5 h-3.5 text-indigo-300" />
                  <span>2D</span>
                </button>
              )}

              <button
                onClick={() => gameRef.current?.cycleCameraMode()}
                className="hidden sm:flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-200 bg-white/8 hover:bg-white/15 border border-white/10 transition-colors cursor-pointer"
                title="Cycle Camera Angle (C)"
              >
                <Camera className="w-3.5 h-3.5" />
                <span>{CAMERA_LABELS[hud.cameraMode]}</span>
              </button>

              <button
                onClick={() => {
                  setLevelsOpen(false);
                  setScoresOpen(true);
                }}
                className="p-2 rounded-lg text-amber-300 bg-white/8 hover:bg-white/15 border border-white/10 transition-colors cursor-pointer"
                aria-label="Top Scores"
                title="Top Scores (T)"
              >
                <Trophy className="w-4 h-4" />
              </button>

              <button
                onClick={() => {
                  setScoresOpen(false);
                  setLevelsOpen(true);
                }}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-200 bg-white/8 hover:bg-white/15 border border-white/10 transition-colors cursor-pointer"
                title="Level Select (L)"
              >
                <Grid2x2 className="w-3.5 h-3.5" />
                <span className="hidden lg:inline">Levels</span>
              </button>

              <button
                onClick={handleTogglePause}
                className="p-2 rounded-lg text-slate-200 bg-white/8 hover:bg-white/15 border border-white/10 transition-colors cursor-pointer"
                aria-label={hud.status === 'paused' ? 'Resume game' : 'Pause game'}
                title="Pause / Resume (Space)"
              >
                {hud.status === 'paused' ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
              </button>

              <button
                onClick={handleToggleMute}
                className="p-2 rounded-lg text-slate-200 bg-white/8 hover:bg-white/15 border border-white/10 transition-colors cursor-pointer"
                aria-label={isMuted ? 'Unmute audio' : 'Mute audio'}
                title={isMuted ? 'Unmute audio' : 'Mute audio'}
              >
                {isMuted ? <VolumeX className="w-4 h-4 text-slate-400" /> : <Volume2 className="w-4 h-4" />}
              </button>

              <button
                onClick={handleRestart}
                className="p-2 rounded-lg text-slate-200 bg-white/8 hover:bg-white/15 border border-white/10 transition-colors cursor-pointer"
                aria-label="Restart level"
                title="Restart"
              >
                <RotateCcw className="w-4 h-4" />
              </button>

              <button
                onClick={() => {
                  toggleGameFullscreen().then(setIsFullscreen);
                }}
                className="p-2 rounded-lg text-slate-200 bg-white/8 hover:bg-white/15 border border-white/10 transition-colors cursor-pointer"
                aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
                title={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen Game'}
              >
                {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
              </button>
            </div>
          </header>

          {/* Boss HP Bar (only visible during Boss encounters on Lv 11, 22, 33, 44, 55) */}
          {hud.bossActive && hud.bossHp > 0 && (
            <div className="pointer-events-none absolute top-[62px] left-1/2 -translate-x-1/2 z-10 w-[min(360px,86vw)]">
              <div
                className="px-3.5 py-1.5 rounded-xl border border-rose-500/45 shadow-lg"
                style={{ backgroundColor: 'rgba(14, 9, 24, 0.90)' }}
              >
                <div className="flex items-center justify-between text-[11px] font-medium mb-1">
                  <span className="flex items-center gap-1.5 text-rose-300 font-display font-bold">
                    <Crown className="w-3.5 h-3.5" />
                    {hud.bossTitle}
                  </span>
                  <span className="font-mono tabular-nums text-slate-200">
                    {Math.ceil(hud.bossHp)} / {hud.bossMaxHp}
                  </span>
                </div>
                <div className="w-full h-2 rounded-full bg-white/10 overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-150"
                    style={{
                      width: `${bossPercent}%`,
                      background: 'linear-gradient(90deg, #f43f5e, #fb923c)',
                    }}
                  />
                </div>
              </div>
            </div>
          )}

          {/* Mobile Compact Stats Strip */}
          {!hud.bossActive && (
            <div
              className="md:hidden absolute top-[54px] left-0 right-0 z-10 flex items-center justify-around px-3 py-1.5 border-b border-white/8 text-[11px] font-mono tabular-nums"
              style={{ backgroundColor: 'rgba(6, 11, 22, 0.78)' }}
            >
              <span>
                <span className="text-slate-400 mr-1">Score</span>
                <strong className={hud.feverActive ? 'text-amber-300' : 'text-white'}>
                  {hud.score.toLocaleString()}
                </strong>
              </span>
              <span className={timeLow ? 'text-rose-400' : 'text-white'}>
                <span className="text-slate-400 mr-1">Time</span>
                <strong>{formatClock(hud.timeLeft)}</strong>
              </span>
              <span className={ammoLow ? 'text-amber-400' : 'text-white'}>
                <span className="text-slate-400 mr-1">Shots</span>
                <strong>{hud.mode === 'endless' ? '∞' : hud.remainingAmmo}</strong>
              </span>
              {hud.comboCount > 1 && (
                <span className="font-display font-bold text-amber-300">{hud.comboCount}x</span>
              )}
            </div>
          )}

          {/* Collapsible Bottom Control Dock */}
          <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center gap-1.5 max-w-[calc(100vw-24px)]">
            <button
              onClick={() => setDockOpen((prev) => !prev)}
              className="flex items-center gap-1 px-2.5 py-0.5 rounded-md text-[11px] font-medium text-slate-300 hover:text-white border border-white/10 transition-colors cursor-pointer"
              style={{ backgroundColor: 'rgba(6, 11, 22, 0.85)' }}
              title="Toggle Controls (H)"
            >
              {dockOpen ? (
                <>
                  <ChevronDown className="w-3 h-3" />
                  <span>Hide</span>
                </>
              ) : (
                <>
                  <ChevronUp className="w-3 h-3" />
                  <span>Controls</span>
                </>
              )}
            </button>

            {dockOpen && (
              <div
                className="flex flex-wrap items-center justify-center gap-2 sm:gap-3 px-3 sm:px-4 py-2.5 rounded-2xl border border-white/12 shadow-2xl"
                style={{
                  backgroundColor: hud.feverActive ? 'rgba(30, 22, 8, 0.92)' : 'rgba(8, 13, 26, 0.90)',
                  borderColor: hud.feverActive ? 'rgba(251, 191, 36, 0.6)' : undefined,
                }}
              >
                {/* Next & Swap */}
                <button
                  onClick={() => gameRef.current?.swapBubbles()}
                  className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl bg-white/6 hover:bg-white/12 border border-white/10 transition-colors cursor-pointer"
                  title="Swap Current & Next Bubble (Q or Right-Click)"
                >
                  <span
                    className="w-4 h-4 rounded-full border border-white/40 shrink-0"
                    style={{
                      background: `radial-gradient(circle at 30% 30%, #ffffff, ${currentSwatch.value} 45%, #0a0f1f 100%)`,
                    }}
                  />
                  <RefreshCw className="w-3 h-3 text-slate-400" />
                  <span
                    className="w-4 h-4 rounded-full border border-white/40 shrink-0"
                    style={{
                      background: `radial-gradient(circle at 30% 30%, #ffffff, ${nextSwatch.value} 45%, #0a0f1f 100%)`,
                    }}
                  />
                  <span className="text-[11px] font-medium text-slate-300 hidden sm:inline">
                    Swap
                  </span>
                </button>

                <div className="hidden sm:block w-px h-6 bg-white/10" />

                {/* Power-Up Buttons */}
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => gameRef.current?.selectPowerUp('rainbow')}
                    disabled={hud.powerUpInventory.rainbow <= 0 && hud.armedPowerUp !== 'rainbow'}
                    className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-medium border transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed ${
                      hud.armedPowerUp === 'rainbow'
                        ? 'bg-fuchsia-500/25 border-fuchsia-400 text-white'
                        : 'bg-white/6 hover:bg-white/12 border-white/10 text-slate-200'
                    }`}
                    title="Rainbow Bubble [1]"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-fuchsia-300" />
                    <span>Rainbow</span>
                    <span className="font-mono text-[11px] tabular-nums text-slate-300">
                      {hud.powerUpInventory.rainbow}
                    </span>
                  </button>

                  <button
                    onClick={() => gameRef.current?.selectPowerUp('bomb')}
                    disabled={hud.powerUpInventory.bomb <= 0 && hud.armedPowerUp !== 'bomb'}
                    className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-medium border transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed ${
                      hud.armedPowerUp === 'bomb'
                        ? 'bg-orange-500/25 border-orange-400 text-white'
                        : 'bg-white/6 hover:bg-white/12 border-white/10 text-slate-200'
                    }`}
                    title="Bomb Bubble [2]"
                  >
                    <Flame className="w-3.5 h-3.5 text-orange-400" />
                    <span>Bomb</span>
                    <span className="font-mono text-[11px] tabular-nums text-slate-300">
                      {hud.powerUpInventory.bomb}
                    </span>
                  </button>

                  <button
                    onClick={() => gameRef.current?.selectPowerUp('laser')}
                    disabled={hud.powerUpInventory.laser <= 0 && hud.armedPowerUp !== 'laser'}
                    className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-medium border transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed ${
                      hud.armedPowerUp === 'laser'
                        ? 'bg-cyan-500/25 border-cyan-400 text-white'
                        : 'bg-white/6 hover:bg-white/12 border-white/10 text-slate-200'
                    }`}
                    title="Laser Piercer (Wall-Bouncing) [3]"
                  >
                    <Zap className="w-3.5 h-3.5 text-cyan-300" />
                    <span>Laser</span>
                    <span className="font-mono text-[11px] tabular-nums text-slate-300">
                      {hud.powerUpInventory.laser}
                    </span>
                  </button>
                </div>

                <div className="hidden md:block w-px h-6 bg-white/10" />

                {/* Fever & Bonus Power-Up Charge Meters */}
                <div className="hidden md:flex items-center gap-3">
                  <div className="flex flex-col gap-0.5">
                    <div className="flex items-center justify-between gap-2 text-[10px] font-medium">
                      <span className={hud.feverActive ? 'text-amber-300 font-bold' : 'text-slate-400'}>
                        {hud.feverActive ? 'Fever 2x' : 'Fever'}
                      </span>
                      <span className="font-mono tabular-nums text-slate-400">
                        {Math.round(hud.feverCharge)}%
                      </span>
                    </div>
                    <div className="w-20 h-1.5 rounded-full bg-white/10 overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-150"
                        style={{
                          width: `${Math.min(100, Math.round(hud.feverCharge))}%`,
                          background: hud.feverActive
                            ? 'linear-gradient(90deg, #facc15, #fb7185)'
                            : currentTheme.accentCss,
                        }}
                      />
                    </div>
                  </div>

                  <div className="flex flex-col gap-0.5">
                    <div className="flex items-center justify-between gap-2 text-[10px] font-medium text-slate-400">
                      <span>Bonus</span>
                      <span className="font-mono tabular-nums">{hud.powerUpCharge}/12</span>
                    </div>
                    <div className="w-14 h-1.5 rounded-full bg-white/10 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-emerald-400 transition-all duration-150"
                        style={{
                          width: `${Math.min(100, Math.round((hud.powerUpCharge / 12) * 100))}%`,
                        }}
                      />
                    </div>
                  </div>
                </div>

                <div className="hidden xl:block w-px h-6 bg-white/10" />

                {/* Difficulty Segmented Control */}
                <div className="hidden xl:flex items-center gap-0.5 p-0.5 rounded-lg bg-white/5 border border-white/8">
                  {DIFFICULTY_KEYS.map((key) => {
                    const active = difficulty === key;
                    return (
                      <button
                        key={key}
                        onClick={() => handleSelectDifficulty(key)}
                        className={`px-2 py-1 rounded-md text-[11px] font-medium transition-colors cursor-pointer ${
                          active ? 'bg-white/18 text-white' : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {DIFFICULTY_SETTINGS[key].name}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </>
      )}

      {/* Pause Overlay */}
      {hud.status === 'paused' && !anyModalOpen && (
        <div
          className="fixed inset-0 z-30 flex items-center justify-center p-4"
          style={{ backgroundColor: 'rgba(4, 8, 18, 0.78)' }}
        >
          <div className="w-full max-w-sm rounded-2xl border border-white/15 bg-[#0b1222] p-6 text-center shadow-2xl">
            <h2 className="font-display text-2xl font-extrabold text-white">Paused</h2>
            <p className="text-xs text-slate-400 mt-1">
              {hud.mode === 'endless'
                ? `Endless Arcade · Wave ${hud.endlessWave}`
                : `Level ${hud.levelNumber} · ${hud.levelName}`}
            </p>

            <div className="grid grid-cols-2 gap-3 my-5">
              <div className="rounded-xl bg-[#0f172a] border border-white/8 p-3">
                <div className="text-[10px] uppercase tracking-wider text-slate-400">Score</div>
                <div className="font-mono text-lg font-bold tabular-nums text-white mt-0.5">
                  {hud.score.toLocaleString()}
                </div>
              </div>
              <div className="rounded-xl bg-[#0f172a] border border-white/8 p-3">
                <div className="text-[10px] uppercase tracking-wider text-slate-400">Popped</div>
                <div className="font-mono text-lg font-bold tabular-nums text-white mt-0.5">
                  {hud.bubblesPopped}
                </div>
              </div>
              <div className="rounded-xl bg-[#0f172a] border border-white/8 p-3">
                <div className="text-[10px] uppercase tracking-wider text-slate-400">Time Left</div>
                <div className="font-mono text-lg font-bold tabular-nums text-white mt-0.5">
                  {formatClock(hud.timeLeft)}
                </div>
              </div>
              <div className="rounded-xl bg-[#0f172a] border border-white/8 p-3">
                <div className="text-[10px] uppercase tracking-wider text-slate-400">Best Chain</div>
                <div className="font-mono text-lg font-bold tabular-nums text-amber-300 mt-0.5">
                  {hud.maxCombo}x
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <button
                onClick={handleTogglePause}
                className="w-full py-2.5 rounded-xl font-display font-bold text-sm text-slate-950 transition-opacity hover:opacity-90 cursor-pointer"
                style={{ backgroundColor: currentTheme.accentCss }}
              >
                Resume
              </button>
              <div className="grid grid-cols-3 gap-2">
                <button
                  onClick={handleRestart}
                  className="py-2 rounded-xl text-xs font-medium bg-white/8 hover:bg-white/15 border border-white/10 text-slate-200 transition-colors cursor-pointer"
                >
                  Restart
                </button>
                <button
                  onClick={() => setLevelsOpen(true)}
                  className="py-2 rounded-xl text-xs font-medium bg-white/8 hover:bg-white/15 border border-white/10 text-slate-200 transition-colors cursor-pointer"
                >
                  Levels
                </button>
                <button
                  onClick={handleGoToTitle}
                  className="py-2 rounded-xl text-xs font-medium bg-white/8 hover:bg-white/15 border border-white/10 text-slate-200 transition-colors cursor-pointer"
                >
                  Title
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Level Clear / Victory Overlay */}
      {hud.status === 'victory' && !anyModalOpen && (
        <div
          className="fixed inset-0 z-30 flex items-center justify-center p-4"
          style={{ backgroundColor: 'rgba(4, 8, 18, 0.56)' }}
        >
          <div className="w-full max-w-sm rounded-2xl border border-white/15 bg-[#0b1222] p-6 text-center shadow-2xl">
            <h2 className="font-display text-2xl font-extrabold text-white">
              {hasNextLevel ? 'Level Cleared' : 'All 55 Levels Cleared'}
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              Level {hud.levelNumber} · {hud.levelName}
            </p>

            {/* Star Rating Display */}
            <div className="flex items-center justify-center gap-3 my-5">
              {[1, 2, 3].map((s) => {
                const earned = s <= hud.lastEarnedStars;
                return (
                  <Star
                    key={s}
                    className={`w-10 h-10 transition-transform ${
                      earned ? 'fill-amber-400 text-amber-300 scale-110' : 'text-slate-700 scale-95'
                    }`}
                  />
                );
              })}
            </div>

            {/* Score & Time Breakdown */}
            <div className="rounded-xl bg-[#0f172a] border border-white/10 p-4 space-y-2 text-xs mb-5">
              <div className="flex items-center justify-between text-slate-300">
                <span>Base Score</span>
                <span className="font-mono tabular-nums font-semibold">
                  {hud.score.toLocaleString()}
                </span>
              </div>
              <div className="flex items-center justify-between text-slate-300">
                <span>Time Bonus ({hud.lastClearSeconds.toFixed(1)}s)</span>
                <span className="font-mono tabular-nums font-semibold text-emerald-400">
                  +{hud.lastTimeBonus.toLocaleString()}
                </span>
              </div>
              <div className="flex items-center justify-between text-slate-300">
                <span>Shots Bonus ({hud.remainingAmmo} left)</span>
                <span className="font-mono tabular-nums font-semibold text-sky-400">
                  +{hud.lastAmmoBonus.toLocaleString()}
                </span>
              </div>
              <div className="pt-2 border-t border-white/10 flex items-center justify-between text-sm font-bold text-white">
                <span>Final Score</span>
                <span className="font-mono tabular-nums text-amber-300">
                  {hud.lastFinalScore.toLocaleString()}
                </span>
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <button
                onClick={handleNextLevel}
                className="w-full py-2.5 rounded-xl font-display font-bold text-sm text-slate-950 transition-opacity hover:opacity-90 cursor-pointer"
                style={{ backgroundColor: currentTheme.accentCss }}
              >
                {hasNextLevel ? `Next Level (${hud.levelNumber + 1})` : 'Play Again from Level 1'}
              </button>
              <div className="grid grid-cols-3 gap-2">
                <button
                  onClick={handleRestart}
                  className="py-2 rounded-xl text-xs font-medium bg-white/8 hover:bg-white/15 border border-white/10 text-slate-200 transition-colors cursor-pointer"
                >
                  Replay
                </button>
                <button
                  onClick={() => setLevelsOpen(true)}
                  className="py-2 rounded-xl text-xs font-medium bg-white/8 hover:bg-white/15 border border-white/10 text-slate-200 transition-colors cursor-pointer"
                >
                  Levels
                </button>
                <button
                  onClick={() => setScoresOpen(true)}
                  className="py-2 rounded-xl text-xs font-medium bg-white/8 hover:bg-white/15 border border-white/10 text-slate-200 transition-colors cursor-pointer"
                >
                  Scores
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Game Over Overlay */}
      {hud.status === 'game_over' && !anyModalOpen && (
        <div
          className="fixed inset-0 z-30 flex items-center justify-center p-4"
          style={{ backgroundColor: 'rgba(4, 8, 18, 0.80)' }}
        >
          <div className="w-full max-w-sm rounded-2xl border border-rose-500/30 bg-[#0b1222] p-6 text-center shadow-2xl">
            <h2 className="font-display text-2xl font-extrabold text-white">{gameOverLabel}</h2>
            <p className="text-xs text-slate-400 mt-1">
              {hud.mode === 'endless'
                ? `Endless Arcade · Reached Wave ${hud.endlessWave}`
                : `Level ${hud.levelNumber} · ${hud.levelName}`}
            </p>

            <div className="grid grid-cols-2 gap-3 my-5">
              <div className="rounded-xl bg-[#0f172a] border border-white/8 p-3">
                <div className="text-[10px] uppercase tracking-wider text-slate-400">Score</div>
                <div className="font-mono text-lg font-bold tabular-nums text-white mt-0.5">
                  {hud.score.toLocaleString()}
                </div>
              </div>
              <div className="rounded-xl bg-[#0f172a] border border-white/8 p-3">
                <div className="text-[10px] uppercase tracking-wider text-slate-400">Popped</div>
                <div className="font-mono text-lg font-bold tabular-nums text-white mt-0.5">
                  {hud.bubblesPopped}
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <button
                onClick={handleRestart}
                className="w-full py-2.5 rounded-xl font-display font-bold text-sm text-white bg-rose-500 hover:bg-rose-400 transition-colors cursor-pointer"
              >
                Try Again
              </button>
              <div className="grid grid-cols-3 gap-2">
                <button
                  onClick={() => setLevelsOpen(true)}
                  className="py-2 rounded-xl text-xs font-medium bg-white/8 hover:bg-white/15 border border-white/10 text-slate-200 transition-colors cursor-pointer"
                >
                  Levels
                </button>
                <button
                  onClick={() => setScoresOpen(true)}
                  className="py-2 rounded-xl text-xs font-medium bg-white/8 hover:bg-white/15 border border-white/10 text-slate-200 transition-colors cursor-pointer"
                >
                  Scores
                </button>
                <button
                  onClick={handleGoToTitle}
                  className="py-2 rounded-xl text-xs font-medium bg-white/8 hover:bg-white/15 border border-white/10 text-slate-200 transition-colors cursor-pointer"
                >
                  Title
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 55-Level Selector Modal (all unlocked, Boss crown badges on every 11th level) */}
      <LevelSelectModal
        isOpen={levelsOpen}
        onClose={() => setLevelsOpen(false)}
        currentLevelIndex={hud.levelIndex}
        levelProgress={levelProgress}
        onSelectLevel={handleSelectLevel}
      />

      {/* Top Scores / Leaderboard Modal */}
      <LeaderboardModal
        isOpen={scoresOpen}
        onClose={() => setScoresOpen(false)}
        leaderboard={leaderboard}
        levelProgress={levelProgress}
        bestClearTime={bestClearTime}
        endlessBestScore={endlessBestScore}
      />
    </div>
  );
}
