import { BubbleColor, DifficultyKey, LevelConfig, LevelBubbleSeed, LevelTheme, Peg, PowerUpType } from '../types';

// Board simulation space (same logical coordinates used by physics, mapped seamlessly to 3D world space)
export const BOARD_WIDTH = 580;
export const BOARD_HEIGHT = 760;
export const BUBBLE_RADIUS = 18;
export const BUBBLE_DIAMETER = BUBBLE_RADIUS * 2;
export const HEX_GRID_ROWS = 10;
export const HEX_GRID_COLS = 15;
export const SHOOTER_X = BOARD_WIDTH / 2;
export const SHOOTER_Y = BOARD_HEIGHT - 74;

export const BUBBLE_COLORS: Record<string, BubbleColor> = {
  pink: {
    name: 'pink',
    value: '#ff2e88',
    hex: 0xff2e88,
    glow: 'rgba(255, 46, 136, 0.85)',
    emissiveHex: 0x8f0d47,
  },
  cyan: {
    name: 'cyan',
    value: '#00e5ff',
    hex: 0x00e5ff,
    glow: 'rgba(0, 229, 255, 0.85)',
    emissiveHex: 0x006073,
  },
  yellow: {
    name: 'yellow',
    value: '#ffd400',
    hex: 0xffd400,
    glow: 'rgba(255, 212, 0, 0.85)',
    emissiveHex: 0x755f00,
  },
  mint: {
    name: 'mint',
    value: '#00f078',
    hex: 0x00f078,
    glow: 'rgba(0, 240, 120, 0.85)',
    emissiveHex: 0x006633,
  },
  lavender: {
    name: 'lavender',
    value: '#a84dff',
    hex: 0xa84dff,
    glow: 'rgba(168, 77, 255, 0.85)',
    emissiveHex: 0x4d138a,
  },
  orange: {
    name: 'orange',
    value: '#ff7314',
    hex: 0xff7314,
    glow: 'rgba(255, 115, 20, 0.85)',
    emissiveHex: 0x7d2e00,
  },
};

export const BUBBLE_COLOR_KEYS = Object.keys(BUBBLE_COLORS);

export interface DifficultySetting {
  id: DifficultyKey;
  name: string;
  speedMultiplier: number;
  spawnMultiplier: number;
  extraColors: number;
  ammoBonus: number;
}

export const DIFFICULTY_SETTINGS: Record<DifficultyKey, DifficultySetting> = {
  easy: {
    id: 'easy',
    name: 'Relaxed',
    speedMultiplier: 0.86,
    spawnMultiplier: 0,
    extraColors: 0,
    ammoBonus: 6,
  },
  medium: {
    id: 'medium',
    name: 'Standard',
    speedMultiplier: 1.0,
    spawnMultiplier: 1.0,
    extraColors: 0,
    ammoBonus: 0,
  },
  hard: {
    id: 'hard',
    name: 'Intense',
    speedMultiplier: 1.18,
    spawnMultiplier: 1.4,
    extraColors: 1,
    ammoBonus: -2,
  },
  nightmare: {
    id: 'nightmare',
    name: 'Master',
    speedMultiplier: 1.36,
    spawnMultiplier: 1.85,
    extraColors: 2,
    ammoBonus: -4,
  },
};

