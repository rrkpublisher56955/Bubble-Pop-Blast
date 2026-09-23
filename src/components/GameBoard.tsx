import React, { useRef, useEffect, useState, useCallback } from 'react';
import { 
  Vector2D, 
  BubbleColor, 
  Peg, 
  BubbleNode, 
  ActiveBubble, 
  FallingBubble, 
  SplashEffect, 
  ScoreBucket, 
  GameStats, 
  Particle 
} from '../types';
import { gameAudio } from '../utils/audio';
import { PlatformManager } from '../platform';
import { 
  Volume2, 
  VolumeX, 
  RotateCcw, 
  Flame, 
  Sparkles, 
  Target, 
  ArrowRight,
  TrendingUp,
  Award,
  Pause,
  Play,
  Clock,
  Trophy,
  Gift,
  Tv,
  Layers,
  HelpCircle,
  X
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

// Five distinct vibrant neon color palettes for visual depth
const BUBBLE_COLORS: Record<string, BubbleColor> = {
  pink: {
    name: 'pink',
    value: '#FF2A85',
    glow: 'rgba(255, 42, 133, 0.75)',
    highlight: '#FFE6F0',
    gradientStart: '#FF60A8',
    gradientEnd: '#D60052',
  },
  cyan: {
    name: 'cyan',
    value: '#00F0FF',
    glow: 'rgba(0, 240, 255, 0.75)',
    highlight: '#E6FCFF',
    gradientStart: '#66F5FF',
    gradientEnd: '#00A3CC',
  },
  yellow: {
    name: 'yellow',
    value: '#FFDF00',
    glow: 'rgba(255, 223, 0, 0.75)',
    highlight: '#FFFFE5',
    gradientStart: '#FFE954',
    gradientEnd: '#CCA000',
  },
  mint: {
    name: 'mint',
    value: '#00FF66',
    glow: 'rgba(0, 255, 102, 0.75)',
    highlight: '#E6FFE9',
    gradientStart: '#66FF99',
    gradientEnd: '#00B33C',
  },
  lavender: {
    name: 'lavender',
    value: '#B042FF',
    glow: 'rgba(176, 66, 255, 0.75)',
    highlight: '#F6EBFF',
    gradientStart: '#C870FF',
    gradientEnd: '#7A00CC',
  },
  orange: {
    name: 'orange',
    value: '#FF7700',
    glow: 'rgba(255, 119, 0, 0.75)',
    highlight: '#FFF2E6',
    gradientStart: '#FFA04D',
    gradientEnd: '#CC5C00',
  }
};

const BUBBLE_COLOR_KEYS = Object.keys(BUBBLE_COLORS);

interface LevelConfig {
  name: string;
  description: string;
  maxAmmo: number;
  gravityY: number;
  bounceElasticity: number;
  pegs: { x: number; y: number; type: Peg['type'] }[];
  initialBubbles: { gridX: number; gridY: number; colorName: string }[];
}

const CANVAS_WIDTH = 580;
const CANVAS_HEIGHT = 760;
const BUBBLE_RADIUS = 18;
const BUBBLE_DIAMETER = BUBBLE_RADIUS * 2;
const HEX_GRID_ROWS = 10;
const HEX_GRID_COLS = 15;

const PRESET_LEVELS: LevelConfig[] = [
  {
    name: "Bouncy Beginnings",
    description: "Learn the ropes! Bouncers and light peg grids. A warm welcome.",
    maxAmmo: 18,
    gravityY: 0.12,
    bounceElasticity: 0.88,
    pegs: [
      { x: 150, y: 350, type: 'normal' },
      { x: 290, y: 380, type: 'bouncy' },
      { x: 430, y: 350, type: 'normal' },
      { x: 100, y: 470, type: 'normal' },
      { x: 200, y: 490, type: 'normal' },
      { x: 380, y: 490, type: 'normal' },
      { x: 480, y: 470, type: 'normal' },
      { x: 290, y: 550, type: 'bouncy' },
    ],
    initialBubbles: [
      ...Array.from({ length: 15 }, (_, i) => ({ gridX: i, gridY: 0, colorName: BUBBLE_COLOR_KEYS[i % 4] })),
      ...Array.from({ length: 14 }, (_, i) => ({ gridX: i, gridY: 1, colorName: BUBBLE_COLOR_KEYS[(i + 1) % 4] })),
      { gridX: 4, gridY: 2, colorName: 'pink' },
      { gridX: 5, gridY: 2, colorName: 'pink' },
      { gridX: 6, gridY: 2, colorName: 'cyan' },
      { gridX: 7, gridY: 2, colorName: 'cyan' },
      { gridX: 8, gridY: 2, colorName: 'lavender' },
      { gridX: 9, gridY: 2, colorName: 'lavender' },
      { gridX: 4, gridY: 3, colorName: 'pink' },
      { gridX: 5, gridY: 3, colorName: 'mint' },
      { gridX: 6, gridY: 3, colorName: 'yellow' },
      { gridX: 7, gridY: 3, colorName: 'yellow' },
      { gridX: 8, gridY: 3, colorName: 'mint' },
      { gridX: 9, gridY: 3, colorName: 'lavender' },
    ]
  },
  {
    name: "Peg Forest Pinball",
    description: "Tight lanes of high-bounce pegs guarding same-color dense bubble pockets.",
    maxAmmo: 14,
    gravityY: 0.15,
    bounceElasticity: 0.92,
    pegs: [
      { x: 80, y: 320, type: 'bouncy' },
      { x: 180, y: 320, type: 'normal' },
      { x: 290, y: 300, type: 'bomb' },
      { x: 400, y: 320, type: 'normal' },
      { x: 500, y: 320, type: 'bouncy' },
      { x: 130, y: 440, type: 'normal' },
      { x: 230, y: 420, type: 'score-multiplier' },
      { x: 350, y: 420, type: 'score-multiplier' },
      { x: 450, y: 440, type: 'normal' },
      { x: 200, y: 530, type: 'bouncy' },
      { x: 290, y: 550, type: 'bouncy' },
      { x: 380, y: 530, type: 'bouncy' },
    ],
    initialBubbles: [
      ...Array.from({ length: 15 }, (_, i) => ({ gridX: i, gridY: 0, colorName: BUBBLE_COLOR_KEYS[Math.floor(i / 3) % BUBBLE_COLOR_KEYS.length] })),
      ...Array.from({ length: 14 }, (_, i) => ({ gridX: i, gridY: 1, colorName: BUBBLE_COLOR_KEYS[Math.floor(i / 3.1) % BUBBLE_COLOR_KEYS.length] })),
      { gridX: 1, gridY: 2, colorName: 'orange' },
      { gridX: 2, gridY: 2, colorName: 'orange' },
      { gridX: 3, gridY: 2, colorName: 'orange' },
      { gridX: 11, gridY: 2, colorName: 'yellow' },
      { gridX: 12, gridY: 2, colorName: 'yellow' },
      { gridX: 13, gridY: 2, colorName: 'yellow' },
      { gridX: 2, gridY: 3, colorName: 'orange' },
      { gridX: 12, gridY: 3, colorName: 'yellow' },
    ]
  },
  {
    name: "The Core Cascade",
    description: "A colossal ring of bubbles surrounds a static bomb. Precise aiming required!",
    maxAmmo: 12,
    gravityY: 0.16,
    bounceElasticity: 0.94,
    pegs: [
      { x: 100, y: 390, type: 'score-multiplier' },
      { x: 480, y: 390, type: 'score-multiplier' },
      { x: 140, y: 480, type: 'normal' },
      { x: 440, y: 480, type: 'normal' },
      { x: 290, y: 450, type: 'bouncy' },
      { x: 290, y: 540, type: 'bomb' },
    ],
    initialBubbles: [
      ...Array.from({ length: 15 }, (_, i) => ({ gridX: i, gridY: 0, colorName: 'pink' })),
      ...Array.from({ length: 14 }, (_, i) => ({ gridX: i, gridY: 1, colorName: 'mint' })),
      { gridX: 5, gridY: 2, colorName: 'cyan' },
      { gridX: 6, gridY: 2, colorName: 'cyan' },
      { gridX: 7, gridY: 2, colorName: 'cyan' },
      { gridX: 8, gridY: 2, colorName: 'cyan' },
      { gridX: 9, gridY: 2, colorName: 'cyan' },
      { gridX: 5, gridY: 3, colorName: 'orange' },
      { gridX: 6, gridY: 3, colorName: 'orange' },
      { gridX: 7, gridY: 3, colorName: 'orange' },
      { gridX: 8, gridY: 3, colorName: 'orange' },
      { gridX: 6, gridY: 4, colorName: 'lavender' },
      { gridX: 7, gridY: 4, colorName: 'lavender' },
      { gridX: 8, gridY: 4, colorName: 'lavender' },
      { gridX: 6, gridY: 5, colorName: 'yellow' },
      { gridX: 7, gridY: 5, colorName: 'yellow' },
    ]
  },
  {
    name: "Orbiting Pinball",
    description: "Bumper pegs push bubbles left and right. Unleash double cushion trick-shots!",
    maxAmmo: 14,
    gravityY: 0.14,
    bounceElasticity: 0.90,
    pegs: [
      { x: 90, y: 300, type: 'bouncy' },
      { x: 160, y: 400, type: 'normal' },
      { x: 230, y: 300, type: 'bouncy' },
      { x: 350, y: 300, type: 'bouncy' },
      { x: 420, y: 400, type: 'normal' },
      { x: 490, y: 300, type: 'bouncy' },
      { x: 290, y: 430, type: 'score-multiplier' },
      { x: 200, y: 510, type: 'normal' },
      { x: 380, y: 510, type: 'normal' },
      { x: 290, y: 580, type: 'normal' }
    ],
    initialBubbles: [
      ...Array.from({ length: 15 }, (_, i) => ({ gridX: i, gridY: 0, colorName: BUBBLE_COLOR_KEYS[i % 3] })),
      ...Array.from({ length: 14 }, (_, i) => ({ gridX: i, gridY: 1, colorName: BUBBLE_COLOR_KEYS[(i + 1) % 3] })),
      { gridX: 2, gridY: 2, colorName: 'orange' },
      { gridX: 2, gridY: 3, colorName: 'orange' },
      { gridX: 2, gridY: 4, colorName: 'orange' },
      { gridX: 6, gridY: 2, colorName: 'mint' },
      { gridX: 6, gridY: 3, colorName: 'mint' },
      { gridX: 6, gridY: 4, colorName: 'mint' },
      { gridX: 10, gridY: 2, colorName: 'pink' },
      { gridX: 10, gridY: 3, colorName: 'pink' },
      { gridX: 10, gridY: 4, colorName: 'pink' },
      { gridX: 12, gridY: 2, colorName: 'cyan' },
      { gridX: 12, gridY: 3, colorName: 'cyan' },
    ]
  },
  {
    name: "Infinity Splash",
    description: "Extremely dense peg rows and multiple explosive bombs. Ultimate bouncy havoc!",
    maxAmmo: 11,
    gravityY: 0.15,
    bounceElasticity: 0.95,
    pegs: [
      { x: 100, y: 320, type: 'bomb' },
      { x: 180, y: 360, type: 'score-multiplier' },
      { x: 290, y: 340, type: 'normal' },
      { x: 400, y: 360, type: 'score-multiplier' },
      { x: 480, y: 320, type: 'bomb' },
      { x: 140, y: 460, type: 'bouncy' },
      { x: 290, y: 440, type: 'bomb' },
      { x: 440, y: 460, type: 'bouncy' },
      { x: 60, y: 550, type: 'normal' },
      { x: 200, y: 550, type: 'normal' },
      { x: 290, y: 560, type: 'score-multiplier' },
      { x: 380, y: 550, type: 'normal' },
      { x: 520, y: 550, type: 'normal' },
    ],
    initialBubbles: [
      ...Array.from({ length: 15 }, (_, i) => ({ gridX: i, gridY: 0, colorName: BUBBLE_COLOR_KEYS[Math.floor(Math.random() * 6)] })),
      ...Array.from({ length: 14 }, (_, i) => ({ gridX: i, gridY: 1, colorName: BUBBLE_COLOR_KEYS[Math.floor(Math.random() * 6)] })),
      ...Array.from({ length: 15 }, (_, i) => ({ gridX: i, gridY: 2, colorName: BUBBLE_COLOR_KEYS[Math.floor(Math.random() * 6)] })),
      { gridX: 4, gridY: 3, colorName: 'pink' },
      { gridX: 4, gridY: 4, colorName: 'pink' },
      { gridX: 7, gridY: 3, colorName: 'yellow' },
      { gridX: 7, gridY: 4, colorName: 'yellow' },
      { gridX: 10, gridY: 3, colorName: 'lavender' },
      { gridX: 10, gridY: 4, colorName: 'lavender' },
    ]
  }
];

interface DifficultySetting {
  id: 'easy' | 'medium' | 'hard' | 'nightmare';
  name: string;
  colors: string[];
  speedMultiplier: number;
  spawnTimerMax: number;
  badgeBg: string;
}

const DIFFICULTY_SETTINGS: Record<'easy' | 'medium' | 'hard' | 'nightmare', DifficultySetting> = {
  easy: {
    id: 'easy',
    name: 'Relaxed',
    colors: ['pink', 'cyan', 'lavender', 'yellow'],
    speedMultiplier: 0.85,
    spawnTimerMax: 0,
    badgeBg: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
  },
  medium: {
    id: 'medium',
    name: 'Standard',
    colors: ['pink', 'cyan', 'lavender', 'yellow', 'mint'],
    speedMultiplier: 1.0,
    spawnTimerMax: 1800,
    badgeBg: 'bg-indigo-500/15 text-indigo-400 border-indigo-500/30'
  },
  hard: {
    id: 'hard',
    name: 'Intense',
    colors: ['pink', 'cyan', 'lavender', 'yellow', 'mint', 'orange'],
    speedMultiplier: 1.25,
    spawnTimerMax: 1100,
    badgeBg: 'bg-orange-500/15 text-orange-400 border-orange-500/30'
  },
  nightmare: {
    id: 'nightmare',
    name: 'Chaos',
    colors: ['pink', 'cyan', 'lavender', 'yellow', 'mint', 'orange'],
    speedMultiplier: 1.55,
    spawnTimerMax: 650,
    badgeBg: 'bg-rose-500/15 text-rose-400 border-rose-500/30'
  },
};

export default function GameBoard() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const hasFirstFrameRef = useRef(false);

  // Sound mute state
  const [isMuted, setIsMuted] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('bubble_shooter_sound_muted');
      return saved === 'true';
    } catch {
      return false;
    }
  });

  // Countdown timer limit
  const [timeLeft, setTimeLeft] = useState<number>(90);

  // Active level indexing
  const [currentLevelIdx, setCurrentLevelIdx] = useState(0);
  const activeLevelConfig = PRESET_LEVELS[currentLevelIdx];

  // Difficulty mode
  const [difficulty, setDifficulty] = useState<'easy' | 'medium' | 'hard' | 'nightmare'>('medium');
  const [spawnPercent, setSpawnPercent] = useState(0);

  // Consecutive rapid cluster pop combo count
  const [comboCount, setComboCount] = useState(0);

  // Persistent stats
  const [localBest, setLocalBest] = useState<number>(0);
  const [leaderboard, setLeaderboard] = useState<number[]>([15000, 10000, 7500, 5000, 2500]);
  const [bestClearTime, setBestClearTime] = useState<number | null>(null);

  // Level selector modal state
  const [showLevelSelect, setShowLevelSelect] = useState(false);

  // Game Stats & Score
  const [stats, setStats] = useState<GameStats>({
    score: 0,
    bubblesShot: 0,
    maxCombo: 0,
    bubblesPopped: 0,
    level: 1,
    remainingAmmo: activeLevelConfig.maxAmmo
  });

  // Current shooter state
  const [shooterAngle, setShooterAngle] = useState(-Math.PI / 2);
  const [currentBubbleColor, setCurrentBubbleColor] = useState('pink');
  const [nextBubbleColor, setNextBubbleColor] = useState('cyan');
  
  // Game Play States: starts on menu / title screen
  const [gameState, setGameState] = useState<'start' | 'playing' | 'game_over' | 'victory' | 'paused'>('start');

  // Ad reward state indicator
  const [adLoading, setAdLoading] = useState(false);

  // Physics simulation data structures held via ref
  const stateRef = useRef<{
    pegs: Peg[];
    bubbleGrid: (BubbleNode | null)[][];
    activeBubble: ActiveBubble | null;
    fallingBubbles: FallingBubble[];
    particles: Particle[];
    splashEffects: SplashEffect[];
    scoreBuckets: ScoreBucket[];
    lastBucketTriggered: string | null;
    floatingScores: { id: string; x: number; y: number; text: string; age: number; color: string }[];
    mousePos: Vector2D;
    comboCount: number;
    gameTick: number;
    bounceCount: number;
    spawnTimer: number;
    mouseRipples?: { x: number; y: number; radius: number; maxRadius: number; alpha: number; speed: number }[];
  }>({
    pegs: [],
    bubbleGrid: [],
    activeBubble: null,
    fallingBubbles: [],
    particles: [],
    splashEffects: [],
    scoreBuckets: [],
    lastBucketTriggered: null,
    floatingScores: [],
    mousePos: { x: CANVAS_WIDTH / 2, y: CANVAS_HEIGHT / 2 },
    comboCount: 0,
    gameTick: 0,
    bounceCount: 0,
    spawnTimer: 0,
    mouseRipples: []
  });

  // Allowed colors
  const getAllowedColors = useCallback((currentDiff = difficulty, currentScore = stats.score) => {
    const baseColors = [...DIFFICULTY_SETTINGS[currentDiff].colors];
    const scoreLevel = Math.floor(currentScore / 500) + 1;
    const allAvailable = ['pink', 'cyan', 'lavender', 'yellow', 'mint', 'orange'];
    const desiredPoolSize = Math.min(allAvailable.length, baseColors.length + (scoreLevel - 1));
    const pool = [...baseColors];
    for (const color of allAvailable) {
      if (pool.length >= desiredPoolSize) break;
      if (!pool.includes(color)) pool.push(color);
    }
    return pool;
  }, [difficulty, stats.score]);

  // Save game state
  const saveGameData = useCallback((scoreToSave?: number) => {
    const payload = {
      localBest: Math.max(localBest, scoreToSave || stats.score),
      leaderboard,
      bestClearTime,
      isMuted,
      lastPlayed: Date.now()
    };
    PlatformManager.saveData(payload);
  }, [localBest, stats.score, leaderboard, bestClearTime, isMuted]);

  // Save score to leaderboard
  const saveScoreToLeaderboard = useCallback((scoreToSave: number) => {
    if (scoreToSave <= 0) return;
    setLeaderboard(prev => {
      const updated = [...prev, scoreToSave].sort((a, b) => b - a).slice(0, 5);
      try {
        localStorage.setItem('bubble_shooter_leaderboard', JSON.stringify(updated));
      } catch {
        // Ignore storage errors
      }
      return updated;
    });
    saveGameData(scoreToSave);
  }, [saveGameData]);

  // Record clear time
  const recordClearTime = useCallback((remainingSec: number) => {
    const timeTaken = Math.max(1, 90 - remainingSec);
    setBestClearTime(prev => {
      if (prev === null || timeTaken < prev) {
        try {
          localStorage.setItem('bubble_shooter_best_clear_time', timeTaken.toString());
        } catch {
          // Ignore
        }
        return timeTaken;
      }
      return prev;
    });
  }, []);

  // PlatformManager initialization and event subscriptions
  useEffect(() => {
    PlatformManager.init().then(async () => {
      try {
        const saved = await PlatformManager.loadData();
        if (saved && typeof saved === 'object') {
          if (saved.localBest) setLocalBest(saved.localBest);
          if (Array.isArray(saved.leaderboard)) setLeaderboard(saved.leaderboard);
          if (saved.bestClearTime) setBestClearTime(saved.bestClearTime);
          if (typeof saved.isMuted === 'boolean') {
            setIsMuted(saved.isMuted);
            gameAudio.setMute(saved.isMuted);
          }
        }
      } catch (e) {
        console.warn('[PlatformManager] loadData warning:', e);
      }
    });

    PlatformManager.onPause(() => {
      setGameState(curr => (curr === 'playing' ? 'paused' : curr));
      saveGameData();
    });

    PlatformManager.onResume(() => {
      console.log('[PlatformManager] onResume');
    });

    PlatformManager.onAudioEnabledChange((enabled) => {
      setIsMuted(!enabled);
      gameAudio.setMute(!enabled);
    });
  }, [saveGameData]);

  // Audio mute toggle
  const handleToggleMute = () => {
    const nextMute = !isMuted;
    setIsMuted(nextMute);
    gameAudio.setMute(nextMute);
    try {
      localStorage.setItem('bubble_shooter_sound_muted', nextMute ? 'true' : 'false');
    } catch {
      // Ignore
    }
    gameAudio.playClick();
  };

  // Level initialization
  const initLevel = useCallback((levelIndex: number, selectedDiff = difficulty) => {
    const config = PRESET_LEVELS[levelIndex];
    const allowed = getAllowedColors(selectedDiff, 0);
    const r1 = allowed[Math.floor(Math.random() * allowed.length)];
    const r2 = allowed[Math.floor(Math.random() * allowed.length)];
    setCurrentBubbleColor(r1);
    setNextBubbleColor(r2);
    setComboCount(0);

    setStats({
      score: 0,
      bubblesShot: 0,
      maxCombo: 0,
      bubblesPopped: 0,
      level: levelIndex + 1,
      remainingAmmo: config.maxAmmo
    });
    setSpawnPercent(0);
    setTimeLeft(90);

    // Build PEGS
    const pegs: Peg[] = config.pegs.map((p, index) => ({
      id: `peg-${index}-${Date.now()}`,
      x: p.x,
      y: p.y,
      radius: p.type === 'bouncy' ? 14 : p.type === 'bomb' ? 16 : 10,
      type: p.type,
      hitCount: 0,
      maxHits: p.type === 'bomb' ? 1 : 10,
      wiggleAngle: 0,
      wiggleTime: 0,
      scoreValue: p.type === 'score-multiplier' ? 250 : p.type === 'bouncy' ? 150 : 100
    }));

    // Build Hex Grid
    const grid: (BubbleNode | null)[][] = Array.from({ length: HEX_GRID_ROWS }, () => 
      Array.from({ length: HEX_GRID_COLS }, () => null)
    );

    const getCoords = (row: number, col: number): Vector2D => {
      const isOdd = row % 2 !== 0;
      const horizontalSpacing = BUBBLE_DIAMETER;
      const verticalSpacing = BUBBLE_RADIUS * Math.sqrt(3);
      const startX = isOdd ? BUBBLE_RADIUS + 10 : 10 + BUBBLE_RADIUS;
      return {
        x: startX + col * (horizontalSpacing + 1.2),
        y: 45 + row * (verticalSpacing + 0.5)
      };
    };

    config.initialBubbles.forEach((b) => {
      const row = b.gridY;
      const col = b.gridX;
      if (row < HEX_GRID_ROWS && col < HEX_GRID_COLS) {
        let activeColor = b.colorName;
        if (!allowed.includes(activeColor)) {
          activeColor = allowed[(row + col) % allowed.length];
        }
        const coords = getCoords(row, col);
        grid[row][col] = {
          id: `bubble-${row}-${col}-${Date.now()}`,
          gridX: col,
          gridY: row,
          x: coords.x,
          y: coords.y,
          radius: BUBBLE_RADIUS,
          colorName: activeColor,
          isAnchor: row === 0,
          wiggleX: 0,
          wiggleY: 0,
          wiggleDx: 0,
          wiggleDy: 0,
          wiggleDecay: 0.90
        };
      }
    });

    // Score Buckets
    const bucketWidth = CANVAS_WIDTH / 5;
    const bucketColors = ['#FFA1B8', '#7AEFFF', '#C1B8FF', '#FFF194', '#FFC799'];
    const bucketScores = [100, 500, 1000, 500, 100];
    const bucketLabels = ['100', '500', '1000', '500', '100'];

    const buckets: ScoreBucket[] = Array.from({ length: 5 }, (_, i) => ({
      id: `bucket-${i}`,
      xStart: i * bucketWidth,
      xEnd: (i + 1) * bucketWidth,
      y: CANVAS_HEIGHT - 35,
      scoreValue: bucketScores[i],
      label: bucketLabels[i],
      color: bucketColors[i],
      pulseTime: 0
    }));

    stateRef.current = {
      pegs,
      bubbleGrid: grid,
      activeBubble: null,
      fallingBubbles: [],
      particles: [],
      splashEffects: [],
      scoreBuckets: buckets,
      lastBucketTriggered: null,
      floatingScores: [],
      mousePos: { x: CANVAS_WIDTH / 2, y: CANVAS_HEIGHT / 2 },
      comboCount: 0,
      gameTick: 0,
      bounceCount: 0,
      spawnTimer: 0,
      mouseRipples: []
    };
  }, [difficulty, getAllowedColors]);

  // Start game handler: triggers YouTube gameReady and starts action
  const handleStartGame = () => {
    gameAudio.playClick();
    PlatformManager.gameReady();
    initLevel(currentLevelIdx, difficulty);
    setGameState('playing');
  };

  // Swap queued bubbles
  const handleSwapBubbles = () => {
    if (gameState !== 'playing' || stateRef.current.activeBubble) return;
    gameAudio.playClick();
    const temp = currentBubbleColor;
    setCurrentBubbleColor(nextBubbleColor);
    setNextBubbleColor(temp);
  };

  // Rewarded Ad handler (+5 extra balls)
  const handleWatchAdForBalls = async () => {
    if (adLoading) return;
    setAdLoading(true);
    gameAudio.playClick();
    try {
      const rewarded = await PlatformManager.showRewardedAd('extra_balls_5');
      if (rewarded) {
        setStats((prev) => ({
          ...prev,
          remainingAmmo: prev.remainingAmmo + 5
        }));
        if (gameState === 'game_over') {
          setGameState('playing');
        }
        gameAudio.playChime(5);
      }
    } finally {
      setAdLoading(false);
    }
  };

  // Advance level on victory
  const handleNextLevel = async () => {
    gameAudio.playClick();
    await PlatformManager.showInterstitialAd();
    if (currentLevelIdx < PRESET_LEVELS.length - 1) {
      setCurrentLevelIdx(prev => prev + 1);
      initLevel(currentLevelIdx + 1);
    } else {
      setCurrentLevelIdx(0);
      initLevel(0);
    }
    setGameState('playing');
  };

  // Retry level
  const handleRetryLevel = () => {
    gameAudio.playClick();
    initLevel(currentLevelIdx);
    setGameState('playing');
  };

  // Coordinate resolution helper
  const getGridPixelCoords = (row: number, col: number): Vector2D => {
    const isOdd = row % 2 !== 0;
    const horizontalSpacing = BUBBLE_DIAMETER;
    const verticalSpacing = BUBBLE_RADIUS * Math.sqrt(3);
    const startX = isOdd ? BUBBLE_RADIUS + 10 : 10 + BUBBLE_RADIUS;
    return {
      x: startX + col * (horizontalSpacing + 1.2),
      y: 45 + row * (verticalSpacing + 0.5)
    };
  };

  // Pop a bubble
  const popBubble = (row: number, col: number, isSplashSource: boolean = false, comboMultiplier: number = 1) => {
    const grid = stateRef.current.bubbleGrid;
    const bubble = grid[row][col];
    if (!bubble) return;
    grid[row][col] = null;

    const points = Math.round((isSplashSource ? 150 : 100) * comboMultiplier);
    setStats((prev) => ({
      ...prev,
      bubblesPopped: prev.bubblesPopped + 1,
      score: prev.score + points
    }));

    gameAudio.playPop(1.0 + (col % 6) * 0.08);
    const colValue = BUBBLE_COLORS[bubble.colorName]?.value || '#FF2A85';

    spawnExplosionParticles(bubble.x, bubble.y, colValue, 16);
    spawnExplosionParticles(bubble.x, bubble.y, '#FFFFFF', 5);

    stateRef.current.splashEffects.push({
      id: `splash-${Date.now()}-${Math.random()}`,
      x: bubble.x,
      y: bubble.y,
      radius: 4,
      maxRadius: 36,
      color: colValue,
      progress: 0
    });

    addFloatingScore(bubble.x, bubble.y, `+${points}`, colValue);
  };

  // Hex neighbors
  const getNeighbors = (row: number, col: number): { r: number; c: number }[] => {
    const neighbors: { r: number; c: number }[] = [];
    const isOdd = row % 2 !== 0;
    const offsets = isOdd 
      ? [{ r: -1, c: 0 }, { r: -1, c: 1 }, { r: 0, c: -1 }, { r: 0, c: 1 }, { r: 1, c: 0 }, { r: 1, c: 1 }]
      : [{ r: -1, c: -1 }, { r: -1, c: 0 }, { r: 0, c: -1 }, { r: 0, c: 1 }, { r: 1, c: -1 }, { r: 1, c: 0 }];

    offsets.forEach((o) => {
      const nr = row + o.r;
      const nc = col + o.c;
      if (nr >= 0 && nr < HEX_GRID_ROWS && nc >= 0 && nc < HEX_GRID_COLS) {
        neighbors.push({ r: nr, c: nc });
      }
    });
    return neighbors;
  };

  // BFS match cluster
  const findMatchCluster = (startRow: number, startCol: number, matchColorName: string): { r: number; c: number }[] => {
    const grid = stateRef.current.bubbleGrid;
    const visited: boolean[][] = Array.from({ length: HEX_GRID_ROWS }, () => Array.from({ length: HEX_GRID_COLS }, () => false));
    const cluster: { r: number; c: number }[] = [];
    const queue: { r: number; c: number }[] = [];

    queue.push({ r: startRow, c: startCol });
    visited[startRow][startCol] = true;

    while (queue.length > 0) {
      const curr = queue.shift()!;
      cluster.push(curr);
      const neighbors = getNeighbors(curr.r, curr.c);
      neighbors.forEach((n) => {
        const neighborBubble = grid[n.r][n.c];
        if (neighborBubble && !visited[n.r][n.c] && neighborBubble.colorName === matchColorName) {
          visited[n.r][n.c] = true;
          queue.push({ r: n.r, c: n.c });
        }
      });
    }
    return cluster;
  };

  // Resolve unsupported floaters into falling bubbles
  const resolveFloatingBubbles = (comboMultiplier: number = 1) => {
    const grid = stateRef.current.bubbleGrid;
    const visited: boolean[][] = Array.from({ length: HEX_GRID_ROWS }, () => Array.from({ length: HEX_GRID_COLS }, () => false));
    const queue: { r: number; c: number }[] = [];

    for (let c = 0; c < HEX_GRID_COLS; c++) {
      if (grid[0][c]) {
        queue.push({ r: 0, c });
        visited[0][c] = true;
      }
    }

    while (queue.length > 0) {
      const curr = queue.shift()!;
      getNeighbors(curr.r, curr.c).forEach((n) => {
        if (grid[n.r][n.c] && !visited[n.r][n.c]) {
          visited[n.r][n.c] = true;
          queue.push({ r: n.r, c: n.c });
        }
      });
    }

    let dropCount = 0;
    for (let r = 0; r < HEX_GRID_ROWS; r++) {
      for (let c = 0; c < HEX_GRID_COLS; c++) {
        const bubble = grid[r][c];
        if (bubble && !visited[r][c]) {
          stateRef.current.fallingBubbles.push({
            id: bubble.id,
            x: bubble.x,
            y: bubble.y,
            vx: (Math.random() - 0.5) * 5,
            vy: 1.0 + Math.random() * 4,
            radius: BUBBLE_RADIUS,
            colorName: bubble.colorName,
            rotation: Math.random() * Math.PI * 2,
            rotSpeed: (Math.random() - 0.5) * 0.15
          });
          grid[r][c] = null;
          dropCount++;
        }
      }
    }

    if (dropCount > 0) {
      const comboScale = Math.min(Math.floor(dropCount / 2), 8);
      gameAudio.playChime(comboScale);
      const scoreGain = Math.round(dropCount * 250 * comboMultiplier);
      setStats((prev) => ({
        ...prev,
        score: prev.score + scoreGain,
        maxCombo: Math.max(prev.maxCombo, dropCount)
      }));
      addFloatingScore(CANVAS_WIDTH / 2, 220, `+${scoreGain} CASCADE!`, '#3FFFA2');
    }
  };

  // Splash zone blast
  const triggerSplashZone = (centerX: number, centerY: number, radiusMax: number, comboMultiplier: number = 1) => {
    gameAudio.playBlast();
    stateRef.current.splashEffects.push({
      id: `splash-${Date.now()}`,
      x: centerX,
      y: centerY,
      radius: 0,
      maxRadius: radiusMax,
      progress: 0,
      color: 'rgba(255, 255, 255, 0.45)'
    });

    for (let i = 0; i < 18; i++) {
      const angle = (i / 18) * Math.PI * 2;
      const speed = 2.5 + Math.random() * 3.0;
      stateRef.current.particles.push({
        id: `p-shock-${Date.now()}-${i}`,
        x: centerX,
        y: centerY,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        color: '#3DE4FF',
        radius: 2.5 + Math.random() * 2,
        alpha: 1.0,
        life: 1.0
      });
    }

    const grid = stateRef.current.bubbleGrid;
    let popCount = 0;
    for (let r = 0; r < HEX_GRID_ROWS; r++) {
      for (let c = 0; c < HEX_GRID_COLS; c++) {
        const b = grid[r][c];
        if (b && Math.hypot(b.x - centerX, b.y - centerY) <= radiusMax) {
          popBubble(r, c, true, comboMultiplier);
          popCount++;
        }
      }
    }

    stateRef.current.pegs.forEach((peg) => {
      if (Math.hypot(peg.x - centerX, peg.y - centerY) <= radiusMax + peg.radius) {
        peg.wiggleTime = 12;
        peg.hitCount++;
        spawnExplosionParticles(peg.x, peg.y, '#FFE75C', 8);
        if (peg.type === 'bomb') {
          peg.type = 'normal';
          triggerSplashZone(peg.x, peg.y, 160, comboMultiplier);
        } else {
          const delta = Math.round(peg.scoreValue * comboMultiplier);
          setStats((prev) => ({ ...prev, score: prev.score + delta }));
          addFloatingScore(peg.x, peg.y - 20, `+${delta}`, '#FFE75C');
        }
      }
    });

    if (popCount > 0) {
      const splashScoreDelta = Math.round(popCount * 150 * comboMultiplier);
      addFloatingScore(centerX, centerY, `SPLASH BLAST +${splashScoreDelta}!`, '#3DE4FF');
    }
  };

  // Shift grid downward
  const shiftGridDown = () => {
    const state = stateRef.current;
    const grid = state.bubbleGrid;
    let triggerGameOver = false;

    for (let c = 0; c < HEX_GRID_COLS; c++) {
      if (grid[HEX_GRID_ROWS - 1][c] !== null) triggerGameOver = true;
    }

    if (triggerGameOver) {
      setGameState('game_over');
      gameAudio.playBlast();
      return;
    }

    for (let r = HEX_GRID_ROWS - 1; r > 0; r--) {
      for (let c = 0; c < HEX_GRID_COLS; c++) {
        const node = grid[r - 1][c];
        if (node) {
          node.gridY = r;
          const coords = getGridPixelCoords(r, c);
          node.y = coords.y;
          node.x = coords.x;
          node.isAnchor = false;
        }
        grid[r][c] = node;
      }
    }

    const colors = getAllowedColors(difficulty, stats.score);
    for (let c = 0; c < HEX_GRID_COLS; c++) {
      const colorName = colors[Math.floor(Math.random() * colors.length)];
      const coords = getGridPixelCoords(0, c);
      grid[0][c] = {
        id: `bubble-spawned-${0}-${c}-${Date.now()}`,
        gridX: c,
        gridY: 0,
        x: coords.x,
        y: coords.y,
        radius: BUBBLE_RADIUS,
        colorName,
        isAnchor: true,
        wiggleX: 0,
        wiggleY: 0,
        wiggleDx: 0,
        wiggleDy: 0,
        wiggleDecay: 0.90
      };
    }

    state.pegs.forEach(peg => { peg.wiggleTime = 15; });
    gameAudio.playClick();
    addFloatingScore(CANVAS_WIDTH / 2, 80, "DESCENT WARNING!", '#FF7597');
  };

  // Particles generator
  const spawnExplosionParticles = (x: number, y: number, color: string, count: number = 12) => {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 1.0 + Math.random() * 4.5;
      stateRef.current.particles.push({
        id: `p-${Date.now()}-${Math.random()}`,
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - (0.5 + Math.random() * 1.5),
        color,
        radius: 2 + Math.random() * 4,
        alpha: 1.0,
        life: 1.0
      });
    }
  };

  // Floating score indicator
  const addFloatingScore = (x: number, y: number, text: string, color: string = '#FFE75C') => {
    stateRef.current.floatingScores.push({ id: `fscore-${Date.now()}-${Math.random()}`, x, y, text, age: 0, color });
  };

  // Fire shooter bubble
  const handleFireBubble = () => {
    if (gameState !== 'playing') return;
    if (stateRef.current.activeBubble) return;
    if (stats.remainingAmmo <= 0) return;

    gameAudio.playBounce(1.0);
    const progressionLevel = Math.floor(stats.score / 500) + 1;
    const speed = 12.0 * DIFFICULTY_SETTINGS[difficulty].speedMultiplier * (1 + (progressionLevel - 1) * 0.12);

    const newActiveBubble: ActiveBubble = {
      x: CANVAS_WIDTH / 2,
      y: CANVAS_HEIGHT - 70,
      vx: Math.cos(shooterAngle) * speed,
      vy: Math.sin(shooterAngle) * speed,
      radius: BUBBLE_RADIUS,
      colorName: currentBubbleColor,
      bounceCount: 0,
      maxBouncesAllowed: 20,
      isSticky: false,
      trail: []
    };

    stateRef.current.activeBubble = newActiveBubble;
    stateRef.current.comboCount = 0;

    const allowed = getAllowedColors(difficulty, stats.score);
    const nextRandColor = allowed[Math.floor(Math.random() * allowed.length)];
    setCurrentBubbleColor(nextBubbleColor);
    setNextBubbleColor(nextRandColor);

    setStats((prev) => ({
      ...prev,
      remainingAmmo: prev.remainingAmmo - 1,
      bubblesShot: prev.bubblesShot + 1
    }));
  };

  // Countdown timer in playing state
  useEffect(() => {
    if (gameState !== 'playing') return;
    const scoreFactor = Math.min(5, Math.floor(stats.score / 2000));
    const intervalMs = Math.max(500, 1000 - scoreFactor * 100);

    const interval = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          setGameState('game_over');
          return 0;
        }
        return prev - 1;
      });
    }, intervalMs);

    return () => clearInterval(interval);
  }, [gameState, stats.score]);

  // Terminal state triggers: High score & platform sync
  useEffect(() => {
    if (gameState === 'game_over' || gameState === 'victory') {
      saveScoreToLeaderboard(stats.score);
      PlatformManager.sendScore(stats.score);
    }
  }, [gameState, stats.score, saveScoreToLeaderboard]);

  // Update local best
  useEffect(() => {
    if (stats.score > localBest) {
      setLocalBest(stats.score);
      try {
        localStorage.setItem('bubble_shooter_local_best', stats.score.toString());
      } catch {
        // Ignore
      }
    }
  }, [stats.score, localBest]);

  // Keyboard navigation
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        e.preventDefault();
        if (gameState === 'playing') {
          setGameState('paused');
          gameAudio.playClick();
        } else if (gameState === 'paused') {
          setGameState('playing');
          gameAudio.playClick();
        }
      }
      if (e.key === 'q' || e.key === 'Q') {
        if (gameState === 'playing') handleSwapBubbles();
      }
      if (e.key === 'a' || e.key === 'A') {
        if (gameState === 'playing') setShooterAngle((p) => Math.max(-2.95, p - 0.05));
      }
      if (e.key === 'd' || e.key === 'D') {
        if (gameState === 'playing') setShooterAngle((p) => Math.min(-0.19, p + 0.05));
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [gameState, currentBubbleColor, nextBubbleColor]);

  // Main game animation & physics loop
  useEffect(() => {
    let animId: number;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const updatePhysics = () => {
      const state = stateRef.current;
      state.gameTick++;
      const scoreDiffFactor = 1.0 + Math.min(1.0, stats.score / 5000);

      if (gameState === 'paused') return;

      // Mouse ripples
      if (state.mouseRipples) {
        for (let i = state.mouseRipples.length - 1; i >= 0; i--) {
          const r = state.mouseRipples[i];
          r.radius += r.speed;
          r.alpha -= 0.02;
          if (r.alpha <= 0) state.mouseRipples.splice(i, 1);
        }
      }

      // Auto descend timer
      const diffSetting = DIFFICULTY_SETTINGS[difficulty];
      if (diffSetting.spawnTimerMax > 0 && gameState === 'playing' && !state.activeBubble) {
        state.spawnTimer += scoreDiffFactor;
        if (state.spawnTimer >= diffSetting.spawnTimerMax) {
          state.spawnTimer = 0;
          shiftGridDown();
        }
      }

      if (state.gameTick % 10 === 0) {
        if (diffSetting.spawnTimerMax > 0) {
          setSpawnPercent(Math.min(100, (state.spawnTimer / diffSetting.spawnTimerMax) * 100));
        } else {
          setSpawnPercent(0);
        }
      }

      // Active Bubble physics
      if (state.activeBubble) {
        const ab = state.activeBubble;
        ab.vx *= 0.998;
        ab.vy *= 0.998;
        ab.vy += activeLevelConfig.gravityY * DIFFICULTY_SETTINGS[difficulty].speedMultiplier * scoreDiffFactor;
        ab.x += ab.vx;
        ab.y += ab.vy;

        ab.trail.push({ x: ab.x, y: ab.y });
        if (ab.trail.length > 12) ab.trail.shift();

        // Wall collisions
        if (ab.x - ab.radius < 0) {
          ab.x = ab.radius;
          ab.vx = -ab.vx * activeLevelConfig.bounceElasticity;
          gameAudio.playBounce(Math.abs(ab.vx) / 8);
          ab.bounceCount++;
        } else if (ab.x + ab.radius > CANVAS_WIDTH) {
          ab.x = CANVAS_WIDTH - ab.radius;
          ab.vx = -ab.vx * activeLevelConfig.bounceElasticity;
          gameAudio.playBounce(Math.abs(ab.vx) / 8);
          ab.bounceCount++;
        }
        if (ab.y - ab.radius < 0) {
          ab.y = ab.radius;
          ab.vy = -ab.vy * activeLevelConfig.bounceElasticity;
          gameAudio.playBounce(Math.abs(ab.vy) / 8);
          ab.bounceCount++;
        }

        // Peg collisions
        state.pegs.forEach((peg) => {
          const dx = ab.x - peg.x;
          const dy = ab.y - peg.y;
          const dist = Math.hypot(dx, dy);
          const minDist = ab.radius + peg.radius;

          if (dist < minDist) {
            const nx = dx / dist;
            const ny = dy / dist;
            ab.x = peg.x + nx * minDist;
            ab.y = peg.y + ny * minDist;

            const rVelocityNormal = ab.vx * nx + ab.vy * ny;
            if (rVelocityNormal < 0) {
              const bounciness = 0.85;
              const friction = 0.90;
              const tx = -ny;
              const ty = nx;
              const rVelocityTangent = ab.vx * tx + ab.vy * ty;
              const swirlStrength = 0.45;
              const swirlDirection = rVelocityTangent > 0 ? 1 : -1;
              const swirledTangentVelocity = rVelocityTangent * friction + swirlDirection * swirlStrength;

              ab.vx = nx * (-rVelocityNormal * bounciness) + tx * swirledTangentVelocity;
              ab.vy = ny * (-rVelocityNormal * bounciness) + ty * swirledTangentVelocity;

              const strength = Math.hypot(ab.vx, ab.vy) / 12;
              gameAudio.playBounce(Math.max(0.1, Math.min(strength, 1.2)));

              peg.hitCount++;
              peg.wiggleAngle = (Math.random() - 0.5) * 0.4;
              peg.wiggleTime = 15;

              if (peg.type === 'bomb') {
                peg.type = 'normal';
                triggerSplashZone(peg.x, peg.y, 160);
              }

              setStats((p) => ({ ...p, score: p.score + peg.scoreValue }));
              addFloatingScore(peg.x, peg.y - 12, `+${peg.scoreValue}`, peg.type === 'bouncy' ? '#3DE4FF' : '#FFA65C');
              spawnExplosionParticles(peg.x, peg.y, peg.type === 'bouncy' ? '#3DE4FF' : '#FFE75C', 6);
              ab.bounceCount++;
            }
          }
        });

        // Bubble grid collision
        let hasCollidedWithOtherBubble = false;
        let collisionTarget: BubbleNode | null = null;

        for (let r = 0; r < HEX_GRID_ROWS; r++) {
          for (let c = 0; c < HEX_GRID_COLS; c++) {
            const b = state.bubbleGrid[r][c];
            if (b && Math.hypot(ab.x - b.x, ab.y - b.y) < ab.radius + b.radius - 2) {
              hasCollidedWithOtherBubble = true;
              collisionTarget = b;
              break;
            }
          }
          if (hasCollidedWithOtherBubble) break;
        }

        const speed = Math.hypot(ab.vx, ab.vy);
        if (hasCollidedWithOtherBubble && collisionTarget) {
          if (speed > 4.5 && ab.bounceCount < 4) {
            const dx = ab.x - collisionTarget.x;
            const dy = ab.y - collisionTarget.y;
            const dist = Math.hypot(dx, dy);
            const nx = dx / dist;
            const ny = dy / dist;
            ab.x = collisionTarget.x + nx * (ab.radius + collisionTarget.radius);

            const rVelNormal = ab.vx * nx + ab.vy * ny;
            if (rVelNormal < 0) {
              const impulse = -(1 + activeLevelConfig.bounceElasticity) * rVelNormal;
              ab.vx += impulse * nx;
              ab.vy += impulse * ny;
              gameAudio.playBounce(0.35);

              collisionTarget.wiggleDx = nx * 3.5;
              collisionTarget.wiggleDy = ny * 3.5;
              collisionTarget.wiggleDecay = 0.88;
              ab.bounceCount++;
            }
          } else {
            ab.isSticky = true;
          }
        }

        if (ab.isSticky || ab.y < BUBBLE_RADIUS * 2 + 50 || ab.bounceCount > ab.maxBouncesAllowed || speed < 0.8) {
          let closestCell: { r: number; c: number; dist: number } | null = null;
          for (let r = 0; r < HEX_GRID_ROWS; r++) {
            for (let c = 0; c < HEX_GRID_COLS; c++) {
              if (state.bubbleGrid[r][c] === null) {
                const cellPixel = getGridPixelCoords(r, c);
                const dist = Math.hypot(ab.x - cellPixel.x, ab.y - cellPixel.y);
                if (closestCell === null || dist < closestCell.dist) {
                  closestCell = { r, c, dist };
                }
              }
            }
          }

          if (closestCell && closestCell.dist < BUBBLE_DIAMETER * 2) {
            const { r, c } = closestCell;
            const targetCoords = getGridPixelCoords(r, c);
            state.bubbleGrid[r][c] = {
              id: `bubble-${r}-${c}-${Date.now()}`,
              gridX: c,
              gridY: r,
              x: targetCoords.x,
              y: targetCoords.y,
              radius: BUBBLE_RADIUS,
              colorName: ab.colorName,
              isAnchor: r === 0,
              wiggleX: 0,
              wiggleY: 0,
              wiggleDx: 0,
              wiggleDy: 0,
              wiggleDecay: 0.90
            };

            gameAudio.playClick();
            const cluster = findMatchCluster(r, c, ab.colorName);

            if (cluster.length >= 3) {
              const popMediansX = cluster.reduce((sum, cl) => sum + state.bubbleGrid[cl.r][cl.c]!.x, 0) / cluster.length;
              const popMediansY = cluster.reduce((sum, cl) => sum + state.bubbleGrid[cl.r][cl.c]!.y, 0) / cluster.length;

              const nextCombo = comboCount + 1;
              setComboCount(nextCombo);
              const comboMultiplier = 1.0 + (nextCombo - 1) * 0.5;

              cluster.forEach((cell) => {
                popBubble(cell.r, cell.c, false, comboMultiplier);
              });

              triggerSplashZone(popMediansX, popMediansY, 145, comboMultiplier);
              resolveFloatingBubbles(comboMultiplier);

              if (nextCombo > 1) {
                addFloatingScore(popMediansX, popMediansY - 45, `COMBO x${nextCombo}!`, '#FFE75C');
              }
            } else {
              setComboCount(0);
              const landingNode = state.bubbleGrid[r][c];
              if (landingNode) {
                landingNode.wiggleDx = (Math.random() - 0.5) * 5;
                landingNode.wiggleDy = 4.0;
              }
            }
            state.activeBubble = null;
          } else {
            state.activeBubble = null;
          }
        }
      }

      // Falling Bubbles
      for (let i = state.fallingBubbles.length - 1; i >= 0; i--) {
        const fb = state.fallingBubbles[i];
        fb.vy += 0.22 * scoreDiffFactor;
        fb.vx *= 0.995;
        fb.x += fb.vx;
        fb.y += fb.vy;
        fb.rotation += fb.rotSpeed;

        if (fb.x - fb.radius < 0) {
          fb.x = fb.radius;
          fb.vx = -fb.vx * 0.75;
          gameAudio.playBounce(0.2);
        } else if (fb.x + fb.radius > CANVAS_WIDTH) {
          fb.x = CANVAS_WIDTH - fb.radius;
          fb.vx = -fb.vx * 0.75;
          gameAudio.playBounce(0.2);
        }

        state.pegs.forEach((peg) => {
          const dx = fb.x - peg.x;
          const dy = fb.y - peg.y;
          const dist = Math.hypot(dx, dy);
          const minDist = fb.radius + peg.radius;
          if (dist < minDist) {
            const nx = dx / dist;
            const ny = dy / dist;
            fb.x = peg.x + nx * minDist;
            fb.y = peg.y + ny * minDist;
            const speedNormal = fb.vx * nx + fb.vy * ny;
            if (speedNormal < 0) {
              const bounciness = 0.75;
              const friction = 0.88;
              const tx = -ny;
              const ty = nx;
              const speedTangent = fb.vx * tx + fb.vy * ty;
              fb.vx = nx * (-speedNormal * bounciness) + tx * (speedTangent * friction);
              fb.vy = ny * (-speedNormal * bounciness) + ty * (speedTangent * friction);
              peg.wiggleTime = 10;
              peg.hitCount++;
              gameAudio.playBounce(0.25);
              setStats((p) => ({ ...p, score: p.score + 50 }));
              addFloatingScore(fb.x, fb.y, "+50!", '#3DE4FF');
            }
          }
        });

        // Bottom Buckets
        if (fb.y - fb.radius > CANVAS_HEIGHT - 65) {
          let bucketHit: ScoreBucket | null = null;
          state.scoreBuckets.forEach((bucket) => {
            if (fb.x >= bucket.xStart && fb.x <= bucket.xEnd) bucketHit = bucket;
          });
          if (bucketHit) {
            const bh: ScoreBucket = bucketHit;
            bh.pulseTime = 15;
            setStats((p) => ({ ...p, score: p.score + bh.scoreValue }));
            addFloatingScore(fb.x, CANVAS_HEIGHT - 80, `+${bh.scoreValue}!`, bh.color);
            spawnExplosionParticles(fb.x, CANVAS_HEIGHT - 50, bh.color, 12);
            gameAudio.playChime(4); 
          }
          state.fallingBubbles.splice(i, 1);
        }
      }

      // Particles & Splash
      for (let i = state.particles.length - 1; i >= 0; i--) {
        const p = state.particles[i];
        p.vy += 0.08;
        p.x += p.vx;
        p.y += p.vy;
        p.alpha -= 0.035;
        p.radius *= 0.98;
        if (p.alpha <= 0 || p.radius <= 0.4) state.particles.splice(i, 1);
      }

      for (let i = state.splashEffects.length - 1; i >= 0; i--) {
        const s = state.splashEffects[i];
        s.progress += 0.045;
        s.radius = s.maxRadius * Math.sin(s.progress * Math.PI / 2);
        if (s.progress >= 1.0) state.splashEffects.splice(i, 1);
      }

      for (let i = state.floatingScores.length - 1; i >= 0; i--) {
        const fs = state.floatingScores[i];
        fs.y -= 1.2;
        fs.age++;
        if (fs.age > 45) state.floatingScores.splice(i, 1);
      }

      state.pegs.forEach((peg) => {
        if (peg.wiggleTime > 0) {
          peg.wiggleTime--;
          peg.wiggleAngle *= -0.85;
        } else {
          peg.wiggleAngle = 0;
        }
      });

      for (let r = 0; r < HEX_GRID_ROWS; r++) {
        for (let c = 0; c < HEX_GRID_COLS; c++) {
          const b = state.bubbleGrid[r][c];
          if (b) {
            b.wiggleX += b.wiggleDx;
            b.wiggleY += b.wiggleDy;
            b.wiggleDx *= b.wiggleDecay;
            b.wiggleDy *= b.wiggleDecay;
            b.wiggleX *= b.wiggleDecay;
            b.wiggleY *= b.wiggleDecay;
          }
        }
      }

      state.scoreBuckets.forEach((b) => {
        if (b.pulseTime > 0) b.pulseTime--;
      });

      // Victory / Defeat evaluation
      let bubbleCountLeft = 0;
      for (let r = 0; r < HEX_GRID_ROWS; r++) {
        for (let c = 0; c < HEX_GRID_COLS; c++) {
          if (state.bubbleGrid[r][c] !== null) bubbleCountLeft++;
        }
      }

      if (bubbleCountLeft === 0 && gameState === 'playing' && state.fallingBubbles.length === 0) {
        setGameState('victory');
        gameAudio.playChime(6);
        recordClearTime(timeLeft);
      } else if (stats.remainingAmmo === 0 && !state.activeBubble && state.fallingBubbles.length === 0 && gameState === 'playing') {
        setTimeout(() => {
          setGameState('game_over');
        }, 1200);
      }
    };

    // Render Canvas frame
    const renderGraphics = () => {
      const state = stateRef.current;
      ctx.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

      // Deep space background
      const bgGrad = ctx.createLinearGradient(0, 0, 0, CANVAS_HEIGHT);
      bgGrad.addColorStop(0, '#090D1A');
      bgGrad.addColorStop(0.5, '#070A14');
      bgGrad.addColorStop(1, '#04060C');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

      // Minimal subtle arcade grid lines
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.015)';
      ctx.lineWidth = 1;
      for (let x = 0; x < CANVAS_WIDTH; x += 40) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, CANVAS_HEIGHT - 50);
        ctx.stroke();
      }
      for (let y = 0; y < CANVAS_HEIGHT - 50; y += 40) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(CANVAS_WIDTH, y);
        ctx.stroke();
      }

      // Ceiling line
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, 45);
      ctx.lineTo(CANVAS_WIDTH, 45);
      ctx.stroke();

      // Mouse ripples
      if (state.mouseRipples) {
        state.mouseRipples.forEach((r) => {
          ctx.save();
          ctx.strokeStyle = `rgba(165, 180, 252, ${r.alpha})`;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(r.x, r.y, r.radius, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        });
      }

      // Grid Bubbles
      for (let r = 0; r < HEX_GRID_ROWS; r++) {
        for (let c = 0; c < HEX_GRID_COLS; c++) {
          const b = state.bubbleGrid[r][c];
          if (b) {
            drawGlobe(ctx, b.x + b.wiggleX, b.y + b.wiggleY, b.radius, b.colorName);
          }
        }
      }

      // Pegs
      state.pegs.forEach((peg) => {
        ctx.save();
        ctx.translate(peg.x, peg.y);
        ctx.rotate(peg.wiggleAngle);

        const radGrad = ctx.createRadialGradient(-3, -3, 1, 0, 0, peg.radius);
        if (peg.type === 'bouncy') {
          radGrad.addColorStop(0, '#E6FBFF');
          radGrad.addColorStop(0.3, '#3DE4FF');
          radGrad.addColorStop(1, '#008BA3');
          ctx.strokeStyle = '#7AEFFF';
        } else if (peg.type === 'score-multiplier') {
          radGrad.addColorStop(0, '#FFFFE0');
          radGrad.addColorStop(0.3, '#FFE75C');
          radGrad.addColorStop(1, '#E6C400');
          ctx.strokeStyle = '#FFFFE0';
        } else if (peg.type === 'bomb') {
          const isFlicker = Math.floor(state.gameTick / 6) % 2 === 0;
          radGrad.addColorStop(0, '#FFFFFF');
          radGrad.addColorStop(0.3, isFlicker ? '#FF7597' : '#FFA65C');
          radGrad.addColorStop(1, '#D60032');
          ctx.strokeStyle = '#FFFFFF';
        } else {
          radGrad.addColorStop(0, '#F6F6F6');
          radGrad.addColorStop(0.3, '#94A3B8');
          radGrad.addColorStop(1, '#475569');
          ctx.strokeStyle = '#CBD5E1';
        }

        ctx.fillStyle = radGrad;
        ctx.beginPath();
        ctx.arc(0, 0, peg.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.lineWidth = 1.5;
        ctx.stroke();

        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(-2, -2, 2.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });

      // Active Bubble & Trail
      if (state.activeBubble) {
        const ab = state.activeBubble;
        ab.trail.forEach((t, i) => {
          const ratio = (i + 1) / ab.trail.length;
          ctx.fillStyle = BUBBLE_COLORS[ab.colorName]?.glow || 'white';
          ctx.globalAlpha = ratio * 0.25;
          ctx.beginPath();
          ctx.arc(t.x, t.y, ab.radius * (0.6 + ratio * 0.4), 0, Math.PI * 2);
          ctx.fill();
        });
        ctx.globalAlpha = 1.0;
        drawGlobe(ctx, ab.x, ab.y, ab.radius, ab.colorName);
      }

      // Aim trajectory dotted raycast preview
      if (!state.activeBubble && gameState === 'playing' && stats.remainingAmmo > 0) {
        ctx.save();
        ctx.setLineDash([5, 8]);
        ctx.strokeStyle = BUBBLE_COLORS[currentBubbleColor]?.value || 'rgba(255,255,255,0.4)';
        ctx.shadowColor = BUBBLE_COLORS[currentBubbleColor]?.glow || 'rgba(255,255,255,0.2)';
        ctx.shadowBlur = 10;
        ctx.lineWidth = 3;

        let rayX = CANVAS_WIDTH / 2;
        let rayY = CANVAS_HEIGHT - 70;
        let rayVx = Math.cos(shooterAngle) * 9.0;
        let rayVy = Math.sin(shooterAngle) * 9.0;

        ctx.beginPath();
        ctx.moveTo(rayX, rayY);

        for (let step = 0; step < 60; step++) {
          rayVy += activeLevelConfig.gravityY;
          rayX += rayVx;
          rayY += rayVy;

          if (rayX - BUBBLE_RADIUS < 0) {
            rayX = BUBBLE_RADIUS;
            rayVx = -rayVx * activeLevelConfig.bounceElasticity;
          } else if (rayX + BUBBLE_RADIUS > CANVAS_WIDTH) {
            rayX = CANVAS_WIDTH - BUBBLE_RADIUS;
            rayVx = -rayVx * activeLevelConfig.bounceElasticity;
          }

          state.pegs.forEach((peg) => {
            const dx = rayX - peg.x;
            const dy = rayY - peg.y;
            const d = Math.hypot(dx, dy);
            if (d < BUBBLE_RADIUS + peg.radius) {
              const nx = dx / d;
              const ny = dy / d;
              rayX = peg.x + nx * (BUBBLE_RADIUS + peg.radius);
              const speedNormal = rayVx * nx + rayVy * ny;
              if (speedNormal < 0) {
                const impulse = -(1 + activeLevelConfig.bounceElasticity) * speedNormal;
                rayVx += impulse * nx;
                rayVy += impulse * ny;
              }
            }
          });

          ctx.lineTo(rayX, rayY);
          if (rayY < BUBBLE_RADIUS + 45) break;
        }

        ctx.stroke();
        ctx.restore();

        // Target circle
        ctx.fillStyle = 'rgba(255,255,255,0.12)';
        ctx.strokeStyle = BUBBLE_COLORS[currentBubbleColor]?.value || 'white';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(rayX, Math.max(BUBBLE_RADIUS + 60, rayY), BUBBLE_RADIUS, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      // Falling Bubbles
      state.fallingBubbles.forEach((fb) => {
        ctx.save();
        ctx.translate(fb.x, fb.y);
        ctx.rotate(fb.rotation);
        drawGlobe(ctx, 0, 0, fb.radius, fb.colorName);
        ctx.restore();
      });

      // Splash shockwaves
      state.splashEffects.forEach((se) => {
        ctx.save();
        ctx.strokeStyle = se.color;
        ctx.lineWidth = 5 * (1 - se.progress);
        ctx.shadowColor = '#3DE4FF';
        ctx.shadowBlur = 20 * (1 - se.progress);
        ctx.beginPath();
        ctx.arc(se.x, se.y, se.radius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      });

      // Particles
      state.particles.forEach((p) => {
        ctx.fillStyle = p.color;
        ctx.globalAlpha = p.alpha;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.globalAlpha = 1.0;

      // Bottom score pockets
      state.scoreBuckets.forEach((b) => {
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(b.xStart, CANVAS_HEIGHT - 60);
        ctx.lineTo(b.xStart, CANVAS_HEIGHT);
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(b.xEnd, CANVAS_HEIGHT - 60);
        ctx.lineTo(b.xEnd, CANVAS_HEIGHT);
        ctx.stroke();

        const isPulse = b.pulseTime > 0;
        ctx.fillStyle = isPulse ? b.color : 'rgba(30, 41, 59, 0.35)';
        ctx.globalAlpha = isPulse ? 0.35 : 0.12;
        ctx.fillRect(b.xStart + 3, CANVAS_HEIGHT - 48, (b.xEnd - b.xStart) - 6, 44);
        ctx.globalAlpha = 1.0;

        ctx.fillStyle = isPulse ? '#FFFFFF' : '#94A3B8';
        ctx.font = isPulse ? '900 14px system-ui, -apple-system, sans-serif' : 'bold 11px system-ui, -apple-system, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(b.label, (b.xStart + b.xEnd) / 2, CANVAS_HEIGHT - 16);
      });

      // Floating Scores
      state.floatingScores.forEach((fs) => {
        ctx.fillStyle = fs.color;
        ctx.font = '900 13px system-ui, -apple-system, sans-serif';
        ctx.textAlign = 'center';
        ctx.shadowColor = 'black';
        ctx.shadowBlur = 4;
        ctx.fillText(fs.text, fs.x, fs.y);
        ctx.shadowBlur = 0;
      });

      // Turret base & nozzle
      const nozzleCenterX = CANVAS_WIDTH / 2;
      const nozzleCenterY = CANVAS_HEIGHT - 70;

      ctx.strokeStyle = '#1E293B';
      ctx.lineWidth = 3.5;
      ctx.fillStyle = '#0F172A';
      ctx.beginPath();
      ctx.arc(nozzleCenterX, nozzleCenterY, 30, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      const shooterColor = BUBBLE_COLORS[currentBubbleColor] || BUBBLE_COLORS.pink;
      ctx.strokeStyle = shooterColor.value;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(nozzleCenterX, nozzleCenterY, 18, 0, Math.PI * 2);
      ctx.stroke();

      ctx.save();
      ctx.translate(nozzleCenterX, nozzleCenterY);
      ctx.rotate(shooterAngle);

      ctx.fillStyle = '#334155';
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, -8);
      ctx.lineTo(40, -4);
      ctx.lineTo(40, 4);
      ctx.lineTo(0, 8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = shooterColor.value;
      ctx.beginPath();
      ctx.arc(40, 0, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      if (!state.activeBubble && stats.remainingAmmo > 0 && gameState === 'playing') {
        drawGlobe(ctx, nozzleCenterX, nozzleCenterY, 14, currentBubbleColor);
      }

      // YouTube Playables: Report firstFrameReady on initial paint
      if (!hasFirstFrameRef.current) {
        hasFirstFrameRef.current = true;
        PlatformManager.firstFrameReady();
      }
    };

    // Draw Globe helper
    const drawGlobe = (context: CanvasRenderingContext2D, x: number, y: number, r: number, colorName: string) => {
      const col = BUBBLE_COLORS[colorName] || BUBBLE_COLORS.pink;
      context.save();
      context.shadowColor = col.glow;
      context.shadowBlur = 10;

      const sphereGrad = context.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.1, x, y, r);
      sphereGrad.addColorStop(0, col.gradientStart);
      sphereGrad.addColorStop(0.7, col.value);
      sphereGrad.addColorStop(1, col.gradientEnd);

      context.fillStyle = sphereGrad;
      context.beginPath();
      context.arc(x, y, r, 0, Math.PI * 2);
      context.fill();
      context.shadowBlur = 0;

      // Glossy highlight
      context.fillStyle = 'rgba(255, 255, 255, 0.45)';
      context.beginPath();
      context.arc(x - r * 0.32, y - r * 0.32, r * 0.28, 0, Math.PI * 2);
      context.fill();

      // Rim flare
      context.strokeStyle = 'rgba(255, 255, 255, 0.25)';
      context.lineWidth = 1;
      context.beginPath();
      context.arc(x, y, r - 0.5, 0, Math.PI * 2);
      context.stroke();
      context.restore();
    };

    const frame = () => {
      updatePhysics();
      renderGraphics();
      animId = requestAnimationFrame(frame);
    };

    animId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(animId);
  }, [stats.remainingAmmo, shooterAngle, currentBubbleColor, nextBubbleColor, currentLevelIdx, gameState, difficulty, activeLevelConfig]);

  // Pointer position tracking with accurate scaling
  const handlePointerMove = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const scaleX = CANVAS_WIDTH / rect.width;
    const scaleY = CANVAS_HEIGHT / rect.height;
    const serverX = (clientX - rect.left) * scaleX;
    const serverY = (clientY - rect.top) * scaleY;

    stateRef.current.mousePos = { x: serverX, y: serverY };
    const muzzleX = CANVAS_WIDTH / 2;
    const muzzleY = CANVAS_HEIGHT - 70;
    const angle = Math.atan2(serverY - muzzleY, serverX - muzzleX);
    const boundedAngle = Math.max(-2.95, Math.min(-0.19, angle));
    setShooterAngle(boundedAngle);
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    handlePointerMove(e.clientX, e.clientY);
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLCanvasElement>) => {
    if (e.touches.length > 0) {
      handlePointerMove(e.touches[0].clientX, e.touches[0].clientY);
    }
  };

  const handleTouchEnd = () => {
    handleFireBubble();
  };

  return (
    <div className="relative w-full max-w-[520px] h-[min(98dvh,760px)] aspect-[580/760] rounded-3xl overflow-hidden border border-white/10 shadow-[0_20px_60px_rgba(0,0,0,0.85),0_0_40px_rgba(99,102,241,0.25)] bg-slate-950 flex flex-col justify-between select-none">
      
      {/* FLOATING TOP APPLE GLASS HUD */}
      <div className="absolute top-3 inset-x-3 z-20 flex items-center justify-between pointer-events-none gap-2">
        {/* Left: Level Pill */}
        <div className="flex items-center gap-1.5 pointer-events-auto">
          <button
            onClick={() => setShowLevelSelect(true)}
            className="apple-glass-pill px-3 py-1.5 rounded-full flex items-center gap-1.5 text-xs font-semibold text-slate-200 hover:text-white hover:bg-white/15 transition-all cursor-pointer shadow-md"
            title="Switch Level"
          >
            <Layers className="w-3.5 h-3.5 text-indigo-400" />
            <span className="tracking-wide uppercase font-mono text-[11px]">
              LVL {currentLevelIdx + 1}
            </span>
          </button>
        </div>

        {/* Center: Score & Combo */}
        <div className="flex flex-col items-center pointer-events-auto">
          <div className="apple-glass-pill px-4 py-1.5 rounded-full flex items-center gap-2 shadow-lg">
            <span className="text-pink-400 text-xs font-mono font-bold leading-none">★</span>
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.span
                key={stats.score}
                initial={{ scale: 1.25, color: '#3DE4FF' }}
                animate={{ scale: 1.0, color: '#FFFFFF' }}
                transition={{ type: "spring", stiffness: 350, damping: 15 }}
                className="text-base sm:text-lg font-mono font-black text-white leading-none tracking-wide"
              >
                {stats.score.toLocaleString()}
              </motion.span>
            </AnimatePresence>
            {comboCount > 1 && (
              <motion.span
                initial={{ scale: 0.8 }}
                animate={{ scale: 1.0 }}
                className="text-[10px] font-mono font-bold bg-amber-400/20 text-amber-300 border border-amber-400/30 px-1.5 py-0.5 rounded-full leading-none"
              >
                {comboCount}x
              </motion.span>
            )}
          </div>
        </div>

        {/* Right: Ammo, Sound, Pause */}
        <div className="flex items-center gap-1.5 pointer-events-auto">
          {/* Ammo Badge */}
          <div className="apple-glass-pill px-2.5 py-1.5 rounded-full flex items-center gap-1 text-[11px] font-mono font-bold text-slate-200 shadow-md">
            <span className={stats.remainingAmmo <= 3 ? "text-rose-400 animate-pulse" : "text-sky-300"}>
              {stats.remainingAmmo}
            </span>
            <span className="text-slate-400 text-[10px]">🔮</span>
          </div>

          {/* Sound Toggle */}
          <button
            onClick={handleToggleMute}
            className="apple-glass-pill p-1.5 rounded-full text-slate-300 hover:text-white transition-all cursor-pointer shadow-md"
            title={isMuted ? "Unmute Sound" : "Mute Sound"}
          >
            {isMuted ? <VolumeX className="w-3.5 h-3.5 text-rose-400" /> : <Volume2 className="w-3.5 h-3.5 text-slate-200" />}
          </button>

          {/* Pause Button */}
          {gameState === 'playing' && (
            <button
              onClick={() => {
                gameAudio.playClick();
                setGameState('paused');
              }}
              className="apple-glass-pill p-1.5 rounded-full text-slate-300 hover:text-white transition-all cursor-pointer shadow-md"
              title="Pause Game [Space]"
            >
              <Pause className="w-3.5 h-3.5 text-slate-200" />
            </button>
          )}
        </div>
      </div>

      {/* GAME CANVAS */}
      <canvas
        ref={canvasRef}
        width={CANVAS_WIDTH}
        height={CANVAS_HEIGHT}
        onMouseMove={handleMouseMove}
        onClick={handleFireBubble}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        className="w-full h-full block touch-none cursor-crosshair"
      />

      {/* FLOATING BOTTOM APPLE GLASS CONTROLS */}
      <div className="absolute bottom-3 inset-x-3 z-20 flex items-center justify-between pointer-events-none gap-2">
        {/* Left: Loaded & Next Ball dock */}
        <div className="apple-glass px-3 py-1.5 rounded-2xl flex items-center gap-2.5 pointer-events-auto shadow-xl">
          <div className="flex items-center gap-1.5">
            <div 
              className="w-6 h-6 rounded-full shadow-md"
              style={{
                background: `radial-gradient(circle at 30% 30%, ${BUBBLE_COLORS[currentBubbleColor]?.gradientStart}, ${BUBBLE_COLORS[currentBubbleColor]?.value} 70%, ${BUBBLE_COLORS[currentBubbleColor]?.gradientEnd})`,
                boxShadow: `0 0 10px ${BUBBLE_COLORS[currentBubbleColor]?.glow}`
              }}
            />
            <span className="text-[10px] text-slate-400 font-mono">→</span>
            <div 
              className="w-4 h-4 rounded-full opacity-80"
              style={{
                background: `radial-gradient(circle at 30% 30%, ${BUBBLE_COLORS[nextBubbleColor]?.gradientStart}, ${BUBBLE_COLORS[nextBubbleColor]?.value} 70%, ${BUBBLE_COLORS[nextBubbleColor]?.gradientEnd})`
              }}
            />
          </div>

          <button
            onClick={handleSwapBubbles}
            className="px-2 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-indigo-300 text-[10px] font-mono font-bold tracking-tight uppercase transition-all cursor-pointer"
            title="Swap Bubble [Q]"
          >
            SWAP [Q]
          </button>
        </div>

        {/* Right: +5 Balls Rewarded Ad & Time Countdown */}
        <div className="flex items-center gap-2 pointer-events-auto">
          {/* Rewarded Ad Extra Ammo Button */}
          <button
            onClick={handleWatchAdForBalls}
            disabled={adLoading}
            className="apple-glass px-3 py-1.5 rounded-2xl flex items-center gap-1.5 text-xs font-mono font-bold text-amber-300 hover:text-amber-200 hover:bg-white/15 transition-all shadow-xl cursor-pointer"
            title="Watch a quick ad for +5 extra balls"
          >
            <Gift className="w-3.5 h-3.5 text-amber-400 animate-pulse" />
            <span className="text-[11px]">+5 BALLS</span>
          </button>

          {/* Time Limit Indicator */}
          {DIFFICULTY_SETTINGS[difficulty].spawnTimerMax > 0 && (
            <div className="apple-glass px-2.5 py-1.5 rounded-2xl flex items-center gap-1.5 text-[11px] font-mono font-bold text-slate-300 shadow-xl">
              <Clock className="w-3 h-3 text-slate-400" />
              <span className={timeLeft <= 15 ? "text-rose-400 animate-pulse font-bold" : "text-slate-300"}>
                {Math.floor(timeLeft / 60)}:{(timeLeft % 60).toString().padStart(2, '0')}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* MODAL OVERLAYS */}
      <AnimatePresence>
        
        {/* START / TITLE SCREEN */}
        {gameState === 'start' && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 bg-slate-950/85 backdrop-blur-xl flex flex-col items-center justify-center p-6 text-center z-30"
          >
            <motion.div 
              initial={{ scale: 0.8, y: 20 }}
              animate={{ scale: 1.0, y: 0 }}
              transition={{ type: 'spring', damping: 20 }}
              className="apple-glass p-8 rounded-3xl max-w-sm w-full space-y-6 shadow-2xl relative"
            >
              {/* Header Title */}
              <div className="space-y-1">
                <div className="flex justify-center mb-2">
                  <div className="flex gap-1.5">
                    {['pink', 'cyan', 'yellow', 'mint', 'lavender'].map((c) => (
                      <div 
                        key={c}
                        className="w-4 h-4 rounded-full shadow-lg animate-bounce"
                        style={{
                          background: BUBBLE_COLORS[c]?.value,
                          boxShadow: `0 0 10px ${BUBBLE_COLORS[c]?.glow}`
                        }}
                      />
                    ))}
                  </div>
                </div>
                <h1 className="text-3xl font-black tracking-tight text-white uppercase italic drop-shadow-md">
                  BUBBLE POP BLAST
                </h1>
                <p className="text-xs text-slate-400 font-sans">
                  The Arcade Peggle & Bubble Shooter Experience
                </p>
              </div>

              {/* High Score Banner */}
              {localBest > 0 && (
                <div className="bg-white/5 border border-white/10 rounded-2xl p-3 flex items-center justify-between font-mono text-xs">
                  <span className="text-slate-400 flex items-center gap-1.5">
                    <Trophy className="w-3.5 h-3.5 text-amber-400" /> BEST SCORE
                  </span>
                  <strong className="text-amber-300 font-bold">{localBest.toLocaleString()}</strong>
                </div>
              )}

              {/* Difficulty selector pills */}
              <div className="space-y-1.5 text-left">
                <span className="text-[10px] uppercase font-bold tracking-widest text-slate-400">Intensity Mode</span>
                <div className="grid grid-cols-2 gap-1.5">
                  {(['easy', 'medium', 'hard', 'nightmare'] as const).map((diff) => {
                    const isSel = difficulty === diff;
                    const setting = DIFFICULTY_SETTINGS[diff];
                    return (
                      <button
                        key={diff}
                        onClick={() => {
                          gameAudio.playClick();
                          setDifficulty(diff);
                        }}
                        className={`p-2 rounded-xl text-left border transition-all cursor-pointer ${
                          isSel
                            ? 'bg-indigo-600/30 border-indigo-400 text-white shadow-md'
                            : 'bg-white/5 border-white/5 text-slate-400 hover:bg-white/10 hover:text-white'
                        }`}
                      >
                        <div className="text-[11px] font-bold">{setting.name}</div>
                        <div className="text-[9px] text-slate-500 font-mono">{setting.colors.length} colors</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* BIG PLAY BUTTON */}
              <button
                onClick={handleStartGame}
                className="w-full py-4 px-6 rounded-2xl bg-gradient-to-r from-sky-400 via-indigo-500 to-pink-500 hover:opacity-95 text-white font-black text-base shadow-xl shadow-indigo-500/30 transition-all transform hover:scale-[1.02] active:scale-[0.98] cursor-pointer flex items-center justify-center gap-2 uppercase tracking-wide"
              >
                <Play className="w-5 h-5 fill-current" />
                <span>TAP TO PLAY</span>
              </button>
            </motion.div>
          </motion.div>
        )}

        {/* PAUSE SCREEN */}
        {gameState === 'paused' && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 bg-slate-950/85 backdrop-blur-xl flex flex-col items-center justify-center p-6 text-center z-30"
          >
            <motion.div 
              initial={{ scale: 0.8, y: 15 }}
              animate={{ scale: 1.0, y: 0 }}
              transition={{ type: 'spring', damping: 20 }}
              className="apple-glass p-8 rounded-3xl max-w-sm w-full space-y-6 shadow-2xl"
            >
              <div className="p-3 bg-indigo-500/10 rounded-full border border-indigo-500/20 inline-block shadow-lg">
                <Pause className="w-8 h-8 text-indigo-400 animate-pulse" />
              </div>

              <div className="space-y-1">
                <h2 className="text-2xl font-black tracking-tight text-white uppercase italic">GAME PAUSED</h2>
                <p className="text-xs text-slate-400">Match bubbles and pop cascading combos</p>
              </div>

              <div className="bg-white/5 p-4 rounded-2xl border border-white/10 text-left space-y-2 font-mono text-xs">
                <div className="flex justify-between text-slate-400">
                  <span>SCORE:</span>
                  <strong className="text-white">{stats.score.toLocaleString()}</strong>
                </div>
                <div className="flex justify-between text-slate-400">
                  <span>BALLS REMAINING:</span>
                  <strong className="text-indigo-400">{stats.remainingAmmo}</strong>
                </div>
                <div className="flex justify-between text-slate-400">
                  <span>BUBBLES POPPED:</span>
                  <strong className="text-pink-400">{stats.bubblesPopped}</strong>
                </div>
              </div>

              <div className="space-y-2">
                <button
                  onClick={() => {
                    gameAudio.playClick();
                    setGameState('playing');
                  }}
                  className="w-full py-3.5 px-5 rounded-2xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold transition-all flex items-center justify-center gap-2 text-sm shadow-lg shadow-indigo-500/30 uppercase cursor-pointer"
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>RESUME</span>
                </button>

                <button
                  onClick={handleRetryLevel}
                  className="w-full py-3 px-5 rounded-2xl bg-white/5 hover:bg-white/10 text-slate-300 font-semibold transition-all flex items-center justify-center gap-2 text-xs uppercase cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>RESTART LEVEL</span>
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}

        {/* VICTORY SCREEN */}
        {gameState === 'victory' && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 bg-slate-950/85 backdrop-blur-xl flex flex-col items-center justify-center p-6 text-center z-30"
          >
            <motion.div 
              initial={{ scale: 0.8, y: 15 }}
              animate={{ scale: 1.0, y: 0 }}
              transition={{ type: 'spring', damping: 20 }}
              className="apple-glass p-8 rounded-3xl max-w-sm w-full space-y-6 shadow-2xl"
            >
              <div className="p-3 bg-emerald-500/10 rounded-full border border-emerald-500/20 inline-block shadow-lg">
                <Award className="w-8 h-8 text-emerald-400 animate-bounce" />
              </div>

              <div className="space-y-1">
                <h2 className="text-2xl font-black tracking-tight text-white uppercase italic">LEVEL COMPLETE!</h2>
                <div className="flex justify-center gap-1 text-lg">⭐⭐⭐</div>
              </div>

              <div className="bg-white/5 p-4 rounded-2xl border border-white/10 text-left space-y-2 font-mono text-xs">
                <div className="flex justify-between text-slate-400">
                  <span>FINAL SCORE:</span>
                  <strong className="text-emerald-400 font-bold text-sm">{stats.score.toLocaleString()}</strong>
                </div>
                <div className="flex justify-between text-slate-400">
                  <span>BUBBLES POPPED:</span>
                  <strong className="text-pink-400">{stats.bubblesPopped}</strong>
                </div>
              </div>

              <div className="space-y-2">
                <button
                  onClick={handleNextLevel}
                  className="w-full py-3.5 px-5 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:opacity-95 text-white font-bold transition-all flex items-center justify-center gap-2 text-sm shadow-lg shadow-emerald-500/25 uppercase cursor-pointer"
                >
                  <span>{currentLevelIdx < PRESET_LEVELS.length - 1 ? 'NEXT LEVEL' : 'PLAY AGAIN'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>

                <button
                  onClick={handleRetryLevel}
                  className="w-full py-3 px-5 rounded-2xl bg-white/5 hover:bg-white/10 text-slate-300 font-semibold transition-all flex items-center justify-center gap-2 text-xs uppercase cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>REPLAY</span>
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}

        {/* GAME OVER SCREEN */}
        {gameState === 'game_over' && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 bg-slate-950/85 backdrop-blur-xl flex flex-col items-center justify-center p-6 text-center z-30"
          >
            <motion.div 
              initial={{ scale: 0.8, y: 15 }}
              animate={{ scale: 1.0, y: 0 }}
              transition={{ type: 'spring', damping: 20 }}
              className="apple-glass p-8 rounded-3xl max-w-sm w-full space-y-6 shadow-2xl"
            >
              <div className="p-3 bg-rose-500/10 rounded-full border border-rose-500/20 inline-block shadow-lg">
                <Flame className="w-8 h-8 text-rose-400 animate-pulse" />
              </div>

              <div className="space-y-1">
                <h2 className="text-2xl font-black tracking-tight text-white uppercase italic">
                  {timeLeft === 0 ? "TIME EXPIRED!" : "ENERGY DEPLETED!"}
                </h2>
                <p className="text-xs text-slate-400">Out of balls! Keep the momentum alive.</p>
              </div>

              <div className="bg-white/5 p-4 rounded-2xl border border-white/10 text-left space-y-2 font-mono text-xs">
                <div className="flex justify-between text-slate-400">
                  <span>FINAL SCORE:</span>
                  <strong className="text-indigo-300 font-bold">{stats.score.toLocaleString()}</strong>
                </div>
                <div className="flex justify-between text-slate-400">
                  <span>LOCAL BEST:</span>
                  <strong className="text-amber-400 font-bold">{localBest.toLocaleString()}</strong>
                </div>
              </div>

              <div className="space-y-2">
                {/* Watch Ad to Continue Button */}
                <button
                  onClick={handleWatchAdForBalls}
                  disabled={adLoading}
                  className="w-full py-3.5 px-5 rounded-2xl bg-gradient-to-r from-amber-500 to-orange-500 hover:opacity-95 text-white font-bold transition-all flex items-center justify-center gap-2 text-xs shadow-lg shadow-orange-500/25 uppercase cursor-pointer"
                >
                  <Gift className="w-4 h-4 animate-bounce" />
                  <span>WATCH AD FOR +5 BALLS & CONTINUE</span>
                </button>

                <button
                  onClick={handleRetryLevel}
                  className="w-full py-3 px-5 rounded-2xl bg-white/5 hover:bg-white/10 text-slate-300 font-semibold transition-all flex items-center justify-center gap-2 text-xs uppercase cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>RETRY FROM START</span>
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}

        {/* LEVEL SELECT MODAL */}
        {showLevelSelect && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 bg-slate-950/85 backdrop-blur-xl flex flex-col items-center justify-center p-6 text-center z-30"
          >
            <div className="apple-glass p-6 rounded-3xl max-w-sm w-full space-y-4 shadow-2xl relative text-left">
              <div className="flex items-center justify-between border-b border-white/10 pb-3">
                <h3 className="text-sm font-bold uppercase tracking-wider text-white flex items-center gap-2">
                  <Layers className="w-4 h-4 text-indigo-400" />
                  <span>SELECT ZONE</span>
                </h3>
                <button
                  onClick={() => setShowLevelSelect(false)}
                  className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-all cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-2 max-h-[260px] overflow-y-auto pr-1">
                {PRESET_LEVELS.map((lvl, index) => {
                  const isCurrent = index === currentLevelIdx;
                  return (
                    <button
                      key={index}
                      onClick={() => {
                        gameAudio.playClick();
                        setCurrentLevelIdx(index);
                        initLevel(index);
                        setShowLevelSelect(false);
                      }}
                      className={`w-full p-3 rounded-2xl border text-left transition-all cursor-pointer flex items-center justify-between ${
                        isCurrent
                          ? 'bg-indigo-600/30 border-indigo-400 text-white shadow-md'
                          : 'bg-white/5 border-white/5 text-slate-300 hover:bg-white/10 hover:text-white'
                      }`}
                    >
                      <div>
                        <div className="text-xs font-bold">{lvl.name}</div>
                        <div className="text-[10px] text-slate-400 font-sans line-clamp-1">{lvl.description}</div>
                      </div>
                      <span className="font-mono text-xs px-2 py-0.5 rounded bg-black/40 border border-white/10 text-indigo-300">
                        0{index + 1}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </motion.div>
        )}

      </AnimatePresence>

    </div>
  );
}
