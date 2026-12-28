import React, { useEffect, useImperativeHandle, useRef, forwardRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import {
  ActiveBubble,
  BubbleNode,
  CameraMode,
  DifficultyKey,
  FallingBubble,
  FloatingPopup,
  GameMode,
  GameStatus,
  HudSnapshot,
  LeaderboardEntry,
  LevelProgress,
  Peg,
  PowerUpInventory,
  PowerUpType,
  ScoreBucket,
} from '../types';
import {
  BOARD_HEIGHT,
  BOARD_WIDTH,
  BUBBLE_COLORS,
  BUBBLE_DIAMETER,
  BUBBLE_RADIUS,
  DIFFICULTY_SETTINGS,
  HEX_GRID_COLS,
  HEX_GRID_ROWS,
  LEVELS,
  SHOOTER_X,
  SHOOTER_Y,
  computeStarRating,
  getAllowedColors,
  getGridPixelCoords,
  getMaxColsForRow,
} from '../data/levels';
import {
  ArenaRig,
  BossCoreRig,
  ChapterBackdropRig,
  ProceduralAssetPack,
  TurretRig,
  WORLD_BUBBLE_R,
  WORLD_H,
  WORLD_SCALE,
  WORLD_W,
  boardToWorldX,
  boardToWorldY,
  buildArenaFrame,
  buildBossCore,
  buildBubbleMesh,
  buildChapterBackdrop,
  buildPegMesh,
  buildTurretLauncher,
  createAssetPack,
  detectSoftwareWebGL,
  worldToBoardX,
  worldToBoardY,
} from '../three/proceduralAssets';
import { gameAudio } from '../utils/audio';

export interface Game3DHandle {
  startCampaign: (levelIndex?: number, diff?: DifficultyKey) => void;
  startEndless: (diff?: DifficultyKey) => void;
  goToTitle: () => void;
  loadLevel: (levelIndex: number, diff?: DifficultyKey) => void;
  restartLevel: () => void;
  setDifficulty: (diff: DifficultyKey) => void;
  cycleCameraMode: () => void;
  togglePause: () => void;
  swapBubbles: () => void;
  selectPowerUp: (type: 'rainbow' | 'bomb' | 'laser') => void;
  setMuted: (muted: boolean) => void;
}

interface Game3DProps {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onProgressSaved: (
    progress: Record<number, LevelProgress>,
    leaderboard: LeaderboardEntry[],
    bestClearTime: number | null,
    endlessBestScore: number
  ) => void;
  initialMuted: boolean;
  onFirstFrame?: () => void;
  onWebGLError?: () => void;
}

// Pre-allocated scratch math helpers (zero GC inside animation loop)
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _mat4 = new THREE.Matrix4();
const _quat = new THREE.Quaternion();
const _euler = new THREE.Euler();
const _scale = new THREE.Vector3();
const _color = new THREE.Color();
const _ndc = new THREE.Vector2();
const _raycaster = new THREE.Raycaster();
const _boardPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
const _upVec = new THREE.Vector3(0, 1, 0);

const MAX_PARTICLES = 260;
const MAX_TRAJECTORY_DOTS = 80;
const MAX_TRAIL_DOTS = 28;
const POWERUP_EARN_TARGET = 12;
const FEVER_DURATION = 10.0;
const FIXED_DT = 1 / 60;

interface ParticleData {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  vrx: number;
  vry: number;
  scale: number;
  life: number;
  maxLife: number;
  color: number;
}

interface ShockwaveRing {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  age: number;
  duration: number;
  maxScale: number;
}

interface LaserBeam3D {
  group: THREE.Group;
  outerMat: THREE.MeshBasicMaterial;
  innerMat: THREE.MeshBasicMaterial;
  age: number;
  duration: number;
}

interface InternalPopup {
  id: string;
  wx: number;
  wy: number;
  text: string;
  color: string;
  age: number;
  duration: number;
}

function getNeighbors(row: number, col: number): { r: number; c: number }[] {
  const isOdd = row % 2 !== 0;
  const offsets = isOdd
    ? [
        { r: -1, c: 0 }, { r: -1, c: 1 },
        { r: 0, c: -1 }, { r: 0, c: 1 },
        { r: 1, c: 0 }, { r: 1, c: 1 },
      ]
    : [
        { r: -1, c: -1 }, { r: -1, c: 0 },
        { r: 0, c: -1 }, { r: 0, c: 1 },
        { r: 1, c: -1 }, { r: 1, c: 0 },
      ];
  const out: { r: number; c: number }[] = [];
  for (const o of offsets) {
    const nr = row + o.r;
    const nc = col + o.c;
    if (nr >= 0 && nr < HEX_GRID_ROWS && nc >= 0 && nc < getMaxColsForRow(nr)) {
      out.push({ r: nr, c: nc });
    }
  }
  return out;
}

function distPointToSegment(
  px: number,
  py: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number
): number {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(px - x1, py - y1);
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

function readStorageJSON<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export const Game3D = forwardRef<Game3DHandle, Game3DProps>(function Game3D(
  { onHudUpdate, onProgressSaved, initialMuted, onFirstFrame, onWebGLError },
  ref
) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const onHudUpdateRef = useRef(onHudUpdate);
  const onProgressSavedRef = useRef(onProgressSaved);
  const onFirstFrameRef = useRef(onFirstFrame);
  const onWebGLErrorRef = useRef(onWebGLError);
  onHudUpdateRef.current = onHudUpdate;
  onProgressSavedRef.current = onProgressSaved;
  onFirstFrameRef.current = onFirstFrame;
  onWebGLErrorRef.current = onWebGLError;

  // Imperative actions wired once the engine mounts
  const actionsRef = useRef<Game3DHandle>({
    startCampaign: () => {},
    startEndless: () => {},
    goToTitle: () => {},
    loadLevel: () => {},
    restartLevel: () => {},
    setDifficulty: () => {},
    cycleCameraMode: () => {},
    togglePause: () => {},
    swapBubbles: () => {},
    selectPowerUp: () => {},
    setMuted: () => {},
  });

  useImperativeHandle(ref, () => ({
    startCampaign: (idx, diff) => actionsRef.current.startCampaign(idx, diff),
    startEndless: (diff) => actionsRef.current.startEndless(diff),
    goToTitle: () => actionsRef.current.goToTitle(),
    loadLevel: (idx, diff) => actionsRef.current.loadLevel(idx, diff),
    restartLevel: () => actionsRef.current.restartLevel(),
    setDifficulty: (diff) => actionsRef.current.setDifficulty(diff),
    cycleCameraMode: () => actionsRef.current.cycleCameraMode(),
    togglePause: () => actionsRef.current.togglePause(),
    swapBubbles: () => actionsRef.current.swapBubbles(),
    selectPowerUp: (type) => actionsRef.current.selectPowerUp(type),
    setMuted: (muted) => actionsRef.current.setMuted(muted),
  }));

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    gameAudio.setMute(initialMuted);

    const isSoftwareGl = detectSoftwareWebGL();
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch (err) {
      console.warn('[Game3D] WebGL initialization failed, switching to 2D Arcade:', err);
      onWebGLErrorRef.current?.();
      return;
    }
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.touchAction = 'none';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(LEVELS[0].theme.bgHex);
    scene.fog = new THREE.FogExp2(LEVELS[0].theme.fogHex, 0.018);

    // Studio RoomEnvironment reflection map (all devices)
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(42, 1, 0.5, 120);
    let baseCameraZ = 24;

    const handleResize = () => {
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      const aspect = w / h;
      camera.aspect = aspect;
      const fovRad = THREE.MathUtils.degToRad(camera.fov);
      // Fill viewport height tightly while keeping top HUD & bottom dock clear
      const targetHeight = WORLD_H + 2.3;
      const targetWidth = WORLD_W + 1.8;
      const distV = targetHeight / (2 * Math.tan(fovRad / 2));
      const distH = targetWidth / (2 * Math.tan(fovRad / 2) * aspect);
      baseCameraZ = Math.max(distV, distH);
      camera.position.z = baseCameraZ;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
      if (composer) composer.setSize(w, h);
      if (bloomPass) bloomPass.resolution.set(w, h);
    };

    // Subtle Bloom post-processing on real GPUs only (high threshold prevents top-frame white glare)
    let composer: EffectComposer | null = null;
    let bloomPass: UnrealBloomPass | null = null;
    if (!isSoftwareGl) {
      composer = new EffectComposer(renderer);
      composer.addPass(new RenderPass(scene, camera));
      bloomPass = new UnrealBloomPass(new THREE.Vector2(800, 600), 0.22, 0.35, 0.98);
      composer.addPass(bloomPass);
    }

    // Studio 3-point lighting rig + explosion flash
    const hemiLight = new THREE.HemisphereLight(0xa5d8ff, 0x0d1120, 0.85);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff1dc, 1.75);
    keyLight.position.set(8, 12, 16);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.width = 1024;
    keyLight.shadow.mapSize.height = 1024;
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 45;
    keyLight.shadow.camera.left = -10;
    keyLight.shadow.camera.right = 10;
    keyLight.shadow.camera.top = 11;
    keyLight.shadow.camera.bottom = -11;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 1.4);
    rimLight.position.set(-10, -4, -8);
    scene.add(rimLight);

    const fillLight = new THREE.DirectionalLight(0xff8ec7, 0.55);
    fillLight.position.set(-9, 8, 10);
    scene.add(fillLight);

    const flashLight = new THREE.PointLight(0xff8800, 0, 18, 1.6);
    flashLight.position.set(0, 0, 2.5);
    scene.add(flashLight);

    // Asset pack & arena
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const assets: ProceduralAssetPack = createAssetPack(maxAniso);

    const bucketWidth = BOARD_WIDTH / 5;
    const bucketDefs = [
      { score: 100, color: '#ff8fb8', hex: 0xff8fb8 },
      { score: 500, color: '#38e8ff', hex: 0x38e8ff },
      { score: 1000, color: '#ffd400', hex: 0xffd400 },
      { score: 500, color: '#38e8ff', hex: 0x38e8ff },
      { score: 100, color: '#ff8fb8', hex: 0xff8fb8 },
    ];
    let scoreBuckets: ScoreBucket[] = bucketDefs.map((b, i) => ({
      id: `bucket-${i}`,
      xStart: i * bucketWidth,
      xEnd: (i + 1) * bucketWidth,
      scoreValue: b.score,
      color: b.color,
      hex: b.hex,
      pulseTime: 0,
    }));

    const arena: ArenaRig = buildArenaFrame(assets, scoreBuckets);
    scene.add(arena.group);

    const turret: TurretRig = buildTurretLauncher(assets);
    scene.add(turret.root);

    // Ambient floating background motes across full widescreen stage (InstancedMesh)
    const moteCount = 140;
    const moteGeo = new THREE.OctahedronGeometry(0.06, 0);
    const moteMat = new THREE.MeshBasicMaterial({
      color: 0x7dd3fc,
      transparent: true,
      opacity: 0.45,
    });
    const moteMesh = new THREE.InstancedMesh(moteGeo, moteMat, moteCount);
    moteMesh.frustumCulled = false;
    const moteData = Array.from({ length: moteCount }, () => ({
      x: (Math.random() - 0.5) * 46,
      y: (Math.random() - 0.5) * 26,
      z: -2 - Math.random() * 16,
      speed: 0.15 + Math.random() * 0.45,
      phase: Math.random() * Math.PI * 2,
      scale: 0.5 + Math.random() * 1.4,
    }));
    scene.add(moteMesh);

    // Instanced 3D explosion sparks pool
    const particleMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.95,
    });
    const particleInstanced = new THREE.InstancedMesh(assets.sparkGeo, particleMat, MAX_PARTICLES);
    particleInstanced.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    particleInstanced.frustumCulled = false;
    const particles: ParticleData[] = Array.from({ length: MAX_PARTICLES }, () => ({
      active: false,
      x: 0,
      y: 0,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      rx: 0,
      ry: 0,
      vrx: 0,
      vry: 0,
      scale: 0,
      life: 0,
      maxLife: 1,
      color: 0xffffff,
    }));
    let particleCursor = 0;
    scene.add(particleInstanced);

    // Instanced 3D aiming trajectory dots
    const trajGeo = new THREE.SphereGeometry(0.11, 12, 10);
    const trajMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.88,
    });
    const trajMesh = new THREE.InstancedMesh(trajGeo, trajMat, MAX_TRAJECTORY_DOTS);
    trajMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    trajMesh.frustumCulled = false;
    scene.add(trajMesh);

    // Bomb aiming blast radius preview ring
    const bombPreviewGeo = new THREE.TorusGeometry(165 * WORLD_SCALE, 0.045, 10, 64);
    const bombPreviewMat = new THREE.MeshBasicMaterial({
      color: 0xff7314,
      transparent: true,
      opacity: 0.72,
    });
    const bombPreviewRing = new THREE.Mesh(bombPreviewGeo, bombPreviewMat);
    bombPreviewRing.visible = false;
    bombPreviewRing.position.z = 0.25;
    scene.add(bombPreviewRing);

    // Landing ghost orb preview
    const landingRingGeo = new THREE.TorusGeometry(WORLD_BUBBLE_R, 0.032, 10, 32);
    const landingRingMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.6,
    });
    const landingRing = new THREE.Mesh(landingRingGeo, landingRingMat);
    landingRing.visible = false;
    landingRing.position.z = 0.16;
    scene.add(landingRing);

    // Multi-segment laser aiming preview lines (supports 2 wall bounces!)
    const laserAimGeo = new THREE.CylinderGeometry(0.052, 0.052, 1, 10);
    const laserAimMat = new THREE.MeshBasicMaterial({
      color: 0x00e5ff,
      transparent: true,
      opacity: 0.68,
    });
    const laserAimSegments: THREE.Mesh[] = Array.from({ length: 3 }, () => {
      const m = new THREE.Mesh(laserAimGeo, laserAimMat);
      m.visible = false;
      scene.add(m);
      return m;
    });

    // Bubble flight trail (glowing instanced orbs trailing active projectile)
    const trailGeo = new THREE.SphereGeometry(0.24, 12, 10);
    const trailMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.52,
    });
    const trailMesh = new THREE.InstancedMesh(trailGeo, trailMat, MAX_TRAIL_DOTS);
    trailMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    trailMesh.frustumCulled = false;
    scene.add(trailMesh);
    const trailHistory: { x: number; y: number; color: number; age: number }[] = [];

    // Active flying laser beam cylinder
    const activeLaserGroup = new THREE.Group();
    const activeLaserOuterGeo = new THREE.CylinderGeometry(0.24, 0.24, 1, 12);
    const activeLaserInnerGeo = new THREE.CylinderGeometry(0.085, 0.085, 1, 10);
    const activeLaserOuterMat = new THREE.MeshBasicMaterial({
      color: 0x00e5ff,
      transparent: true,
      opacity: 0.55,
    });
    const activeLaserInnerMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.95,
    });
    const activeLaserOuter = new THREE.Mesh(activeLaserOuterGeo, activeLaserOuterMat);
    const activeLaserInner = new THREE.Mesh(activeLaserInnerGeo, activeLaserInnerMat);
    activeLaserGroup.add(activeLaserOuter, activeLaserInner);
    activeLaserGroup.visible = false;
    scene.add(activeLaserGroup);

    // Chapter backdrop & boss core holders
    let currentBackdropChapter = -1;
    let backdropRig: ChapterBackdropRig | null = null;
    let bossCoreRig: BossCoreRig | null = null;

    // Groups for dynamic entities
    const gridGroup = new THREE.Group();
    const pegGroup = new THREE.Group();
    const fallingGroup = new THREE.Group();
    const vfxGroup = new THREE.Group();
    scene.add(gridGroup, pegGroup, fallingGroup, vfxGroup);

    const shockwaveGeo = new THREE.TorusGeometry(1, 0.075, 12, 48);
    const shockwaves: ShockwaveRing[] = [];
    const laserBeams: LaserBeam3D[] = [];
    const popups: InternalPopup[] = [];

    // Simulation state
    let levelIndex = 0;
    let difficulty: DifficultyKey = 'medium';
    let mode: GameMode = 'campaign';
    let cameraMode: CameraMode = 'dynamic';
    let status: GameStatus = 'title';
    let gameOverReason: 'time' | 'ammo' | 'descent' = 'time';
    let score = 0;
    let timeLeft = LEVELS[0].timeLimit;
    let timeAccum = 0;
    let remainingAmmo = LEVELS[0].maxAmmo;
    let bubblesPopped = 0;
    let bubblesShot = 0;
    let comboCount = 0;
    let maxCombo = 0;
    let currentColor = 'pink';
    let nextColor = 'cyan';
    let armedPowerUp: PowerUpType = 'none';
    let powerUpInventory: PowerUpInventory = { rainbow: 2, bomb: 2, laser: 2 };
    let powerUpCharge = 0;
    let feverCharge = 0;
    let feverActive = false;
    let feverTimeLeft = 0;
    let hitstopTimer = 0;
    let bossHp = 0;
    let bossMaxHp = 0;
    let bossHitFlash = 0;
    let endlessWave = 1;
    let victoryFireworkTimer = 0;
    let simElapsed = 0;
    let shooterAngle = -Math.PI / 2;
    let spawnTimer = 0;
    let screenShake = 0;
    let ammoEmptyTimer: ReturnType<typeof setTimeout> | null = null;
    let lastEarnedStars = 0;
    let lastTimeBonus = 0;
    let lastAmmoBonus = 0;
    let lastFinalScore = 0;
    let lastClearSeconds = 0;

    let pointerParallaxX = 0;
    let pointerParallaxY = 0;

    let bubbleGrid: (BubbleNode | null)[][] = [];
    const bubbleMeshes = new Map<string, THREE.Group>();
    let pegs: Peg[] = [];
    const pegMeshMap = new Map<string, { group: THREE.Group; capMat: THREE.MeshPhysicalMaterial; dispose: () => void }>();
    let activeBubble: ActiveBubble | null = null;
    let activeBubbleMesh: THREE.Group | null = null;
    let loadedBubbleMesh: THREE.Group | null = null;
    let loadedMeshSignature = '';
    let fallingBubbles: FallingBubble[] = [];
    const fallingMeshes = new Map<string, THREE.Group>();

    let localBest = (() => {
      try {
        return parseInt(localStorage.getItem('bubble_shooter_local_best') || '0', 10) || 0;
      } catch {
        return 0;
      }
    })();

    let endlessBestScore = (() => {
      try {
        return parseInt(localStorage.getItem('bubble_shooter_endless_best') || '0', 10) || 0;
      } catch {
        return 0;
      }
    })();

    let bestClearTime: number | null = (() => {
      try {
        const s = localStorage.getItem('bubble_shooter_best_clear_time');
        return s ? parseInt(s, 10) : null;
      } catch {
        return null;
      }
    })();

    // Structured leaderboard (auto-migrates legacy number[] format)
    let leaderboard: LeaderboardEntry[] = (() => {
      const v2 = readStorageJSON<LeaderboardEntry[] | null>('bubble_shooter_leaderboard_v2', null);
      if (v2 && Array.isArray(v2)) return v2;
      const legacy = readStorageJSON<number[]>('bubble_shooter_leaderboard', []);
      return legacy
        .filter((n) => typeof n === 'number' && n > 0)
        .map((n) => ({ score: n, levelNumber: 1, mode: 'campaign' as GameMode, timestamp: Date.now() }));
    })();

    let levelProgress: Record<number, LevelProgress> = readStorageJSON<Record<number, LevelProgress>>(
      'bubble_shooter_level_progress',
      {}
    );

    const clearAmmoTimer = () => {
      if (ammoEmptyTimer) {
        clearTimeout(ammoEmptyTimer);
        ammoEmptyTimer = null;
      }
    };

    let lastHudPush = 0;
    const emitHud = (force = false) => {
      const now = performance.now();
      if (!force && now - lastHudPush < 55) return;
      lastHudPush = now;
      const lvl = LEVELS[levelIndex];
      const diff = DIFFICULTY_SETTINGS[difficulty];
      const effectiveSpawnMax =
        mode === 'endless'
          ? Math.max(420, 1280 - endlessWave * 55) / Math.max(0.85, diff.spawnMultiplier || 1)
          : lvl.spawnIntervalTicks > 0 && diff.spawnMultiplier > 0
          ? lvl.spawnIntervalTicks / diff.spawnMultiplier
          : 0;

      const projPopups: FloatingPopup[] = popups.slice(-8).map((p) => {
        _v1.set(p.wx, p.wy + p.age * 1.4, 0.9);
        _v1.project(camera);
        return {
          id: p.id,
          screenX: (_v1.x * 0.5 + 0.5) * 100,
          screenY: (-_v1.y * 0.5 + 0.5) * 100,
          text: p.text,
          color: p.color,
        };
      });

      onHudUpdateRef.current({
        status,
        mode,
        cameraMode,
        levelIndex,
        levelNumber: lvl.levelNumber,
        levelName: mode === 'endless' ? `Endless Wave ${endlessWave}` : lvl.name,
        chapterName: lvl.theme.chapterName,
        score,
        timeLeft: Math.ceil(timeLeft),
        timeLimit: lvl.timeLimit,
        remainingAmmo: mode === 'endless' ? 99 : remainingAmmo,
        maxAmmo: mode === 'endless' ? 99 : Math.max(8, lvl.maxAmmo + diff.ammoBonus),
        bubblesPopped,
        bubblesShot,
        comboCount,
        maxCombo,
        currentColor,
        nextColor,
        armedPowerUp,
        powerUpInventory: { ...powerUpInventory },
        powerUpCharge,
        feverCharge,
        feverActive,
        feverTimeLeft,
        bossActive: mode === 'campaign' && lvl.isBoss && bossMaxHp > 0,
        bossTitle: lvl.bossTitle || '',
        bossHp,
        bossMaxHp,
        endlessWave,
        endlessBestScore,
        spawnPercent: effectiveSpawnMax > 0 ? Math.min(100, (spawnTimer / effectiveSpawnMax) * 100) : 0,
        localBest,
        lastEarnedStars,
        lastTimeBonus,
        lastAmmoBonus,
        lastFinalScore,
        lastClearSeconds,
        gameOverReason,
        popups: projPopups,
      });
    };

    const addPopup = (bx: number, by: number, text: string, color: string) => {
      popups.push({
        id: `pop-${Math.random().toString(36).slice(2)}`,
        wx: boardToWorldX(bx),
        wy: boardToWorldY(by),
        text,
        color,
        age: 0,
        duration: 0.95,
      });
    };

    const spawnParticles = (bx: number, by: number, colorHex: number, count: number) => {
      const wx = boardToWorldX(bx);
      const wy = boardToWorldY(by);
      for (let i = 0; i < count; i++) {
        const p = particles[particleCursor];
        particleCursor = (particleCursor + 1) % MAX_PARTICLES;
        const angle = Math.random() * Math.PI * 2;
        const spd = 2.0 + Math.random() * 5.8;
        p.active = true;
        p.x = wx;
        p.y = wy;
        p.z = 0.15 + Math.random() * 0.4;
        p.vx = Math.cos(angle) * spd;
        p.vy = Math.sin(angle) * spd + 1.2;
        p.vz = (Math.random() - 0.35) * 5.2;
        p.rx = Math.random() * Math.PI;
        p.ry = Math.random() * Math.PI;
        p.vrx = (Math.random() - 0.5) * 12;
        p.vry = (Math.random() - 0.5) * 12;
        p.scale = 0.55 + Math.random() * 1.15;
        p.life = 0;
        p.maxLife = 0.45 + Math.random() * 0.4;
        p.color = colorHex;
      }
    };

    const spawnShockwave = (bx: number, by: number, maxRadiusBoard: number, colorHex: number) => {
      const mat = new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: 0.9,
      });
      const mesh = new THREE.Mesh(shockwaveGeo, mat);
      mesh.position.set(boardToWorldX(bx), boardToWorldY(by), 0.35);
      mesh.scale.setScalar(0.15);
      vfxGroup.add(mesh);
      shockwaves.push({
        mesh,
        mat,
        age: 0,
        duration: 0.48,
        maxScale: maxRadiusBoard * WORLD_SCALE,
      });
    };

    const spawnBeam = (x1: number, y1: number, x2: number, y2: number, colorHex = 0x00e5ff) => {
      const wx1 = boardToWorldX(x1);
      const wy1 = boardToWorldY(y1);
      const wx2 = boardToWorldX(x2);
      const wy2 = boardToWorldY(y2);
      _v1.set(wx2 - wx1, wy2 - wy1, 0);
      const len = Math.max(0.01, _v1.length());
      _v1.normalize();

      const outerMat = new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: 0.65,
      });
      const innerMat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.98,
      });
      const outer = new THREE.Mesh(activeLaserOuterGeo, outerMat);
      const inner = new THREE.Mesh(activeLaserInnerGeo, innerMat);
      outer.scale.set(1, len, 1);
      inner.scale.set(1, len, 1);

      const g = new THREE.Group();
      g.position.set((wx1 + wx2) / 2, (wy1 + wy2) / 2, 0.35);
      g.quaternion.setFromUnitVectors(_upVec, _v1);
      g.add(outer, inner);
      vfxGroup.add(g);

      laserBeams.push({ group: g, outerMat, innerMat, age: 0, duration: 0.42 });
    };

    const triggerFlash = (bx: number, by: number, colorHex: number, intensity = 16) => {
      flashLight.position.set(boardToWorldX(bx), boardToWorldY(by), 2.2);
      flashLight.color.setHex(colorHex);
      flashLight.intensity = intensity;
    };

    const saveScore = (val: number) => {
      if (val <= 0) return;
      if (mode === 'endless' && val > endlessBestScore) {
        endlessBestScore = val;
        try {
          localStorage.setItem('bubble_shooter_endless_best', val.toString());
        } catch {
          // ignore
        }
      }
      if (val > localBest) {
        localBest = val;
        try {
          localStorage.setItem('bubble_shooter_local_best', val.toString());
        } catch {
          // ignore
        }
      }
      const entry: LeaderboardEntry = {
        score: val,
        levelNumber: LEVELS[levelIndex].levelNumber,
        mode,
        wave: mode === 'endless' ? endlessWave : undefined,
        timestamp: Date.now(),
      };
      const nextBoard = [...leaderboard, entry]
        .sort((a, b) => b.score - a.score)
        .slice(0, 12);
      leaderboard = nextBoard;
      try {
        localStorage.setItem('bubble_shooter_leaderboard_v2', JSON.stringify(nextBoard));
      } catch {
        // ignore
      }
      onProgressSavedRef.current(
        { ...levelProgress },
        [...leaderboard],
        bestClearTime,
        endlessBestScore
      );
    };

    const damageBoss = (dmg: number, bx: number, by: number) => {
      const lvl = LEVELS[levelIndex];
      if (mode !== 'campaign' || !lvl.isBoss || bossMaxHp <= 0 || bossHp <= 0) return;
      bossHp = Math.max(0, bossHp - dmg);
      bossHitFlash = 1.0;
      if (dmg >= 6) {
        hitstopTimer = Math.max(hitstopTimer, 0.05);
        gameAudio.playBossHit();
      }
      if (bossHp === 0) {
        // Boss shattered! Massive explosion & victory bonus
        hitstopTimer = 0.085;
        screenShake = 1.0;
        gameAudio.playBossDefeat();
        addScore(2500);
        addPopup(BOARD_WIDTH / 2, 120, `${lvl.bossTitle} Defeated! +2500`, '#ffd400');
        spawnShockwave(BOARD_WIDTH / 2, 100, 260, 0xffd400);
        spawnParticles(BOARD_WIDTH / 2, 95, 0xffd400, 42);
        spawnParticles(bx, by, 0xff2e88, 28);
        for (let r = 0; r < HEX_GRID_ROWS; r++) {
          for (let c = 0; c < getMaxColsForRow(r); c++) {
            const b = bubbleGrid[r][c];
            if (b) {
              bubbleGrid[r][c] = null;
              removeBubbleMesh(b.id);
              spawnParticles(b.x, b.y, BUBBLE_COLORS[b.colorName]?.hex || 0xffffff, 8);
              bubblesPopped++;
            }
          }
        }
      }
    };

    const chargePowerUpAndFever = (popCount: number, isCombo: boolean) => {
      powerUpCharge += popCount;
      if (powerUpCharge >= POWERUP_EARN_TARGET) {
        powerUpCharge -= POWERUP_EARN_TARGET;
        const pool: ('rainbow' | 'bomb' | 'laser')[] = ['rainbow', 'bomb', 'laser'];
        const chosen = pool[Math.floor(Math.random() * pool.length)];
        powerUpInventory[chosen] = Math.min(9, powerUpInventory[chosen] + 1);
        const label = chosen === 'rainbow' ? '+1 Rainbow!' : chosen === 'bomb' ? '+1 Bomb!' : '+1 Laser!';
        const col = chosen === 'rainbow' ? '#ffd400' : chosen === 'bomb' ? '#ff7314' : '#00e5ff';
        addPopup(BOARD_WIDTH / 2, BOARD_HEIGHT / 2 - 60, label, col);
        gameAudio.playPowerUpEarn();
      }
      if (!feverActive) {
        feverCharge = Math.min(100, feverCharge + (isCombo ? 12 : 6) * popCount);
        if (feverCharge >= 100) {
          feverActive = true;
          feverTimeLeft = FEVER_DURATION;
          screenShake = Math.max(screenShake, 0.45);
          hitstopTimer = Math.max(hitstopTimer, 0.055);
          gameAudio.playFever();
          addPopup(BOARD_WIDTH / 2, BOARD_HEIGHT / 2 - 110, 'FEVER MODE 2x!', '#ffd400');
          spawnShockwave(BOARD_WIDTH / 2, BOARD_HEIGHT / 2, 220, 0xffd400);
        }
      } else {
        // Extend fever slightly on hot streaks
        feverTimeLeft = Math.min(FEVER_DURATION, feverTimeLeft + 0.35 * popCount);
      }
    };

    const addScore = (delta: number) => {
      if (delta <= 0) return;
      const mult = feverActive ? 2 : 1;
      score += Math.round(delta * mult);
      if (mode === 'endless' && score > endlessBestScore) {
        endlessBestScore = score;
        try {
          localStorage.setItem('bubble_shooter_endless_best', score.toString());
        } catch {
          // ignore
        }
      }
      if (score > localBest) {
        localBest = score;
        try {
          localStorage.setItem('bubble_shooter_local_best', score.toString());
        } catch {
          // ignore
        }
      }
    };

    const syncLoadedBubbleMesh = () => {
      const armed = armedPowerUp !== 'none' && powerUpInventory[armedPowerUp] > 0 ? armedPowerUp : 'none';
      const sig = `${armed}:${currentColor}`;
      if (sig === loadedMeshSignature && loadedBubbleMesh) return;
      if (loadedBubbleMesh) turret.root.remove(loadedBubbleMesh);
      loadedBubbleMesh = buildBubbleMesh(assets, currentColor, armed, false);
      loadedBubbleMesh.scale.setScalar(0.86);
      loadedBubbleMesh.position.set(0, 0, 0.14);
      turret.root.add(loadedBubbleMesh);
      loadedMeshSignature = sig;

      const accentHex =
        armed === 'bomb'
          ? 0xff7314
          : armed === 'laser'
          ? 0x00e5ff
          : armed === 'rainbow'
          ? 0xffd400
          : (BUBBLE_COLORS[currentColor] || BUBBLE_COLORS.pink).hex;
      turret.collarMat.color.setHex(accentHex);
      turret.collarMat.emissive.setHex(accentHex);
      turret.tipMat.color.setHex(accentHex);
    };

    const removeBubbleMesh = (id: string) => {
      const m = bubbleMeshes.get(id);
      if (m) {
        gridGroup.remove(m);
        bubbleMeshes.delete(id);
      }
    };

    const createGridBubbleMesh = (node: BubbleNode) => {
      const isSpecial = node.powerUp !== 'none';
      const m = buildBubbleMesh(assets, node.colorName, node.powerUp, isSpecial, node.shieldHp);
      m.position.set(boardToWorldX(node.x), boardToWorldY(node.y), 0);
      gridGroup.add(m);
      bubbleMeshes.set(node.id, m);
    };

    const clearSceneEntities = () => {
      bubbleMeshes.forEach((m) => gridGroup.remove(m));
      bubbleMeshes.clear();
      pegMeshMap.forEach((p) => {
        pegGroup.remove(p.group);
        p.dispose();
      });
      pegMeshMap.clear();
      fallingMeshes.forEach((m) => fallingGroup.remove(m));
      fallingMeshes.clear();
      if (activeBubbleMesh) {
        vfxGroup.remove(activeBubbleMesh);
        activeBubbleMesh = null;
      }
      shockwaves.forEach((s) => {
        vfxGroup.remove(s.mesh);
        s.mat.dispose();
      });
      shockwaves.length = 0;
      laserBeams.forEach((l) => {
        vfxGroup.remove(l.group);
        l.outerMat.dispose();
        l.innerMat.dispose();
      });
      laserBeams.length = 0;
      popups.length = 0;
      trailHistory.length = 0;
      particles.forEach((p) => (p.active = false));
      if (bossCoreRig) {
        scene.remove(bossCoreRig.group);
        bossCoreRig.dispose();
        bossCoreRig = null;
      }
    };

    const spawnEndlessFormation = (wave: number) => {
      const lvl = LEVELS[levelIndex];
      const allowed = getAllowedColors(lvl, difficulty, score);
      const rows = Math.min(6, 3 + Math.floor((wave - 1) / 2));
      for (let r = 0; r < rows; r++) {
        const cols = getMaxColsForRow(r);
        for (let c = 0; c < cols; c++) {
          if (r === rows - 1 && Math.random() < 0.22) continue;
          const colorName = allowed[Math.floor(Math.random() * allowed.length)];
          const coords = getGridPixelCoords(r, c);
          const roll = Math.random();
          const powerUp: PowerUpType =
            roll < 0.03 ? 'bomb' : roll < 0.055 ? 'laser' : roll < 0.08 ? 'rainbow' : 'none';
          const shieldHp = wave >= 3 && r === rows - 1 && powerUp === 'none' && Math.random() < 0.2 ? 1 : 0;
          const node: BubbleNode = {
            id: `ew-${wave}-${r}-${c}-${Math.random()}`,
            gridX: c,
            gridY: r,
            x: coords.x,
            y: coords.y,
            radius: BUBBLE_RADIUS,
            colorName,
            isAnchor: r === 0,
            wiggleX: 0,
            wiggleY: 0,
            wiggleDx: 0,
            wiggleDy: 0,
            wiggleDecay: 0.9,
            powerUp,
            shieldHp,
          };
          bubbleGrid[r][c] = node;
          createGridBubbleMesh(node);
        }
      }
    };

    const syncBackdrop = (chapter: number, accentHex: number) => {
      if (currentBackdropChapter === chapter && backdropRig) return;
      if (backdropRig) {
        scene.remove(backdropRig.group);
        backdropRig.dispose();
        backdropRig = null;
      }
      currentBackdropChapter = chapter;
      backdropRig = buildChapterBackdrop(chapter, accentHex);
      scene.add(backdropRig.group);
    };

    const loadLevel = (
      idx: number,
      diff: DifficultyKey = difficulty,
      targetStatus: GameStatus = 'playing',
      nextMode: GameMode = 'campaign'
    ) => {
      clearAmmoTimer();
      clearSceneEntities();

      mode = nextMode;
      levelIndex = Math.max(0, Math.min(LEVELS.length - 1, idx));
      difficulty = diff;
      const lvl = LEVELS[levelIndex];
      const diffSetting = DIFFICULTY_SETTINGS[difficulty];

      // Apply chapter theme lighting, background & 3D chapter props
      scene.background = new THREE.Color(lvl.theme.bgHex);
      scene.fog = new THREE.FogExp2(lvl.theme.fogHex, 0.014);
      keyLight.color.setHex(lvl.theme.keyLightHex);
      rimLight.color.setHex(lvl.theme.rimLightHex);
      assets.railGlowMat.color.setHex(lvl.theme.accentHex);
      assets.railGlowMat.emissive.setHex(lvl.theme.accentHex);
      assets.railGlowMat.emissiveIntensity = 1.1;
      moteMat.color.setHex(lvl.theme.accentHex);
      syncBackdrop(lvl.chapter, lvl.theme.accentHex);

      status = targetStatus;
      score = 0;
      endlessWave = 1;
      timeLeft = mode === 'endless' ? 90 : lvl.timeLimit;
      timeAccum = 0;
      remainingAmmo = mode === 'endless' ? 99 : Math.max(8, lvl.maxAmmo + diffSetting.ammoBonus);
      bubblesPopped = 0;
      bubblesShot = 0;
      comboCount = 0;
      maxCombo = 0;
      spawnTimer = 0;
      screenShake = 0;
      hitstopTimer = 0;
      powerUpCharge = 0;
      feverCharge = 0;
      feverActive = false;
      feverTimeLeft = 0;
      bossHitFlash = 0;
      victoryFireworkTimer = 0;
      lastEarnedStars = 0;
      lastTimeBonus = 0;
      lastAmmoBonus = 0;
      lastFinalScore = 0;
      lastClearSeconds = 0;
      armedPowerUp = 'none';
      powerUpInventory = { rainbow: 2, bomb: 2, laser: 2 };
      shooterAngle = -Math.PI / 2;
      activeBubble = null;
      fallingBubbles = [];

      // Boss Sentinel setup
      if (mode === 'campaign' && lvl.isBoss && lvl.bossHp) {
        bossMaxHp = lvl.bossHp;
        bossHp = lvl.bossHp;
        bossCoreRig = buildBossCore(lvl.theme.accentHex);
        scene.add(bossCoreRig.group);
      } else {
        bossMaxHp = 0;
        bossHp = 0;
      }

      // Sync adaptive music profile
      gameAudio.setMusicContext(lvl.chapter, mode === 'campaign' && lvl.isBoss, targetStatus === 'playing' ? 0.35 : 0.15);
      if (targetStatus === 'playing') {
        gameAudio.startMusic();
      }

      const allowed = getAllowedColors(lvl, difficulty, 0);
      currentColor = allowed[Math.floor(Math.random() * allowed.length)];
      nextColor = allowed[Math.floor(Math.random() * allowed.length)];

      // Build pegs (including moving hazard bumpers on Boss / milestone levels)
      pegs = lvl.pegs.map((p, i) => ({
        id: `peg-${levelIndex}-${i}`,
        x: p.x,
        y: p.y,
        baseX: p.x,
        moveRange: p.moveRange || 0,
        moveSpeed: p.moveSpeed || 0,
        movePhase: p.movePhase || 0,
        radius: p.type === 'bouncy' ? 14 : p.type === 'bomb' ? 16 : 10,
        type: p.type,
        hitCount: 0,
        maxHits: p.type === 'bomb' ? 1 : 10,
        wiggleAngle: 0,
        wiggleTime: 0,
        scoreValue: p.type === 'score-multiplier' ? 250 : p.type === 'bouncy' ? 150 : 100,
      }));
      pegs.forEach((peg) => {
        const pm = buildPegMesh(assets, peg);
        pegGroup.add(pm.group);
        pegMeshMap.set(peg.id, pm);
      });

      // Build hex grid
      bubbleGrid = Array.from({ length: HEX_GRID_ROWS }, () =>
        Array.from({ length: HEX_GRID_COLS }, () => null)
      );

      if (mode === 'endless') {
        spawnEndlessFormation(1);
      } else {
        lvl.initialBubbles.forEach((seed) => {
          if (seed.gridY < HEX_GRID_ROWS && seed.gridX < getMaxColsForRow(seed.gridY)) {
            const colorName = allowed.includes(seed.colorName)
              ? seed.colorName
              : allowed[(seed.gridY + seed.gridX) % allowed.length];
            const coords = getGridPixelCoords(seed.gridY, seed.gridX);
            const node: BubbleNode = {
              id: `b-${levelIndex}-${seed.gridY}-${seed.gridX}`,
              gridX: seed.gridX,
              gridY: seed.gridY,
              x: coords.x,
              y: coords.y,
              radius: BUBBLE_RADIUS,
              colorName,
              isAnchor: seed.gridY === 0,
              wiggleX: 0,
              wiggleY: 0,
              wiggleDx: 0,
              wiggleDy: 0,
              wiggleDecay: 0.9,
              powerUp: seed.powerUp || 'none',
              shieldHp: seed.shieldHp || 0,
            };
            bubbleGrid[seed.gridY][seed.gridX] = node;
            createGridBubbleMesh(node);
          }
        });
      }

      loadedMeshSignature = '';
      syncLoadedBubbleMesh();
      emitHud(true);
    };

    const findMatchCluster = (startRow: number, startCol: number, matchColor: string) => {
      const visited: boolean[][] = Array.from({ length: HEX_GRID_ROWS }, () =>
        Array.from({ length: HEX_GRID_COLS }, () => false)
      );
      const cluster: { r: number; c: number }[] = [];
      const queue: { r: number; c: number }[] = [{ r: startRow, c: startCol }];
      visited[startRow][startCol] = true;

      while (queue.length > 0) {
        const curr = queue.shift()!;
        cluster.push(curr);
        for (const n of getNeighbors(curr.r, curr.c)) {
          const nb = bubbleGrid[n.r][n.c];
          if (
            nb &&
            !visited[n.r][n.c] &&
            (nb.colorName === matchColor || nb.powerUp === 'rainbow')
          ) {
            visited[n.r][n.c] = true;
            queue.push(n);
          }
        }
      }
      return cluster;
    };

    const triggerSplashZone = (cx: number, cy: number, radiusMax: number, comboMult = 1) => {
      gameAudio.playBlast();
      spawnShockwave(cx, cy, radiusMax, 0x38bdf8);
      spawnParticles(cx, cy, 0x38bdf8, 16);
      triggerFlash(cx, cy, 0x38bdf8, 14);

      let count = 0;
      for (let r = 0; r < HEX_GRID_ROWS; r++) {
        for (let c = 0; c < getMaxColsForRow(r); c++) {
          const b = bubbleGrid[r][c];
          if (b && Math.hypot(b.x - cx, b.y - cy) <= radiusMax) {
            popBubble(r, c, true, comboMult, true);
            count++;
          }
        }
      }

      pegs.forEach((peg) => {
        if (Math.hypot(peg.x - cx, peg.y - cy) <= radiusMax + peg.radius) {
          peg.wiggleTime = 14;
          peg.hitCount++;
          spawnParticles(peg.x, peg.y, 0xffd400, 6);
          if (peg.type === 'bomb') {
            peg.type = 'normal';
            const pm = pegMeshMap.get(peg.id);
            if (pm) {
              pm.capMat.color.setHex(0xcbd5e1);
              pm.capMat.emissive.setHex(0x1e293b);
              pm.capMat.emissiveIntensity = 0.2;
            }
            screenShake = Math.max(screenShake, 0.5);
            triggerSplashZone(peg.x, peg.y, 160, comboMult);
          } else {
            const pts = Math.round(peg.scoreValue * comboMult);
            addScore(pts);
            addPopup(peg.x, peg.y - 16, `+${pts}`, '#ffd400');
          }
        }
      });

      if (count > 0) {
        addPopup(cx, cy, `Blast x${count}`, '#38bdf8');
        if (count >= 4) hitstopTimer = Math.max(hitstopTimer, 0.045);
        damageBoss(Math.min(18, count * 2), cx, cy);
      }
    };

    const popBubble = (
      row: number,
      col: number,
      isSplash = false,
      comboMult = 1,
      pierceShield = false
    ) => {
      const bubble = bubbleGrid[row]?.[col];
      if (!bubble) return;

      // Armored bubble shield check (cracks on first normal hit, bypassed by bomb/laser/rainbow)
      if (bubble.shieldHp > 0 && !pierceShield) {
        bubble.shieldHp -= 1;
        gameAudio.playShieldCrack();
        spawnParticles(bubble.x, bubble.y, 0xe2e8f0, 10);
        addPopup(bubble.x, bubble.y, 'Shield Cracked', '#e2e8f0');
        const mesh = bubbleMeshes.get(bubble.id);
        const shield = mesh?.getObjectByName('shieldRing');
        if (shield && mesh) mesh.remove(shield);
        bubble.wiggleDx = (Math.random() - 0.5) * 5;
        bubble.wiggleDy = 4;
        return;
      }

      // Clear first to guarantee termination during chained power-ups
      bubbleGrid[row][col] = null;
      removeBubbleMesh(bubble.id);

      const embedded = bubble.powerUp !== 'none' ? bubble.powerUp : null;
      const pts = Math.round((embedded ? 260 : isSplash ? 150 : 100) * comboMult);
      bubblesPopped++;
      addScore(pts);
      chargePowerUpAndFever(1, comboMult > 1);
      damageBoss(embedded ? 4 : 1.5, bubble.x, bubble.y);
      gameAudio.playPop(1.0 + (col % 6) * 0.08);

      const colHex =
        embedded === 'rainbow'
          ? 0xffd400
          : embedded === 'bomb'
          ? 0xff7314
          : embedded === 'laser'
          ? 0x00e5ff
          : BUBBLE_COLORS[bubble.colorName]?.hex || 0xff2e88;
      const colCss =
        embedded === 'rainbow'
          ? '#ffd400'
          : embedded === 'bomb'
          ? '#ff7314'
          : embedded === 'laser'
          ? '#00e5ff'
          : BUBBLE_COLORS[bubble.colorName]?.value || '#ff2e88';

      spawnParticles(bubble.x, bubble.y, colHex, embedded ? 22 : 12);
      spawnParticles(bubble.x, bubble.y, 0xffffff, 4);
      spawnShockwave(bubble.x, bubble.y, embedded ? 90 : 38, colHex);
      addPopup(bubble.x, bubble.y, `+${pts}`, colCss);

      if (embedded === 'bomb') {
        screenShake = Math.max(screenShake, 0.72);
        hitstopTimer = Math.max(hitstopTimer, 0.06);
        triggerFlash(bubble.x, bubble.y, 0xff7314, 24);
        spawnShockwave(bubble.x, bubble.y, 165, 0xff7314);
        spawnParticles(bubble.x, bubble.y, 0xff7314, 20);
        addPopup(bubble.x, bubble.y - 24, 'Grid Bomb!', '#ff9233');
        triggerSplashZone(bubble.x, bubble.y, 155, comboMult);
      } else if (embedded === 'laser') {
        gameAudio.playLaser();
        screenShake = Math.max(screenShake, 0.4);
        triggerFlash(BOARD_WIDTH / 2, bubble.y, 0x00e5ff, 18);
        spawnBeam(0, bubble.y, BOARD_WIDTH, bubble.y, 0x00e5ff);
        addPopup(BOARD_WIDTH / 2, bubble.y - 18, 'Row Laser!', '#00e5ff');
        for (let c = 0; c < getMaxColsForRow(row); c++) {
          if (bubbleGrid[row][c]) popBubble(row, c, true, comboMult);
        }
      } else if (embedded === 'rainbow') {
        gameAudio.playRainbow();
        screenShake = Math.max(screenShake, 0.35);
        triggerFlash(bubble.x, bubble.y, 0xffd400, 18);
        [0xff2e88, 0xffd400, 0x00f078, 0x00e5ff, 0xa84dff].forEach((cHex) =>
          spawnParticles(bubble.x, bubble.y, cHex, 6)
        );
        addPopup(bubble.x, bubble.y - 22, 'Prism Burst!', '#ffd400');
        const adjColors = new Set<string>();
        getNeighbors(row, col).forEach((nb) => {
          const n = bubbleGrid[nb.r][nb.c];
          if (n) adjColors.add(n.colorName);
        });
        adjColors.forEach((cn) => {
          getNeighbors(row, col).forEach((nb) => {
            const n = bubbleGrid[nb.r][nb.c];
            if (n && n.colorName === cn) {
              findMatchCluster(nb.r, nb.c, cn).forEach((cell) => popBubble(cell.r, cell.c, true, comboMult));
            }
          });
        });
      }
    };

    const resolveFloatingBubbles = (comboMult = 1) => {
      const visited: boolean[][] = Array.from({ length: HEX_GRID_ROWS }, () =>
        Array.from({ length: HEX_GRID_COLS }, () => false)
      );
      const queue: { r: number; c: number }[] = [];
      for (let c = 0; c < getMaxColsForRow(0); c++) {
        if (bubbleGrid[0][c]) {
          queue.push({ r: 0, c });
          visited[0][c] = true;
        }
      }
      while (queue.length > 0) {
        const curr = queue.shift()!;
        for (const n of getNeighbors(curr.r, curr.c)) {
          if (bubbleGrid[n.r][n.c] && !visited[n.r][n.c]) {
            visited[n.r][n.c] = true;
            queue.push(n);
          }
        }
      }

      let dropped = 0;
      for (let r = 0; r < HEX_GRID_ROWS; r++) {
        for (let c = 0; c < getMaxColsForRow(r); c++) {
          const b = bubbleGrid[r][c];
          if (b && !visited[r][c]) {
            bubbleGrid[r][c] = null;
            removeBubbleMesh(b.id);
            const fb: FallingBubble = {
              id: `f-${b.id}-${Math.random()}`,
              x: b.x,
              y: b.y,
              vx: (Math.random() - 0.5) * 4.8,
              vy: 1.0 + Math.random() * 3.0,
              radius: BUBBLE_RADIUS,
              colorName: b.colorName,
              rotation: Math.random() * Math.PI * 2,
              rotSpeed: (Math.random() - 0.5) * 0.16,
            };
            fallingBubbles.push(fb);
            const m = buildBubbleMesh(assets, fb.colorName, 'none', false);
            m.position.set(boardToWorldX(fb.x), boardToWorldY(fb.y), 0.1);
            fallingGroup.add(m);
            fallingMeshes.set(fb.id, m);
            dropped++;
          }
        }
      }

      if (dropped > 0) {
        gameAudio.playChime(Math.min(Math.floor(dropped / 2), 8));
        const bonus = Math.round(dropped * 250 * comboMult);
        maxCombo = Math.max(maxCombo, dropped);
        addScore(bonus);
        addPopup(BOARD_WIDTH / 2, 230, `+${bonus} Cascade!`, '#34d399');
      }
    };

    const detonateBomb = (cx: number, cy: number) => {
      comboCount++;
      const mult = 1.0 + (comboCount - 1) * 0.5;
      screenShake = Math.max(screenShake, 0.85);
      triggerFlash(cx, cy, 0xff7314, 28);
      spawnShockwave(cx, cy, 175, 0xff7314);
      spawnShockwave(cx, cy, 110, 0xffd400);
      spawnParticles(cx, cy, 0xff5500, 24);
      spawnParticles(cx, cy, 0xffd400, 16);
      spawnParticles(cx, cy, 0xffffff, 10);
      triggerSplashZone(cx, cy, 165, mult);
      resolveFloatingBubbles(mult);
      addPopup(cx, cy - 26, 'Mega Blast!', '#ff9233');
    };

    const shiftGridDown = () => {
      for (let c = 0; c < getMaxColsForRow(HEX_GRID_ROWS - 1); c++) {
        if (bubbleGrid[HEX_GRID_ROWS - 1][c] !== null) {
          status = 'game_over';
          gameOverReason = 'descent';
          gameAudio.playBlast();
          saveScore(score);
          emitHud(true);
          return;
        }
      }

      // Shift rows down cleanly (rebuild meshes for odd/even stagger accuracy)
      for (let r = HEX_GRID_ROWS - 1; r > 0; r--) {
        const destCols = getMaxColsForRow(r);
        for (let c = 0; c < HEX_GRID_COLS; c++) {
          const old = bubbleGrid[r][c];
          if (r === HEX_GRID_ROWS - 1 && old) removeBubbleMesh(old.id);
          bubbleGrid[r][c] = null;
        }
        for (let c = 0; c < destCols; c++) {
          const src = bubbleGrid[r - 1][c] || null;
          if (src) {
            src.gridY = r;
            src.gridX = c;
            src.isAnchor = false;
            const coords = getGridPixelCoords(r, c);
            src.x = coords.x;
            src.y = coords.y;
            bubbleGrid[r][c] = src;
          }
        }
      }

      const lvl = LEVELS[levelIndex];
      const colors = getAllowedColors(lvl, difficulty, score);
      for (let c = 0; c < getMaxColsForRow(0); c++) {
        const colorName = colors[Math.floor(Math.random() * colors.length)];
        const coords = getGridPixelCoords(0, c);
        const roll = Math.random();
        const powerUp: PowerUpType =
          roll < 0.03 ? 'bomb' : roll < 0.055 ? 'laser' : roll < 0.08 ? 'rainbow' : 'none';
        const node: BubbleNode = {
          id: `sp-${Date.now()}-${c}-${Math.random()}`,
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
          wiggleDecay: 0.9,
          powerUp,
          shieldHp: mode === 'endless' && endlessWave >= 4 && powerUp === 'none' && Math.random() < 0.14 ? 1 : 0,
        };
        bubbleGrid[0][c] = node;
        createGridBubbleMesh(node);
      }

      pegs.forEach((p) => (p.wiggleTime = 14));
      gameAudio.playClick();
      addPopup(BOARD_WIDTH / 2, 74, 'Row Descending', '#fb7185');
    };

    const fireBubble = () => {
      if (status !== 'playing' || activeBubble || remainingAmmo <= 0) return;
      const lvl = LEVELS[levelIndex];
      const diffSetting = DIFFICULTY_SETTINGS[difficulty];
      const powerUp: PowerUpType =
        armedPowerUp !== 'none' && powerUpInventory[armedPowerUp] > 0 ? armedPowerUp : 'none';

      const progBoost = 1 + Math.floor(score / 1200) * 0.08;
      const baseSpeed = 12.2 * diffSetting.speedMultiplier * progBoost;
      const launchSpeed = powerUp === 'laser' ? 24.5 : powerUp === 'bomb' ? baseSpeed * 1.06 : baseSpeed;

      if (powerUp === 'laser') gameAudio.playLaser();
      else if (powerUp === 'rainbow') gameAudio.playRainbow();
      else gameAudio.playBounce(1.0);

      activeBubble = {
        x: SHOOTER_X,
        y: SHOOTER_Y,
        vx: Math.cos(shooterAngle) * launchSpeed,
        vy: Math.sin(shooterAngle) * launchSpeed,
        radius: BUBBLE_RADIUS,
        colorName: powerUp === 'none' ? currentColor : powerUp,
        bounceCount: 0,
        maxBouncesAllowed: 20,
        isSticky: false,
        powerUp,
        piercedCount: 0,
        hitPegIds: [],
        originX: SHOOTER_X,
        originY: SHOOTER_Y,
      };

      activeBubbleMesh = buildBubbleMesh(assets, activeBubble.colorName, powerUp, false);
      activeBubbleMesh.position.set(boardToWorldX(SHOOTER_X), boardToWorldY(SHOOTER_Y), 0.14);
      vfxGroup.add(activeBubbleMesh);

      if (powerUp !== 'none') {
        powerUpInventory[powerUp] = Math.max(0, powerUpInventory[powerUp] - 1);
        armedPowerUp = 'none';
      } else {
        const allowed = getAllowedColors(lvl, difficulty, score);
        currentColor = nextColor;
        nextColor = allowed[Math.floor(Math.random() * allowed.length)];
      }

      if (mode !== 'endless') {
        remainingAmmo -= 1;
      }
      bubblesShot += 1;
      syncLoadedBubbleMesh();
      emitHud(true);
    };

    const swapBubbles = () => {
      if (status !== 'playing' || activeBubble) return;
      gameAudio.playClick();
      const tmp = currentColor;
      currentColor = nextColor;
      nextColor = tmp;
      syncLoadedBubbleMesh();
      emitHud(true);
    };

    const selectPowerUp = (type: 'rainbow' | 'bomb' | 'laser') => {
      if (status !== 'playing' || activeBubble) return;
      if (powerUpInventory[type] <= 0) return;
      gameAudio.playClick();
      armedPowerUp = armedPowerUp === type ? 'none' : type;
      syncLoadedBubbleMesh();
      emitHud(true);
    };

    const togglePause = () => {
      if (status === 'playing') {
        gameAudio.playClick();
        status = 'paused';
        emitHud(true);
      } else if (status === 'paused') {
        gameAudio.playClick();
        status = 'playing';
        emitHud(true);
      }
    };

    const CAMERA_ORDER: CameraMode[] = ['dynamic', 'arcade', 'angled'];
    const cycleCameraMode = () => {
      gameAudio.playClick();
      const idx = CAMERA_ORDER.indexOf(cameraMode);
      cameraMode = CAMERA_ORDER[(idx + 1) % CAMERA_ORDER.length];
      emitHud(true);
    };

    // Wire imperative handle
    actionsRef.current = {
      startCampaign: (idx, diff) => {
        gameAudio.unlock();
        gameAudio.playClick();
        loadLevel(idx ?? levelIndex, diff ?? difficulty, 'playing', 'campaign');
      },
      startEndless: (diff) => {
        gameAudio.unlock();
        gameAudio.playClick();
        loadLevel(0, diff ?? difficulty, 'playing', 'endless');
      },
      goToTitle: () => {
        gameAudio.playClick();
        status = 'title';
        gameAudio.setMusicContext(LEVELS[levelIndex].chapter, false, 0.14);
        emitHud(true);
      },
      loadLevel: (idx, diff) => {
        gameAudio.unlock();
        gameAudio.playClick();
        loadLevel(idx, diff ?? difficulty, 'playing', 'campaign');
      },
      restartLevel: () => {
        gameAudio.unlock();
        gameAudio.playClick();
        loadLevel(levelIndex, difficulty, 'playing', mode);
      },
      setDifficulty: (diff) => {
        gameAudio.playClick();
        loadLevel(levelIndex, diff, status === 'title' ? 'title' : 'playing', mode);
      },
      cycleCameraMode,
      togglePause,
      swapBubbles,
      selectPowerUp,
      setMuted: (muted) => {
        gameAudio.setMute(muted);
      },
    };

    // Responsive 3D ray-plane pointer projection (works identically at any viewport/DPR/aspect!)
    const updateAimFromClient = (clientX: number, clientY: number) => {
      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      _ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      _ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      pointerParallaxX = _ndc.x;
      pointerParallaxY = _ndc.y;

      _raycaster.setFromCamera(_ndc, camera);
      if (_raycaster.ray.intersectPlane(_boardPlane, _v1)) {
        const bx = worldToBoardX(_v1.x);
        const by = worldToBoardY(_v1.y);
        const angle = Math.atan2(by - SHOOTER_Y, bx - SHOOTER_X);
        shooterAngle = Math.max(-2.95, Math.min(-0.19, angle));
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      updateAimFromClient(e.clientX, e.clientY);
    };

    const onPointerDown = (e: PointerEvent) => {
      gameAudio.unlock();
      if (e.button === 2 && status === 'playing') {
        swapBubbles();
        return;
      }
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      updateAimFromClient(e.clientX, e.clientY);
      if (e.pointerType === 'mouse') {
        fireBubble();
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      if (e.pointerType === 'touch' || e.pointerType === 'pen') {
        updateAimFromClient(e.clientX, e.clientY);
        fireBubble();
      }
    };

    const onContextMenu = (e: MouseEvent) => {
      e.preventDefault();
    };

    const onKeyDown = (e: KeyboardEvent) => {
      gameAudio.unlock();
      if (e.code === 'Space' && status !== 'title') {
        e.preventDefault();
        togglePause();
        return;
      }
      if (e.key === 'c' || e.key === 'C') {
        cycleCameraMode();
        return;
      }
      if (status !== 'playing') return;
      if (e.key === 'q' || e.key === 'Q') swapBubbles();
      if (e.key === '1') selectPowerUp('rainbow');
      if (e.key === '2') selectPowerUp('bomb');
      if (e.key === '3') selectPowerUp('laser');
      if (e.key === 'a' || e.key === 'A' || e.key === 'ArrowLeft') {
        shooterAngle = Math.max(-2.95, shooterAngle - 0.06);
      }
      if (e.key === 'd' || e.key === 'D' || e.key === 'ArrowRight') {
        shooterAngle = Math.min(-0.19, shooterAngle + 0.06);
      }
    };

    const onContextLost = (e: Event) => {
      e.preventDefault();
    };
    const onContextRestored = () => {
      handleResize();
    };

    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('contextmenu', onContextMenu);
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('resize', handleResize);

    const stepPhysics = () => {
      const lvl = LEVELS[levelIndex];
      const diff = DIFFICULTY_SETTINGS[difficulty];
      const scoreDiffFactor = 1.0 + Math.min(0.85, score / 8000);

      simElapsed += FIXED_DT;

      // Fever timer countdown
      if (feverActive) {
        feverTimeLeft -= FIXED_DT;
        feverCharge = Math.max(0, (feverTimeLeft / FEVER_DURATION) * 100);
        if (feverTimeLeft <= 0) {
          feverActive = false;
          feverTimeLeft = 0;
          feverCharge = 0;
          assets.railGlowMat.color.setHex(lvl.theme.accentHex);
          assets.railGlowMat.emissive.setHex(lvl.theme.accentHex);
          assets.railGlowMat.emissiveIntensity = 1.1;
        }
      }

      // Adaptive music intensity ramps with fever, low time, and boss fights
      const lowTimeUrgency = Math.max(0, 1 - timeLeft / 25);
      const targetIntensity = Math.min(
        1,
        0.25 + (feverActive ? 0.5 : 0) + lowTimeUrgency * 0.45 + Math.min(0.25, comboCount * 0.06)
      );
      gameAudio.setMusicContext(lvl.chapter, mode === 'campaign' && lvl.isBoss, targetIntensity);

      // Update moving hazard pegs (boss encounters & milestone stages)
      pegs.forEach((p) => {
        if (p.moveRange > 0 && p.moveSpeed > 0) {
          const rawX = p.baseX + Math.sin(simElapsed * p.moveSpeed + p.movePhase) * p.moveRange;
          p.x = Math.max(36, Math.min(BOARD_WIDTH - 36, rawX));
        }
      });

      // Countdown timer (accelerated gently as score rises)
      const timerRate = 1.0 + Math.min(0.45, score / 14000);
      timeAccum += FIXED_DT * timerRate;
      if (timeAccum >= 1) {
        const dec = Math.floor(timeAccum);
        timeAccum -= dec;
        timeLeft = Math.max(0, timeLeft - dec);
        if (timeLeft <= 0) {
          status = 'game_over';
          gameOverReason = 'time';
          saveScore(score);
          emitHud(true);
          return;
        }
      }

      // Row descent timer
      const effectiveInterval =
        mode === 'endless'
          ? Math.max(420, 1280 - endlessWave * 55)
          : lvl.spawnIntervalTicks;
      const effectiveMult = mode === 'endless' ? Math.max(0.85, diff.spawnMultiplier || 1) : diff.spawnMultiplier;
      if (effectiveInterval > 0 && effectiveMult > 0 && !activeBubble) {
        const maxTicks = effectiveInterval / effectiveMult;
        spawnTimer += scoreDiffFactor;
        if (spawnTimer >= maxTicks) {
          spawnTimer = 0;
          shiftGridDown();
          if (status !== 'playing') return;
        }
      }

      // Active projectile update
      if (activeBubble) {
        const ab = activeBubble;
        // Record glowing flight trail dots
        const trailHex =
          feverActive
            ? 0xffd400
            : ab.powerUp === 'laser'
            ? 0x00e5ff
            : ab.powerUp === 'bomb'
            ? 0xff7314
            : ab.powerUp === 'rainbow'
            ? 0xf472b6
            : (BUBBLE_COLORS[ab.colorName] || BUBBLE_COLORS.pink).hex;
        trailHistory.push({ x: ab.x, y: ab.y, color: trailHex, age: 0 });
        if (trailHistory.length > MAX_TRAIL_DOTS) trailHistory.shift();

        if (ab.powerUp === 'laser') {
          const px = ab.x;
          const py = ab.y;
          ab.x += ab.vx;
          ab.y += ab.vy;

          // Wall-bouncing laser piercer! Reflects up to 2 times off left/right rails
          if ((ab.x - ab.radius < 0 || ab.x + ab.radius > BOARD_WIDTH) && ab.bounceCount < 2) {
            const wallX = ab.x - ab.radius < 0 ? ab.radius : BOARD_WIDTH - ab.radius;
            spawnBeam(ab.originX, ab.originY, wallX, ab.y, 0x00e5ff);
            spawnParticles(wallX, ab.y, 0x00e5ff, 12);
            triggerFlash(wallX, ab.y, 0x00e5ff, 16);
            gameAudio.playBounce(0.95);
            ab.x = wallX;
            ab.vx = -ab.vx;
            ab.originX = wallX;
            ab.originY = ab.y;
            ab.bounceCount++;
          }

          for (let r = 0; r < HEX_GRID_ROWS; r++) {
            for (let c = 0; c < getMaxColsForRow(r); c++) {
              const b = bubbleGrid[r][c];
              if (b && distPointToSegment(b.x, b.y, px, py, ab.x, ab.y) <= ab.radius + b.radius) {
                popBubble(r, c, true, 1.5, true);
                ab.piercedCount++;
              }
            }
          }

          pegs.forEach((peg) => {
            if (ab.hitPegIds.includes(peg.id)) return;
            if (distPointToSegment(peg.x, peg.y, px, py, ab.x, ab.y) <= ab.radius + peg.radius) {
              ab.hitPegIds.push(peg.id);
              peg.wiggleTime = 16;
              peg.hitCount++;
              spawnParticles(peg.x, peg.y, 0x00e5ff, 8);
              if (peg.type === 'bomb') {
                peg.type = 'normal';
                const pm = pegMeshMap.get(peg.id);
                if (pm) {
                  pm.capMat.color.setHex(0xcbd5e1);
                  pm.capMat.emissive.setHex(0x1e293b);
                  pm.capMat.emissiveIntensity = 0.2;
                }
                screenShake = Math.max(screenShake, 0.55);
                triggerSplashZone(peg.x, peg.y, 160, 1.5);
              } else {
                addScore(peg.scoreValue);
                addPopup(peg.x, peg.y - 14, `+${peg.scoreValue}`, '#00e5ff');
              }
            }
          });

          if (
            ab.x < -ab.radius ||
            ab.x > BOARD_WIDTH + ab.radius ||
            ab.y < -ab.radius ||
            ab.y > BOARD_HEIGHT + ab.radius
          ) {
            spawnBeam(ab.originX, ab.originY, ab.x, ab.y, 0x00e5ff);
            triggerFlash(ab.x, ab.y, 0x00e5ff, 14);
            screenShake = Math.max(screenShake, 0.35);
            hitstopTimer = Math.max(hitstopTimer, 0.045);
            if (ab.piercedCount > 0) {
              comboCount++;
              maxCombo = Math.max(maxCombo, comboCount);
              damageBoss(Math.min(20, ab.piercedCount * 2.5), ab.x, Math.max(60, ab.y));
              resolveFloatingBubbles(1.0 + (comboCount - 1) * 0.5);
              addPopup(BOARD_WIDTH / 2, 165, `Pierce x${ab.piercedCount}!`, '#00e5ff');
            }
            if (activeBubbleMesh) {
              vfxGroup.remove(activeBubbleMesh);
              activeBubbleMesh = null;
            }
            activeBubble = null;
            activeLaserGroup.visible = false;
            emitHud(true);
          }
        } else {
          ab.vx *= 0.998;
          ab.vy *= 0.998;
          ab.vy += lvl.gravityY * diff.speedMultiplier * scoreDiffFactor;
          ab.x += ab.vx;
          ab.y += ab.vy;

          if (ab.x - ab.radius < 0) {
            ab.x = ab.radius;
            ab.vx = -ab.vx * lvl.bounceElasticity;
            gameAudio.playBounce(Math.abs(ab.vx) / 8);
            ab.bounceCount++;
          } else if (ab.x + ab.radius > BOARD_WIDTH) {
            ab.x = BOARD_WIDTH - ab.radius;
            ab.vx = -ab.vx * lvl.bounceElasticity;
            gameAudio.playBounce(Math.abs(ab.vx) / 8);
            ab.bounceCount++;
          }

          if (ab.y - ab.radius < 0) {
            ab.y = ab.radius;
            if (ab.powerUp !== 'bomb') {
              ab.vy = -ab.vy * lvl.bounceElasticity;
              gameAudio.playBounce(Math.abs(ab.vy) / 8);
              ab.bounceCount++;
            }
          }

          // Rubbery peg bounce + swirl
          pegs.forEach((peg) => {
            const dx = ab.x - peg.x;
            const dy = ab.y - peg.y;
            const dist = Math.hypot(dx, dy);
            const minDist = ab.radius + peg.radius;
            if (dist < minDist && dist > 0.0001) {
              const nx = dx / dist;
              const ny = dy / dist;
              ab.x = peg.x + nx * minDist;
              ab.y = peg.y + ny * minDist;
              const rvN = ab.vx * nx + ab.vy * ny;
              if (rvN < 0) {
                const tx = -ny;
                const ty = nx;
                const rvT = ab.vx * tx + ab.vy * ty;
                const swirled = rvT * 0.9 + (rvT >= 0 ? 0.45 : -0.45);
                ab.vx = nx * (-rvN * 0.85) + tx * swirled;
                ab.vy = ny * (-rvN * 0.85) + ty * swirled;
                gameAudio.playBounce(Math.max(0.15, Math.min(Math.hypot(ab.vx, ab.vy) / 12, 1.1)));
                peg.hitCount++;
                peg.wiggleAngle = (Math.random() - 0.5) * 0.4;
                peg.wiggleTime = 15;
                if (peg.type === 'bomb') {
                  peg.type = 'normal';
                  const pm = pegMeshMap.get(peg.id);
                  if (pm) {
                    pm.capMat.color.setHex(0xcbd5e1);
                    pm.capMat.emissive.setHex(0x1e293b);
                    pm.capMat.emissiveIntensity = 0.2;
                  }
                  screenShake = Math.max(screenShake, 0.55);
                  triggerSplashZone(peg.x, peg.y, 160, 1.0);
                }
                addScore(peg.scoreValue);
                addPopup(peg.x, peg.y - 14, `+${peg.scoreValue}`, peg.type === 'bouncy' ? '#00e5ff' : '#ffd400');
                spawnParticles(peg.x, peg.y, peg.type === 'bouncy' ? 0x00e5ff : 0xffd400, 6);
                ab.bounceCount++;
              }
            }
          });

          // Bubble grid collision
          let hit = false;
          let target: BubbleNode | null = null;
          for (let r = 0; r < HEX_GRID_ROWS && !hit; r++) {
            for (let c = 0; c < getMaxColsForRow(r); c++) {
              const b = bubbleGrid[r][c];
              if (b && Math.hypot(ab.x - b.x, ab.y - b.y) < ab.radius + b.radius - 2) {
                hit = true;
                target = b;
                break;
              }
            }
          }

          const spd = Math.hypot(ab.vx, ab.vy);
          if (ab.powerUp === 'bomb' && (hit || ab.y <= BUBBLE_RADIUS + 45)) {
            detonateBomb(ab.x, ab.y);
            if (activeBubbleMesh) {
              vfxGroup.remove(activeBubbleMesh);
              activeBubbleMesh = null;
            }
            activeBubble = null;
            emitHud(true);
          } else {
            if (hit && target) {
              if (ab.powerUp !== 'rainbow' && spd > 4.5 && ab.bounceCount < 4) {
                const dx = ab.x - target.x;
                const dy = ab.y - target.y;
                const d = Math.hypot(dx, dy);
                if (d > 0.0001) {
                  const nx = dx / d;
                  const ny = dy / d;
                  ab.x = target.x + nx * (ab.radius + target.radius);
                  const rvn = ab.vx * nx + ab.vy * ny;
                  if (rvn < 0) {
                    const imp = -(1 + lvl.bounceElasticity) * rvn;
                    ab.vx += imp * nx;
                    ab.vy += imp * ny;
                    gameAudio.playBounce(0.35);
                    target.wiggleDx = nx * 3.5;
                    target.wiggleDy = ny * 3.5;
                    getNeighbors(target.gridY, target.gridX).forEach((nb) => {
                      const nn = bubbleGrid[nb.r][nb.c];
                      if (nn) {
                        nn.wiggleDx = nx * 1.8;
                        nn.wiggleDy = ny * 1.8;
                      }
                    });
                    ab.bounceCount++;
                  }
                }
              } else {
                ab.isSticky = true;
              }
            }

            if (ab.isSticky || ab.y < BUBBLE_RADIUS * 2 + 48 || ab.bounceCount > ab.maxBouncesAllowed || spd < 0.8) {
              if (ab.powerUp === 'bomb') {
                detonateBomb(ab.x, ab.y);
              } else {
                let best: { r: number; c: number; dist: number } | null = null;
                for (let r = 0; r < HEX_GRID_ROWS; r++) {
                  for (let c = 0; c < getMaxColsForRow(r); c++) {
                    if (bubbleGrid[r][c] === null) {
                      const px = getGridPixelCoords(r, c);
                      const d = Math.hypot(ab.x - px.x, ab.y - px.y);
                      if (!best || d < best.dist) best = { r, c, dist: d };
                    }
                  }
                }

                if (best && best.dist < BUBBLE_DIAMETER * 2.1) {
                  const { r, c } = best;
                  const tc = getGridPixelCoords(r, c);
                  const node: BubbleNode = {
                    id: `b-${Date.now()}-${r}-${c}`,
                    gridX: c,
                    gridY: r,
                    x: tc.x,
                    y: tc.y,
                    radius: BUBBLE_RADIUS,
                    colorName: ab.colorName,
                    isAnchor: r === 0,
                    wiggleX: 0,
                    wiggleY: 0,
                    wiggleDx: 0,
                    wiggleDy: 0,
                    wiggleDecay: 0.9,
                    powerUp: ab.powerUp === 'rainbow' ? 'rainbow' : 'none',
                    shieldHp: 0,
                  };
                  bubbleGrid[r][c] = node;
                  createGridBubbleMesh(node);

                  if (ab.powerUp === 'rainbow') {
                    const adjColors = new Set<string>();
                    getNeighbors(r, c).forEach((nb) => {
                      const n = bubbleGrid[nb.r][nb.c];
                      if (n && n.colorName !== 'rainbow') adjColors.add(n.colorName);
                    });
                    const unique = new Map<string, { r: number; c: number }>();
                    unique.set(`${r},${c}`, { r, c });
                    adjColors.forEach((cn) => {
                      findMatchCluster(r, c, cn).forEach((cell) => unique.set(`${cell.r},${cell.c}`, cell));
                    });
                    const rCluster = Array.from(unique.values());
                    if (rCluster.length >= 2) {
                      gameAudio.playRainbow();
                      comboCount++;
                      maxCombo = Math.max(maxCombo, comboCount);
                      const mult = 1.0 + (comboCount - 1) * 0.5;
                      const mx = rCluster.reduce((s, cl) => s + (bubbleGrid[cl.r][cl.c]?.x || tc.x), 0) / rCluster.length;
                      const my = rCluster.reduce((s, cl) => s + (bubbleGrid[cl.r][cl.c]?.y || tc.y), 0) / rCluster.length;
                      rCluster.forEach((cl) => popBubble(cl.r, cl.c, false, mult, true));
                      [0xff2e88, 0xffd400, 0x00f078, 0x00e5ff, 0xa84dff].forEach((ch) =>
                        spawnParticles(tc.x, tc.y, ch, 8)
                      );
                      screenShake = Math.max(screenShake, 0.42);
                      hitstopTimer = Math.max(hitstopTimer, 0.045);
                      triggerSplashZone(mx, my, 130, mult);
                      resolveFloatingBubbles(mult);
                      addPopup(mx, my - 30, `Rainbow x${rCluster.length}!`, '#ffd400');
                    } else {
                      gameAudio.playClick();
                      addPopup(tc.x, tc.y - 18, 'Rainbow Set', '#f472b6');
                    }
                  } else {
                    gameAudio.playClick();
                    const cluster = findMatchCluster(r, c, ab.colorName);
                    if (cluster.length >= 3) {
                      comboCount++;
                      maxCombo = Math.max(maxCombo, comboCount);
                      const mult = 1.0 + (comboCount - 1) * 0.5;
                      const mx = cluster.reduce((s, cl) => s + (bubbleGrid[cl.r][cl.c]?.x || tc.x), 0) / cluster.length;
                      const my = cluster.reduce((s, cl) => s + (bubbleGrid[cl.r][cl.c]?.y || tc.y), 0) / cluster.length;
                      cluster.forEach((cl) => popBubble(cl.r, cl.c, false, mult));
                      triggerSplashZone(mx, my, 145, mult);
                      resolveFloatingBubbles(mult);
                      if (comboCount > 1) addPopup(mx, my - 38, `Combo ${comboCount}x!`, '#ffd400');
                    } else {
                      comboCount = 0;
                      node.wiggleDx = (Math.random() - 0.5) * 4.5;
                      node.wiggleDy = 3.8;
                    }
                  }
                }
              }
              if (activeBubbleMesh) {
                vfxGroup.remove(activeBubbleMesh);
                activeBubbleMesh = null;
              }
              activeBubble = null;
              emitHud(true);
            }
          }
        }
      }

      // Falling bubbles with rubbery peg bounce
      for (let i = fallingBubbles.length - 1; i >= 0; i--) {
        const fb = fallingBubbles[i];
        fb.vy += 0.22 * scoreDiffFactor;
        fb.vx *= 0.995;
        fb.x += fb.vx;
        fb.y += fb.vy;
        fb.rotation += fb.rotSpeed;

        if (fb.x - fb.radius < 0) {
          fb.x = fb.radius;
          fb.vx = -fb.vx * 0.75;
          gameAudio.playBounce(0.18);
        } else if (fb.x + fb.radius > BOARD_WIDTH) {
          fb.x = BOARD_WIDTH - fb.radius;
          fb.vx = -fb.vx * 0.75;
          gameAudio.playBounce(0.18);
        }

        pegs.forEach((peg) => {
          const dx = fb.x - peg.x;
          const dy = fb.y - peg.y;
          const d = Math.hypot(dx, dy);
          const minD = fb.radius + peg.radius;
          if (d < minD && d > 0.0001) {
            const nx = dx / d;
            const ny = dy / d;
            fb.x = peg.x + nx * minD;
            fb.y = peg.y + ny * minD;
            const sn = fb.vx * nx + fb.vy * ny;
            if (sn < 0) {
              const tx = -ny;
              const ty = nx;
              const st = fb.vx * tx + fb.vy * ty;
              const sw = st * 0.88 + (st >= 0 ? 0.6 : -0.6);
              fb.vx = nx * (-sn * 0.75) + tx * sw;
              fb.vy = ny * (-sn * 0.75) + ty * sw;
              peg.wiggleTime = 10;
              gameAudio.playBounce(0.2);
              addScore(50);
            }
          }
        });

        if (fb.y - fb.radius > BOARD_HEIGHT - 58) {
          const hit = scoreBuckets.find((b) => fb.x >= b.xStart && fb.x <= b.xEnd);
          if (hit) {
            hit.pulseTime = 18;
            addScore(hit.scoreValue);
            addPopup(fb.x, BOARD_HEIGHT - 68, `+${hit.scoreValue}`, hit.color);
            spawnParticles(fb.x, BOARD_HEIGHT - 44, hit.hex, 10);
            gameAudio.playChime(4);
          }
          const fm = fallingMeshes.get(fb.id);
          if (fm) {
            fallingGroup.remove(fm);
            fallingMeshes.delete(fb.id);
          }
          fallingBubbles.splice(i, 1);
        }
      }

      // Decay wiggles & bucket pulses
      pegs.forEach((p) => {
        if (p.wiggleTime > 0) {
          p.wiggleTime--;
          p.wiggleAngle *= -0.85;
        } else {
          p.wiggleAngle = 0;
        }
      });

      for (let r = 0; r < HEX_GRID_ROWS; r++) {
        for (let c = 0; c < getMaxColsForRow(r); c++) {
          const b = bubbleGrid[r][c];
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

      scoreBuckets.forEach((b) => {
        if (b.pulseTime > 0) b.pulseTime--;
      });

      // Victory / Out-of-Ammo check
      let remaining = 0;
      for (let r = 0; r < HEX_GRID_ROWS; r++) {
        for (let c = 0; c < getMaxColsForRow(r); c++) {
          if (bubbleGrid[r][c]) remaining++;
        }
      }

      if (remaining === 0 && fallingBubbles.length === 0) {
        if (mode === 'endless') {
          // Advance directly to the next escalating Endless wave!
          endlessWave += 1;
          timeLeft = Math.min(120, timeLeft + 28);
          addScore(1000 + endlessWave * 250);
          spawnTimer = 0;
          gameAudio.playFever();
          addPopup(BOARD_WIDTH / 2, BOARD_HEIGHT / 2 - 40, `Wave ${endlessWave}! +28s`, '#ffd400');
          spawnShockwave(BOARD_WIDTH / 2, 160, 210, 0x38bdf8);
          spawnEndlessFormation(endlessWave);
          // Shift chapter visuals smoothly every 3 waves
          const ch = ((Math.floor((endlessWave - 1) / 3)) % 5) + 1;
          const nextTheme = LEVELS[(ch - 1) * 11].theme;
          scene.background = new THREE.Color(nextTheme.bgHex);
          scene.fog = new THREE.FogExp2(nextTheme.fogHex, 0.014);
          keyLight.color.setHex(nextTheme.keyLightHex);
          rimLight.color.setHex(nextTheme.rimLightHex);
          moteMat.color.setHex(nextTheme.accentHex);
          syncBackdrop(ch, nextTheme.accentHex);
          emitHud(true);
          return;
        }

        clearAmmoTimer();
        status = 'victory';
        victoryFireworkTimer = 0;
        if (lvl.isBoss) gameAudio.playBossDefeat();
        else gameAudio.playChime(6);

        const rating = computeStarRating(lvl, score, remainingAmmo, timeLeft);
        lastEarnedStars = rating.stars;
        lastTimeBonus = rating.timeBonus;
        lastAmmoBonus = rating.ammoBonus;
        lastFinalScore = rating.finalScore;
        lastClearSeconds = Math.max(1, Math.round(lvl.timeLimit - timeLeft));
        score = rating.finalScore;

        if (bestClearTime === null || lastClearSeconds < bestClearTime) {
          bestClearTime = lastClearSeconds;
          try {
            localStorage.setItem('bubble_shooter_best_clear_time', bestClearTime.toString());
          } catch {
            // ignore
          }
        }

        const existing = levelProgress[levelIndex];
        levelProgress = {
          ...levelProgress,
          [levelIndex]: {
            bestScore: Math.max(existing?.bestScore || 0, lastFinalScore),
            stars: Math.max(existing?.stars || 0, lastEarnedStars),
            bestTime: existing?.bestTime != null ? Math.min(existing.bestTime, lastClearSeconds) : lastClearSeconds,
          },
        };
        try {
          localStorage.setItem('bubble_shooter_level_progress', JSON.stringify(levelProgress));
        } catch {
          // ignore
        }

        saveScore(lastFinalScore);
        emitHud(true);
      } else if (
        mode !== 'endless' &&
        remainingAmmo === 0 &&
        !activeBubble &&
        fallingBubbles.length === 0 &&
        !ammoEmptyTimer
      ) {
        ammoEmptyTimer = setTimeout(() => {
          ammoEmptyTimer = null;
          if (status === 'playing' && remainingAmmo === 0 && !activeBubble) {
            status = 'game_over';
            gameOverReason = 'ammo';
            saveScore(score);
            emitHud(true);
          }
        }, 900);
      }
    };

    const animateSpecialOrb = (mesh: THREE.Group, elapsed: number) => {
      const g1 = mesh.getObjectByName('gyro1');
      const g2 = mesh.getObjectByName('gyro2');
      if (g1 && g2) {
        g1.rotation.z = elapsed * 2.2;
        g1.rotation.x = Math.PI * 0.25 + Math.sin(elapsed * 1.4) * 0.35;
        g2.rotation.y = elapsed * -2.6;
      }
      const flame = mesh.getObjectByName('bombFlame');
      if (flame) {
        flame.scale.setScalar(0.85 + Math.sin(elapsed * 18) * 0.28);
        flame.rotation.y = elapsed * 8;
      }
      const bc = mesh.getObjectByName('bombCore');
      if (bc) bc.scale.setScalar(1.26 + Math.sin(elapsed * 10) * 0.16);
      const lr1 = mesh.getObjectByName('laserRing1');
      const lr2 = mesh.getObjectByName('laserRing2');
      if (lr1 && lr2) {
        lr1.rotation.z = elapsed * 3.1;
        lr2.rotation.x = elapsed * -2.7;
      }
    };

    const updateVisuals = (dt: number, elapsed: number) => {
      const lvl = LEVELS[levelIndex];
      const armed = armedPowerUp !== 'none' && powerUpInventory[armedPowerUp] > 0 ? armedPowerUp : 'none';

      // Animate chapter backdrop & Boss sentinel core
      backdropRig?.update(elapsed);
      if (bossCoreRig && bossMaxHp > 0) {
        bossHitFlash = Math.max(0, bossHitFlash - dt * 3.8);
        bossCoreRig.update(elapsed, bossHp / bossMaxHp, bossHitFlash);
        bossCoreRig.group.visible = bossHp > 0;
      }

      // Arena Fever Glow overdrive
      if (feverActive) {
        const hue = (elapsed * 0.55) % 1;
        _color.setHSL(hue, 1.0, 0.58);
        assets.railGlowMat.color.copy(_color);
        assets.railGlowMat.emissive.copy(_color);
        assets.railGlowMat.emissiveIntensity = 2.0 + Math.sin(elapsed * 14) * 0.5;
      }

      // Camera choreography: live Title orbit, Victory zoom + fireworks, Arcade / Dynamic / Angled
      screenShake = Math.max(0, screenShake - dt * 2.6);
      const shakeX = (Math.random() - 0.5) * screenShake;
      const shakeY = (Math.random() - 0.5) * screenShake;
      let targetCamX = 0;
      let targetCamY = 0;
      let targetCamZ = baseCameraZ;
      let lookY = 0.2;

      if (status === 'title') {
        targetCamX = Math.sin(elapsed * 0.28) * 3.6;
        targetCamY = Math.cos(elapsed * 0.22) * 0.9 + 0.35;
        targetCamZ = baseCameraZ * 1.04;
        shooterAngle = -Math.PI / 2 + Math.sin(elapsed * 0.7) * 0.55;
      } else if (status === 'victory') {
        targetCamX = Math.sin(elapsed * 0.55) * 1.9;
        targetCamY = 0.8 + Math.cos(elapsed * 0.4) * 0.45;
        targetCamZ = baseCameraZ * 0.82;
        lookY = 0.5;
        victoryFireworkTimer -= dt;
        if (victoryFireworkTimer <= 0) {
          victoryFireworkTimer = 0.42;
          const fx = 90 + Math.random() * (BOARD_WIDTH - 180);
          const fy = 120 + Math.random() * 280;
          const colors = [0xff2e88, 0x00e5ff, 0xffd400, 0x00f078, 0xa84dff];
          const fc = colors[Math.floor(Math.random() * colors.length)];
          spawnParticles(fx, fy, fc, 18);
          spawnShockwave(fx, fy, 95, fc);
        }
      } else if (cameraMode === 'arcade') {
        targetCamX = 0;
        targetCamY = 0;
        targetCamZ = baseCameraZ;
      } else if (cameraMode === 'angled') {
        targetCamX = pointerParallaxX * 1.1;
        targetCamY = -2.4 + pointerParallaxY * 0.45;
        targetCamZ = baseCameraZ * 0.96;
        lookY = 1.0;
      } else {
        targetCamX = pointerParallaxX * 0.75;
        targetCamY = pointerParallaxY * 0.45;
        targetCamZ = baseCameraZ;
      }

      camera.position.x = THREE.MathUtils.damp(camera.position.x, targetCamX, 4.2, dt) + shakeX;
      camera.position.y = THREE.MathUtils.damp(camera.position.y, targetCamY, 4.2, dt) + shakeY;
      camera.position.z = THREE.MathUtils.damp(camera.position.z, targetCamZ, 4.5, dt);
      camera.lookAt(0, lookY, 0);

      // Decay flash point light
      flashLight.intensity = THREE.MathUtils.damp(flashLight.intensity, 0, 7.5, dt);

      // Rotate turret barrel in 3D space (board angle -pi/2 = +Y in Three.js)
      turret.barrelPivot.rotation.z = -shooterAngle;

      // Sync grid bubble positions & animate special orbs
      let lowestRow = 0;
      for (let r = 0; r < HEX_GRID_ROWS; r++) {
        for (let c = 0; c < getMaxColsForRow(r); c++) {
          const node = bubbleGrid[r][c];
          if (!node) continue;
          lowestRow = Math.max(lowestRow, r);
          const m = bubbleMeshes.get(node.id);
          if (m) {
            m.position.set(boardToWorldX(node.x + node.wiggleX), boardToWorldY(node.y + node.wiggleY), 0);
            if (node.powerUp !== 'none') animateSpecialOrb(m, elapsed + r * 0.4 + c * 0.2);
          }
        }
      }

      // Danger laser pulse when bubbles near bottom
      arena.dangerLineMat.opacity =
        lowestRow >= HEX_GRID_ROWS - 3 ? 0.4 + Math.sin(elapsed * 9) * 0.3 : 0.14;

      // Peg positions (for moving boss hazards) & wiggles
      pegs.forEach((p) => {
        const pm = pegMeshMap.get(p.id);
        if (pm) {
          pm.group.position.x = boardToWorldX(p.x);
          pm.group.rotation.z = p.wiggleAngle;
        }
      });

      // Bucket pulse glow
      scoreBuckets.forEach((b, i) => {
        const active = b.pulseTime > 0;
        arena.bucketGlowMats[i].emissiveIntensity = active ? 1.4 : 0.28;
        arena.bucketTopMats[i].opacity = active ? 1.0 : 0.68;
      });

      // Loaded bubble animation
      if (loadedBubbleMesh) {
        loadedBubbleMesh.visible = !activeBubble && (mode === 'endless' || remainingAmmo > 0);
        if (armed !== 'none') animateSpecialOrb(loadedBubbleMesh, elapsed);
      }

      // Active flying bubble mesh + laser beam cylinder
      if (activeBubble && activeBubbleMesh) {
        activeBubbleMesh.position.set(boardToWorldX(activeBubble.x), boardToWorldY(activeBubble.y), 0.16);
        if (activeBubble.powerUp !== 'none') animateSpecialOrb(activeBubbleMesh, elapsed * 1.6);

        if (activeBubble.powerUp === 'laser') {
          const wx1 = boardToWorldX(activeBubble.originX);
          const wy1 = boardToWorldY(activeBubble.originY);
          const wx2 = boardToWorldX(activeBubble.x);
          const wy2 = boardToWorldY(activeBubble.y);
          _v1.set(wx2 - wx1, wy2 - wy1, 0);
          const len = Math.max(0.05, _v1.length());
          _v1.normalize();
          activeLaserGroup.position.set((wx1 + wx2) / 2, (wy1 + wy2) / 2, 0.25);
          activeLaserGroup.quaternion.setFromUnitVectors(_upVec, _v1);
          activeLaserOuter.scale.set(1, len, 1);
          activeLaserInner.scale.set(1, len, 1);
          activeLaserGroup.visible = true;
        } else {
          activeLaserGroup.visible = false;
        }
      } else {
        activeLaserGroup.visible = false;
      }

      // Update glowing flight trail instanced mesh
      for (let i = trailHistory.length - 1; i >= 0; i--) {
        trailHistory[i].age += dt;
        if (trailHistory[i].age > 0.34) trailHistory.splice(i, 1);
      }
      for (let i = 0; i < MAX_TRAIL_DOTS; i++) {
        if (i < trailHistory.length) {
          const tr = trailHistory[i];
          const fade = Math.max(0, 1 - tr.age / 0.34);
          _v2.set(boardToWorldX(tr.x), boardToWorldY(tr.y), 0.12);
          _scale.setScalar(fade * (feverActive ? 1.15 : 0.85));
          _mat4.compose(_v2, _quat, _scale);
          trailMesh.setMatrixAt(i, _mat4);
          trailMesh.setColorAt(i, _color.setHex(tr.color));
        } else {
          _scale.setScalar(0);
          _mat4.compose(_v2, _quat, _scale);
          trailMesh.setMatrixAt(i, _mat4);
        }
      }
      trailMesh.instanceMatrix.needsUpdate = true;
      if (trailMesh.instanceColor) trailMesh.instanceColor.needsUpdate = true;

      // Falling bubble meshes
      fallingBubbles.forEach((fb) => {
        const m = fallingMeshes.get(fb.id);
        if (m) {
          m.position.set(boardToWorldX(fb.x), boardToWorldY(fb.y), 0.15);
          m.rotation.z = fb.rotation;
        }
      });

      // 3D Aiming Trajectory Preview (including wall-bouncing multi-segment laser sight!)
      const showAim = !activeBubble && status === 'playing' && (mode === 'endless' || remainingAmmo > 0);
      if (showAim && armed === 'laser') {
        trajMesh.visible = false;
        bombPreviewRing.visible = false;
        landingRing.visible = false;

        let lx = SHOOTER_X;
        let ly = SHOOTER_Y;
        let dx = Math.cos(shooterAngle);
        let dy = Math.sin(shooterAngle);

        for (let seg = 0; seg < laserAimSegments.length; seg++) {
          const mesh = laserAimSegments[seg];
          if (dy >= -0.02 && seg === 0) {
            mesh.visible = false;
            continue;
          }
          // Intersect next wall (x=BUBBLE_RADIUS, x=BOARD_WIDTH-BUBBLE_RADIUS, or top y=0)
          const tx = dx < -0.0001 ? (BUBBLE_RADIUS - lx) / dx : dx > 0.0001 ? (BOARD_WIDTH - BUBBLE_RADIUS - lx) / dx : Infinity;
          const ty = dy < -0.0001 ? -ly / dy : Infinity;
          const tHit = Math.min(tx, ty, 900);
          const ex = lx + dx * tHit;
          const ey = ly + dy * tHit;

          const oxW = boardToWorldX(lx);
          const oyW = boardToWorldY(ly);
          const exW = boardToWorldX(ex);
          const eyW = boardToWorldY(ey);
          _v1.set(exW - oxW, eyW - oyW, 0);
          const len = Math.max(0.05, _v1.length());
          _v1.normalize();
          mesh.position.set((oxW + exW) / 2, (oyW + eyW) / 2, 0.18);
          mesh.quaternion.setFromUnitVectors(_upVec, _v1);
          mesh.scale.set(1, len, 1);
          mesh.visible = true;

          if (ty <= tx || tHit >= 900) {
            for (let k = seg + 1; k < laserAimSegments.length; k++) laserAimSegments[k].visible = false;
            break;
          }
          lx = ex;
          ly = ey;
          dx = -dx;
        }
      } else if (showAim) {
        laserAimSegments.forEach((m) => (m.visible = false));
        trajMesh.visible = true;
        const dotColorHex =
          armed === 'bomb'
            ? 0xff7314
            : armed === 'rainbow'
            ? _color.setHSL((elapsed * 0.45) % 1, 1, 0.62).getHex()
            : (BUBBLE_COLORS[currentColor] || BUBBLE_COLORS.pink).hex;
        trajMat.color.setHex(dotColorHex);
        landingRingMat.color.setHex(dotColorHex);

        let rx = SHOOTER_X;
        let ry = SHOOTER_Y;
        let rvx = Math.cos(shooterAngle) * 9.0;
        let rvy = Math.sin(shooterAngle) * 9.0;
        let usedDots = 0;

        for (let step = 0; step < MAX_TRAJECTORY_DOTS; step++) {
          rvy += lvl.gravityY;
          rx += rvx;
          ry += rvy;
          if (rx - BUBBLE_RADIUS < 0) {
            rx = BUBBLE_RADIUS;
            rvx = -rvx * lvl.bounceElasticity;
          } else if (rx + BUBBLE_RADIUS > BOARD_WIDTH) {
            rx = BOARD_WIDTH - BUBBLE_RADIUS;
            rvx = -rvx * lvl.bounceElasticity;
          }
          pegs.forEach((peg) => {
            const dx = rx - peg.x;
            const dy = ry - peg.y;
            const d = Math.hypot(dx, dy);
            if (d < BUBBLE_RADIUS + peg.radius && d > 0.0001) {
              const nx = dx / d;
              const ny = dy / d;
              rx = peg.x + nx * (BUBBLE_RADIUS + peg.radius);
              const sn = rvx * nx + rvy * ny;
              if (sn < 0) {
                const imp = -(1 + lvl.bounceElasticity) * sn;
                rvx += imp * nx;
                rvy += imp * ny;
              }
            }
          });

          const fade = 1 - step / MAX_TRAJECTORY_DOTS;
          _v2.set(boardToWorldX(rx), boardToWorldY(ry), 0.14);
          _scale.setScalar(0.55 + fade * 0.65);
          _mat4.compose(_v2, _quat, _scale);
          trajMesh.setMatrixAt(step, _mat4);
          usedDots++;

          let stopHit = false;
          for (let r = 0; r < HEX_GRID_ROWS && !stopHit; r++) {
            for (let c = 0; c < getMaxColsForRow(r); c++) {
              const gb = bubbleGrid[r][c];
              if (gb && Math.hypot(rx - gb.x, ry - gb.y) < BUBBLE_DIAMETER - 3) {
                stopHit = true;
                break;
              }
            }
          }
          if (stopHit || ry < BUBBLE_RADIUS + 42) break;
        }

        // Hide unused dots
        _scale.setScalar(0);
        for (let i = usedDots; i < MAX_TRAJECTORY_DOTS; i++) {
          _mat4.compose(_v2, _quat, _scale);
          trajMesh.setMatrixAt(i, _mat4);
        }
        trajMesh.instanceMatrix.needsUpdate = true;

        landingRing.visible = true;
        landingRing.position.set(boardToWorldX(rx), boardToWorldY(Math.max(BUBBLE_RADIUS + 44, ry)), 0.16);
        bombPreviewRing.visible = armed === 'bomb';
        if (armed === 'bomb') {
          bombPreviewRing.position.set(landingRing.position.x, landingRing.position.y, 0.2);
          bombPreviewRing.scale.setScalar(0.96 + Math.sin(elapsed * 8) * 0.04);
        }
      } else {
        trajMesh.visible = false;
        laserAimSegments.forEach((m) => (m.visible = false));
        landingRing.visible = false;
        bombPreviewRing.visible = false;
      }

      // 3D Spark Particles
      for (let i = 0; i < MAX_PARTICLES; i++) {
        const p = particles[i];
        if (!p.active) {
          _scale.setScalar(0);
          _mat4.compose(_v2, _quat, _scale);
          particleInstanced.setMatrixAt(i, _mat4);
          continue;
        }
        p.life += dt;
        if (p.life >= p.maxLife) {
          p.active = false;
          _scale.setScalar(0);
          _mat4.compose(_v2, _quat, _scale);
          particleInstanced.setMatrixAt(i, _mat4);
          continue;
        }
        p.vy -= 9.5 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        p.rx += p.vrx * dt;
        p.ry += p.vry * dt;
        const fade = 1 - p.life / p.maxLife;
        _v2.set(p.x, p.y, p.z);
        _euler.set(p.rx, p.ry, 0);
        _quat.setFromEuler(_euler);
        _scale.setScalar(p.scale * fade);
        _mat4.compose(_v2, _quat, _scale);
        particleInstanced.setMatrixAt(i, _mat4);
        particleInstanced.setColorAt(i, _color.setHex(p.color));
      }
      _quat.identity();
      particleInstanced.instanceMatrix.needsUpdate = true;
      if (particleInstanced.instanceColor) particleInstanced.instanceColor.needsUpdate = true;

      // Ambient drifting dust motes
      for (let i = 0; i < moteCount; i++) {
        const m = moteData[i];
        const yOff = Math.sin(elapsed * m.speed + m.phase) * 0.9;
        const xOff = Math.cos(elapsed * m.speed * 0.7 + m.phase) * 0.6;
        _v2.set(m.x + xOff, m.y + yOff, m.z);
        _scale.setScalar(m.scale);
        _mat4.compose(_v2, _quat, _scale);
        moteMesh.setMatrixAt(i, _mat4);
      }
      moteMesh.instanceMatrix.needsUpdate = true;

      // Shockwave rings
      for (let i = shockwaves.length - 1; i >= 0; i--) {
        const s = shockwaves[i];
        s.age += dt;
        const t = Math.min(1, s.age / s.duration);
        if (t >= 1) {
          vfxGroup.remove(s.mesh);
          s.mat.dispose();
          shockwaves.splice(i, 1);
          continue;
        }
        s.mesh.scale.setScalar(0.15 + Math.sin(t * Math.PI * 0.5) * s.maxScale);
        s.mat.opacity = (1 - t) * 0.9;
      }

      // Fading laser beams
      for (let i = laserBeams.length - 1; i >= 0; i--) {
        const l = laserBeams[i];
        l.age += dt;
        const t = Math.min(1, l.age / l.duration);
        if (t >= 1) {
          vfxGroup.remove(l.group);
          l.outerMat.dispose();
          l.innerMat.dispose();
          laserBeams.splice(i, 1);
          continue;
        }
        l.outerMat.opacity = (1 - t) * 0.7;
        l.innerMat.opacity = 1 - t;
        l.group.scale.set(1 - t * 0.55, 1, 1 - t * 0.55);
      }

      // Floating DOM popups age out
      for (let i = popups.length - 1; i >= 0; i--) {
        popups[i].age += dt;
        if (popups[i].age >= popups[i].duration) popups.splice(i, 1);
      }
    };

    // Initial sizing & level load (starts smoothly on Live 3D Title Screen!)
    handleResize();
    const resizeObserver = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => handleResize()) : null;
    resizeObserver?.observe(container);
    loadLevel(0, 'medium', 'title', 'campaign');
    if (!isSoftwareGl) renderer.compile(scene, camera);

    // Rock-solid single animation loop with fixed-timestep accumulator, hitstop & software-WebGL pacing
    let frameId = 0;
    let disposed = false;
    let reportedFirstFrame = false;
    let accumulator = 0;
    const clock = new THREE.Clock();

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const st = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (st === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function tick() {
      if (disposed) return;
      const dt = Math.min(0.05, clock.getDelta());
      const elapsed = clock.elapsedTime;

      if (hitstopTimer > 0) {
        hitstopTimer = Math.max(0, hitstopTimer - dt);
      } else if (status === 'playing') {
        accumulator += dt;
        let subSteps = 0;
        while (accumulator >= FIXED_DT && subSteps < 4) {
          stepPhysics();
          accumulator -= FIXED_DT;
          subSteps++;
          if (status !== 'playing') {
            accumulator = 0;
            break;
          }
        }
      }

      updateVisuals(dt, elapsed);
      emitHud(false);

      if (composer) composer.render();
      else renderer.render(scene, camera);

      if (!reportedFirstFrame) {
        reportedFirstFrame = true;
        onFirstFrameRef.current?.();
      }

      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    }

    frameId = requestAnimationFrame(tick);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      clearAmmoTimer();
      gameAudio.stopMusic();

      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('contextmenu', onContextMenu);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('resize', handleResize);
      resizeObserver?.disconnect();

      clearSceneEntities();
      backdropRig?.dispose();
      arena.dispose();
      turret.dispose();
      assets.dispose();
      envTex.dispose();
      moteGeo.dispose();
      moteMat.dispose();
      particleMat.dispose();
      trajGeo.dispose();
      trajMat.dispose();
      trailGeo.dispose();
      trailMat.dispose();
      bombPreviewGeo.dispose();
      bombPreviewMat.dispose();
      landingRingGeo.dispose();
      landingRingMat.dispose();
      laserAimGeo.dispose();
      laserAimMat.dispose();
      activeLaserOuterGeo.dispose();
      activeLaserInnerGeo.dispose();
      activeLaserOuterMat.dispose();
      activeLaserInnerMat.dispose();
      shockwaveGeo.dispose();
      composer?.dispose();
      renderer.dispose();
      if (renderer.domElement.parentElement === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [initialMuted]);

  return <div ref={mountRef} className="w-full h-full relative" />;
});
