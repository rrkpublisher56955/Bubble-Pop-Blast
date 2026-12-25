export interface Vector2D {
  x: number;
  y: number;
}

export interface BubbleColor {
  name: string;
  value: string; // Tailwind-friendly hex or color code
  glow: string;  // Glow shadow color
  highlight: string; // Specular highlight color
  gradientStart: string;
  gradientEnd: string;
}

export interface Peg {
  id: string;
  x: number;
  y: number;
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
  gridX: number; // Hex grid index X
  gridY: number; // Hex grid index Y
  x: number;
  y: number;
  radius: number;
  colorName: string; // Reference to BubbleColor
  isAnchor: boolean;
  wiggleX: number;
  wiggleY: number;
  wiggleDx: number;
  wiggleDy: number;
  wiggleDecay: number;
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
  trail: Vector2D[];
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

export interface SplashEffect {
  id: string;
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  progress: number; // 0 to 1
  color: string;
}

export interface ScoreBucket {
  id: string;
  xStart: number;
  xEnd: number;
  y: number;
  scoreValue: number;
  label: string;
  color: string;
  pulseTime: number;
}

export interface GameStats {
  score: number;
  bubblesShot: number;
  maxCombo: number;
  bubblesPopped: number;
  level: number;
  remainingAmmo: number;
}

export interface Particle {
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  radius: number;
  alpha: number;
  life: number; // 0 to 1
}