export const CHAPTER_THEMES: LevelTheme[] = [
  {
    id: 'atrium',
    chapterName: 'Glass Atrium',
    bgHex: 0x070d1c,
    fogHex: 0x070d1c,
    accentHex: 0x38bdf8,
    railHex: 0x3b4d6b,
    keyLightHex: 0xfff1dc,
    rimLightHex: 0x38bdf8,
    accentCss: '#38bdf8',
  },
  {
    id: 'foundry',
    chapterName: 'Emerald Foundry',
    bgHex: 0x061414,
    fogHex: 0x061414,
    accentHex: 0x2dd4bf,
    railHex: 0x2d4f4f,
    keyLightHex: 0xffefd6,
    rimLightHex: 0x10b981,
    accentCss: '#2dd4bf',
  },
  {
    id: 'solar',
    chapterName: 'Amber Observatory',
    bgHex: 0x150d08,
    fogHex: 0x150d08,
    accentHex: 0xf59e0b,
    railHex: 0x5c4738,
    keyLightHex: 0xffecd1,
    rimLightHex: 0xf97316,
    accentCss: '#f59e0b',
  },
  {
    id: 'nebula',
    chapterName: 'Violet Vault',
    bgHex: 0x10081c,
    fogHex: 0x10081c,
    accentHex: 0xc084fc,
    railHex: 0x4b3d69,
    keyLightHex: 0xf5e9ff,
    rimLightHex: 0xa855f7,
    accentCss: '#c084fc',
  },
  {
    id: 'citadel',
    chapterName: 'Prism Citadel',
    bgHex: 0x160710,
    fogHex: 0x160710,
    accentHex: 0xfb7185,
    railHex: 0x5e3447,
    keyLightHex: 0xffe4ec,
    rimLightHex: 0xf43f5e,
    accentCss: '#fb7185',
  },
];

// Deterministic PRNG so all 55 levels are stable and replayable
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function getGridPixelCoords(row: number, col: number): { x: number; y: number } {
  const isOdd = row % 2 !== 0;
  const horizontalSpacing = BUBBLE_DIAMETER + 1.2;
  const verticalSpacing = BUBBLE_RADIUS * Math.sqrt(3);
  const baseStartX = 10 + BUBBLE_RADIUS;
  const startX = isOdd ? baseStartX + horizontalSpacing / 2 : baseStartX;
  return {
    x: startX + col * horizontalSpacing,
    y: 45 + row * (verticalSpacing + 0.5),
  };
}

export function getMaxColsForRow(row: number): number {
  return row % 2 === 0 ? HEX_GRID_COLS : HEX_GRID_COLS - 1;
}

const LEVEL_NAMES = [
  'First Refraction', 'Crystal Arch', 'Twin Lanes', 'Soft Bounce', 'Prism Step',
  'Echo Chamber', 'Halo Drop', 'Glass Pillar', 'Cascade Gate', 'Mirror Span', 'Atrium Crest',
  'Copper Run', 'Bumper Alley', 'Split Current', 'Jade Vault', 'Anvil Pass',
  'Sluice Gate', 'Ricochet Arc', 'Steel Canopy', 'Core Spark', 'Foundry Ring', 'Smelter Peak',
  'Sun Dial', 'Amber Drift', 'Zenith Lens', 'Helios Arch', 'Meridian Row',
  'Eclipse Wall', 'Flare Crown', 'Orbital Deck', 'Golden Sieve', 'Solstice Lock', 'Solar Spire',
  'Dusk Lattice', 'Opal Maze', 'Velvet Rift', 'Nebula Steps', 'Void Pendulum',
  'Pulse Bridge', 'Crystal Keep', 'Astral Gate', 'Starlit Grid', 'Chroma Coil', 'Vault Apex',
  'Ruby Bastion', 'Shatter Hall', 'Prismatic Sea', 'Crown Matrix', 'Ignition Core',
  'Apex Cascade', 'Citadel Ring', 'Diamond Wall', 'Final Vector', 'Horizon Rift', 'Grand Prism',
];

