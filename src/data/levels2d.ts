import { Peg } from '../types2d';

export interface LevelConfig {
  name: string;
  sector: string;
  sectorIndex: number;
  description: string;
  maxAmmo: number;
  gravityY: number;
  bounceElasticity: number;
  pegs: { x: number; y: number; type: Peg['type'] }[];
  initialBubbles: { gridX: number; gridY: number; colorName: string }[];
}

const BUBBLE_COLORS = ['pink', 'cyan', 'yellow', 'mint', 'lavender', 'orange'];
const HEX_GRID_ROWS = 10;
const HEX_GRID_COLS = 15;

export const SECTOR_NAMES = [
  "Neon Nursery",      // 1-10
  "Peg Forest",        // 11-20
  "Cascade Cavern",    // 21-30
  "Detonation Depot",  // 31-40
  "Prism Peaks",       // 41-50
  "Quantum Orbit",     // 51-60
  "Vortex Valley",     // 61-70
  "Hyperdrive Haven",  // 71-80
  "Cosmic Core",       // 81-90
  "Antigravity Abyss", // 91-100
  "Solar Flare",       // 101-110 (Bonus Master)
  "Omega Horizon"      // 111-120 (Bonus Master)
];

// Seeded pseudorandom number generator for deterministic level layouts
function createSeededRandom(seed: number) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

