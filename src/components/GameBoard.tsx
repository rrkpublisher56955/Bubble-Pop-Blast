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
  Particle,
} from '../types2d';
import { gameAudio } from '../utils/audio';
import { isFullscreenActive, toggleGameFullscreen } from '../utils/fullscreen';
import { PlatformManager } from '../platform';
import { PRESET_LEVELS, TOTAL_LEVELS, LevelConfig, SECTOR_NAMES } from '../data/levels2d';
import { 
  Volume2, 
  VolumeX, 
  RotateCcw, 
  Flame, 
  Sparkles, 
  ArrowRight, 
  Award, 
  Pause, 
  Play, 
  Clock, 
  Trophy, 
  Gift, 
  Layers, 
  Maximize2,
  Minimize2,
  X,
  Lock,
  ChevronLeft,
  ChevronRight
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

const CANVAS_WIDTH = 580;
const CANVAS_HEIGHT = 760;
const BUBBLE_RADIUS = 18;
const BUBBLE_DIAMETER = BUBBLE_RADIUS * 2; // 36px
const HEX_GRID_ROWS = 10;
const HEX_GRID_COLS = 15; // Row 0 has 15, Row 1 has 14
const GRID_MARGIN_X = (CANVAS_WIDTH - HEX_GRID_COLS * BUBBLE_DIAMETER) / 2; // 20px
const CEILING_Y = 56;
const ROW_HEIGHT = BUBBLE_RADIUS * Math.sqrt(3); // ~31.18px



interface DifficultySetting {
  id: 'easy' | 'medium' | 'hard' | 'nightmare';
  name: string;
  colors: string[];
  speedMultiplier: number;
  spawnTimerMax: number;
}

const DIFFICULTY_SETTINGS: Record<'easy' | 'medium' | 'hard' | 'nightmare', DifficultySetting> = {
  easy: {
    id: 'easy',
    name: 'Relaxed',
    colors: ['pink', 'cyan', 'lavender', 'yellow'],
    speedMultiplier: 0.90,
    spawnTimerMax: 0,
  },
  medium: {
    id: 'medium',
    name: 'Standard',
    colors: ['pink', 'cyan', 'lavender', 'yellow', 'mint'],
    speedMultiplier: 1.0,
    spawnTimerMax: 1800,
  },
  hard: {
    id: 'hard',
    name: 'Intense',
    colors: ['pink', 'cyan', 'lavender', 'yellow', 'mint', 'orange'],
    speedMultiplier: 1.20,
    spawnTimerMax: 1100,
  },
  nightmare: {
    id: 'nightmare',
    name: 'Chaos',
    colors: ['pink', 'cyan', 'lavender', 'yellow', 'mint', 'orange'],
    speedMultiplier: 1.45,
    spawnTimerMax: 650,
  },
};

// Accurate Hex Grid Coordinate Conversion
const getGridPixelCoords = (row: number, col: number): Vector2D => {
  const isOdd = row % 2 !== 0;
  const startX = isOdd 
    ? GRID_MARGIN_X + BUBBLE_DIAMETER // shifted by 1 full radius relative to even row
    : GRID_MARGIN_X + BUBBLE_RADIUS;
  return {
    x: startX + col * BUBBLE_DIAMETER,
    y: CEILING_Y + row * ROW_HEIGHT
  };
};

export interface GameBoardProps {
  onSwitchTo3D?: () => void;
}

export default function GameBoard({ onSwitchTo3D }: GameBoardProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const hasFirstFrameRef = useRef(false);

  // High-performance refs for animation loop
  const shooterAngleRef = useRef<number>(-Math.PI / 2);
  const currentBubbleColorRef = useRef<string>('pink');
  const nextBubbleColorRef = useRef<string>('cyan');
  const gameStateRef = useRef<'start' | 'playing' | 'game_over' | 'victory' | 'paused'>('start');
  const difficultyRef = useRef<'easy' | 'medium' | 'hard' | 'nightmare'>('medium');
  const currentLevelIdxRef = useRef<number>(0);
  const isPointerDownRef = useRef(false);

  // React state for HUD rendering
  const [gameState, setGameState] = useState<'start' | 'playing' | 'game_over' | 'victory' | 'paused'>('start');
  const [currentLevelIdx, setCurrentLevelIdx] = useState(0);
  const [unlockedLevel, setUnlockedLevel] = useState<number>(() => {
    try {
      const saved = localStorage.getItem('bubble_shooter_unlocked_level');
      return saved ? Math.min(TOTAL_LEVELS, Math.max(1, parseInt(saved, 10))) : 1;
    } catch {
      return 1;
    }
  });
  const unlockedLevelRef = useRef<number>(1);
  const [selectedSector, setSelectedSector] = useState<number>(0);
  const [difficulty, setDifficulty] = useState<'easy' | 'medium' | 'hard' | 'nightmare'>('medium');
  const [timeLeft, setTimeLeft] = useState<number>(90);
  const [comboCount, setComboCount] = useState(0);
  const [currentBubbleColor, setCurrentBubbleColor] = useState('pink');
  const [nextBubbleColor, setNextBubbleColor] = useState('cyan');
  const [localBest, setLocalBest] = useState<number>(0);
  const [showLevelSelect, setShowLevelSelect] = useState(false);
  const [adLoading, setAdLoading] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(isFullscreenActive);
  const [isMuted, setIsMuted] = useState<boolean>(() => {
    try {
      return localStorage.getItem('bubble_shooter_sound_muted') === 'true';
    } catch {
      return false;
    }
  });

  const [stats, setStats] = useState<GameStats>({
    score: 0,
    bubblesShot: 0,
    maxCombo: 0,
    bubblesPopped: 0,
    level: 1,
    remainingAmmo: PRESET_LEVELS[0].maxAmmo
  });

  // Keep refs in sync with state
  useEffect(() => {
    gameStateRef.current = gameState;
  }, [gameState]);

  useEffect(() => {
    difficultyRef.current = difficulty;
  }, [difficulty]);

  useEffect(() => {
    currentLevelIdxRef.current = currentLevelIdx;
  }, [currentLevelIdx]);

  useEffect(() => {
    unlockedLevelRef.current = unlockedLevel;
  }, [unlockedLevel]);

  useEffect(() => {
    currentBubbleColorRef.current = currentBubbleColor;
  }, [currentBubbleColor]);

  useEffect(() => {
    nextBubbleColorRef.current = nextBubbleColor;
  }, [nextBubbleColor]);

  // Simulation state ref
  const stateRef = useRef<{
    pegs: Peg[];
    bubbleGrid: (BubbleNode | null)[][];
    activeBubble: ActiveBubble | null;
    fallingBubbles: FallingBubble[];
    particles: Particle[];
    splashEffects: SplashEffect[];
    scoreBuckets: ScoreBucket[];
    floatingScores: { id: string; x: number; y: number; text: string; age: number; color: string }[];
    gameTick: number;
    spawnTimer: number;
  }>({
    pegs: [],
    bubbleGrid: Array.from({ length: HEX_GRID_ROWS }, (_, r) =>
      Array(r % 2 !== 0 ? HEX_GRID_COLS - 1 : HEX_GRID_COLS).fill(null)
    ),
    activeBubble: null,
    fallingBubbles: [],
    particles: [],
    splashEffects: [],
    scoreBuckets: [],
    floatingScores: [],
    gameTick: 0,
    spawnTimer: 0
  });

  // Allowed colors calculation
  const getAllowedColors = useCallback((currDiff = difficultyRef.current, score = 0) => {
    const baseColors = [...DIFFICULTY_SETTINGS[currDiff].colors];
    const scoreLevel = Math.floor(score / 500) + 1;
    const allAvailable = ['pink', 'cyan', 'lavender', 'yellow', 'mint', 'orange'];
    const desiredPoolSize = Math.min(allAvailable.length, baseColors.length + (scoreLevel - 1));
    const pool = [...baseColors];
    for (const color of allAvailable) {
      if (pool.length >= desiredPoolSize) break;
      if (!pool.includes(color)) pool.push(color);
    }
    return pool;
  }, []);

  // Save game data
  const saveGameData = useCallback((scoreToSave?: number, customUnlocked?: number) => {
    const bestScore = Math.max(localBest, scoreToSave || stats.score);
    const unlocked = customUnlocked || unlockedLevelRef.current;
    const payload = {
      localBest: bestScore,
      unlockedLevel: unlocked,
      isMuted,
      lastPlayed: Date.now()
    };
    try {
      localStorage.setItem('bubble_shooter_unlocked_level', String(unlocked));
    } catch {
      // safe fallback
    }
    PlatformManager.saveData(payload);
  }, [localBest, stats.score, isMuted]);

  // Initialize level
  const initLevel = useCallback((levelIndex: number, selectedDiff = difficultyRef.current) => {
    const config = PRESET_LEVELS[levelIndex];
    const allowed = getAllowedColors(selectedDiff, 0);
    const r1 = allowed[Math.floor(Math.random() * allowed.length)];
    const r2 = allowed[Math.floor(Math.random() * allowed.length)];

    currentBubbleColorRef.current = r1;
    nextBubbleColorRef.current = r2;
    setCurrentBubbleColor(r1);
    setNextBubbleColor(r2);
    setComboCount(0);
    setTimeLeft(90);

    setStats({
      score: 0,
      bubblesShot: 0,
      maxCombo: 0,
      bubblesPopped: 0,
      level: levelIndex + 1,
      remainingAmmo: config.maxAmmo
    });

    // Build Pegs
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

    // Build Grid
    const grid: (BubbleNode | null)[][] = Array.from({ length: HEX_GRID_ROWS }, () => 
      Array.from({ length: HEX_GRID_COLS }, () => null)
    );

    config.initialBubbles.forEach((b) => {
      const row = b.gridY;
      const col = b.gridX;
      const maxColsInRow = row % 2 !== 0 ? HEX_GRID_COLS - 1 : HEX_GRID_COLS;
      if (row < HEX_GRID_ROWS && col < maxColsInRow) {
        let activeColor = b.colorName;
        if (!allowed.includes(activeColor)) {
          activeColor = allowed[(row + col) % allowed.length];
        }
        const coords = getGridPixelCoords(row, col);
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
      floatingScores: [],
      gameTick: 0,
      spawnTimer: 0
    };
  }, [getAllowedColors]);

  // Audio mute toggle
  const handleToggleMute = useCallback(() => {
    setIsMuted(prev => {
      const next = !prev;
      gameAudio.setMute(next);
      try {
        localStorage.setItem('bubble_shooter_sound_muted', next ? 'true' : 'false');
      } catch {
        // Ignore
      }
      return next;
    });
    gameAudio.playClick();
  }, []);

  // Pre-populate initial board so first canvas frame renders cleanly behind Start overlay
  useEffect(() => {
    initLevel(currentLevelIdxRef.current, difficultyRef.current);
  }, [initLevel]);

  // PlatformManager initialization and event subscriptions
  useEffect(() => {
    PlatformManager.init().then(async () => {
      try {
        const saved = await PlatformManager.loadData();
        if (saved && typeof saved === 'object') {
          if (saved.localBest) setLocalBest(saved.localBest);
          if (typeof saved.unlockedLevel === 'number' && saved.unlockedLevel > 0) {
            const val = Math.min(TOTAL_LEVELS, saved.unlockedLevel);
            setUnlockedLevel(prev => Math.max(prev, val));
            try {
              localStorage.setItem('bubble_shooter_unlocked_level', String(val));
            } catch {
              // Ignore
            }
          }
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
      if (gameStateRef.current === 'playing') {
        setGameState('paused');
        saveGameData();
      }
    });

    PlatformManager.onResume(() => {
      console.log('[PlatformManager] onResume');
    });

    PlatformManager.onAudioEnabledChange((enabled) => {
      setIsMuted(!enabled);
      gameAudio.setMute(!enabled);
    });
    const syncFullscreen = () => setIsFullscreen(isFullscreenActive());
    document.addEventListener('fullscreenchange', syncFullscreen);
    return () => document.removeEventListener('fullscreenchange', syncFullscreen);
  }, [saveGameData]);

  // Start game handler: triggers YouTube gameReady and starts action
  const handleStartGame = () => {
    gameAudio.playClick();
    PlatformManager.gameReady();
    initLevel(currentLevelIdxRef.current, difficultyRef.current);
    setGameState('playing');
  };

  // Swap queued bubbles
  const handleSwapBubbles = () => {
    if (gameStateRef.current !== 'playing' || stateRef.current.activeBubble) return;
    gameAudio.playClick();
    const temp = currentBubbleColorRef.current;
    currentBubbleColorRef.current = nextBubbleColorRef.current;
    nextBubbleColorRef.current = temp;
    setCurrentBubbleColor(currentBubbleColorRef.current);
    setNextBubbleColor(nextBubbleColorRef.current);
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
        if (gameStateRef.current === 'game_over') {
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
    const nextIdx = currentLevelIdxRef.current < PRESET_LEVELS.length - 1 ? currentLevelIdxRef.current + 1 : 0;
    setCurrentLevelIdx(nextIdx);
    initLevel(nextIdx);
    setGameState('playing');
  };

  // Retry level
  const handleRetryLevel = () => {
    gameAudio.playClick();
    initLevel(currentLevelIdxRef.current);
    setGameState('playing');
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
      const maxCols = nr % 2 !== 0 ? HEX_GRID_COLS - 1 : HEX_GRID_COLS;
      if (nr >= 0 && nr < HEX_GRID_ROWS && nc >= 0 && nc < maxCols) {
        neighbors.push({ r: nr, c: nc });
      }
    });
    return neighbors;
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

    spawnExplosionParticles(bubble.x, bubble.y, colValue, 14);
    spawnExplosionParticles(bubble.x, bubble.y, '#FFFFFF', 4);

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
      const maxCols = r % 2 !== 0 ? HEX_GRID_COLS - 1 : HEX_GRID_COLS;
      for (let c = 0; c < maxCols; c++) {
        const bubble = grid[r][c];
        if (bubble && !visited[r][c]) {
          stateRef.current.fallingBubbles.push({
            id: bubble.id,
            x: bubble.x,
            y: bubble.y,
            vx: (Math.random() - 0.5) * 4,
            vy: 1.0 + Math.random() * 3,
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
      addFloatingScore(CANVAS_WIDTH / 2, 200, `+${scoreGain} CASCADE!`, '#3FFFA2');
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

    for (let i = 0; i < 16; i++) {
      const angle = (i / 16) * Math.PI * 2;
      const speed = 2.5 + Math.random() * 2.5;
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
      const maxCols = r % 2 !== 0 ? HEX_GRID_COLS - 1 : HEX_GRID_COLS;
      for (let c = 0; c < maxCols; c++) {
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
        spawnExplosionParticles(peg.x, peg.y, '#FFE75C', 6);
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
      addFloatingScore(centerX, centerY, `SPLASH +${splashScoreDelta}!`, '#3DE4FF');
    }
  };

  // Particles generator
  const spawnExplosionParticles = (x: number, y: number, color: string, count: number = 10) => {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 1.0 + Math.random() * 4.0;
      stateRef.current.particles.push({
        id: `p-${Date.now()}-${Math.random()}`,
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - (0.5 + Math.random() * 1.5),
        color,
        radius: 2 + Math.random() * 3,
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
  const handleFireBubble = useCallback(() => {
    if (gameStateRef.current !== 'playing') return;
    if (stateRef.current.activeBubble) return; // Shot in progress
    if (stats.remainingAmmo <= 0) return;

    gameAudio.playBounce(1.0);
    const progressionLevel = Math.floor(stats.score / 500) + 1;
    const speed = 13.0 * DIFFICULTY_SETTINGS[difficultyRef.current].speedMultiplier * (1 + (progressionLevel - 1) * 0.08);

    const angle = shooterAngleRef.current;
    const newActiveBubble: ActiveBubble = {
      x: CANVAS_WIDTH / 2,
      y: CANVAS_HEIGHT - 70,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      radius: BUBBLE_RADIUS,
      colorName: currentBubbleColorRef.current,
      bounceCount: 0,
      maxBouncesAllowed: 15,
      isSticky: false,
      trail: []
    };

    stateRef.current.activeBubble = newActiveBubble;

    // Refresh queued colors
    const allowed = getAllowedColors(difficultyRef.current, stats.score);
    const nextRandColor = allowed[Math.floor(Math.random() * allowed.length)];
    currentBubbleColorRef.current = nextBubbleColorRef.current;
    nextBubbleColorRef.current = nextRandColor;
    setCurrentBubbleColor(currentBubbleColorRef.current);
    setNextBubbleColor(nextRandColor);

    setStats((prev) => ({
      ...prev,
      remainingAmmo: prev.remainingAmmo - 1,
      bubblesShot: prev.bubblesShot + 1
    }));
  }, [getAllowedColors, stats.remainingAmmo, stats.score]);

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
      if (stats.score > 0) {
        setLocalBest(prev => Math.max(prev, stats.score));
        PlatformManager.sendScore(stats.score);
        saveGameData(stats.score);
      }
    }
  }, [gameState, stats.score, saveGameData]);

  // Keyboard navigation
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        e.preventDefault();
        if (gameStateRef.current === 'playing') {
          setGameState('paused');
          gameAudio.playClick();
        } else if (gameStateRef.current === 'paused') {
          setGameState('playing');
          gameAudio.playClick();
        }
      }
      if (e.key === 'q' || e.key === 'Q') {
        handleSwapBubbles();
      }
      if (e.key === 'a' || e.key === 'A') {
        shooterAngleRef.current = Math.max(-Math.PI + 0.15, shooterAngleRef.current - 0.05);
      }
      if (e.key === 'd' || e.key === 'D') {
        shooterAngleRef.current = Math.min(-0.15, shooterAngleRef.current + 0.05);
      }
      if (e.key === 'f' || e.key === 'F') {
        toggleGameFullscreen().then(setIsFullscreen);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Main game animation & physics loop (Runs continuously without teardown)
  useEffect(() => {
    let animId: number;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const updatePhysics = () => {
      const state = stateRef.current;
      state.gameTick++;
      const currentLevel = PRESET_LEVELS[currentLevelIdxRef.current];

      if (gameStateRef.current === 'paused') return;

      // 1. ACTIVE BUBBLE FLIGHT & SNAPPING
      if (state.activeBubble) {
        const ab = state.activeBubble;
        ab.vx *= 0.998;
        ab.vy *= 0.998;
        ab.vy += currentLevel.gravityY * 0.5; // gentle gravity
        ab.x += ab.vx;
        ab.y += ab.vy;

        ab.trail.push({ x: ab.x, y: ab.y });
        if (ab.trail.length > 10) ab.trail.shift();

        // Wall collisions
        if (ab.x - ab.radius < 0) {
          ab.x = ab.radius;
          ab.vx = -ab.vx * currentLevel.bounceElasticity;
          gameAudio.playBounce(Math.abs(ab.vx) / 8);
          ab.bounceCount++;
        } else if (ab.x + ab.radius > CANVAS_WIDTH) {
          ab.x = CANVAS_WIDTH - ab.radius;
          ab.vx = -ab.vx * currentLevel.bounceElasticity;
          gameAudio.playBounce(Math.abs(ab.vx) / 8);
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

              ab.vx = nx * (-rVelocityNormal * bounciness) + tx * (rVelocityTangent * friction);
              ab.vy = ny * (-rVelocityNormal * bounciness) + ty * (rVelocityTangent * friction);

              gameAudio.playBounce(0.35);
              peg.hitCount++;
              peg.wiggleAngle = (Math.random() - 0.5) * 0.4;
              peg.wiggleTime = 12;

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

        // Grid Collision & Immediate Snapping:
        let hasCollided = false;
        let targetRow = -1;
        let targetCol = -1;

        // Check contact with existing grid bubbles
        for (let r = 0; r < HEX_GRID_ROWS; r++) {
          const maxCols = r % 2 !== 0 ? HEX_GRID_COLS - 1 : HEX_GRID_COLS;
          for (let c = 0; c < maxCols; c++) {
            const b = state.bubbleGrid[r][c];
            if (b && Math.hypot(ab.x - b.x, ab.y - b.y) <= ab.radius + b.radius - 2) {
              hasCollided = true;
              targetRow = r;
              targetCol = c;
              break;
            }
          }
          if (hasCollided) break;
        }

        // Reached ceiling line?
        const reachedCeiling = ab.y - ab.radius <= CEILING_Y;

        if (hasCollided || reachedCeiling) {
          // Find the best empty neighbor cell to snap into
          let snapR = -1;
          let snapC = -1;
          let minDistance = Infinity;

          if (hasCollided && targetRow >= 0 && targetCol >= 0) {
            // Check direct hex neighbors of the hit bubble
            const candidateNeighbors = getNeighbors(targetRow, targetCol);
            candidateNeighbors.forEach(n => {
              if (state.bubbleGrid[n.r][n.c] === null) {
                const cellPos = getGridPixelCoords(n.r, n.c);
                const d = Math.hypot(ab.x - cellPos.x, ab.y - cellPos.y);
                if (d < minDistance) {
                  minDistance = d;
                  snapR = n.r;
                  snapC = n.c;
                }
              }
            });
          }

          // Fallback: find any nearest empty cell (especially if reaching ceiling)
          if (snapR === -1) {
            for (let r = 0; r < HEX_GRID_ROWS; r++) {
              const maxCols = r % 2 !== 0 ? HEX_GRID_COLS - 1 : HEX_GRID_COLS;
              for (let c = 0; c < maxCols; c++) {
                if (state.bubbleGrid[r][c] === null) {
                  // Only allow row 0 or cells adjacent to an existing bubble
                  const isTop = r === 0;
                  const hasNeighbor = getNeighbors(r, c).some(n => state.bubbleGrid[n.r][n.c] !== null);
                  if (isTop || hasNeighbor) {
                    const cellPos = getGridPixelCoords(r, c);
                    const d = Math.hypot(ab.x - cellPos.x, ab.y - cellPos.y);
                    if (d < minDistance) {
                      minDistance = d;
                      snapR = r;
                      snapC = c;
                    }
                  }
                }
              }
            }
          }

          // Register landed bubble
          if (snapR >= 0 && snapC >= 0) {
            const snapPos = getGridPixelCoords(snapR, snapC);
            state.bubbleGrid[snapR][snapC] = {
              id: `bubble-${snapR}-${snapC}-${Date.now()}`,
              gridX: snapC,
              gridY: snapR,
              x: snapPos.x,
              y: snapPos.y,
              radius: BUBBLE_RADIUS,
              colorName: ab.colorName,
              isAnchor: snapR === 0,
              wiggleX: 0,
              wiggleY: 0,
              wiggleDx: 0,
              wiggleDy: 0,
              wiggleDecay: 0.90
            };

            gameAudio.playClick();

            // Match-3 check
            const cluster = findMatchCluster(snapR, snapC, ab.colorName);
            if (cluster.length >= 3) {
              const popMediansX = cluster.reduce((sum, cl) => sum + state.bubbleGrid[cl.r][cl.c]!.x, 0) / cluster.length;
              const popMediansY = cluster.reduce((sum, cl) => sum + state.bubbleGrid[cl.r][cl.c]!.y, 0) / cluster.length;

              setComboCount(prev => {
                const next = prev + 1;
                const multiplier = 1.0 + (next - 1) * 0.5;
                cluster.forEach(cell => popBubble(cell.r, cell.c, false, multiplier));
                triggerSplashZone(popMediansX, popMediansY, 140, multiplier);
                resolveFloatingBubbles(multiplier);
                if (next > 1) {
                  addFloatingScore(popMediansX, popMediansY - 30, `COMBO x${next}!`, '#FFE75C');
                }
                return next;
              });
            } else {
              setComboCount(0);
              const node = state.bubbleGrid[snapR][snapC];
              if (node) {
                node.wiggleDx = (Math.random() - 0.5) * 4;
                node.wiggleDy = 3;
              }
            }
          }

          state.activeBubble = null;
        }

        // Off-screen safety: if active bubble falls into score buckets at bottom
        if (ab.y - ab.radius > CANVAS_HEIGHT - 65) {
          state.scoreBuckets.forEach((bucket) => {
            if (ab.x >= bucket.xStart && ab.x <= bucket.xEnd) {
              bucket.pulseTime = 15;
              setStats((p) => ({ ...p, score: p.score + bucket.scoreValue }));
              addFloatingScore(ab.x, CANVAS_HEIGHT - 80, `+${bucket.scoreValue}!`, bucket.color);
              spawnExplosionParticles(ab.x, CANVAS_HEIGHT - 50, bucket.color, 10);
              gameAudio.playChime(3);
            }
          });
          state.activeBubble = null;
        }
      }

      // 2. FALLING CASCADING BUBBLES
      for (let i = state.fallingBubbles.length - 1; i >= 0; i--) {
        const fb = state.fallingBubbles[i];
        fb.vy += 0.22;
        fb.vx *= 0.995;
        fb.x += fb.vx;
        fb.y += fb.vy;
        fb.rotation += fb.rotSpeed;

        if (fb.x - fb.radius < 0) {
          fb.x = fb.radius;
          fb.vx = -fb.vx * 0.75;
        } else if (fb.x + fb.radius > CANVAS_WIDTH) {
          fb.x = CANVAS_WIDTH - fb.radius;
          fb.vx = -fb.vx * 0.75;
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
              fb.vx = nx * (-speedNormal * 0.75);
              fb.vy = ny * (-speedNormal * 0.75);
              peg.wiggleTime = 8;
              gameAudio.playBounce(0.2);
              setStats((p) => ({ ...p, score: p.score + 50 }));
            }
          }
        });

        // Bottom Buckets
        if (fb.y - fb.radius > CANVAS_HEIGHT - 65) {
          state.scoreBuckets.forEach((bucket) => {
            if (fb.x >= bucket.xStart && fb.x <= bucket.xEnd) {
              bucket.pulseTime = 15;
              setStats((p) => ({ ...p, score: p.score + bucket.scoreValue }));
              addFloatingScore(fb.x, CANVAS_HEIGHT - 80, `+${bucket.scoreValue}!`, bucket.color);
              spawnExplosionParticles(fb.x, CANVAS_HEIGHT - 50, bucket.color, 12);
              gameAudio.playChime(4); 
            }
          });
          state.fallingBubbles.splice(i, 1);
        }
      }

      // 3. PARTICLES & VISUAL EFFECTS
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
        const maxCols = r % 2 !== 0 ? HEX_GRID_COLS - 1 : HEX_GRID_COLS;
        for (let c = 0; c < maxCols; c++) {
          const b = state.bubbleGrid[r]?.[c];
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

      // 4. VICTORY & DEFEAT CHECK
      let bubbleCountLeft = 0;
      for (let r = 0; r < HEX_GRID_ROWS; r++) {
        const maxCols = r % 2 !== 0 ? HEX_GRID_COLS - 1 : HEX_GRID_COLS;
        for (let c = 0; c < maxCols; c++) {
          if (state.bubbleGrid[r]?.[c] != null) bubbleCountLeft++;
        }
      }

      if (bubbleCountLeft === 0 && gameStateRef.current === 'playing' && state.fallingBubbles.length === 0) {
        setGameState('victory');
        gameAudio.playChime(6);
        const nextUnlocked = Math.min(TOTAL_LEVELS, Math.max(unlockedLevelRef.current, currentLevelIdxRef.current + 2));
        setUnlockedLevel(nextUnlocked);
        saveGameData(undefined, nextUnlocked);
      } else if (stats.remainingAmmo === 0 && !state.activeBubble && state.fallingBubbles.length === 0 && gameStateRef.current === 'playing') {
        setTimeout(() => {
          setGameState(curr => (curr === 'playing' ? 'game_over' : curr));
        }, 800);
      }
    };

    // Render Canvas
    const renderGraphics = () => {
      const state = stateRef.current;
      ctx.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

      // Deep arcade cabinet background
      const bgGrad = ctx.createLinearGradient(0, 0, 0, CANVAS_HEIGHT);
      bgGrad.addColorStop(0, '#090D1A');
      bgGrad.addColorStop(0.5, '#070A14');
      bgGrad.addColorStop(1, '#04060C');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

      // Subtle background grid
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.015)';
      ctx.lineWidth = 1;
      for (let x = 0; x < CANVAS_WIDTH; x += 40) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, CANVAS_HEIGHT - 50);
        ctx.stroke();
      }

      // Ceiling line
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, CEILING_Y - BUBBLE_RADIUS);
      ctx.lineTo(CANVAS_WIDTH, CEILING_Y - BUBBLE_RADIUS);
      ctx.stroke();

      // Stationary Grid Bubbles
      for (let r = 0; r < HEX_GRID_ROWS; r++) {
        const maxCols = r % 2 !== 0 ? HEX_GRID_COLS - 1 : HEX_GRID_COLS;
        for (let c = 0; c < maxCols; c++) {
          const b = state.bubbleGrid[r]?.[c];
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

      // AIM TRAJECTORY PREVIEW (Raycast checking walls, pegs, and grid bubbles)
      if (!state.activeBubble && gameStateRef.current === 'playing' && stats.remainingAmmo > 0) {
        ctx.save();
        ctx.setLineDash([5, 8]);
        ctx.strokeStyle = BUBBLE_COLORS[currentBubbleColorRef.current]?.value || 'rgba(255,255,255,0.4)';
        ctx.shadowColor = BUBBLE_COLORS[currentBubbleColorRef.current]?.glow || 'rgba(255,255,255,0.2)';
        ctx.shadowBlur = 10;
        ctx.lineWidth = 3;

        let rayX = CANVAS_WIDTH / 2;
        let rayY = CANVAS_HEIGHT - 70;
        const angle = shooterAngleRef.current;
        let rayVx = Math.cos(angle) * 10;
        let rayVy = Math.sin(angle) * 10;

        ctx.beginPath();
        ctx.moveTo(rayX, rayY);

        let hitPoint = { x: rayX, y: rayY };

        for (let step = 0; step < 75; step++) {
          rayVy += 0.05;
          rayX += rayVx;
          rayY += rayVy;

          // Wall bounce
          if (rayX - BUBBLE_RADIUS < 0) {
            rayX = BUBBLE_RADIUS;
            rayVx = -rayVx * 0.9;
          } else if (rayX + BUBBLE_RADIUS > CANVAS_WIDTH) {
            rayX = CANVAS_WIDTH - BUBBLE_RADIUS;
            rayVx = -rayVx * 0.9;
          }

          // Peg colliders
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
                rayVx -= 1.8 * speedNormal * nx;
                rayVy -= 1.8 * speedNormal * ny;
              }
            }
          });

          ctx.lineTo(rayX, rayY);
          hitPoint = { x: rayX, y: rayY };

          // Check if ray collides with any bubble in the grid
          let hitBubble = false;
          for (let r = 0; r < HEX_GRID_ROWS; r++) {
            const maxCols = r % 2 !== 0 ? HEX_GRID_COLS - 1 : HEX_GRID_COLS;
            for (let c = 0; c < maxCols; c++) {
              const b = state.bubbleGrid[r][c];
              if (b && Math.hypot(rayX - b.x, rayY - b.y) <= BUBBLE_DIAMETER) {
                hitBubble = true;
                break;
              }
            }
            if (hitBubble) break;
          }

          if (hitBubble || rayY <= CEILING_Y) break;
        }

        ctx.stroke();
        ctx.restore();

        // Ghost landing bubble preview
        ctx.save();
        ctx.fillStyle = 'rgba(255,255,255,0.15)';
        ctx.strokeStyle = BUBBLE_COLORS[currentBubbleColorRef.current]?.value || 'white';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(hitPoint.x, hitPoint.y, BUBBLE_RADIUS, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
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
        ctx.lineWidth = 4 * (1 - se.progress);
        ctx.shadowColor = '#3DE4FF';
        ctx.shadowBlur = 18 * (1 - se.progress);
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
        ctx.font = isPulse ? '900 14px system-ui, sans-serif' : 'bold 11px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(b.label, (b.xStart + b.xEnd) / 2, CANVAS_HEIGHT - 16);
      });

      // Floating Scores
      state.floatingScores.forEach((fs) => {
        ctx.fillStyle = fs.color;
        ctx.font = '900 13px system-ui, sans-serif';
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

      const shooterColor = BUBBLE_COLORS[currentBubbleColorRef.current] || BUBBLE_COLORS.pink;
      ctx.strokeStyle = shooterColor.value;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(nozzleCenterX, nozzleCenterY, 18, 0, Math.PI * 2);
      ctx.stroke();

      ctx.save();
      ctx.translate(nozzleCenterX, nozzleCenterY);
      ctx.rotate(shooterAngleRef.current);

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

      if (!state.activeBubble && stats.remainingAmmo > 0 && gameStateRef.current === 'playing') {
        drawGlobe(ctx, nozzleCenterX, nozzleCenterY, 14, currentBubbleColorRef.current);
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
  }, [stats.remainingAmmo]);

  // Pointer position tracking with accurate scaling
  const handlePointerAim = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const scaleX = CANVAS_WIDTH / rect.width;
    const scaleY = CANVAS_HEIGHT / rect.height;
    const serverX = (clientX - rect.left) * scaleX;
    const serverY = (clientY - rect.top) * scaleY;

    const muzzleX = CANVAS_WIDTH / 2;
    const muzzleY = CANVAS_HEIGHT - 70;

    // Constrain aim to upper half of the board
    const targetY = Math.min(muzzleY - 5, serverY);
    const angle = Math.atan2(targetY - muzzleY, serverX - muzzleX);
    const boundedAngle = Math.max(-Math.PI + 0.15, Math.min(-0.15, angle));
    shooterAngleRef.current = boundedAngle;
  };

  // Pointer event handlers (Works identically for mouse, touch, and stylus)
  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    isPointerDownRef.current = true;
    handlePointerAim(e.clientX, e.clientY);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    handlePointerAim(e.clientX, e.clientY);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (isPointerDownRef.current) {
      isPointerDownRef.current = false;
      handlePointerAim(e.clientX, e.clientY);
      handleFireBubble();
    }
  };

  return (
    <div 
      className="relative sm:rounded-3xl overflow-hidden border border-white/10 shadow-[0_20px_60px_rgba(0,0,0,0.85),0_0_40px_rgba(99,102,241,0.25)] bg-slate-950 flex flex-col items-center justify-center select-none"
      style={{
        width: 'min(100vw, calc(100dvh * 580 / 760))',
        height: 'min(100dvh, calc(100vw * 760 / 580))',
      }}
    >
      
      {/* FLOATING TOP APPLE GLASS HUD */}
      <div className="absolute top-3 inset-x-3 z-20 flex items-center justify-between pointer-events-none gap-2">
        {/* Left: Level Pill */}
        <div className="flex items-center gap-1.5 pointer-events-auto">
          <button
            onClick={() => {
              gameAudio.playClick();
              setSelectedSector(Math.floor(currentLevelIdx / 10));
              setShowLevelSelect(true);
            }}
            className="apple-glass-pill px-3 py-1.5 rounded-full flex items-center gap-1.5 text-xs font-semibold text-slate-200 hover:text-white hover:bg-white/15 transition-all cursor-pointer shadow-md"
            title="Select Level"
          >
            <Layers className="w-3.5 h-3.5 text-indigo-400" />
            <span className="tracking-wide uppercase font-mono text-[11px]">
              LVL {currentLevelIdx + 1}<span className="text-white/40">/{TOTAL_LEVELS}</span>
            </span>
          </button>
          {onSwitchTo3D && (
            <button
              onClick={() => {
                gameAudio.playClick();
                onSwitchTo3D();
              }}
              className="apple-glass-pill px-2.5 py-1.5 rounded-full flex items-center gap-1 text-[11px] font-mono font-bold text-sky-300 hover:text-white hover:bg-white/15 transition-all cursor-pointer shadow-md"
              title="Switch to 3D Arena Edition"
            >
              <span>3D</span>
            </button>
          )}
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
          <div className="apple-glass-pill px-2.5 py-1.5 rounded-full flex items-center gap-1 text-[11px] font-mono font-bold text-slate-200 shadow-md">
            <span className={stats.remainingAmmo <= 3 ? "text-rose-400 animate-pulse" : "text-sky-300"}>
              {stats.remainingAmmo}
            </span>
            <span className="text-slate-400 text-[10px]">🔮</span>
          </div>

          <button
            onClick={handleToggleMute}
            className="apple-glass-pill p-1.5 rounded-full text-slate-300 hover:text-white transition-all cursor-pointer shadow-md"
            title={isMuted ? "Unmute Sound" : "Mute Sound"}
          >
            {isMuted ? <VolumeX className="w-3.5 h-3.5 text-rose-400" /> : <Volume2 className="w-3.5 h-3.5 text-slate-200" />}
          </button>

          <button
            onClick={() => {
              gameAudio.playClick();
              toggleGameFullscreen().then(setIsFullscreen);
            }}
            className="apple-glass-pill p-1.5 rounded-full text-slate-300 hover:text-white transition-all cursor-pointer shadow-md"
            title={isFullscreen ? "Exit Fullscreen" : "Fullscreen Game"}
          >
            {isFullscreen ? <Minimize2 className="w-3.5 h-3.5 text-slate-200" /> : <Maximize2 className="w-3.5 h-3.5 text-slate-200" />}
          </button>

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
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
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
          <button
            onClick={handleWatchAdForBalls}
            disabled={adLoading}
            className="apple-glass px-3 py-1.5 rounded-2xl flex items-center gap-1.5 text-xs font-mono font-bold text-amber-300 hover:text-amber-200 hover:bg-white/15 transition-all shadow-xl cursor-pointer"
            title="Watch a quick ad for +5 extra balls"
          >
            <Gift className="w-3.5 h-3.5 text-amber-400 animate-pulse" />
            <span className="text-[11px]">+5 BALLS</span>
          </button>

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

              {localBest > 0 && (
                <div className="bg-white/5 border border-white/10 rounded-2xl p-3 flex items-center justify-between font-mono text-xs">
                  <span className="text-slate-400 flex items-center gap-1.5">
                    <Trophy className="w-3.5 h-3.5 text-amber-400" /> BEST SCORE
                  </span>
                  <strong className="text-amber-300 font-bold">{localBest.toLocaleString()}</strong>
                </div>
              )}

              {/* Mission / Zone Selector */}
              <div className="bg-white/5 border border-white/10 rounded-2xl p-3 flex items-center justify-between font-mono text-xs">
                <div className="text-left">
                  <div className="text-[10px] uppercase font-bold text-slate-400">Mission Target</div>
                  <div className="text-xs font-black text-indigo-300">
                    Lv {currentLevelIdx + 1}: {PRESET_LEVELS[currentLevelIdx]?.sector}
                  </div>
                </div>
                <button
                  onClick={() => {
                    gameAudio.playClick();
                    setSelectedSector(Math.floor(currentLevelIdx / 10));
                    setShowLevelSelect(true);
                  }}
                  className="px-3 py-1.5 rounded-xl bg-indigo-600/40 hover:bg-indigo-600/60 border border-indigo-400/40 text-white font-bold text-xs uppercase transition-all cursor-pointer flex items-center gap-1.5 shadow-sm"
                >
                  <Layers className="w-3.5 h-3.5 text-indigo-300" />
                  <span>Zones</span>
                </button>
              </div>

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

              <button
                onClick={handleStartGame}
                className="w-full py-4 px-6 rounded-2xl bg-gradient-to-r from-sky-400 via-indigo-500 to-pink-500 hover:opacity-95 text-white font-black text-base shadow-xl shadow-indigo-500/30 transition-all transform hover:scale-[1.02] active:scale-[0.98] cursor-pointer flex items-center justify-center gap-2 uppercase tracking-wide"
              >
                <Play className="w-5 h-5 fill-current" />
                <span>TAP TO PLAY</span>
              </button>

              {onSwitchTo3D && (
                <button
                  onClick={() => {
                    gameAudio.playClick();
                    onSwitchTo3D();
                  }}
                  className="w-full py-2.5 px-4 rounded-xl bg-white/8 hover:bg-white/15 border border-white/15 text-sky-300 font-bold text-xs tracking-wide uppercase transition-all cursor-pointer flex items-center justify-center gap-2"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Play 3D Arena Edition (55 Levels)</span>
                </button>
              )}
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
                <p className="text-xs text-slate-400">Match 3+ bubbles and pop cascading combos</p>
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
                <div className="text-[11px] font-mono font-bold tracking-wider text-emerald-400 uppercase">
                  SECTOR {Math.floor(currentLevelIdx / 10) + 1} • {PRESET_LEVELS[currentLevelIdx]?.sector}
                </div>
                <h2 className="text-2xl font-black tracking-tight text-white uppercase italic">
                  LEVEL {currentLevelIdx + 1} COMPLETE!
                </h2>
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
                  <span>{currentLevelIdx < PRESET_LEVELS.length - 1 ? `NEXT LEVEL (${currentLevelIdx + 2}/${TOTAL_LEVELS})` : 'PLAY AGAIN'}</span>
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
            className="absolute inset-0 bg-slate-950/85 backdrop-blur-xl flex flex-col items-center justify-center p-4 text-center z-30"
          >
            <div className="apple-glass p-5 rounded-3xl max-w-sm w-full space-y-3.5 shadow-2xl relative text-left">
              {/* Header */}
              <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
                <div className="flex items-center gap-2">
                  <div className="p-1.5 rounded-lg bg-indigo-500/20 text-indigo-400">
                    <Layers className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-xs font-black uppercase tracking-wider text-white">
                      MISSION DIRECTORY
                    </h3>
                    <div className="text-[10px] font-mono text-emerald-400">
                      {unlockedLevel} / {TOTAL_LEVELS} UNLOCKED
                    </div>
                  </div>
                </div>
                <button
                  onClick={() => setShowLevelSelect(false)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-all cursor-pointer"
                  title="Close"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Sector Navigator */}
              <div className="flex items-center justify-between bg-white/5 border border-white/10 rounded-2xl p-2">
                <button
                  onClick={() => {
                    gameAudio.playClick();
                    setSelectedSector(s => Math.max(0, s - 1));
                  }}
                  disabled={selectedSector === 0}
                  className="p-1.5 rounded-xl bg-white/5 hover:bg-white/10 text-white disabled:opacity-20 disabled:cursor-not-allowed transition-all cursor-pointer"
                  title="Previous Sector"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>

                <div className="text-center px-2 min-w-0">
                  <div className="text-[9px] font-mono uppercase tracking-widest text-indigo-300">
                    SECTOR {selectedSector + 1} OF {SECTOR_NAMES.length}
                  </div>
                  <div className="text-xs font-bold text-white truncate max-w-[190px]">
                    {SECTOR_NAMES[selectedSector]}
                  </div>
                </div>

                <button
                  onClick={() => {
                    gameAudio.playClick();
                    setSelectedSector(s => Math.min(SECTOR_NAMES.length - 1, s + 1));
                  }}
                  disabled={selectedSector === SECTOR_NAMES.length - 1}
                  className="p-1.5 rounded-xl bg-white/5 hover:bg-white/10 text-white disabled:opacity-20 disabled:cursor-not-allowed transition-all cursor-pointer"
                  title="Next Sector"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>

              {/* Quick Sector Jump Pills */}
              <div className="flex items-center justify-between gap-1 px-1">
                {SECTOR_NAMES.map((_, sIdx) => {
                  const isCurSector = sIdx === selectedSector;
                  const isSectorUnlocked = sIdx * 10 < unlockedLevel;
                  return (
                    <button
                      key={sIdx}
                      onClick={() => {
                        gameAudio.playClick();
                        setSelectedSector(sIdx);
                      }}
                      className={`flex-1 py-1 rounded-md text-[9px] font-mono font-bold transition-all cursor-pointer ${
                        isCurSector
                          ? 'bg-indigo-500 text-white shadow-sm'
                          : isSectorUnlocked
                          ? 'bg-white/5 text-slate-400 hover:text-white hover:bg-white/10'
                          : 'bg-white/[0.02] text-slate-600'
                      }`}
                      title={`Sector ${sIdx + 1}: ${SECTOR_NAMES[sIdx]}`}
                    >
                      {sIdx + 1}
                    </button>
                  );
                })}
              </div>

              {/* 10 Levels Grid (5 cols x 2 rows) */}
              <div className="grid grid-cols-5 gap-2">
                {Array.from({ length: 10 }, (_, i) => {
                  const levelNum = selectedSector * 10 + i + 1;
                  const levelIdx = levelNum - 1;
                  const isUnlocked = levelNum <= unlockedLevel;
                  const isCurrent = levelIdx === currentLevelIdx;

                  if (!isUnlocked) {
                    return (
                      <div
                        key={levelNum}
                        className="h-12 rounded-xl bg-white/[0.02] border border-white/5 flex flex-col items-center justify-center text-slate-600 opacity-60 cursor-not-allowed select-none"
                      >
                        <Lock className="w-3.5 h-3.5 mb-0.5 text-slate-500" />
                        <span className="text-[10px] font-mono leading-none">{levelNum}</span>
                      </div>
                    );
                  }

                  return (
                    <button
                      key={levelNum}
                      onClick={() => {
                        gameAudio.playClick();
                        setCurrentLevelIdx(levelIdx);
                        initLevel(levelIdx);
                        setShowLevelSelect(false);
                        if (gameState === 'victory' || gameState === 'game_over') {
                          setGameState('playing');
                        }
                      }}
                      className={`h-12 rounded-xl border flex flex-col items-center justify-center transition-all cursor-pointer ${
                        isCurrent
                          ? 'bg-gradient-to-b from-indigo-500 to-indigo-700 border-indigo-400 text-white shadow-lg shadow-indigo-500/30 scale-[1.03]'
                          : 'bg-white/5 border-white/10 text-slate-200 hover:bg-white/15 hover:border-white/20 hover:text-white'
                      }`}
                    >
                      <span className="text-xs font-mono font-black leading-none">
                        {levelNum}
                      </span>
                      <span className={`text-[9px] mt-1 leading-none ${isCurrent ? 'text-amber-300' : 'text-amber-400/80'}`}>
                        ★
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Sector Tactical Intel Card */}
              <div className="bg-white/5 border border-white/10 rounded-2xl p-2.5 font-mono text-[10px] space-y-1">
                <div className="flex items-center justify-between text-slate-400">
                  <span className="text-indigo-300 uppercase font-bold">TACTICAL INTEL</span>
                  <span>AMMO: {PRESET_LEVELS[selectedSector * 10]?.maxAmmo} BALLS</span>
                </div>
                <div className="text-slate-300 font-sans line-clamp-1">
                  {PRESET_LEVELS[selectedSector * 10]?.description}
                </div>
              </div>
            </div>
          </motion.div>
        )}

      </AnimatePresence>

    </div>
  );
}