function buildPegPattern(levelNum: number, rand: () => number): { x: number; y: number; type: Peg['type'] }[] {
  const pattern = (levelNum - 1) % 6;
  const pegs: { x: number; y: number; type: Peg['type'] }[] = [];
  const bombChance = levelNum >= 8 ? Math.min(0.32, 0.1 + levelNum * 0.004) : 0.05;
  const multChance = 0.18;
  const bouncyChance = Math.min(0.45, 0.25 + levelNum * 0.003);

  const pickType = (preferred?: Peg['type']): Peg['type'] => {
    if (preferred) return preferred;
    const r = rand();
    if (r < bombChance) return 'bomb';
    if (r < bombChance + multChance) return 'score-multiplier';
    if (r < bombChance + multChance + bouncyChance) return 'bouncy';
    return 'normal';
  };

  if (pattern === 0) {
    // Classic diamond
    const coords = [
      [145, 390], [290, 350], [435, 390],
      [95, 480], [215, 495], [365, 495], [485, 480],
      [290, 560],
    ];
    coords.forEach(([x, y], i) => pegs.push({ x, y, type: pickType(i === 1 ? 'bouncy' : i === 7 && levelNum >= 4 ? 'bomb' : undefined) }));
  } else if (pattern === 1) {
    // Twin vertical pinball lanes
    const rows = [345, 435, 525];
    rows.forEach((y, ri) => {
      pegs.push({ x: 105 + ri * 18, y, type: pickType(ri === 1 ? 'bouncy' : undefined) });
      pegs.push({ x: 290, y: y + (ri % 2 === 0 ? 15 : -10), type: pickType(ri === 0 && levelNum >= 5 ? 'bomb' : 'score-multiplier') });
      pegs.push({ x: 475 - ri * 18, y, type: pickType(ri === 1 ? 'bouncy' : undefined) });
    });
  } else if (pattern === 2) {
    // Sweeping arc shield
    const count = Math.min(7, 5 + Math.floor(levelNum / 20));
    for (let i = 0; i < count; i++) {
      const t = i / (count - 1);
      const x = 85 + t * 410;
      const y = 365 + Math.sin(t * Math.PI) * 105;
      pegs.push({ x, y, type: pickType(i === Math.floor(count / 2) ? 'bomb' : undefined) });
    }
    pegs.push({ x: 175, y: 540, type: pickType('bouncy') });
    pegs.push({ x: 405, y: 540, type: pickType('bouncy') });
  } else if (pattern === 3) {
    // Staggered foundry grid
    const countRow1 = 4;
    for (let i = 0; i < countRow1; i++) {
      pegs.push({ x: 110 + i * 120, y: 375, type: pickType() });
    }
    for (let i = 0; i < 3; i++) {
      pegs.push({ x: 170 + i * 120, y: 475, type: pickType(i === 1 ? 'score-multiplier' : undefined) });
    }
    if (levelNum >= 15) {
      pegs.push({ x: 105, y: 560, type: 'bouncy' });
      pegs.push({ x: 290, y: 565, type: 'bomb' });
      pegs.push({ x: 475, y: 560, type: 'bouncy' });
    }
  } else if (pattern === 4) {
    // Concentric rings
    for (let i = 0; i < 6; i++) {
      const angle = (i / 6) * Math.PI * 2;
      pegs.push({
        x: 290 + Math.cos(angle) * 145,
        y: 465 + Math.sin(angle) * 85,
        type: pickType(i % 2 === 0 ? 'bouncy' : undefined),
      });
    }
    pegs.push({ x: 290, y: 465, type: levelNum >= 10 ? 'bomb' : 'score-multiplier' });
  } else {
    // Slalom zig-zag
    const pts = [
      [110, 355], [240, 355], [370, 355], [470, 355],
      [170, 445], [310, 445], [430, 445],
      [110, 535], [290, 545], [470, 535],
    ];
    pts.forEach(([x, y], i) => pegs.push({ x, y, type: pickType(i === 5 && levelNum >= 12 ? 'bomb' : undefined) }));
  }

  // Add subtle extra challenge bumpers in later levels
  if (levelNum >= 35) {
    pegs.push({ x: 68, y: 425, type: 'bouncy' });
    pegs.push({ x: 512, y: 425, type: 'bouncy' });
  }

  return pegs;
}