// Generate an individual level with distinct pattern archetypes
function generateLevel(levelNumber: number): LevelConfig {
  const levelIdx = levelNumber - 1;
  const sectorIdx = Math.floor(levelIdx / 10);
  const sectorName = SECTOR_NAMES[Math.min(sectorIdx, SECTOR_NAMES.length - 1)];
  const inSectorNum = (levelIdx % 10) + 1;
  const rng = createSeededRandom(levelNumber * 7919 + 1337);

  // Difficulty tiering
  const colorCount = levelNumber <= 15 ? 4 : levelNumber <= 45 ? 5 : 6;
  const activeColors = BUBBLE_COLORS.slice(0, colorCount);

  // Ammo scales smoothly: from 18 down to 11
  const maxAmmo = Math.max(11, Math.round(18 - (levelNumber / 120) * 7));

  // Physics scaling
  const gravityY = +(0.09 + (levelNumber / 120) * 0.07).toFixed(2); // 0.09 to 0.16
  const bounceElasticity = +(0.88 + (levelNumber % 5) * 0.015).toFixed(2); // 0.88 to 0.95

  // 1. Generate Initial Bubble Grid Pattern
  const patternType = levelIdx % 8;
  const initialBubbles: { gridX: number; gridY: number; colorName: string }[] = [];

  // Row 0 is always fully anchored
  for (let c = 0; c < 15; c++) {
    const color = activeColors[Math.floor(c / 2.5) % activeColors.length];
    initialBubbles.push({ gridX: c, gridY: 0, colorName: color });
  }

  // Row 1 provides structural support
  for (let c = 0; c < 14; c++) {
    const color = activeColors[(Math.floor(c / 2.2) + 1) % activeColors.length];
    initialBubbles.push({ gridX: c, gridY: 1, colorName: color });
  }

  // Hanging Formation archetypes
  switch (patternType) {
    case 0: // Symmetrical Stalactite Pillars
      for (let r = 2; r <= 4; r++) {
        const c1 = 2 + (r % 2 === 0 ? 0 : 0);
        const c2 = 7;
        const c3 = 12 - (r % 2 === 0 ? 0 : 1);
        const colA = activeColors[(r + levelNumber) % activeColors.length];
        const colB = activeColors[(r + levelNumber + 1) % activeColors.length];
        initialBubbles.push({ gridX: c1, gridY: r, colorName: colA });
        initialBubbles.push({ gridX: c1 + 1, gridY: r, colorName: colA });
        initialBubbles.push({ gridX: c2, gridY: r, colorName: colB });
        initialBubbles.push({ gridX: c3, gridY: r, colorName: colA });
        initialBubbles.push({ gridX: c3 + 1, gridY: r, colorName: colA });
      }
      break;

    case 1: // Central Diamond Core
      for (let r = 2; r <= 5; r++) {
        const span = r <= 3 ? r : (6 - r);
        const center = r % 2 !== 0 ? 6 : 7;
        for (let dx = -span; dx <= span; dx++) {
          const c = center + dx;
          const maxCols = r % 2 !== 0 ? 14 : 15;
          if (c >= 0 && c < maxCols) {
            const col = activeColors[(Math.abs(dx) + levelNumber) % activeColors.length];
            initialBubbles.push({ gridX: c, gridY: r, colorName: col });
          }
        }
      }
      break;

    case 2: // Dual Hanging Wings
      for (let r = 2; r <= 4; r++) {
        const colL = activeColors[levelNumber % activeColors.length];
        const colR = activeColors[(levelNumber + 2) % activeColors.length];
        for (let c = 1; c <= 4; c++) {
          initialBubbles.push({ gridX: c, gridY: r, colorName: colL });
        }
        for (let c = 9; c <= 12; c++) {
          initialBubbles.push({ gridX: c, gridY: r, colorName: colR });
        }
      }
      break;

    case 3: // Inverted Pyramid
      for (let r = 2; r <= 4; r++) {
        const startC = r;
        const endC = (r % 2 !== 0 ? 13 : 14) - r;
        for (let c = startC; c <= endC; c++) {
          const col = activeColors[(c + r) % activeColors.length];
          initialBubbles.push({ gridX: c, gridY: r, colorName: col });
        }
      }
      break;

    case 4: // Checkerboard Hive
      for (let r = 2; r <= 4; r++) {
        const maxCols = r % 2 !== 0 ? 14 : 15;
        for (let c = 2; c < maxCols - 2; c += 2) {
          const col = activeColors[(c + r * 2) % activeColors.length];
          initialBubbles.push({ gridX: c, gridY: r, colorName: col });
          initialBubbles.push({ gridX: c + 1, gridY: r, colorName: col });
        }
      }
      break;

    case 5: // Heavy Fortress Arc
      for (let r = 2; r <= 3; r++) {
        const maxCols = r % 2 !== 0 ? 14 : 15;
        for (let c = 0; c < maxCols; c++) {
          if (c <= 3 || c >= maxCols - 4 || (c >= 6 && c <= 8)) {
            const col = activeColors[(c * 3 + r) % activeColors.length];
            initialBubbles.push({ gridX: c, gridY: r, colorName: col });
          }
        }
      }
      break;

    case 6: // Floating Color Islands
      for (let r = 2; r <= 4; r++) {
        const col = activeColors[(r + levelNumber) % activeColors.length];
        const c1 = 3 + (r % 2);
        const c2 = 10 - (r % 2);
        initialBubbles.push({ gridX: c1, gridY: r, colorName: col });
        initialBubbles.push({ gridX: c1 + 1, gridY: r, colorName: col });
        initialBubbles.push({ gridX: c2, gridY: r, colorName: col });
        initialBubbles.push({ gridX: c2 + 1, gridY: r, colorName: col });
      }
      break;

    default: // Hourglass Funnel
      for (let r = 2; r <= 5; r++) {
        const center = r % 2 !== 0 ? 6 : 7;
        const width = r === 2 || r === 5 ? 4 : 2;
        for (let dx = -width; dx <= width; dx++) {
          const c = center + dx;
          const maxCols = r % 2 !== 0 ? 14 : 15;
          if (c >= 0 && c < maxCols) {
            const col = activeColors[(r + Math.abs(dx)) % activeColors.length];
            initialBubbles.push({ gridX: c, gridY: r, colorName: col });
          }
        }
      }
      break;
  }

  // 2. Generate Balanced Peg Layout
  const pegs: { x: number; y: number; type: Peg['type'] }[] = [];
  const pegPattern = levelIdx % 6;

  // Base pegs
  switch (pegPattern) {
    case 0: // Pinball Triangle
      pegs.push({ x: 290, y: 390, type: 'bouncy' });
      pegs.push({ x: 170, y: 450, type: 'normal' });
      pegs.push({ x: 410, y: 450, type: 'normal' });
      pegs.push({ x: 230, y: 530, type: 'bouncy' });
      pegs.push({ x: 350, y: 530, type: 'bouncy' });
      pegs.push({ x: 290, y: 580, type: levelNumber % 3 === 0 ? 'bomb' : 'score-multiplier' });
      break;

    case 1: // Diamond Bumper Arena
      pegs.push({ x: 290, y: 360, type: levelNumber % 2 === 0 ? 'bomb' : 'bouncy' });
      pegs.push({ x: 160, y: 430, type: 'score-multiplier' });
      pegs.push({ x: 420, y: 430, type: 'score-multiplier' });
      pegs.push({ x: 290, y: 500, type: 'bouncy' });
      pegs.push({ x: 190, y: 560, type: 'normal' });
      pegs.push({ x: 390, y: 560, type: 'normal' });
      break;

    case 2: // Dual Chutes
      pegs.push({ x: 120, y: 380, type: 'bouncy' });
      pegs.push({ x: 240, y: 380, type: 'normal' });
      pegs.push({ x: 340, y: 380, type: 'normal' });
      pegs.push({ x: 460, y: 380, type: 'bouncy' });
      pegs.push({ x: 180, y: 480, type: 'score-multiplier' });
      pegs.push({ x: 400, y: 480, type: 'score-multiplier' });
      pegs.push({ x: 290, y: 540, type: levelNumber % 4 === 0 ? 'bomb' : 'bouncy' });
      break;

    case 3: // Cascading Rows
      pegs.push({ x: 150, y: 370, type: 'normal' });
      pegs.push({ x: 290, y: 350, type: 'score-multiplier' });
      pegs.push({ x: 430, y: 370, type: 'normal' });
      pegs.push({ x: 210, y: 460, type: 'bouncy' });
      pegs.push({ x: 370, y: 460, type: 'bouncy' });
      pegs.push({ x: 130, y: 550, type: 'normal' });
      pegs.push({ x: 290, y: 560, type: levelNumber % 3 === 0 ? 'bomb' : 'bouncy' });
      pegs.push({ x: 450, y: 550, type: 'normal' });
      break;

    case 4: // The Bomb Sentinel
      pegs.push({ x: 290, y: 360, type: 'bomb' });
      pegs.push({ x: 140, y: 420, type: 'bouncy' });
      pegs.push({ x: 440, y: 420, type: 'bouncy' });
      pegs.push({ x: 220, y: 500, type: 'normal' });
      pegs.push({ x: 360, y: 500, type: 'normal' });
      pegs.push({ x: 290, y: 560, type: 'score-multiplier' });
      break;

    default: // Hexagon Ring
      pegs.push({ x: 290, y: 370, type: 'bouncy' });
      pegs.push({ x: 200, y: 430, type: 'normal' });
      pegs.push({ x: 380, y: 430, type: 'normal' });
      pegs.push({ x: 200, y: 510, type: 'score-multiplier' });
      pegs.push({ x: 380, y: 510, type: 'score-multiplier' });
      pegs.push({ x: 290, y: 570, type: levelNumber % 3 === 0 ? 'bomb' : 'bouncy' });
      break;
  }

  // Tactical descriptions
  const descriptions = [
    "Ricochet off bouncy pegs to reach top anchor clusters.",
    "Target the central bomb peg for a massive shockwave cascade.",
    "Thread precision shots through side chutes to trigger multi-pops.",
    "Maximize score multiplier pegs as bubbles tumble into bottom buckets.",
    "Clean the ceiling rows first to send entire formations plummeting!",
    "Bouncy trick-shots will bank around obstacle pegs into hidden pockets."
  ];

  const description = descriptions[levelIdx % descriptions.length];
  const name = `Level ${levelNumber}: ${inSectorNum === 10 ? 'Boss Matrix' : 'Vector ' + inSectorNum}`;

  return {
    name,
    sector: sectorName,
    sectorIndex: sectorIdx + 1,
    description,
    maxAmmo,
    gravityY,
    bounceElasticity,
    pegs,
    initialBubbles
  };
}

// Generate all 120 levels!
export const PRESET_LEVELS: LevelConfig[] = Array.from({ length: 120 }, (_, i) => generateLevel(i + 1));
export const TOTAL_LEVELS = PRESET_LEVELS.length;
