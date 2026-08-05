import React, { useRef, useEffect, useState } from 'react';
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
import { 
  Volume2, 
  VolumeX, 
  RotateCcw, 
  Flame, 
  Sparkles, 
  HelpCircle, 
  Compass, 
  Target, 
  ArrowRight,
  TrendingUp,
  Award,
  Database,
  Pause,
  Play,
  Clock,
  Trophy,
  RefreshCw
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

// Levels data definition
interface LevelConfig {
  name: string;
  description: string;
  maxAmmo: number;
  gravityY: number;
  bounceElasticity: number;
  pegs: { x: number; y: number; type: Peg['type'] }[];
  initialBubbles: { gridX: number; gridY: number; colorName: string }[];
}

// Fixed dimensions
const CANVAS_WIDTH = 580;
const CANVAS_HEIGHT = 760;
const BUBBLE_RADIUS = 18;
const BUBBLE_DIAMETER = BUBBLE_RADIUS * 2;
const HEX_GRID_ROWS = 10;
const HEX_GRID_COLS = 15; // Alternates column count 15 / 14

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
      // Row 0 (Anchors)
      ...Array.from({ length: 15 }, (_, i) => ({ gridX: i, gridY: 0, colorName: BUBBLE_COLOR_KEYS[i % 4] })),
      // Row 1
      ...Array.from({ length: 14 }, (_, i) => ({ gridX: i, gridY: 1, colorName: BUBBLE_COLOR_KEYS[(i + 1) % 4] })),
      // Row 2
      { gridX: 4, gridY: 2, colorName: 'pink' },
      { gridX: 5, gridY: 2, colorName: 'pink' },
      { gridX: 6, gridY: 2, colorName: 'cyan' },
      { gridX: 7, gridY: 2, colorName: 'cyan' },
      { gridX: 8, gridY: 2, colorName: 'lavender' },
      { gridX: 9, gridY: 2, colorName: 'lavender' },
      // Row 3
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
      // Ceiling pattern with nested clusters of identical colors
      ...Array.from({ length: 15 }, (_, i) => ({ gridX: i, gridY: 0, colorName: BUBBLE_COLOR_KEYS[Math.floor(i / 3) % BUBBLE_COLOR_KEYS.length] })),
      // Row 1
      ...Array.from({ length: 14 }, (_, i) => ({ gridX: i, gridY: 1, colorName: BUBBLE_COLOR_KEYS[Math.floor(i / 3.1) % BUBBLE_COLOR_KEYS.length] })),
      // Core hanging clusters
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
      // Horizontal wave at the top
      ...Array.from({ length: 15 }, (_, i) => ({ gridX: i, gridY: 0, colorName: 'pink' })),
      ...Array.from({ length: 14 }, (_, i) => ({ gridX: i, gridY: 1, colorName: 'mint' })),
      
      // Giant hanging diamond clusters in the center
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
      // Dangling stalactites of colors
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
      
      // Hanging target columns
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
  spawnTimerMax: number; // ticks till auto new row
  glowColor: string;
  badgeBg: string;
}

const DIFFICULTY_SETTINGS: Record<'easy' | 'medium' | 'hard' | 'nightmare', DifficultySetting> = {
  easy: {
    id: 'easy',
    name: 'Relaxed',
    colors: ['pink', 'cyan', 'lavender', 'yellow'],
    speedMultiplier: 0.85,
    spawnTimerMax: 0, // no auto row spawn
    glowColor: 'rgba(52, 211, 153, 0.4)',
    badgeBg: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
  },
  medium: {
    id: 'medium',
    name: 'Standard',
    colors: ['pink', 'cyan', 'lavender', 'yellow', 'mint'],
    speedMultiplier: 1.0,
    spawnTimerMax: 1800, // spawns a row every ~30 seconds (at 60fps)
    glowColor: 'rgba(99, 102, 241, 0.4)',
    badgeBg: 'bg-indigo-500/15 text-indigo-400 border-indigo-500/30'
  },
  hard: {
    id: 'hard',
    name: 'Intense',
    colors: ['pink', 'cyan', 'lavender', 'yellow', 'mint', 'orange'],
    speedMultiplier: 1.25,
    spawnTimerMax: 1100, // spawns a row every ~18 seconds
    glowColor: 'rgba(249, 115, 22, 0.4)',
    badgeBg: 'bg-orange-500/15 text-orange-400 border-orange-500/30'
  },
  nightmare: {
    id: 'nightmare',
    name: 'Cosmic Chaos',
    colors: ['pink', 'cyan', 'lavender', 'yellow', 'mint', 'orange'],
    speedMultiplier: 1.55,
    spawnTimerMax: 650, // spawns a row every ~10 seconds
    glowColor: 'rgba(239, 68, 68, 0.4)',
    badgeBg: 'bg-rose-500/15 text-rose-400 border-rose-500/30'
  },
};