function buildBubbleFormation(levelNum: number, colorsCount: number, rand: () => number): LevelBubbleSeed[] {
  const palette = BUBBLE_COLOR_KEYS.slice(0, colorsCount);
  const seeds: LevelBubbleSeed[] = [];
  const pattern = (levelNum - 1) % 7;

  // Higher levels fill more rows downward (capped safely below danger line)
  const baseRows = Math.min(6, 3 + Math.floor((levelNum - 1) / 14));
  const used = new Set<string>();

  const pushCell = (row: number, col: number, colorName: string, powerUp?: PowerUpType) => {
    const maxCols = getMaxColsForRow(row);
    if (row < 0 || row >= HEX_GRID_ROWS - 3 || col < 0 || col >= maxCols) return;
    const key = `${row},${col}`;
    if (used.has(key)) return;
    used.add(key);
    seeds.push({ gridX: col, gridY: row, colorName, powerUp });
  };

  for (let r = 0; r < baseRows; r++) {
    const cols = getMaxColsForRow(r);
    for (let c = 0; c < cols; c++) {
      let include = true;

      if (pattern === 0) {
        // Tapered crown
        if (r >= 2 && (c < r - 1 || c >= cols - (r - 1))) include = false;
      } else if (pattern === 1) {
        // Twin arches with gap in center
        if (r >= 2 && Math.abs(c - (cols - 1) / 2) < 1.8) include = false;
      } else if (pattern === 2) {
        // Hanging diamond clusters
        if (r >= 2 && (c + r) % 4 === 0 && r === baseRows - 1) include = false;
        if (r >= 3 && Math.abs(c - (cols - 1) / 2) > 4) include = false;
      } else if (pattern === 3) {
        // Stalactite pillars
        if (r >= 2 && c % 4 === 2) include = false;
      } else if (pattern === 4) {
        // Full fortress ceiling with notched bottom
        if (r === baseRows - 1 && c % 2 === 1) include = false;
      } else if (pattern === 5) {
        // Checkerboard tapestry
        if (r >= 2 && (r + c) % 3 === 0) include = false;
      } else {
        // Crescent wave
        const distCenter = Math.abs(c - (cols - 1) / 2);
        if (r >= 2 && distCenter < 2.2 && r === baseRows - 1) include = false;
      }

      if (!include) continue;

      // Group colors into satisfying clusters rather than pure static noise
      let colorName: string;
      const mode = levelNum % 3;
      if (mode === 0) {
        colorName = palette[(Math.floor(c / 2) + r) % palette.length];
      } else if (mode === 1) {
        colorName = palette[(r * 2 + Math.floor((c + r) / 2)) % palette.length];
      } else {
        const clusterIdx = Math.floor(rand() * palette.length);
        colorName = palette[(clusterIdx + Math.floor(c / 3)) % palette.length];
      }

      pushCell(r, c, colorName);
    }
  }

  // Embed 2-4 special power-ups directly inside every level's bubble grid
  const candidateIndices: number[] = [];
  seeds.forEach((s, idx) => {
    if (s.gridY >= 1) candidateIndices.push(idx);
  });

  const embedCount = levelNum <= 10 ? 3 : levelNum <= 30 ? 3 : 4;
  const powerTypes: PowerUpType[] = ['rainbow', 'bomb', 'laser'];
  for (let i = 0; i < Math.min(embedCount, candidateIndices.length); i++) {
    const pickPos = Math.floor(rand() * candidateIndices.length);
    const seedIdx = candidateIndices.splice(pickPos, 1)[0];
    seeds[seedIdx].powerUp = powerTypes[(i + levelNum) % powerTypes.length];
  }

  return seeds;
}

const BOSS_TITLES: Record<number, string> = {
  11: 'Crystal Warden',
  22: 'Foundry Core',
  33: 'Solar Sentinel',
  44: 'Void Monarch',
  55: 'Prism Sovereign',
};

