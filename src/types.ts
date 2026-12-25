export interface Vector2D {
  x: number;
  y: number;
}

export interface BubbleColor {
  name: string;
  value: string;
  hex: number;
  glow: string;
  emissiveHex: number;
}

export type PowerUpType = 'none' | 'rainbow' | 'bomb' | 'laser';

export type DifficultyKey = 'easy' | 'medium' | 'hard' | 'nightmare';

export type GameMode = 'campaign' | 'endless';

export type CameraMode = 'arcade' | 'dynamic' | 'angled';

export type GameStatus = 'title' | 'playing' | 'paused' | 'victory' | 'game_over';

export interface Peg {
  id: string;
  x: number;
  y: number;
  baseX: number;
  moveRange: number;
  moveSpeed: number;
  movePhase: number;
  radius: number;
  type: 'normal' | 'bouncy' | 'score-multiplier' | 'bomb';
  hitCount: number;
  maxHits: number;
  wiggleAngle: number;
  wiggleTime: number;
  scoreValue: number;
}

export interface BubbleNode {
  id: string;
  gridX: number;
  gridY: number;
  x: number;
  y: number;
  radius: number;
  colorName: string;
  isAnchor: boolean;
  wiggleX: number;
  wiggleY: number;
  wiggleDx: number;
  wiggleDy: number;
  wiggleDecay: number;
  powerUp: PowerUpType;
  shieldHp: number;
}

export interface ActiveBubble {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  colorName: string;
  bounceCount: number;
  maxBouncesAllowed: number;
  isSticky: boolean;
  powerUp: PowerUpType;
  piercedCount: number;
  hitPegIds: string[];
  originX: number;
  originY: number;
}

export interface FallingBubble {
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  colorName: string;
  rotation: number;
  rotSpeed: number;
}

export interface ScoreBucket {
  id: string;
  xStart: number;
  xEnd: number;
  scoreValue: number;
  color: string;
  hex: number;
  pulseTime: number;
}

export interface LevelTheme {
  id: string;
  chapterName: string;
  bgHex: number;
  fogHex: number;
  accentHex: number;
  railHex: number;
  keyLightHex: number;
  rimLightHex: number;
  accentCss: string;
}

export interface LevelBubbleSeed {
  gridX: number;
  gridY: number;
  colorName: string;
  powerUp?: PowerUpType;
  shieldHp?: number;
}

export interface LevelPegSeed {
  x: number;
  y: number;
  type: Peg['type'];
  moveRange?: number;
  moveSpeed?: number;
  movePhase?: number;
}

export interface LevelConfig {
  levelNumber: number; // 1..55
  chapter: number; // 1..5
  name: string;
  theme: LevelTheme;
  maxAmmo: number;
  timeLimit: number;
  gravityY: number;
  bounceElasticity: number;
  colorsCount: number;
  spawnIntervalTicks: number; // 0 = no auto-descent
  starThresholds: [number, number]; // [2-star final score, 3-star final score]
  pegs: LevelPegSeed[];
  initialBubbles: LevelBubbleSeed[];
  isBoss: boolean;
  bossTitle?: string;
  bossHp?: number;
}

export interface LevelProgress {
  bestScore: number;
  stars: number; // 0..3
  bestTime: number | null; // seconds taken
}

export interface LeaderboardEntry {
  score: number;
  levelNumber: number;
  mode: GameMode;
  wave?: number;
  timestamp: number;
}

export interface PowerUpInventory {
  rainbow: number;
  bomb: number;
  laser: number;
}

export interface FloatingPopup {
  id: string;
  screenX: number; // 0..100 %
  screenY: number; // 0..100 %
  text: string;
  color: string;
}

export interface HudSnapshot {
  status: GameStatus;
  mode: GameMode;
  cameraMode: CameraMode;
  levelIndex: number;
  levelNumber: number;
  levelName: string;
  chapterName: string;
  score: number;
  timeLeft: number;
  timeLimit: number;
  remainingAmmo: number;
  maxAmmo: number;
  bubblesPopped: number;
  bubblesShot: number;
  comboCount: number;
  maxCombo: number;
  currentColor: string;
  nextColor: string;
  armedPowerUp: PowerUpType;
  powerUpInventory: PowerUpInventory;
  powerUpCharge: number; // 0..12 toward next free power-up
  feverCharge: number; // 0..100
  feverActive: boolean;
  feverTimeLeft: number;
  bossActive: boolean;
  bossTitle: string;
  bossHp: number;
  bossMaxHp: number;
  endlessWave: number;
  endlessBestScore: number;
  spawnPercent: number;
  localBest: number;
  lastEarnedStars: number;
  lastTimeBonus: number;
  lastAmmoBonus: number;
  lastFinalScore: number;
  lastClearSeconds: number;
  gameOverReason: 'time' | 'ammo' | 'descent';
  popups: FloatingPopup[];
}