export default function GameBoard() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // Sound Mute state loaded from localStorage
  const [isMuted, setIsMuted] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('bubble_shooter_sound_muted');
      return saved === 'true';
    } catch {
      return false;
    }
  });

  // Countdown timer limit state
  const [timeLeft, setTimeLeft] = useState<number>(90);

  // Active level indexing
  const [currentLevelIdx, setCurrentLevelIdx] = useState(0);
  const activeLevelConfig = PRESET_LEVELS[currentLevelIdx];

  // Difficulty Mode Selected
  const [difficulty, setDifficulty] = useState<'easy' | 'medium' | 'hard' | 'nightmare'>('medium');
  const [spawnPercent, setSpawnPercent] = useState(0);

  // Consecutive rapid cluster pop combo count
  const [comboCount, setComboCount] = useState(0);

  // High score persistent state loaded from localStorage
  const [localBest, setLocalBest] = useState<number>(0);

  // Best clear time (fastest time in seconds to clear all bubbles) loaded from localStorage
  const [bestClearTime, setBestClearTime] = useState<number | null>(() => {
    try {
      const saved = localStorage.getItem('bubble_shooter_best_clear_time');
      return saved ? parseInt(saved, 10) : null;
    } catch {
      return null;
    }
  });

  // Track & update best clear time when victory is achieved
  const recordClearTime = (remainingTimeSec: number) => {
    const timeTaken = Math.max(1, 90 - remainingTimeSec);
    setBestClearTime((prev) => {
      if (prev === null || timeTaken < prev) {
        try {
          localStorage.setItem('bubble_shooter_best_clear_time', timeTaken.toString());
        } catch (err) {
          console.warn('Unable to write best clear time:', err);
        }
        return timeTaken;
      }
      return prev;
    });
  };

  // Leaderboard persistent state
  const [leaderboard, setLeaderboard] = useState<number[]>([]);

  // Return dynamically expanded bubble color pool based on score performance (every 500pts adds a color)
  const getAllowedColors = (currentDiff = difficulty, currentScore = stats.score) => {
    const baseColors = [...DIFFICULTY_SETTINGS[currentDiff].colors];
    const scoreLevel = Math.floor(currentScore / 500) + 1;
    
    // Total available database colors
    const allAvailable = ['pink', 'cyan', 'lavender', 'yellow', 'mint', 'orange'];
    const desiredPoolSize = Math.min(allAvailable.length, baseColors.length + (scoreLevel - 1));
    
    const pool = [...baseColors];
    for (const color of allAvailable) {
      if (pool.length >= desiredPoolSize) break;
      if (!pool.includes(color)) {
        pool.push(color);
      }
    }
    return pool;
  };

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
  const [shooterAngle, setShooterAngle] = useState(-Math.PI / 2); // pointing up
  const [currentBubbleColor, setCurrentBubbleColor] = useState('pink');
  const [nextBubbleColor, setNextBubbleColor] = useState('cyan');
  
  // Game Play States
  const [gameState, setGameState] = useState<'playing' | 'game_over' | 'victory' | 'paused'>('playing');
  const [showInstructions, setShowInstructions] = useState(true);

  // Physics simulation data structures held via ref to avoid state-trigger latency in loops
  const stateRef = useRef<{
    pegs: Peg[];
    bubbleGrid: (BubbleNode | null)[][]; // Hex rows and columns
    activeBubble: ActiveBubble | null;
    fallingBubbles: FallingBubble[];
    particles: Particle[];
    splashEffects: SplashEffect[];
    scoreBuckets: ScoreBucket[];
    lastBucketTriggered: string | null;
    floatingScores: { id: string; x: number; y: number; text: string; age: number; color: string }[];
    mousePos: Vector2D;
    comboCount: number; // consecutive bubble hits / combo scale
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

  // Toggle Mute Audio and persist in localStorage
  const handleToggleMute = () => {
    const nextMute = !isMuted;
    setIsMuted(nextMute);
    try {
      localStorage.setItem('bubble_shooter_sound_muted', nextMute ? 'true' : 'false');
    } catch (err) {
      console.warn('Unable to write to localStorage:', err);
    }
    gameAudio.playClick();
  };

  // Sync isMuted state with gameAudio engine
  useEffect(() => {
    gameAudio.setMute(isMuted);
  }, [isMuted]);

  // Handle countdown timer once per second when game is actively playing
  // Tick interval decreases (timer ticks faster) as user's score increases to scale difficulty dynamically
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

  // Load local best & top-5 leaderboard from localStorage
  useEffect(() => {
    try {
      const savedBest = localStorage.getItem('bubble_shooter_local_best');
      if (savedBest) {
        setLocalBest(parseInt(savedBest, 10) || 0);
      }

      const savedLeaderboard = localStorage.getItem('bubble_shooter_leaderboard');
      if (savedLeaderboard) {
        setLeaderboard(JSON.parse(savedLeaderboard));
      } else {
        const defaults = [15000, 10000, 7500, 5000, 2500];
        localStorage.setItem('bubble_shooter_leaderboard', JSON.stringify(defaults));
        setLeaderboard(defaults);
      }
    } catch (err) {
      console.warn('Unable to access localStorage:', err);
      setLeaderboard([15000, 10000, 7500, 5000, 2500]);
    }
  }, []);

  // Save score to top-5 high score board
  const saveScoreToLeaderboard = (scoreToSave: number) => {
    if (scoreToSave <= 0) return;
    try {
      const saved = localStorage.getItem('bubble_shooter_leaderboard');
      let currentScores: number[] = saved ? JSON.parse(saved) : [15000, 10000, 7500, 5000, 2500];
      if (!Array.isArray(currentScores)) currentScores = [15000, 10000, 7500, 5000, 2500];
      
      currentScores.push(scoreToSave);
      currentScores.sort((a, b) => b - a);
      const topScores = currentScores.slice(0, 5);
      localStorage.setItem('bubble_shooter_leaderboard', JSON.stringify(topScores));
      setLeaderboard(topScores);
    } catch (err) {
      console.warn('Unable to write leaderboard:', err);
    }
  };

  // Register score when entering a terminal state (game_over or victory)
  useEffect(() => {
    if (gameState === 'game_over' || gameState === 'victory') {
      saveScoreToLeaderboard(stats.score);
    }
  }, [gameState, stats.score]);

  // Update local best when stats.score changes
  useEffect(() => {
    if (stats.score > localBest) {
      setLocalBest(stats.score);
      try {
        localStorage.setItem('bubble_shooter_local_best', stats.score.toString());
      } catch (err) {
        console.warn('Unable to write to localStorage:', err);
      }
    }
  }, [stats.score, localBest]);

  // Global keyboard input event listeners (Space to pause, Q to swap, A/D fine-tune aim)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Space to toggle pause
      if (e.code === 'Space') {
        // Prevent default scrolling behavior on spacebar
        e.preventDefault();
        
        if (gameState === 'playing') {
          setGameState('paused');
          gameAudio.playClick();
        } else if (gameState === 'paused') {
          setGameState('playing');
          gameAudio.playClick();
        }
      }

      // Q to swap
      if (e.key === 'q' || e.key === 'Q') {
        if (gameState === 'playing') {
          handleSwapBubbles();
        }
      }

      // A to rotate aiming turret left
      if (e.key === 'a' || e.key === 'A') {
        if (gameState === 'playing') {
          setShooterAngle((p) => Math.max(-2.95, p - 0.05));
        }
      }

      // D to rotate aiming turret right
      if (e.key === 'd' || e.key === 'D') {
        if (gameState === 'playing') {
          setShooterAngle((p) => Math.min(-0.19, p + 0.05));
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [gameState, currentBubbleColor, nextBubbleColor]);

  // Switch/Restart Level
  const initLevel = (levelIndex: number, selectedDiff = difficulty) => {
    const config = PRESET_LEVELS[levelIndex];
    
    // Set colors randomly for shot cues restricting to selected difficulty pool (progression level 1 colors at 0 score)
    const allowed = getAllowedColors(selectedDiff, 0);
    const r1 = allowed[Math.floor(Math.random() * allowed.length)];
    const r2 = allowed[Math.floor(Math.random() * allowed.length)];
    setCurrentBubbleColor(r1);
    setNextBubbleColor(r2);
    setComboCount(0);

    // Initialize state metrics
    setStats({
      score: 0,
      bubblesShot: 0,
      maxCombo: 0,
      bubblesPopped: 0,
      level: levelIndex + 1,
      remainingAmmo: config.maxAmmo
    });
    setGameState('playing');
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

    // Build Grid structure arrays
    const grid: (BubbleNode | null)[][] = Array.from({ length: HEX_GRID_ROWS }, () => 
      Array.from({ length: HEX_GRID_COLS }, () => null)
    );

    // Fill initial grid bubbles
    config.initialBubbles.forEach((b) => {
      const row = b.gridY;
      const col = b.gridX;
      if (row < HEX_GRID_ROWS && col < HEX_GRID_COLS) {
        // Enforce color constraint by replacing colors that don't match selected difficulty
        let activeColor = b.colorName;
        if (!allowed.includes(activeColor)) {
          activeColor = allowed[(row + col) % allowed.length];
        }

        // Find screen coordinates for grid position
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

    // Build bottom score buckets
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

    // Assign to refs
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
  };

  // Trigger setup on mounting, level switching, and difficulty changes
  useEffect(() => {
    initLevel(currentLevelIdx, difficulty);
  }, [currentLevelIdx, difficulty]);

  // Helper: Hex Grid conversion math
  const getGridPixelCoords = (row: number, col: number): Vector2D => {
    const isOdd = row % 2 !== 0;
    const horizontalSpacing = BUBBLE_DIAMETER;
    const verticalSpacing = BUBBLE_RADIUS * Math.sqrt(3);
    const startX = isOdd ? BUBBLE_RADIUS + 10 : 10 + BUBBLE_RADIUS;
    
    // Distribute columns evenly within canvas margin bounds
    const colOffset = startX + col * (horizontalSpacing + 1.2);
    const rowOffset = 45 + row * (verticalSpacing + 0.5);

    return { x: colOffset, y: rowOffset };
  };

  // Swap current and next queued shooter bubbles
  const handleSwapBubbles = () => {
    if (gameState !== 'playing' || stateRef.current.activeBubble) return;
    gameAudio.playClick();
    const temp = currentBubbleColor;
    setCurrentBubbleColor(nextBubbleColor);
    setNextBubbleColor(temp);
  };

  // Fire shooter bubble
  const handleFireBubble = () => {
    if (gameState !== 'playing') return;
    if (stateRef.current.activeBubble) return; // Wait until current shot resolves
    if (stats.remainingAmmo <= 0) return;

    gameAudio.playBounce(1.0);

    const progressionLevel = Math.floor(stats.score / 500) + 1;
    const speed = 12.0 * DIFFICULTY_SETTINGS[difficulty].speedMultiplier * (1 + (progressionLevel - 1) * 0.12);
    const vx = Math.cos(shooterAngle) * speed;
    const vy = Math.sin(shooterAngle) * speed;

    const newActiveBubble: ActiveBubble = {
      x: CANVAS_WIDTH / 2,
      y: CANVAS_HEIGHT - 70,
      vx,
      vy,
      radius: BUBBLE_RADIUS,
      colorName: currentBubbleColor,
      bounceCount: 0,
      maxBouncesAllowed: 20,
      isSticky: false,
      trail: []
    };

    stateRef.current.activeBubble = newActiveBubble;
    stateRef.current.comboCount = 0;

    // Refresh colors in shooter queue restricting to current difficulty color list & progression level
    const allowed = getAllowedColors(difficulty, stats.score);
    const nextRandColor = allowed[Math.floor(Math.random() * allowed.length)];
    setCurrentBubbleColor(nextBubbleColor);
    setNextBubbleColor(nextRandColor);

    // Update ammo
    setStats((prev) => ({
      ...prev,
      remainingAmmo: prev.remainingAmmo - 1,
      bubblesShot: prev.bubblesShot + 1
    }));
  };

  // Floating text tracker helper
  const addFloatingScore = (x: number, y: number, text: string, color: string = '#FFE75C') => {
    const id = `fscore-${Date.now()}-${Math.random()}`;
    stateRef.current.floatingScores.push({ id, x, y, text, age: 0, color });
  };

  // Shift all bubbles down by one row and spawn a new row at top
  const shiftGridDown = () => {
    const state = stateRef.current;
    const grid = state.bubbleGrid;
    
    // Check if bottom-most active row has bubbles. If so, a descent results in Game Over!
    let triggerGameOver = false;
    for (let c = 0; c < HEX_GRID_COLS; c++) {
      if (grid[HEX_GRID_ROWS - 1][c] !== null) {
        triggerGameOver = true;
      }
    }

    if (triggerGameOver) {
      setGameState('game_over');
      gameAudio.playBlast();
      return;
    }

    // Move everything down by 1 row
    for (let r = HEX_GRID_ROWS - 1; r > 0; r--) {
      for (let c = 0; c < HEX_GRID_COLS; c++) {
        const node = grid[r - 1][c];
        if (node) {
          node.gridY = r;
          // Recalculate coordinates based on new row position
          const coords = getGridPixelCoords(r, c);
          node.y = coords.y;
          node.x = coords.x;
          node.isAnchor = false; // no longer anchor at row > 0
        }
        grid[r][c] = node;
      }
    }

    // Fill row 0 with random colors based on difficulty settings & progression level
    const colors = getAllowedColors(difficulty, stats.score);
    for (let c = 0; c < HEX_GRID_COLS; c++) {
      const colorName = colors[Math.floor(Math.random() * colors.length)];
      const coords = getGridPixelCoords(0, c);
      grid[0][c] = {
        id: `bubble-spawned-${0}-${c}-${Date.now()}-${Math.random()}`,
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

    // Visual camera wobble/shake on grid descend
    state.pegs.forEach(peg => {
      peg.wiggleTime = 15;
    });
    
    // Create dust particles falling down
    for (let i = 0; i < 20; i++) {
      const rx = Math.random() * CANVAS_WIDTH;
      const ry = 40 + Math.random() * 60;
      spawnExplosionParticles(rx, ry, 'rgba(163, 150, 255, 0.45)', 2);
    }

    gameAudio.playClick();
    addFloatingScore(CANVAS_WIDTH / 2, 80, "GRID DESCENSION ALERT", '#FF7597');
  };

  // Particle explosion builder
  const spawnExplosionParticles = (x: number, y: number, color: string, count: number = 12) => {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 1.0 + Math.random() * 4.5;
      const radius = 2 + Math.random() * 5;
      stateRef.current.particles.push({
        id: `p-${Date.now()}-${Math.random()}`,
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - (0.5 + Math.random() * 1.5), // bias upwards
        color,
        radius,
        alpha: 1.0,
        life: 1.0
      });
    }
  };

  // Core pop algorithm with canvas particle animation system triggering splash effects
  const popBubble = (row: number, col: number, isSplashSource: boolean = false, comboMultiplier: number = 1) => {
    const grid = stateRef.current.bubbleGrid;
    const bubble = grid[row][col];
    if (!bubble) return;

    // Remove from grid
    grid[row][col] = null;

    const pointsAwarded = Math.round((isSplashSource ? 150 : 100) * comboMultiplier);

    setStats((prev) => ({
      ...prev,
      bubblesPopped: prev.bubblesPopped + 1,
      score: prev.score + pointsAwarded
    }));

    gameAudio.playPop(1.0 + (col % 6) * 0.08);

    // Color palette resolution for splash particle effects
    const colValue = BUBBLE_COLORS[bubble.colorName]?.value || '#FF2A85';

    // 1. Burst colorful particle splash explosion system
    spawnExplosionParticles(bubble.x, bubble.y, colValue, 18);
    spawnExplosionParticles(bubble.x, bubble.y, '#FFFFFF', 6);

    // 2. Add expanding canvas splash shockwave ring effect
    stateRef.current.splashEffects.push({
      id: `splash-${Date.now()}-${Math.random()}`,
      x: bubble.x,
      y: bubble.y,
      radius: 4,
      maxRadius: 38,
      color: colValue,
      progress: 0
    });

    // 3. Trigger floating score indicator
    addFloatingScore(bubble.x, bubble.y, `+${pointsAwarded}`, colValue);
  };

  // Hexagonal grid neighborhood finder
  const getNeighbors = (row: number, col: number): { r: number; c: number }[] => {
    const neighbors: { r: number; c: number }[] = [];
    const isOdd = row % 2 !== 0;

    // General Hex grid coordinate offsets
    const offsets = isOdd 
      ? [
          { r: -1, c: 0 }, { r: -1, c: 1 },
          { r: 0, c: -1 }, { r: 0, c: 1 },
          { r: 1, c: 0 }, { r: 1, c: 1 }
        ]
      : [
          { r: -1, c: -1 }, { r: -1, c: 0 },
          { r: 0, c: -1 }, { r: 0, c: 1 },
          { r: 1, c: -1 }, { r: 1, c: 0 }
        ];

    offsets.forEach((o) => {
      const nr = row + o.r;
      const nc = col + o.c;
      if (nr >= 0 && nr < HEX_GRID_ROWS && nc >= 0 && nc < HEX_GRID_COLS) {
        neighbors.push({ r: nr, c: nc });
      }
    });

    return neighbors;
  };

  // Find same color components using BFS
  const findMatchCluster = (startRow: number, startCol: number, matchColorName: string): { r: number; c: number }[] => {
    const grid = stateRef.current.bubbleGrid;
    const visited: boolean[][] = Array.from({ length: HEX_GRID_ROWS }, () => 
      Array.from({ length: HEX_GRID_COLS }, () => false)
    );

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

  // Run global connection check to identify floaters and drop them
  const resolveFloatingBubbles = (comboMultiplier: number = 1) => {
    const grid = stateRef.current.bubbleGrid;
    
    // Run BFS starting only from Row 0 anchors
    const visited: boolean[][] = Array.from({ length: HEX_GRID_ROWS }, () => 
      Array.from({ length: HEX_GRID_COLS }, () => false)
    );

    const queue: { r: number; c: number }[] = [];

    // Bootstrap with all elements currently occupied in the top row
    for (let c = 0; c < HEX_GRID_COLS; c++) {
      if (grid[0][c]) {
        queue.push({ r: 0, c });
        visited[0][c] = true;
      }
    }

    while (queue.length > 0) {
      const curr = queue.shift()!;
      const neighbors = getNeighbors(curr.r, curr.c);
      neighbors.forEach((n) => {
        if (grid[n.r][n.c] && !visited[n.r][n.c]) {
          visited[n.r][n.c] = true;
          queue.push({ r: n.r, c: n.c });
        }
      });
    }

    // Any bubble NOT visited must be unsupported! Turn them into falling physics entities
    let dropCount = 0;
    for (let r = 0; r < HEX_GRID_ROWS; r++) {
      for (let c = 0; c < HEX_GRID_COLS; c++) {
        const bubble = grid[r][c];
        if (bubble && !visited[r][c]) {
          // Convert to FallingBubble
          const colValue = BUBBLE_COLORS[bubble.colorName]?.value || '#FFFFFF';
          const randomVx = (Math.random() - 0.5) * 5;
          const randomVy = 1.0 + Math.random() * 4;

          stateRef.current.fallingBubbles.push({
            id: bubble.id,
            x: bubble.x,
            y: bubble.y,
            vx: randomVx,
            vy: randomVy,
            radius: BUBBLE_RADIUS,
            colorName: bubble.colorName,
            rotation: Math.random() * Math.PI * 2,
            rotSpeed: (Math.random() - 0.5) * 0.15
          });

          // Erase from active grid
          grid[r][c] = null;
          dropCount++;
        }
      }
    }

    if (dropCount > 0) {
      const comboScale = Math.min(Math.floor(dropCount / 2), 8);
      // Play ascending chime series for satisfying high-volume feedback
      gameAudio.playChime(comboScale);
      
      const scoreGain = Math.round(dropCount * 250 * comboMultiplier);
      setStats((prev) => {
        const finalMax = Math.max(prev.maxCombo, dropCount);
        return {
          ...prev,
          score: prev.score + scoreGain,
          maxCombo: finalMax
        };
      });

      // Float cascading indicators
      const averageX = CANVAS_WIDTH / 2;
      addFloatingScore(averageX, 220, `+${scoreGain} CASCADE MULTIPLIER!`, '#3FFFA2');
    }
  };

  // Perform Splash explosion pops
  const triggerSplashZone = (centerX: number, centerY: number, radiusMax: number, comboMultiplier: number = 1) => {
    gameAudio.playBlast();

    // Spawn splash visual ring
    stateRef.current.splashEffects.push({
      id: `splash-${Date.now()}`,
      x: centerX,
      y: centerY,
      radius: 0,
      maxRadius: radiusMax,
      progress: 0,
      color: 'rgba(255, 255, 255, 0.45)'
    });

    // Spawn subtle shockwave particle rings (vibrant canvas particle explosion on pop impact)
    for (let i = 0; i < 18; i++) {
      const angle = (i / 18) * Math.PI * 2;
      const speed = 2.5 + Math.random() * 3.0;
      stateRef.current.particles.push({
        id: `p-shock-${Date.now()}-${i}-${Math.random()}`,
        x: centerX,
        y: centerY,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        color: '#3DE4FF', // vivid cyan blast
        radius: 2.5 + Math.random() * 2,
        alpha: 1.0,
        life: 1.0
      });
    }

    // Check grid bubble nodes inside splash radius
    const grid = stateRef.current.bubbleGrid;
    let popCount = 0;

    for (let r = 0; r < HEX_GRID_ROWS; r++) {
      for (let c = 0; c < HEX_GRID_COLS; c++) {
        const b = grid[r][c];
        if (b) {
          const dist = Math.hypot(b.x - centerX, b.y - centerY);
          if (dist <= radiusMax) {
            popBubble(r, c, true, comboMultiplier);
            popCount++;
          }
        }
      }
    }

    // Check pegs inside splash radius to activate/wobble them
    stateRef.current.pegs.forEach((peg) => {
      const dist = Math.hypot(peg.x - centerX, peg.y - centerY);
      if (dist <= radiusMax + peg.radius) {
        peg.wiggleTime = 12;
        peg.hitCount++;
        
        // Spawn sparks on peg hits
        spawnExplosionParticles(peg.x, peg.y, '#FFE75C', 8);

        if (peg.type === 'bomb') {
          // Chain explosion! Nested splash bombs
          peg.type = 'normal'; // switch off
          triggerSplashZone(peg.x, peg.y, 160, comboMultiplier);
        } else {
          const scoreDelta = Math.round(peg.scoreValue * comboMultiplier);
          setStats((prev) => ({ ...prev, score: prev.score + scoreDelta }));
          addFloatingScore(peg.x, peg.y - 20, `+${scoreDelta}`, '#FFE75C');
        }
      }
    });

    if (popCount > 0) {
      const splashScoreDelta = Math.round(popCount * 150 * comboMultiplier);
      addFloatingScore(centerX, centerY, `SPLASH BLAST +${splashScoreDelta}!`, '#3DE4FF');
    }
  };

  // Core gameplay loop / frame ticker
  useEffect(() => {
    let animId: number;

    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Core integration tick updater
    const updatePhysics = () => {
      const state = stateRef.current;
      state.gameTick++;

      // Dynamic difficulty: as the player's score increases, we increase speed/gravity scaling (up to 2.0x)
      const scoreDiffFactor = 1.0 + Math.min(1.0, stats.score / 5000);

      // Handle pause state
      if (gameState === 'paused') {
        if (state.mouseRipples) {
          for (let i = state.mouseRipples.length - 1; i >= 0; i--) {
            const r = state.mouseRipples[i];
            r.radius += r.speed;
            r.alpha -= 0.02;
            if (r.alpha <= 0) {
              state.mouseRipples.splice(i, 1);
            }
          }
        }
        return;
      }

      // Update mouse ripples
      if (state.mouseRipples) {
        for (let i = state.mouseRipples.length - 1; i >= 0; i--) {
          const r = state.mouseRipples[i];
          r.radius += r.speed;
          r.alpha -= 0.02;
          if (r.alpha <= 0) {
            state.mouseRipples.splice(i, 1);
          }
        }
      }

      // Increment spawn timer if applicable (accelerated by score difficulty multiplier)
      const diffSetting = DIFFICULTY_SETTINGS[difficulty];
      if (diffSetting.spawnTimerMax > 0 && gameState === 'playing' && !state.activeBubble) {
        state.spawnTimer += scoreDiffFactor;
        if (state.spawnTimer >= diffSetting.spawnTimerMax) {
          state.spawnTimer = 0;
          shiftGridDown();
        }
      }

      // Sync spawn progress percentage to React state on a throttling interval (every 10 frames)
      if (state.gameTick % 10 === 0) {
        if (diffSetting.spawnTimerMax > 0) {
          setSpawnPercent(Math.min(100, (state.spawnTimer / diffSetting.spawnTimerMax) * 100));
        } else {
          setSpawnPercent(0);
        }
      }

      // 1. UPDATE ACTIVE MOBILE BUBBLE (Fired)
      if (state.activeBubble) {
        const ab = state.activeBubble;
        
        // Apply tiny wind friction/air resistance
        ab.vx *= 0.998;
        ab.vy *= 0.998;

        // Gravity curve pulls downward based on config, difficulty mode, and dynamically escalates with score
        ab.vy += activeLevelConfig.gravityY * DIFFICULTY_SETTINGS[difficulty].speedMultiplier * scoreDiffFactor;

        // Step coordinates
        ab.x += ab.vx;
        ab.y += ab.vy;

        // Accumulate beautiful visual trail
        ab.trail.push({ x: ab.x, y: ab.y });
        if (ab.trail.length > 12) {
          ab.trail.shift();
        }

        // BOUNDARY WALL COLLISIONS
        // Left wall cushion
        if (ab.x - ab.radius < 0) {
          ab.x = ab.radius;
          ab.vx = -ab.vx * activeLevelConfig.bounceElasticity;
          gameAudio.playBounce(Math.abs(ab.vx) / 8);
          ab.bounceCount++;
        }
        // Right wall cushion
        else if (ab.x + ab.radius > CANVAS_WIDTH) {
          ab.x = CANVAS_WIDTH - ab.radius;
          ab.vx = -ab.vx * activeLevelConfig.bounceElasticity;
          gameAudio.playBounce(Math.abs(ab.vx) / 8);
          ab.bounceCount++;
        }
        // Top boundary cushion (bounce if moving fast, snap triggers if landing slow or at edge)
        if (ab.y - ab.radius < 0) {
          ab.y = ab.radius;
          ab.vy = -ab.vy * activeLevelConfig.bounceElasticity;
          gameAudio.playBounce(Math.abs(ab.vy) / 8);
          ab.bounceCount++;
        }

        // PEG COLLISIONS
        state.pegs.forEach((peg) => {
          const dx = ab.x - peg.x;
          const dy = ab.y - peg.y;
          const dist = Math.hypot(dx, dy);
          const minDist = ab.radius + peg.radius;

          if (dist < minDist) {
            // Normal collision vectors
            const nx = dx / dist;
            const ny = dy / dist;

            // Penetration resolution
            ab.x = peg.x + nx * minDist;
            ab.y = peg.y + ny * minDist;

            // Relative velocity along normal
            const rVelocityNormal = ab.vx * nx + ab.vy * ny;

            if (rVelocityNormal < 0) { // moving towards each other
              // Rubbery Bounce and friction parameters
              const bounciness = 0.85; // Rubbery bounciness/rebound
              const friction = 0.90;   // Rubbery tangential friction

              // Tangent vector
              const tx = -ny;
              const ty = nx;

              // Tangential velocity component
              const rVelocityTangent = ab.vx * tx + ab.vy * ty;

              // Swirl / rolling effect: add a slight rolling impulse that guides
              // the bubble along the curvature of the peg for a natural swirl
              const swirlStrength = 0.45;
              const swirlDirection = rVelocityTangent > 0 ? 1 : -1;
              const swirledTangentVelocity = rVelocityTangent * friction + swirlDirection * swirlStrength;

              // Reconstruct velocity (normal rebound + tangential slide & swirl)
              ab.vx = nx * (-rVelocityNormal * bounciness) + tx * swirledTangentVelocity;
              ab.vy = ny * (-rVelocityNormal * bounciness) + ty * swirledTangentVelocity;

              // Play bumper chimes/taps
              const strength = Math.hypot(ab.vx, ab.vy) / 12;
              gameAudio.playBounce(Math.max(0.1, Math.min(strength, 1.2)));

              // Trigger peg deformation wiggle variables
              peg.hitCount++;
              peg.wiggleAngle = (Math.random() - 0.5) * 0.4;
              peg.wiggleTime = 15;

              // If peg is special bomb, explode instantly on impact!
              if (peg.type === 'bomb') {
                peg.type = 'normal'; // switch peg type to standard after popping
                triggerSplashZone(peg.x, peg.y, 160);
              }

              // Earn points
              setStats((p) => ({ ...p, score: p.score + peg.scoreValue }));
              addFloatingScore(peg.x, peg.y - 12, `+${peg.scoreValue}`, peg.type === 'bouncy' ? '#3DE4FF' : '#FFA65C');
              
              // Spawn impact sparkle sparks
              spawnExplosionParticles(peg.x, peg.y, peg.type === 'bouncy' ? '#3DE4FF' : '#FFE75C', 6);
              ab.bounceCount++;
            }
          }
        });

        // RESOLVE BUBBLE GRID COLLISION & LANDING
        let hasCollidedWithOtherBubble = false;
        let collisionTarget: BubbleNode | null = null;

        for (let r = 0; r < HEX_GRID_ROWS; r++) {
          for (let c = 0; c < HEX_GRID_COLS; c++) {
            const b = state.bubbleGrid[r][c];
            if (b) {
              const dist = Math.hypot(ab.x - b.x, ab.y - b.y);
              if (dist < ab.radius + b.radius - 2) {
                hasCollidedWithOtherBubble = true;
                collisionTarget = b;
                break;
              }
            }
          }
          if (hasCollidedWithOtherBubble) break;
        }

        // Bouncy collision rule:
        // We bounce off other bubbles if we are traveling at reasonable speed!
        // When we slow down, we land/snap. Or, if we accumulate too many bounces, we snap to avoid getting stuck forever in pegs.
        const speed = Math.hypot(ab.vx, ab.vy);

        if (hasCollidedWithOtherBubble && collisionTarget) {
          if (speed > 4.5 && ab.bounceCount < 4) {
            // Elastic rebound off stationary bubble
            const dx = ab.x - collisionTarget.x;
            const dy = ab.y - collisionTarget.y;
            const dist = Math.hypot(dx, dy);
            
            const nx = dx / dist;
            const ny = dy / dist;

            // Restructure coords
            ab.x = collisionTarget.x + nx * (ab.radius + collisionTarget.radius);

            const rVelNormal = ab.vx * nx + ab.vy * ny;
            if (rVelNormal < 0) {
              const impulse = -(1 + activeLevelConfig.bounceElasticity) * rVelNormal;
              ab.vx += impulse * nx;
              ab.vy += impulse * ny;

              gameAudio.playBounce(0.35);

              // Wiggle target node and its direct neighbors rubberily!
              collisionTarget.wiggleDx = nx * 3.5;
              collisionTarget.wiggleDy = ny * 3.5;
              collisionTarget.wiggleDecay = 0.88;

              getNeighbors(collisionTarget.gridY, collisionTarget.gridX).forEach((nb) => {
                const neighborNode = state.bubbleGrid[nb.r][nb.c];
                if (neighborNode) {
                  neighborNode.wiggleDx = nx * 1.8;
                  neighborNode.wiggleDy = ny * 1.8;
                  neighborNode.wiggleDecay = 0.90;
                }
              });
              ab.bounceCount++;
            }
          } else {
            // Snapping "landing" trigger
            ab.isSticky = true;
          }
        }

        // Sticky trigger: landing/snapping logic
        if (ab.isSticky || ab.y < BUBBLE_RADIUS * 2 + 50 || ab.bounceCount > ab.maxBouncesAllowed || speed < 0.8) {
          // Find closest empty cell on hexagonal grid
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

            // Register bubble into grid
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

            // Perform Group Cluster match search
            const cluster = findMatchCluster(r, c, ab.colorName);

            if (cluster.length >= 3) {
              // BLAST Pop!
              const popMediansX = cluster.reduce((sum, cl) => sum + state.bubbleGrid[cl.r][cl.c]!.x, 0) / cluster.length;
              const popMediansY = cluster.reduce((sum, cl) => sum + state.bubbleGrid[cl.r][cl.c]!.y, 0) / cluster.length;

              // Increment combo
              const nextCombo = comboCount + 1;
              setComboCount(nextCombo);

              // Calculate multiplier based on combo count (1.0 base, adds 0.5 per consecutive rapid cluster pop)
              const comboMultiplier = 1.0 + (nextCombo - 1) * 0.5;

              // Pop direct cluster nodes
              cluster.forEach((cell) => {
                popBubble(cell.r, cell.c, false, comboMultiplier);
              });

              // Activate SPLASH ZONE to blast surrounding items!
              const splashRadius = 145; // wide splash area
              triggerSplashZone(popMediansX, popMediansY, splashRadius, comboMultiplier);

              // Cleanup orphan floating bubble locks
              resolveFloatingBubbles(comboMultiplier);

              // Spawn dynamic floating combo text on canvas if we have a combo!
              if (nextCombo > 1) {
                addFloatingScore(popMediansX, popMediansY - 45, `COMBO x${nextCombo}!`, '#FFE75C');
              }
            } else {
              // Reset combo on mismatch
              setComboCount(0);

              // No pop. Wiggle the landing neighbor node column structure on snapping
              const landingNode = state.bubbleGrid[r][c];
              if (landingNode) {
                landingNode.wiggleDx = (Math.random() - 0.5) * 5;
                landingNode.wiggleDy = 4.0;
              }
            }

            // Reset active mobile shot
            state.activeBubble = null;
          } else {
            // Out of bounds drop, clear shot safely
            state.activeBubble = null;
          }
        }
      }

      // 2. UPDATE FALLING BUBBLES (Cascading falling nodes)
      for (let i = state.fallingBubbles.length - 1; i >= 0; i--) {
        const fb = state.fallingBubbles[i];
        
        // Dynamic difficulty: gravity speed increases as score increases
        fb.vy += 0.22 * scoreDiffFactor;
        fb.vx *= 0.995;

        fb.x += fb.vx;
        fb.y += fb.vy;
        fb.rotation += fb.rotSpeed;

        // Bouncing off boundary cushions
        if (fb.x - fb.radius < 0) {
          fb.x = fb.radius;
          fb.vx = -fb.vx * 0.75;
          gameAudio.playBounce(0.2);
        } else if (fb.x + fb.radius > CANVAS_WIDTH) {
          fb.x = CANVAS_WIDTH - fb.radius;
          fb.vx = -fb.vx * 0.75;
          gameAudio.playBounce(0.2);
        }

        // Bouncing off pegs on the way down! Yields major bonus bounce-scores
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
              // Rubbery Bounce and friction parameters
              const bounciness = 0.75;
              const friction = 0.88;
              
              const tx = -ny;
              const ty = nx;
              
              const speedTangent = fb.vx * tx + fb.vy * ty;
              const swirlStrength = 0.6;
              const swirlDirection = speedTangent > 0 ? 1 : -1;
              const swirledTangentVelocity = speedTangent * friction + swirlDirection * swirlStrength;

              fb.vx = nx * (-speedNormal * bounciness) + tx * swirledTangentVelocity;
              fb.vy = ny * (-speedNormal * bounciness) + ty * swirledTangentVelocity;

              peg.wiggleTime = 10;
              peg.hitCount++;
              
              gameAudio.playBounce(0.25);

              // Incidental scoring
              setStats((p) => ({ ...p, score: p.score + 50 }));
              addFloatingScore(fb.x, fb.y, "+50 BOUNCE!", '#3DE4FF');
            }
          }
        });

        // Handle falling off screen into Scoring buckets!
        if (fb.y - fb.radius > CANVAS_HEIGHT - 65) {
          let bucketHit: ScoreBucket | null = null;
          
          state.scoreBuckets.forEach((bucket) => {
            if (fb.x >= bucket.xStart && fb.x <= bucket.xEnd) {
              bucketHit = bucket;
            }
          });

          if (bucketHit) {
            const bh: ScoreBucket = bucketHit;
            bh.pulseTime = 15;
            
            // Apply score
            setStats((p) => ({ ...p, score: p.score + bh.scoreValue }));
            
            // Pop nice score tag with particle stream
            addFloatingScore(fb.x, CANVAS_HEIGHT - 80, `+${bh.scoreValue} GOAL!`, bh.color);
            spawnExplosionParticles(fb.x, CANVAS_HEIGHT - 50, bh.color, 12);
            
            // Melodic cascade sound
            gameAudio.playChime(4); 
          }

          // Remove
          state.fallingBubbles.splice(i, 1);
        }
      }

      // 3. UPDATE PARTICLES & FLOATING VISUALS
      for (let i = state.particles.length - 1; i >= 0; i--) {
        const p = state.particles[i];
        p.vy += 0.08; // drift downward
        p.x += p.vx;
        p.y += p.vy;
        p.alpha -= 0.035;
        p.radius *= 0.98;
        if (p.alpha <= 0 || p.radius <= 0.4) {
          state.particles.splice(i, 1);
        }
      }

      // Update splash ring pulse effects
      for (let i = state.splashEffects.length - 1; i >= 0; i--) {
        const s = state.splashEffects[i];
        s.progress += 0.045;
        s.radius = s.maxRadius * Math.sin(s.progress * Math.PI / 2);
        if (s.progress >= 1.0) {
          state.splashEffects.splice(i, 1);
        }
      }

      // Update scores
      for (let i = state.floatingScores.length - 1; i >= 0; i--) {
        const fs = state.floatingScores[i];
        fs.y -= 1.2;
        fs.age++;
        if (fs.age > 45) {
          state.floatingScores.splice(i, 1);
        }
      }

      // 4. DECAY PEG WIGGLES & ROTATIONS
      state.pegs.forEach((peg) => {
        if (peg.wiggleTime > 0) {
          peg.wiggleTime--;
          peg.wiggleAngle *= -0.85; // resonant pendulum swing back & forth
        } else {
          peg.wiggleAngle = 0;
        }
      });

      // Decay grid bubble displacement wiggles
      for (let r = 0; r < HEX_GRID_ROWS; r++) {
        for (let c = 0; c < HEX_GRID_COLS; c++) {
          const b = state.bubbleGrid[r][c];
          if (b) {
            b.wiggleX += b.wiggleDx;
            b.wiggleY += b.wiggleDy;

            // Decay displacement
            b.wiggleDx *= b.wiggleDecay;
            b.wiggleDy *= b.wiggleDecay;
            b.wiggleX *= b.wiggleDecay;
            b.wiggleY *= b.wiggleDecay;
          }
        }
      }

      // Decay bucket pulses
      state.scoreBuckets.forEach((b) => {
        if (b.pulseTime > 0) b.pulseTime--;
      });

      // 5. EVALUATE GAME VICTORY & GAME OVER CONDITIONS
      let bubbleCountLeft = 0;
      for (let r = 0; r < HEX_GRID_ROWS; r++) {
        for (let c = 0; c < HEX_GRID_COLS; c++) {
          if (state.bubbleGrid[r][c] !== null) {
            bubbleCountLeft++;
          }
        }
      }

      if (bubbleCountLeft === 0 && gameState === 'playing' && state.fallingBubbles.length === 0) {
        setGameState('victory');
        gameAudio.playChime(6);
        recordClearTime(timeLeft);
      } else if (stats.remainingAmmo === 0 && !state.activeBubble && state.fallingBubbles.length === 0 && gameState === 'playing') {
        // Evaluate if any further cascades exist; if none, trigger game over!
        setTimeout(() => {
          setGameState('game_over');
        }, 1200);
      }
    };

    // Draw frame graphics
    const renderGraphics = () => {
      const state = stateRef.current;
      
      // Reset canvas matrix
      ctx.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

      // A. DRAW BOARD BACKGROUND & ACCENTS
      const bgGrad = ctx.createLinearGradient(0, 0, 0, CANVAS_HEIGHT);
      bgGrad.addColorStop(0, '#111726');   // deep night
      bgGrad.addColorStop(0.5, '#0E111B'); 
      bgGrad.addColorStop(1, '#080A10');   
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

      // Draw modern vertical border lines
      ctx.strokeStyle = '#1E293B';
      ctx.lineWidth = 4;
      ctx.strokeRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

      // Grid background line highlights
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

      // Draw subtle interactive mouse hover ripples on background
      if (state.mouseRipples) {
        state.mouseRipples.forEach((r) => {
          ctx.save();
          ctx.strokeStyle = `rgba(165, 180, 252, ${r.alpha})`; // soft indigo highlight
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(r.x, r.y, r.radius, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        });
      }

      // Draw subtle ceiling grid line
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, 45);
      ctx.lineTo(CANVAS_WIDTH, 45);
      ctx.stroke();

      // B. DRAW STATIONARY BUBBLE NODES IN THE GRID
      for (let r = 0; r < HEX_GRID_ROWS; r++) {
        for (let c = 0; c < HEX_GRID_COLS; c++) {
          const b = state.bubbleGrid[r][c];
          if (b) {
            const visualX = b.x + b.wiggleX;
            const visualY = b.y + b.wiggleY;

            drawGlobe(ctx, visualX, visualY, b.radius, b.colorName);
          }
        }
      }

      // C. DRAW PEGS (Obstacles)
      state.pegs.forEach((peg) => {
        ctx.save();
        ctx.translate(peg.x, peg.y);
        ctx.rotate(peg.wiggleAngle);

        // Circular glossy bumper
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
          // Flame blinking red bumper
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

        // Inner glowing core dot
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(-2, -2, 2.5, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
      });

      // D. DRAW TRAIL & MOBILE ACTIVE BUBBLE
      if (state.activeBubble) {
        const ab = state.activeBubble;

        // Render lovely fading trail
        ab.trail.forEach((t, i) => {
          const ratio = (i + 1) / ab.trail.length;
          ctx.fillStyle = BUBBLE_COLORS[ab.colorName]?.glow || 'white';
          ctx.globalAlpha = ratio * 0.25;
          ctx.beginPath();
          ctx.arc(t.x, t.y, ab.radius * (0.6 + ratio * 0.4), 0, Math.PI * 2);
          ctx.fill();
        });
        ctx.globalAlpha = 1.0;

        // Draw active mobile ball
        drawGlobe(ctx, ab.x, ab.y, ab.radius, ab.colorName);
      }

      // E. DRAW AIM TRAJECTORY DOTTED PREVIEW LINE (Multi-bounce raycast!)
      if (!state.activeBubble && gameState === 'playing' && stats.remainingAmmo > 0) {
        ctx.save();
        ctx.setLineDash([5, 8]);
        ctx.strokeStyle = BUBBLE_COLORS[currentBubbleColor]?.value || 'rgba(255,255,255,0.4)';
        ctx.shadowColor = BUBBLE_COLORS[currentBubbleColor]?.glow || 'rgba(255,255,255,0.2)';
        ctx.shadowBlur = 10;
        ctx.lineWidth = 3.5;

        let rayX = CANVAS_WIDTH / 2;
        let rayY = CANVAS_HEIGHT - 70;
        let rayVx = Math.cos(shooterAngle) * 9.0;
        let rayVy = Math.sin(shooterAngle) * 9.0;

        ctx.beginPath();
        ctx.moveTo(rayX, rayY);

        // Pre-simulate bubble bounces to render real pathway!
        let simSteps = 60;
        let hitAnchor = false;

        for (let step = 0; step < simSteps; step++) {
          rayVy += activeLevelConfig.gravityY; // simulated gravity curve
          rayX += rayVx;
          rayY += rayVy;

          // Wall cushion collision
          if (rayX - BUBBLE_RADIUS < 0) {
            rayX = BUBBLE_RADIUS;
            rayVx = -rayVx * activeLevelConfig.bounceElasticity;
          } else if (rayX + BUBBLE_RADIUS > CANVAS_WIDTH) {
            rayX = CANVAS_WIDTH - BUBBLE_RADIUS;
            rayVx = -rayVx * activeLevelConfig.bounceElasticity;
          }

          // Peg colliders inside ray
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

          // Draw step point
          ctx.lineTo(rayX, rayY);

          // Break tracing if ray reaches header boundary
          if (rayY < BUBBLE_RADIUS + 45) {
            break;
          }
        }

        ctx.stroke();
        ctx.restore();

        // Trace a soft landing target circle preview
        ctx.fillStyle = 'rgba(255,255,255,0.12)';
        ctx.strokeStyle = BUBBLE_COLORS[currentBubbleColor]?.value || 'white';
        ctx.lineWidth = 1;
        ctx.setLineDash([]);
        ctx.beginPath();
        ctx.arc(rayX, Math.max(BUBBLE_RADIUS + 60, rayY), BUBBLE_RADIUS, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      // F. DRAW FALLING CASCADING BUBBLES
      state.fallingBubbles.forEach((fb) => {
        ctx.save();
        ctx.translate(fb.x, fb.y);
        ctx.rotate(fb.rotation);

        // Render slightly rubbery squash during vertical descent
        const squashFactorX = 1.0 + Math.abs(fb.vx) * 0.015;
        const squashFactorY = 1.0 - Math.abs(fb.vy) * 0.015;
        ctx.scale(squashFactorX, squashFactorY);

        drawGlobe(ctx, 0, 0, fb.radius, fb.colorName);
        ctx.restore();
      });

      // G. DRAW SPLASH ZONE EXPLOSION RINGS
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

      // H. DRAW PARTICLES
      state.particles.forEach((p) => {
        ctx.fillStyle = p.color;
        ctx.globalAlpha = p.alpha;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.globalAlpha = 1.0;

      // I. DRAW BOTTOM SCORE BUCKETS
      state.scoreBuckets.forEach((b) => {
        // Draw glass pocket dividing panel lines
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.15)';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(b.xStart, CANVAS_HEIGHT - 65);
        ctx.lineTo(b.xStart, CANVAS_HEIGHT);
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(b.xEnd, CANVAS_HEIGHT - 65);
        ctx.lineTo(b.xEnd, CANVAS_HEIGHT);
        ctx.stroke();

        // Draw rubbery pocket base glows on score drops
        const isPulse = b.pulseTime > 0;
        ctx.fillStyle = isPulse ? b.color : 'rgba(30, 41, 59, 0.45)';
        ctx.globalAlpha = isPulse ? 0.35 : 0.15;
        ctx.fillRect(b.xStart + 3, CANVAS_HEIGHT - 50, (b.xEnd - b.xStart) - 6, 46);
        ctx.globalAlpha = 1.0;

        ctx.strokeStyle = isPulse ? b.color : 'rgba(255, 255, 255, 0.08)';
        ctx.strokeRect(b.xStart + 3, CANVAS_HEIGHT - 50, (b.xEnd - b.xStart) - 6, 46);

        // Score labeling text
        ctx.fillStyle = isPulse ? '#FFFFFF' : '#94A3B8';
        ctx.font = isPulse ? '900 15px "JetBrains Mono"' : 'bold 12px "JetBrains Mono"';
        ctx.textAlign = 'center';
        ctx.fillText(b.label, (b.xStart + b.xEnd) / 2, CANVAS_HEIGHT - 18);
      });

      // J. DRAW FLOATING RISING TEXT INDICATORS
      state.floatingScores.forEach((fs) => {
        ctx.fillStyle = fs.color;
        
        ctx.font = '900 13px "JetBrains Mono"';
        ctx.textAlign = 'center';
        ctx.shadowColor = 'black';
        ctx.shadowBlur = 4;
        ctx.fillText(fs.text, fs.x, fs.y);
        ctx.shadowBlur = 0; // reset
      });

      // K. DRAW SHOOTER AMMO QUEUE & NOZZLE
      const nozzleCenterX = CANVAS_WIDTH / 2;
      const nozzleCenterY = CANVAS_HEIGHT - 70;

      // Draw shiny mechanical rotating Turret base
      ctx.strokeStyle = '#1E293B';
      ctx.lineWidth = 4;
      ctx.fillStyle = '#0F172A';
      ctx.beginPath();
      ctx.arc(nozzleCenterX, nozzleCenterY, 32, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Drawer indicator light matching queued ball color
      const shooterColor = BUBBLE_COLORS[currentBubbleColor] || BUBBLE_COLORS.pink;
      ctx.strokeStyle = shooterColor.value;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(nozzleCenterX, nozzleCenterY, 20, 0, Math.PI * 2);
      ctx.stroke();

      // Turret metallic aiming snout pointer
      ctx.save();
      ctx.translate(nozzleCenterX, nozzleCenterY);
      ctx.rotate(shooterAngle);

      // Gradient snout barrel draw
      const snoutGrad = ctx.createLinearGradient(0, -8, 45, -8);
      snoutGrad.addColorStop(0, '#1E293B');
      snoutGrad.addColorStop(1, '#334155');
      ctx.fillStyle = snoutGrad;
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 1.5;

      ctx.beginPath();
      ctx.moveTo(0, -9);
      ctx.lineTo(44, -5);
      ctx.lineTo(44, 5);
      ctx.lineTo(0, 9);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Draw aiming laser tip light
      ctx.fillStyle = shooterColor.value;
      ctx.beginPath();
      ctx.arc(44, 0, 3, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();

      // Loaded current sphere center
      if (!state.activeBubble && stats.remainingAmmo > 0) {
        drawGlobe(ctx, nozzleCenterX, nozzleCenterY, 15, currentBubbleColor);
      }
    };

    // Low-overhead standard high-contrast 3D pastel ball renderer
    const drawGlobe = (context: CanvasRenderingContext2D, x: number, y: number, r: number, colorName: string) => {
      const col = BUBBLE_COLORS[colorName] || BUBBLE_COLORS.pink;
      context.save();
      
      // Outer bubble glow shadows
      context.shadowColor = col.glow;
      context.shadowBlur = 12;

      // Primary radial color gradient
      const sphereGrad = context.createRadialGradient(
        x - r * 0.3, y - r * 0.3, r * 0.1,
        x, y, r
      );
      sphereGrad.addColorStop(0, col.gradientStart);
      sphereGrad.addColorStop(0.7, col.value);
      sphereGrad.addColorStop(1, col.gradientEnd);

      context.fillStyle = sphereGrad;
      context.beginPath();
      context.arc(x, y, r, 0, Math.PI * 2);
      context.fill();

      // Clear glow shadow before boundary overlay
      context.shadowBlur = 0;

      // Bubble glossy reflection highlight glaze
      context.fillStyle = 'rgba(255, 255, 255, 0.4)';
      context.beginPath();
      context.arc(x - r * 0.32, y - r * 0.32, r * 0.28, 0, Math.PI * 2);
      context.fill();

      // Ultra-fine rim flare outline
      context.strokeStyle = 'rgba(255, 255, 255, 0.25)';
      context.lineWidth = 1;
      context.beginPath();
      context.arc(x, y, r - 0.5, 0, Math.PI * 2);
      context.stroke();

      context.restore();
    };

    // Recursive animator loop
    const frame = () => {
      updatePhysics();
      renderGraphics();
      animId = requestAnimationFrame(frame);
    };

    // Run
    animId = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(animId);
    };
  }, [stats.remainingAmmo, shooterAngle, currentBubbleColor, nextBubbleColor, currentLevelIdx, gameState]);

  // Track cursor position to pivot shooter turret angles
  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    const serverX = e.clientX - rect.left;
    const serverY = e.clientY - rect.top;

    stateRef.current.mousePos = { x: serverX, y: serverY };

    // Spawn subtle interactive hover ripples
    const state = stateRef.current;
    if (!state.mouseRipples) {
      state.mouseRipples = [];
    }

    const lastR = state.mouseRipples[state.mouseRipples.length - 1];
    const distSinceLast = lastR ? Math.hypot(serverX - lastR.x, serverY - lastR.y) : 999;

    if (distSinceLast > 35 && state.mouseRipples.length < 8) {
      state.mouseRipples.push({
        x: serverX,
        y: serverY,
        radius: 2,
        maxRadius: 25,
        alpha: 0.35,
        speed: 1.2
      });
    }
    
    // Core muzzle center coords
    const muzzleX = CANVAS_WIDTH / 2;
    const muzzleY = CANVAS_HEIGHT - 70;

    // Angle calculation
    const angle = Math.atan2(serverY - muzzleY, serverX - muzzleX);

    // Bound shooter rotation thresholds: prevent aiming straight down back towards user!
    // Angle needs to point upwards, so roughly in the range of -Math.PI to 0
    const boundedAngle = Math.max(-2.95, Math.min(-0.19, angle));
    setShooterAngle(boundedAngle);
  };

  // Switch level through manual UI index clicked
  const handleSelectLevel = (idx: number) => {
    gameAudio.playClick();
    setCurrentLevelIdx(idx);
  };

  return (
    <div className="w-full max-w-7xl mx-auto text-slate-100 flex flex-col md:p-4 mt-4 relative font-sans">
      
      {/* HEADER SECTION - adapted to Sleek Interface with Persistent Score Indicator */}
      <header className="flex flex-col md:flex-row justify-between items-center gap-4 mb-6 z-20 select-none">
        <div className="flex flex-wrap items-center gap-4 w-full md:w-auto">
          <div className="bg-white/5 backdrop-blur-xl border border-white/10 px-5 py-3 rounded-2xl shadow-2xl shadow-black/20">
            <span className="text-[10px] uppercase tracking-widest text-indigo-400 font-bold block mb-1 leading-none">
              Current Zone
            </span>
            <h2 className="text-xl md:text-2xl font-black tracking-tight uppercase italic text-white flex items-center gap-2">
              {activeLevelConfig.name} <span className="text-indigo-400 font-mono text-[16px] not-italic ml-1">0{currentLevelIdx + 1}</span>
            </h2>
          </div>

          {/* Persistent header score banner */}
          <div className="bg-slate-950/50 backdrop-blur-xl border border-pink-500/20 px-5 py-3 rounded-2xl shadow-2xl flex items-center gap-3">
            <div className="flex flex-col">
              <span className="text-[10px] uppercase tracking-widest text-[#FF7597] font-black block mb-1.5 leading-none flex items-center gap-1">
                <Sparkles className="w-3 h-3 text-[#FF7597] animate-pulse" /> Persistent Score
              </span>
              <div className="text-xl font-bold text-white font-mono tracking-widest flex items-center gap-1.5 leading-none">
                <span className="text-pink-400 text-sm">❖</span>
                <AnimatePresence mode="popLayout" initial={false}>
                  <motion.span
                    key={stats.score}
                    initial={{ scale: 1.35, color: '#3DE4FF' }}
                    animate={{ scale: 1.0, color: '#FFFFFF' }}
                    transition={{ type: "spring", stiffness: 350, damping: 15 }}
                    className="inline-block"
                  >
                    {stats.score.toLocaleString()}
                  </motion.span>
                </AnimatePresence>
              </div>
            </div>
          </div>

          {/* Persistent header Local Best banner */}
          <div className="bg-slate-950/50 backdrop-blur-xl border border-yellow-500/20 px-5 py-3 rounded-2xl shadow-2xl flex items-center gap-3">
            <div className="flex flex-col">
              <span className="text-[10px] uppercase tracking-widest text-[#FFE75C] font-black block mb-1.5 leading-none flex items-center gap-1">
                <Award className="w-3.5 h-3.5 text-[#FFE75C]" /> Local Best
              </span>
              <div className="text-xl font-bold text-white font-mono tracking-widest flex items-center gap-1.5 leading-none">
                <span className="text-yellow-400 text-sm">★</span>
                <span className="inline-block">
                  {localBest.toLocaleString()}
                </span>
              </div>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between md:justify-end gap-4 w-full md:w-auto">
          <div className="text-right mr-2 hidden sm:block">
            <span className="text-[10px] uppercase tracking-widest text-slate-400 font-bold block">
              Zone Code Vector
            </span>
            <span className="text-lg font-mono font-bold text-white tracking-widest">
              L{currentLevelIdx + 1} // ACTIVE
            </span>
          </div>
          
          {/* Sound Toggle UI Button */}
          <button
            onClick={handleToggleMute}
            className={`px-4 py-2 rounded-full font-bold shadow-lg cursor-pointer transition-all uppercase tracking-tighter text-xs flex items-center gap-1.5 border ${
              isMuted 
                ? 'bg-rose-500/10 border-rose-500/30 text-rose-400 hover:bg-rose-500/20 shadow-rose-500/5' 
                : 'bg-white/5 border-white/10 text-slate-300 hover:text-white hover:bg-white/10 hover:border-white/20'
            }`}
            title={isMuted ? "Unmute Sounds" : "Mute Sounds"}
            id="toggle_sounds_header_button"
          >
            {isMuted ? (
              <>
                <VolumeX className="w-3.5 h-3.5" />
                <span>Muted</span>
              </>
            ) : (
              <>
                <Volume2 className="w-3.5 h-3.5" />
                <span>Audio On</span>
              </>
            )}
          </button>

          <button
            onClick={() => {
              gameAudio.playClick();
              initLevel(currentLevelIdx);
            }}
            className="bg-gradient-to-r from-indigo-600 to-indigo-500 hover:from-indigo-500 hover:to-indigo-400 text-white px-5 py-2 rounded-full font-bold shadow-lg shadow-indigo-500/30 cursor-pointer transition-all uppercase tracking-tighter text-xs flex items-center gap-2 border border-indigo-400/30 hover:scale-105 active:scale-95"
            id="restart_game_action"
            title="Restart Game and reset board & score"
          >
            <RotateCcw className="w-4 h-4 stroke-[2.5]" />
            <span>Restart Game</span>
          </button>
        </div>
      </header>

      {/* THREE COLUMN GRID - adapted to Sleek Interface Layout */}
      <div className="flex flex-col lg:flex-row gap-8 w-full">
        
        {/* LEFT ASIDE (ASIDE 1) */}
        <aside className="w-full lg:w-64 flex flex-col gap-6 z-20 select-none">
          
          {/* Main Stats container */}
          <div className="bg-white/5 backdrop-blur-md border border-white/10 rounded-[32px] p-6 flex flex-col justify-between shadow-2xl min-h-[300px]">
            <div>
              <span className="text-[10px] text-slate-400 uppercase font-black tracking-widest block mb-1">
                Score
              </span>
              <div className="text-4xl font-black text-transparent bg-clip-text bg-gradient-to-br from-pink-400 via-indigo-400 to-sky-400 tracking-tight glow-pink">
                {stats.score.toLocaleString()}
              </div>
              <div className="flex flex-wrap gap-1.5 mt-2">
                <div className="bg-indigo-500/20 text-indigo-300 text-[10px] font-bold px-2.5 py-0.5 rounded-full w-fit">
                  BOUNCERS x{(1.0 + activeLevelConfig.bounceElasticity * 2).toFixed(1)}
                </div>
                {comboCount > 0 && (
                  <motion.div
                    initial={{ scale: 0.8, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    className="bg-yellow-500/20 text-yellow-300 border border-yellow-500/30 text-[10px] font-bold px-2.5 py-0.5 rounded-full w-fit flex items-center gap-1"
                  >
                    <Sparkles className="w-3 h-3 text-yellow-300 animate-pulse" />
                    <span>Combo x{comboCount} ({Math.round((1.0 + (comboCount - 1) * 0.5) * 100)}%)</span>
                  </motion.div>
                )}
              </div>
            </div>

            <div className="space-y-4 mt-6">
              
              {/* Ammo energy bar tracker */}
              <div className="p-3 bg-white/5 rounded-2xl border border-white/5">
                <div className="flex justify-between text-[10px] font-bold mb-2 uppercase">
                  <span>Sling Ammo</span>
                  <span className={stats.remainingAmmo <= 3 ? 'text-rose-500 animate-pulse font-extrabold' : 'text-slate-300'}>
                    {stats.remainingAmmo} / {activeLevelConfig.maxAmmo}
                  </span>
                </div>
                <div className="h-2 w-full bg-white/10 rounded-full overflow-hidden">
                  <div 
                    className="h-full bg-gradient-to-r from-orange-500 to-pink-500 transition-all duration-300"
                    style={{ width: `${Math.max(0, Math.min(100, (stats.remainingAmmo / activeLevelConfig.maxAmmo) * 100))}%` }}
                  />
                </div>
              </div>

              {/* Cascade Best Streak */}
              <div className="space-y-2">
                <span className="text-[10px] text-slate-500 uppercase font-bold tracking-widest">
                  Cascade Streak (Popped)
                </span>
                <div className="flex items-center justify-between">
                  <span className="text-lg font-mono font-bold text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 to-indigo-400">
                    {stats.maxCombo || 0}
                  </span>
                  <span className="text-[10px] text-slate-400">Sphere Cap</span>
                </div>
                <div className="flex gap-1">
                  {Array.from({ length: 5 }).map((_, i) => {
                    const activeCount = Math.min(Math.floor(stats.maxCombo / 2), 5);
                    const filled = i < activeCount;
                    return (
                      <div 
                        key={i} 
                        className={`h-1.5 flex-1 rounded-full transition-all duration-300 ${
                          filled ? 'bg-indigo-500 shadow-[0_0_8px_rgba(99,102,241,0.5)]' : 'bg-white/10'
                        }`} 
                      />
                    );
                  })}
                </div>
              </div>

            </div>
          </div>

          {/* Persistent Top-5 Leaderboard High Score Board */}
          <div className="bg-white/5 backdrop-blur-md border border-yellow-500/15 rounded-[32px] p-6 flex flex-col shadow-2xl">
            <span className="text-[10px] text-[#FFE75C] uppercase font-black tracking-widest block mb-4 flex items-center gap-1.5 leading-none">
              <Award className="w-4 h-4 text-yellow-400 animate-pulse" /> Persistent Top Cores
            </span>
            <div className="space-y-2 font-mono text-xs">
              {leaderboard.map((score, idx) => {
                const isCurrentSessionScore = score === stats.score && stats.score > 0;
                return (
                  <div
                    key={idx}
                    className={`flex items-center justify-between px-3.5 py-2 rounded-xl border transition-all duration-300 ${
                      idx === 0
                        ? 'bg-gradient-to-r from-yellow-500/10 to-transparent border-yellow-500/25 text-yellow-200 shadow-md shadow-yellow-500/5'
                        : isCurrentSessionScore
                        ? 'bg-indigo-500/20 border-indigo-500/40 text-white animate-pulse'
                        : 'bg-black/30 border-white/5 text-slate-400'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <span className={idx === 0 ? "text-yellow-400 font-extrabold" : "text-slate-500"}>
                        {idx + 1}.
                      </span>
                      {idx === 0 && <span className="text-xs">🏆</span>}
                      {isCurrentSessionScore && <span className="text-[8px] bg-indigo-500 text-white px-1 py-0.5 rounded uppercase font-bold animate-pulse leading-none">NOW</span>}
                    </div>
                    <span className="font-bold tracking-wider">{score.toLocaleString()}</span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Level selection and switcher list as 'Global Rank' replacement */}
          <div className="bg-white/5 border border-white/10 rounded-[32px] p-6 flex flex-col justify-between h-[310px]">
            <div>
              <span className="text-[10px] text-slate-400 uppercase font-black tracking-widest block mb-2">
                Zone Sectors
              </span>
              
              <div className="flex flex-col gap-1.5 overflow-y-auto max-h-[190px] pr-1">
                {PRESET_LEVELS.map((lvl, index) => {
                  const isActive = index === currentLevelIdx;
                  return (
                    <button
                      key={index}
                      onClick={() => handleSelectLevel(index)}
                      className={`w-full text-left p-2 rounded-xl border transition-all text-sm flex items-center justify-between ${
                        isActive 
                          ? 'bg-gradient-to-r from-indigo-500/20 to-indigo-500/10 text-white border-indigo-400/50 shadow-md translate-x-1' 
                          : 'bg-white/5 text-slate-400 border-white/5 hover:bg-white/10 hover:text-white'
                      }`}
                      id={`level_button_${index}`}
                    >
                      <span className="font-semibold text-xs truncate max-w-[130px]">{lvl.name}</span>
                      <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-black/40 border border-white/5">0{index + 1}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex items-center justify-between border-t border-white/5 pt-3 mt-2">
              <span className="text-[10px] text-slate-400 uppercase font-bold">Total Popped</span>
              <span className="text-sm font-mono font-bold text-pink-400">{stats.bubblesPopped} spheres</span>
            </div>
          </div>

        </aside>

        {/* CENTER STAGE (MAIN) */}
        <main className="flex-1 bg-black/40 rounded-[48px] border border-white/5 relative overflow-hidden flex flex-col items-center justify-center p-6 shadow-inner min-h-[500px]">
          <div className="absolute inset-0 opacity-[0.03] pointer-events-none" style={{ backgroundImage: 'radial-gradient(circle at 1px 1px, rgba(255,255,255,0.2) 1px, transparent 0)', backgroundSize: '32px 32px' }} />
          
          {/* Subheader overlay */}
          <div className="w-full flex flex-col sm:flex-row sm:items-center justify-between px-2 mb-3 gap-2 text-xs select-none z-10">
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 bg-emerald-400 rounded-full animate-pulse shadow-md" />
                <span className="font-mono text-slate-400 text-[10px] uppercase tracking-wider">Antigravity Simulation: Active</span>
              </div>
              
              <div className="flex items-center gap-1 bg-indigo-500/10 border border-indigo-500/20 px-2 py-0.5 rounded-md">
                <TrendingUp className="w-3.5 h-3.5 text-indigo-400" />
                <span className="font-mono text-[9px] text-indigo-300 uppercase">
                  Progression Lv.{Math.floor(stats.score / 500) + 1} (Speed +{Math.max(0, Math.round(((Math.floor(stats.score / 500) + 1) - 1) * 12))}%)
                </span>
              </div>
            </div>
            
            <button
              onClick={() => initLevel(currentLevelIdx)}
              className="flex items-center gap-1.5 py-1 px-3 rounded-lg border border-white/10 bg-white/5 text-slate-300 hover:text-white hover:bg-white/15 transition-all w-fit sm:w-auto"
              id="reset_viewport_action"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span className="font-mono text-[10px]">RESET CHASSIS</span>
            </button>
          </div>

          {/* Canvas container with sleek shadows */}
          <div className="relative rounded-3xl border border-white/10 overflow-hidden shadow-[0_0_50px_rgba(79,70,229,0.15)] bg-slate-950/90 w-full max-w-[580px]">
            
            {/* Prominent Gameplay HUD: Score & Countdown Timer */}
            <div className="bg-slate-900/90 backdrop-blur-md border-b border-white/10 px-4 py-3 flex items-center justify-between select-none z-10 relative">
              {/* Score Indicator */}
              <div className="flex items-center gap-2">
                <Sparkles className="w-3.5 h-3.5 text-pink-400" />
                <span className="text-[10px] font-mono uppercase tracking-widest text-slate-400 font-bold">SCORE:</span>
                <AnimatePresence mode="popLayout" initial={false}>
                  <motion.span
                    key={stats.score}
                    initial={{ scale: 1.25, color: '#3DE4FF' }}
                    animate={{ scale: 1.0, color: '#FFFFFF' }}
                    transition={{ type: "spring", stiffness: 350, damping: 15 }}
                    className="text-lg font-mono font-black text-white leading-none tracking-wider glow-indigo"
                  >
                    {stats.score.toLocaleString()}
                  </motion.span>
                </AnimatePresence>
              </div>

              {/* Countdown Timer */}
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-mono uppercase tracking-widest text-slate-400 font-bold">TIME LIMIT:</span>
                <div className={`px-3 py-1 rounded-lg flex items-center gap-1.5 font-mono font-bold text-xs transition-colors ${
                  timeLeft <= 15 
                    ? 'bg-rose-500/20 text-rose-400 border border-rose-500/30 animate-pulse' 
                    : 'bg-white/5 text-emerald-400 border border-white/5'
                }`}>
                  <span className={`w-1.5 h-1.5 rounded-full ${timeLeft <= 15 ? 'bg-rose-500 animate-ping' : 'bg-emerald-500'}`} />
                  <span>{Math.floor(timeLeft / 60)}:{(timeLeft % 60).toString().padStart(2, '0')}</span>
                </div>
              </div>

              {/* Action Controls */}
              <div className="flex items-center gap-2">
                {/* Sound Toggle */}
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    handleToggleMute();
                  }}
                  className={`p-1.5 rounded-lg border transition-all cursor-pointer ${
                    isMuted 
                      ? 'bg-rose-500/10 border-rose-500/20 text-rose-400 hover:bg-rose-500/20' 
                      : 'bg-white/5 border-white/10 text-slate-300 hover:text-white hover:bg-white/10'
                  }`}
                  title={isMuted ? "Unmute sounds" : "Mute sounds"}
                  id="hud_sound_toggle_button"
                >
                  {isMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                </button>

                {/* Pause Button */}
                {gameState === 'playing' && (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      gameAudio.playClick();
                      setGameState('paused');
                    }}
                    className="bg-white/5 border border-white/10 hover:border-indigo-400 hover:bg-white/10 text-slate-300 hover:text-white p-1.5 rounded-lg transition-all shadow-lg cursor-pointer"
                    title="Pause Game [Spacebar]"
                    id="hud_pause_button"
                  >
                    <Pause className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            <canvas
              ref={canvasRef}
              width={CANVAS_WIDTH}
              height={CANVAS_HEIGHT}
              onMouseMove={handleMouseMove}
              onClick={handleFireBubble}
              className="block cursor-crosshair w-full aspect-[29/38]"
            />

            {/* OVERLAY GAME STATES */}
            <AnimatePresence>
              
              {/* Paused Screen */}
              {gameState === 'paused' && (
                <motion.div 
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="absolute inset-0 bg-slate-950/80 backdrop-blur-md flex flex-col items-center justify-center p-6 text-center z-10"
                >
                  <div className="space-y-4 max-w-sm w-full">
                    <motion.div 
                      initial={{ scale: 0.5, y: 15 }}
                      animate={{ scale: 1.0, y: 0 }}
                      transition={{ type: 'spring', damping: 15 }}
                      className="p-4 bg-indigo-500/10 rounded-full border border-indigo-500/20 inline-block shadow-lg"
                    >
                      <Pause className="w-12 h-12 text-indigo-400 animate-pulse" />
                    </motion.div>
                    
                    <div className="space-y-1">
                      <h3 className="text-3xl font-black tracking-tight text-white uppercase italic">PROTOCOL PAUSED</h3>
                      <p className="text-xs text-slate-400">Tactical calculations suspended. Spacebar to resume.</p>
                    </div>

                    {/* SESSION STATS SUMMARY */}
                    <div className="bg-white/5 p-4 rounded-xl border border-white/10 text-left space-y-2 font-mono text-xs w-full max-w-xs mx-auto">
                      <div className="flex justify-between text-slate-400">
                        <span>CURRENT SCORE:</span>
                        <strong className="text-white text-sm font-bold">{stats.score.toLocaleString()}</strong>
                      </div>
                      <div className="flex justify-between text-slate-400">
                        <span>SPHERES POPPED:</span>
                        <strong className="text-pink-400 font-bold">{stats.bubblesPopped}</strong>
                      </div>
                      <div className="flex justify-between text-slate-400">
                        <span>SLINGS LAUNCHED:</span>
                        <strong className="text-indigo-400 font-bold">{stats.bubblesShot}</strong>
                      </div>
                      <div className="flex justify-between text-slate-400">
                        <span>MAX COMBO CHAIN:</span>
                        <strong className="text-amber-400 font-bold">{stats.maxCombo}x</strong>
                      </div>
                      <div className="flex justify-between text-slate-400">
                        <span>TIME REMAINING:</span>
                        <strong className={timeLeft <= 15 ? "text-rose-400 animate-pulse font-bold" : "text-emerald-400 font-bold"}>
                          {Math.floor(timeLeft / 60)}:{(timeLeft % 60).toString().padStart(2, '0')}
                        </strong>
                      </div>
                    </div>

                    <button
                      onClick={() => {
                        gameAudio.playClick();
                        setGameState('playing');
                      }}
                      className="w-full py-3 px-5 rounded-full bg-indigo-600 hover:bg-indigo-500 text-white font-bold transition-all flex items-center justify-center gap-2 text-sm shadow-lg shadow-indigo-500/30 font-mono uppercase cursor-pointer"
                      id="resume_game_overlay_button"
                    >
                      <Play className="w-4 h-4 fill-current" />
                      <span>RESUME VECTOR EMULATOR</span>
                    </button>
                  </div>
                </motion.div>
              )}

              {/* Victory Screen */}
              {gameState === 'victory' && (
                <motion.div 
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="absolute inset-0 bg-slate-950/90 backdrop-blur-md flex flex-col items-center justify-center p-6 text-center z-10"
                >
                  <div className="space-y-4 max-w-sm">
                    <motion.div 
                      initial={{ scale: 0.5, y: 15 }}
                      animate={{ scale: 1.0, y: 0 }}
                      transition={{ type: 'spring', damping: 15 }}
                      className="p-4 bg-emerald-500/10 rounded-full border border-emerald-500/20 inline-block shadow-lg"
                    >
                      <Award className="w-12 h-12 text-emerald-400 animate-bounce" />
                    </motion.div>
                    
                    <div className="space-y-1">
                      <h3 className="text-3xl font-black tracking-tight text-white uppercase italic">Level Complete!</h3>
                      <p className="text-xs text-slate-400">Sector successfully cleared with extreme elasticity cascades.</p>
                    </div>

                    <div className="bg-white/5 p-4 rounded-xl border border-white/10 text-left space-y-2">
                      <div className="flex justify-between text-xs text-slate-400">
                        <span>Cumulative Score:</span>
                        <strong className="text-indigo-400 font-mono">{stats.score.toLocaleString()}</strong>
                      </div>
                      <div className="flex justify-between text-xs text-slate-400">
                        <span>Puffs Cleaned:</span>
                        <strong className="text-pink-400 font-mono">{stats.bubblesPopped} spheres</strong>
                      </div>
                    </div>

                    <button
                      onClick={() => {
                        if (currentLevelIdx < PRESET_LEVELS.length - 1) {
                          setCurrentLevelIdx(currentLevelIdx + 1);
                        } else {
                          initLevel(0);
                        }
                      }}
                      className="w-full py-3 px-5 rounded-full bg-indigo-600 hover:bg-indigo-500 text-white font-bold transition-all flex items-center justify-center gap-2 text-sm shadow-lg shadow-indigo-500/30 font-mono uppercase"
                      id="next_level_button"
                    >
                      <span>{currentLevelIdx < PRESET_LEVELS.length - 1 ? 'LAUNCH NEXT VECTOR' : 'RESTART ALL CORES'}</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                </motion.div>
              )}

              {/* Defeat Screen */}
              {gameState === 'game_over' && (
                <motion.div 
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="absolute inset-0 bg-slate-950/90 backdrop-blur-md flex flex-col items-center justify-center p-6 text-center z-10"
                >
                  <div className="space-y-4 max-w-sm">
                    <motion.div 
                      initial={{ scale: 0.5, y: 15 }}
                      animate={{ scale: 1.0, y: 0 }}
                      transition={{ type: 'spring', damping: 15 }}
                      className="p-4 bg-rose-500/10 rounded-full border border-rose-500/20 inline-block shadow-lg animate-pulse"
                    >
                      <Flame className="w-12 h-12 text-rose-400" />
                    </motion.div>
                    
                    <div className="space-y-1">
                      <h3 className="text-3xl font-black tracking-tight text-white uppercase italic">
                        {timeLeft === 0 ? "TIME EXPIRED!" : "ENERGY DEPLETED!"}
                      </h3>
                      <p className="text-xs text-slate-400">
                        {timeLeft === 0 
                          ? "The quantum chronometer reached zero. Sector locked." 
                          : "No sling remaining. System core is offline."}
                      </p>
                    </div>

                    <div className="bg-white/5 p-4 rounded-xl border border-white/10 text-left space-y-2">
                      <div className="flex justify-between text-xs text-slate-400">
                        <span>Acquired Score:</span>
                        <strong className="text-indigo-400 font-mono">{stats.score.toLocaleString()}</strong>
                      </div>
                      <div className="flex justify-between text-xs text-slate-400">
                        <span>Defused spheres:</span>
                        <strong className="text-pink-400 font-mono">{stats.bubblesPopped}</strong>
                      </div>
                    </div>

                    <button
                      onClick={() => initLevel(currentLevelIdx)}
                      className="w-full py-3 px-5 rounded-full bg-gradient-to-r from-orange-500 to-rose-500 text-white font-bold transition-all flex items-center justify-center gap-2 text-sm shadow-lg shadow-orange-500/20 font-mono uppercase"
                      id="retry_level_button"
                    >
                      <RotateCcw className="w-4 h-4" />
                      <span>RETRY FLIGHT</span>
                    </button>
                  </div>
                </motion.div>
              )}

            </AnimatePresence>

          </div>
        </main>

        {/* RIGHT ASIDE (ASIDE 2) */}
        <aside className="w-full lg:w-64 flex flex-col gap-6 z-20 select-none">
          
          {/* Next Globe display box */}
          <div className="bg-white/5 border border-white/10 rounded-[32px] p-6 flex flex-col">
            <span className="text-[10px] text-slate-400 uppercase font-black tracking-widest block mb-4">
              Next Globe
            </span>
            
            <div className="flex flex-col items-center justify-center py-6 bg-black/40 rounded-2xl border border-white/5 relative">
              <div 
                className="w-16 h-16 rounded-full shadow-2xl relative transition-all duration-300"
                style={{
                  background: `linear-gradient(135deg, ${BUBBLE_COLORS[nextBubbleColor]?.gradientStart} 0%, ${BUBBLE_COLORS[nextBubbleColor]?.value} 70%, ${BUBBLE_COLORS[nextBubbleColor]?.gradientEnd} 100%)`,
                  boxShadow: `0 0 20px ${BUBBLE_COLORS[nextBubbleColor]?.glow}`
                }}
              >
                {/* Specular glass bubble reflect */}
                <div className="absolute top-2.5 left-3.5 w-6 h-3 bg-white/45 rounded-full blur-[0.8px] rotate-[-15deg]" />
              </div>
            </div>

            <div className="mt-4 flex items-center justify-between">
              <button
                onClick={handleSwapBubbles}
                className="w-full py-2 px-3 rounded-xl border border-indigo-500/20 bg-indigo-500/10 hover:bg-indigo-500/15 text-indigo-300 text-xs font-mono font-bold tracking-tight uppercase flex items-center justify-center gap-1.5 transition-all animate-pulse"
                id="swap_loaded_bubble"
              >
                <span>Swap Shell [Q]</span>
              </button>
            </div>
            
            <p className="mt-3 text-center text-[10px] text-indigo-300 font-mono tracking-widest uppercase">
              PROPERTIES: {BUBBLE_COLORS[nextBubbleColor]?.name}-BOUNCE
            </p>
          </div>

          {/* DIFFICULTY SELECTOR */}
          <div className="bg-white/5 border border-white/10 rounded-[32px] p-6 flex flex-col gap-4">
            <div>
              <span className="text-[10px] text-indigo-400 uppercase font-black tracking-widest block mb-1">
                Intensity Protocol
              </span>
              <p className="text-[10px] text-slate-400">
                Alters bubble descent speed timer, colors count, and shot launch velocity.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2">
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
                    className={`p-2.5 rounded-xl border transition-all flex flex-col items-start gap-1 cursor-pointer text-left ${
                      isSel 
                        ? 'bg-indigo-500/15 border-indigo-400 text-white shadow-lg' 
                        : 'bg-white/5 border-white/5 text-slate-400 hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    <span className="text-[10px] font-black uppercase tracking-tight">{setting.name}</span>
                    <span className="text-[8px] font-mono opacity-80 leading-none text-indigo-300/80">
                      {setting.colors.length} Colors
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Countdown / Descent Timer Visualized */}
            {DIFFICULTY_SETTINGS[difficulty].spawnTimerMax > 0 ? (
              <div className="p-3 bg-black/40 rounded-xl border border-white/5">
                <div className="flex justify-between items-center text-[10px] font-bold mb-1.5 uppercase">
                  <span className="text-[#FF7597] animate-pulse flex items-center gap-1.5 font-bold">
                    <Flame className="w-3.5 h-3.5 text-[#FF7597]" /> Seismic Descent
                  </span>
                  <span className="font-mono text-slate-300">
                    {Math.ceil(100 - spawnPercent)}%
                  </span>
                </div>
                <div className="h-1.5 w-full bg-white/10 rounded-full overflow-hidden">
                  <div 
                    className="h-full bg-gradient-to-r from-[#FF7597] to-[#FFA65C] transition-all duration-300"
                    style={{ width: `${spawnPercent}%` }}
                  />
                </div>
              </div>
            ) : (
              <div className="p-3 bg-indigo-950/20 rounded-xl border border-indigo-400/5 text-center">
                <span className="text-[9px] font-mono tracking-widest text-indigo-300 uppercase block font-bold">
                  CEILING DESCENT LOCKED
                </span>
                <span className="text-[8px] text-slate-500 block mt-1">
                  Relax and fire at your own leisure.
                </span>
              </div>
            )}
          </div>

          {/* Sound & Powerups controls styled like the Sleek designs */}
          <div className="flex-1 bg-white/5 border border-white/10 rounded-[32px] p-6 flex flex-col justify-between">
            <div>
              <span className="text-[10px] text-slate-400 uppercase font-black tracking-widest block mb-4">
                Emulation Tools
              </span>
              
              <div className="grid grid-cols-2 gap-3">
                
                {/* Audio trigger */}
                <button 
                  onClick={handleToggleMute}
                  className={`h-20 border rounded-2xl flex flex-col items-center justify-center cursor-pointer transition-all ${
                    isMuted 
                      ? 'bg-rose-500/10 border-rose-500/20 text-rose-300 hover:bg-rose-500/20' 
                      : 'bg-indigo-500/10 border-indigo-500/20 text-indigo-300 hover:bg-indigo-500/20'
                  }`}
                  id="sound_toggle_action"
                >
                  <span className="text-xl mb-1">{isMuted ? '🔇' : '🔊'}</span>
                  <span className="text-[8px] font-bold uppercase tracking-wider">{isMuted ? 'Muted' : 'Sound'}</span>
                </button>

                {/* Instant Splash Area Help */}
                <div className="h-20 bg-white/5 border border-white/5 rounded-2xl flex flex-col items-center justify-center opacity-50">
                  <span className="text-xl mb-1">☄️</span>
                  <span className="text-[8px] font-bold uppercase text-slate-400 tracking-wider">Physics</span>
                </div>

                <div 
                  onClick={() => {
                    gameAudio.playClick();
                    initLevel(currentLevelIdx);
                  }}
                  className="h-20 bg-pink-500/10 border border-pink-500/20 rounded-2xl flex flex-col items-center justify-center cursor-pointer hover:bg-pink-500/20 transition-all"
                >
                  <span className="text-xl mb-1">🌀</span>
                  <span className="text-[8px] font-bold uppercase tracking-wider">Restart</span>
                </div>

                <div className="h-20 bg-emerald-500/10 border border-emerald-500/20 rounded-2xl flex flex-col items-center justify-center cursor-pointer hover:bg-emerald-500/20 transition-all group">
                  <span className="text-xl mb-1 group-hover:scale-115 transition-all">⚡</span>
                  <span className="text-[8px] font-bold uppercase tracking-wider">Sling</span>
                </div>

              </div>
            </div>

            {/* Nice italic hint quote inside aside */}
            <div className="mt-6 p-4 bg-indigo-950/40 border border-indigo-400/10 rounded-2xl">
              <p className="text-[9.5px] leading-relaxed text-indigo-200 font-medium italic">
                "Splash Zone pop mechanics are actively modulated. Direct triple color combinations trigger spatial explosion cascading cascades."
              </p>
            </div>
          </div>

        </aside>

      </div>

      {/* FOOTER KEYBOARD INDICATORS & CONTROLS */}
      <footer className="mt-6 flex flex-col sm:flex-row justify-between items-center gap-4 z-20 select-none pb-4 border-t border-white/5 pt-4">
        <div className="flex items-center gap-6">
          <div className="flex gap-2">
            <div className="w-9 h-9 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center font-black shadow-lg text-slate-400 hover:bg-white/10 select-none text-xs">A</div>
            <div className="w-9 h-9 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center font-black shadow-lg text-indigo-400 select-none text-xs">D</div>
            <div className="w-9 h-9 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center font-black shadow-lg text-indigo-400 select-none text-xs">Q</div>
            <div className="px-3 h-9 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center font-black shadow-lg text-indigo-400 select-none text-xs">SPACE</div>
          </div>
          <span className="text-[10px] text-slate-500 font-bold uppercase tracking-widest">
            A/D to Fine-Tune Aim • Q to Swap Globlets • Space to Pause
          </span>
        </div>

        {/* Footer Best Clear Time & Sound Controls */}
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2 bg-emerald-950/40 border border-emerald-500/25 px-4 py-1.5 rounded-full text-[10px] font-mono text-slate-300 font-bold shadow-md shadow-emerald-500/5">
            <Clock className="w-3.5 h-3.5 text-emerald-400 animate-pulse" />
            <span className="text-slate-400 uppercase tracking-wider">Best Clear Time:</span>
            <span className="text-emerald-300 font-extrabold tracking-wider">
              {bestClearTime !== null 
                ? `${Math.floor(bestClearTime / 60)}:${(bestClearTime % 60).toString().padStart(2, '0')}` 
                : '--:--'}
            </span>
          </div>

          <button
            onClick={handleToggleMute}
            className={`px-4 py-1.5 rounded-full border text-[10px] font-bold uppercase tracking-wider flex items-center gap-1.5 transition-all cursor-pointer ${
              isMuted 
                ? 'bg-rose-500/10 border-rose-500/30 text-rose-400 hover:bg-rose-500/20' 
                : 'bg-indigo-500/10 border-indigo-500/30 text-indigo-400 hover:bg-indigo-500/20'
            }`}
            id="footer_mute_control"
          >
            <span>{isMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}</span>
            <span>{isMuted ? 'Muted' : 'Sound Active'}</span>
          </button>

          <div className="text-[10px] font-mono text-slate-500 uppercase tracking-tighter hidden xl:block">
            Engine v4.2 // physics_mode: rubber_bouncy_elastic
          </div>
        </div>
      </footer>

    </div>
  );
}