export const LEVELS: LevelConfig[] = Array.from({ length: 55 }, (_, idx) => {
  const levelNumber = idx + 1;
  const chapter = Math.floor(idx / 11) + 1; // 5 chapters × 11 levels = 55 levels
  const theme = CHAPTER_THEMES[chapter - 1];
  const rand = mulberry32(1337 + levelNumber * 9973);
  const isBoss = levelNumber % 11 === 0;

  // Smoothly escalating difficulty curve from Lv 1 to Lv 55
  const progress = idx / 54; // 0..1
  const colorsCount = levelNumber <= 6 ? 4 : levelNumber <= 22 ? 5 : 6;
  const gravityY = 0.105 + progress * 0.085;
  const bounceElasticity = 0.86 + progress * 0.09;

  // Higher levels tighten ammo and time, while remaining fair and winnable
  const initialBubbles = buildBubbleFormation(levelNumber, colorsCount, rand);
  if (isBoss) {
    // Give the boss fortress armored shield bubbles along its lower defense line
    const bottomRow = initialBubbles.reduce((m, b) => Math.max(m, b.gridY), 0);
    initialBubbles.forEach((b) => {
      if (b.gridY >= Math.max(1, bottomRow - 1) && b.powerUp === undefined && rand() < 0.42) {
        b.shieldHp = 1;
      }
    });
  }

  const maxAmmo = Math.max(
    14,
    Math.round(initialBubbles.length * 0.54 - progress * 4.5 + (isBoss ? 12 : 4))
  );
  const timeLimit = Math.max(60, Math.round((isBoss ? 125 : 105) - progress * 35));

  // Auto row descent activates from Level 6 onward and speeds up steadily
  const spawnIntervalTicks =
    levelNumber < 6 ? 0 : Math.max(520, Math.round(1950 - progress * 1280));

  const basePegs = buildPegPattern(levelNumber, rand);
  const pegs = basePegs.map((peg, pIdx) => {
    if (isBoss) {
      // Sweeping hazard bumpers during boss encounters
      const isMover = pIdx % 2 === 0;
      return {
        ...peg,
        type: pIdx === 0 ? ('bomb' as const) : peg.type,
        moveRange: isMover ? 68 + (chapter - 1) * 10 : 0,
        moveSpeed: isMover ? 0.9 + chapter * 0.18 + pIdx * 0.05 : 0,
        movePhase: pIdx * 1.4,
      };
    }
    if (levelNumber >= 16 && levelNumber % 5 === 0 && pIdx % 3 === 0) {
      return {
        ...peg,
        moveRange: 44,
        moveSpeed: 0.75 + progress * 0.45,
        movePhase: pIdx * 1.7,
      };
    }
    return peg;
  });

  const bossHp = isBoss ? 100 + (chapter - 1) * 45 : undefined;

  // Balanced 2★ and 3★ thresholds incorporating base pops + time/ammo bonuses
  const baseValue = initialBubbles.length * 140 + levelNumber * 260 + (isBoss ? 1800 : 0);
  const twoStar = Math.round(baseValue * 1.45);
  const threeStar = Math.round(baseValue * 2.15);

  return {
    levelNumber,
    chapter,
    name: isBoss ? BOSS_TITLES[levelNumber] : LEVEL_NAMES[idx] || `Sector ${levelNumber}`,
    theme,
    maxAmmo,
    timeLimit,
    gravityY,
    bounceElasticity,
    colorsCount,
    spawnIntervalTicks,
    starThresholds: [twoStar, threeStar],
    pegs,
    initialBubbles,
    isBoss,
    bossTitle: isBoss ? BOSS_TITLES[levelNumber] : undefined,
    bossHp,
  };
});

export function getAllowedColors(level: LevelConfig, difficulty: DifficultyKey, score: number): string[] {
  const diff = DIFFICULTY_SETTINGS[difficulty];
  const scoreBoost = Math.floor(score / 3000);
  const desired = Math.min(BUBBLE_COLOR_KEYS.length, Math.max(4, level.colorsCount + diff.extraColors + scoreBoost));
  return BUBBLE_COLOR_KEYS.slice(0, desired);
}

export function computeStarRating(
  level: LevelConfig,
  rawScore: number,
  remainingAmmo: number,
  timeLeft: number
): { stars: number; timeBonus: number; ammoBonus: number; finalScore: number } {
  const timeBonus = Math.max(0, Math.round(timeLeft * 120));
  const ammoBonus = Math.max(0, Math.round(remainingAmmo * 260));
  const finalScore = rawScore + timeBonus + ammoBonus;
  const [twoStar, threeStar] = level.starThresholds;
  const timeRatio = level.timeLimit > 0 ? timeLeft / level.timeLimit : 0;

  let stars = 1;
  if (finalScore >= twoStar || (timeRatio >= 0.35 && rawScore >= twoStar * 0.6)) {
    stars = 2;
  }
  if (finalScore >= threeStar || (timeRatio >= 0.5 && rawScore >= threeStar * 0.65)) {
    stars = 3;
  }
  return { stars, timeBonus, ammoBonus, finalScore };
}
