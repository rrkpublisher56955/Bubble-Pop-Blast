import * as THREE from 'three';
import {
  BOARD_HEIGHT,
  BOARD_WIDTH,
  BUBBLE_COLORS,
  BUBBLE_RADIUS,
  HEX_GRID_ROWS,
  SHOOTER_X,
  SHOOTER_Y,
  getGridPixelCoords,
} from '../data/levels';
import { Peg, PowerUpType, ScoreBucket } from '../types';

export const WORLD_SCALE = 0.02;
export const WORLD_W = BOARD_WIDTH * WORLD_SCALE; // 11.6
export const WORLD_H = BOARD_HEIGHT * WORLD_SCALE; // 15.2
export const WORLD_BUBBLE_R = BUBBLE_RADIUS * WORLD_SCALE; // 0.36

export function boardToWorldX(bx: number): number {
  return (bx - BOARD_WIDTH / 2) * WORLD_SCALE;
}

export function boardToWorldY(by: number): number {
  return (BOARD_HEIGHT / 2 - by) * WORLD_SCALE;
}

export function worldToBoardX(wx: number): number {
  return wx / WORLD_SCALE + BOARD_WIDTH / 2;
}

export function worldToBoardY(wy: number): number {
  return BOARD_HEIGHT / 2 - wy / WORLD_SCALE;
}

export function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export interface ProceduralAssetPack {
  sphereGeo: THREE.SphereGeometry;
  innerCoreGeo: THREE.SphereGeometry;
  gyroRingGeo: THREE.TorusGeometry;
  bombBandGeo: THREE.TorusGeometry;
  shieldRingGeo: THREE.TorusGeometry;
  sparkGeo: THREE.OctahedronGeometry;
  bubbleMaterials: Record<string, THREE.MeshPhysicalMaterial>;
  innerCoreMaterials: Record<string, THREE.MeshBasicMaterial>;
  rainbowCoreMat: THREE.MeshPhysicalMaterial;
  rainbowRingMat: THREE.MeshStandardMaterial;
  bombShellMat: THREE.MeshPhysicalMaterial;
  bombCoreMat: THREE.MeshBasicMaterial;
  bombFlameMat: THREE.MeshBasicMaterial;
  laserCoreMat: THREE.MeshBasicMaterial;
  laserRingMat: THREE.MeshStandardMaterial;
  shieldRingMat: THREE.MeshStandardMaterial;
  chromeMat: THREE.MeshStandardMaterial;
  brushedMetalMat: THREE.MeshStandardMaterial;
  railGlowMat: THREE.MeshStandardMaterial;
  backplateMat: THREE.MeshStandardMaterial;
  textures: THREE.Texture[];
  geometries: THREE.BufferGeometry[];
  materials: THREE.Material[];
  dispose: () => void;
}

function createBackplateTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const w = 1024;
  const h = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(w * 0.5, h * 0.42, 80, w * 0.5, h * 0.5, w * 0.72);
  grad.addColorStop(0, '#18243c');
  grad.addColorStop(0.55, '#0d1424');
  grad.addColorStop(1, '#060a14');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Subtle architectural micro-grid
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
  ctx.lineWidth = 1.5;
  const step = 64;
  for (let x = 0; x <= w; x += step) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
  }
  for (let y = 0; y <= h; y += step) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }

  // Fine hexagonal cross ticks for optical depth
  ctx.fillStyle = 'rgba(148, 163, 184, 0.14)';
  for (let x = step; x < w; x += step) {
    for (let y = step; y < h; y += step) {
      ctx.beginPath();
      ctx.arc(x, y, 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createBrushedBumpTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const w = 512;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += 2) {
    const lum = 110 + Math.floor(Math.random() * 36);
    ctx.fillStyle = `rgb(${lum},${lum},${lum})`;
    ctx.fillRect(0, y, w, 1);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 4);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createRainbowTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 512, 256);
  grad.addColorStop(0.0, '#ff2e88');
  grad.addColorStop(0.18, '#ff7b00');
  grad.addColorStop(0.36, '#ffd400');
  grad.addColorStop(0.55, '#00f078');
  grad.addColorStop(0.74, '#00e5ff');
  grad.addColorStop(0.9, '#a84dff');
  grad.addColorStop(1.0, '#ff2e88');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 256);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createAssetPack(maxAnisotropy: number): ProceduralAssetPack {
  const textures: THREE.Texture[] = [];
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  const backTex = createBackplateTexture(maxAnisotropy);
  const brushedTex = createBrushedBumpTexture(maxAnisotropy);
  const rainbowTex = createRainbowTexture(maxAnisotropy);
  textures.push(backTex, brushedTex, rainbowTex);

  const sphereGeo = new THREE.SphereGeometry(WORLD_BUBBLE_R, 32, 24);
  const innerCoreGeo = new THREE.SphereGeometry(WORLD_BUBBLE_R * 0.44, 16, 12);
  const gyroRingGeo = new THREE.TorusGeometry(WORLD_BUBBLE_R * 1.12, 0.032, 12, 40);
  const bombBandGeo = new THREE.TorusGeometry(WORLD_BUBBLE_R * 0.96, 0.045, 10, 32);
  const shieldRingGeo = new THREE.TorusGeometry(WORLD_BUBBLE_R * 1.08, 0.052, 10, 6);
  const sparkGeo = new THREE.OctahedronGeometry(0.11, 0);
  geometries.push(sphereGeo, innerCoreGeo, gyroRingGeo, bombBandGeo, shieldRingGeo, sparkGeo);

  const bubbleMaterials: Record<string, THREE.MeshPhysicalMaterial> = {};
  const innerCoreMaterials: Record<string, THREE.MeshBasicMaterial> = {};

  Object.entries(BUBBLE_COLORS).forEach(([name, col]) => {
    const mat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(col.hex),
      emissive: new THREE.Color(col.emissiveHex),
      emissiveIntensity: 0.45,
      roughness: 0.09,
      metalness: 0.06,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      iridescence: 0.95,
      iridescenceIOR: 1.38,
      iridescenceThicknessRange: [120, 420],
      reflectivity: 0.95,
    });
    const coreMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(col.hex).lerp(new THREE.Color(0xffffff), 0.45),
      transparent: true,
      opacity: 0.6,
    });
    bubbleMaterials[name] = mat;
    innerCoreMaterials[name] = coreMat;
    materials.push(mat, coreMat);
  });

  const rainbowCoreMat = new THREE.MeshPhysicalMaterial({
    map: rainbowTex,
    emissiveMap: rainbowTex,
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: 0.55,
    roughness: 0.08,
    metalness: 0.15,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
    iridescence: 1.0,
    iridescenceIOR: 1.5,
  });

  const rainbowRingMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xffd400,
    emissiveIntensity: 0.45,
    metalness: 0.92,
    roughness: 0.16,
  });

  const bombShellMat = new THREE.MeshPhysicalMaterial({
    color: 0x1a2232,
    roughness: 0.36,
    metalness: 0.85,
    clearcoat: 0.45,
    clearcoatRoughness: 0.2,
  });

  const bombCoreMat = new THREE.MeshBasicMaterial({
    color: 0xff7b00,
  });

  const bombFlameMat = new THREE.MeshBasicMaterial({
    color: 0xffe45e,
  });

  const laserCoreMat = new THREE.MeshBasicMaterial({
    color: 0xe0faff,
  });

  const laserRingMat = new THREE.MeshStandardMaterial({
    color: 0x7beeff,
    emissive: 0x00c8ff,
    emissiveIntensity: 0.85,
    metalness: 0.9,
    roughness: 0.14,
  });

  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xdbe4f0,
    metalness: 0.96,
    roughness: 0.14,
  });

  const brushedMetalMat = new THREE.MeshStandardMaterial({
    color: 0x3b4d6b,
    metalness: 0.86,
    roughness: 0.32,
    bumpMap: brushedTex,
    bumpScale: 0.02,
  });

  const railGlowMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x38bdf8,
    emissiveIntensity: 1.1,
    roughness: 0.2,
    metalness: 0.2,
  });

  const backplateMat = new THREE.MeshStandardMaterial({
    map: backTex,
    roughness: 0.78,
    metalness: 0.22,
  });

  const shieldRingMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    emissive: 0x38bdf8,
    emissiveIntensity: 0.45,
    metalness: 0.94,
    roughness: 0.16,
  });

  materials.push(
    rainbowCoreMat,
    rainbowRingMat,
    bombShellMat,
    bombCoreMat,
    bombFlameMat,
    laserCoreMat,
    laserRingMat,
    shieldRingMat,
    chromeMat,
    brushedMetalMat,
    railGlowMat,
    backplateMat
  );

  return {
    sphereGeo,
    innerCoreGeo,
    gyroRingGeo,
    bombBandGeo,
    shieldRingGeo,
    sparkGeo,
    bubbleMaterials,
    innerCoreMaterials,
    rainbowCoreMat,
    rainbowRingMat,
    bombShellMat,
    bombCoreMat,
    bombFlameMat,
    laserCoreMat,
    laserRingMat,
    shieldRingMat,
    chromeMat,
    brushedMetalMat,
    railGlowMat,
    backplateMat,
    textures,
    geometries,
    materials,
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
    },
  };
}

export interface ArenaRig {
  group: THREE.Group;
  dangerLineMat: THREE.MeshBasicMaterial;
  bucketGlowMats: THREE.MeshStandardMaterial[];
  bucketTopMats: THREE.MeshBasicMaterial[];
  dispose: () => void;
}

export function buildArenaFrame(assets: ProceduralAssetPack, buckets: ScoreBucket[]): ArenaRig {
  const group = new THREE.Group();
  const localGeos: THREE.BufferGeometry[] = [];
  const localMats: THREE.Material[] = [];

  // 1. Recessed architectural backplate
  const backGeo = new THREE.BoxGeometry(WORLD_W + 0.5, WORLD_H + 0.5, 0.3);
  const backMesh = new THREE.Mesh(backGeo, assets.backplateMat);
  backMesh.position.set(0, 0, -0.78);
  backMesh.receiveShadow = true;
  group.add(backMesh);
  localGeos.push(backGeo);

  // 2. Sculpted brushed titanium side rails & inner glowing bumper strips
  const sideRailGeo = new THREE.BoxGeometry(0.46, WORLD_H + 1.0, 1.35);
  const leftRail = new THREE.Mesh(sideRailGeo, assets.brushedMetalMat);
  leftRail.position.set(-WORLD_W / 2 - 0.24, 0, -0.1);
  leftRail.castShadow = true;
  leftRail.receiveShadow = true;
  const rightRail = leftRail.clone();
  rightRail.position.x = WORLD_W / 2 + 0.24;
  group.add(leftRail, rightRail);
  localGeos.push(sideRailGeo);

  const glowStripGeo = new THREE.BoxGeometry(0.08, WORLD_H - 0.2, 0.14);
  const leftGlow = new THREE.Mesh(glowStripGeo, assets.railGlowMat);
  leftGlow.position.set(-WORLD_W / 2 - 0.01, 0, 0.45);
  const rightGlow = leftGlow.clone();
  rightGlow.position.x = WORLD_W / 2 + 0.01;
  group.add(leftGlow, rightGlow);
  localGeos.push(glowStripGeo);

  // 3. Top header anchor beam & bottom tray rail
  const horizRailGeo = new THREE.BoxGeometry(WORLD_W + 1.0, 0.5, 1.4);
  const topRail = new THREE.Mesh(horizRailGeo, assets.brushedMetalMat);
  topRail.position.set(0, WORLD_H / 2 + 0.26, -0.1);
  topRail.castShadow = true;
  const bottomRail = topRail.clone();
  bottomRail.position.y = -WORLD_H / 2 - 0.26;
  group.add(topRail, bottomRail);
  localGeos.push(horizRailGeo);

  const topGlowGeo = new THREE.BoxGeometry(WORLD_W, 0.08, 0.14);
  const topGlow = new THREE.Mesh(topGlowGeo, assets.railGlowMat);
  topGlow.position.set(0, WORLD_H / 2 - 0.01, 0.45);
  group.add(topGlow);
  localGeos.push(topGlowGeo);

  // Ceiling anchor bar matching grid row 0 top
  const ceilingY = boardToWorldY(45 - BUBBLE_RADIUS - 3);
  const anchorBarGeo = new THREE.BoxGeometry(WORLD_W, 0.06, 0.35);
  const anchorBarMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    metalness: 0.9,
    roughness: 0.25,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const anchorBar = new THREE.Mesh(anchorBarGeo, anchorBarMat);
  anchorBar.position.set(0, ceilingY, -0.18);
  group.add(anchorBar);
  localGeos.push(anchorBarGeo);
  localMats.push(anchorBarMat);

  // 4. Four machined corner caps with chrome hex bolts
  const cornerGeo = new THREE.BoxGeometry(0.68, 0.68, 1.56);
  const corners = [
    [-WORLD_W / 2 - 0.24, WORLD_H / 2 + 0.26],
    [WORLD_W / 2 + 0.24, WORLD_H / 2 + 0.26],
    [-WORLD_W / 2 - 0.24, -WORLD_H / 2 - 0.26],
    [WORLD_W / 2 + 0.24, -WORLD_H / 2 - 0.26],
  ];
  corners.forEach(([cx, cy]) => {
    const cap = new THREE.Mesh(cornerGeo, assets.chromeMat);
    cap.position.set(cx, cy, -0.05);
    group.add(cap);
  });
  localGeos.push(cornerGeo);

  // 5. Danger warning beam (glows crimson when bubbles descend near bottom)
  const dangerY = boardToWorldY(getGridPixelCoords(HEX_GRID_ROWS - 1, 0).y + BUBBLE_RADIUS + 4);
  const dangerGeo = new THREE.BoxGeometry(WORLD_W - 0.15, 0.05, 0.05);
  const dangerLineMat = new THREE.MeshBasicMaterial({
    color: 0xfb7185,
    transparent: true,
    opacity: 0.16,
  });
  const dangerLine = new THREE.Mesh(dangerGeo, dangerLineMat);
  dangerLine.position.set(0, dangerY, -0.2);
  group.add(dangerLine);
  localGeos.push(dangerGeo);
  localMats.push(dangerLineMat);

  // 6. Five sculpted Score Buckets at bottom with translucent glowing chambers
  const bucketGlowMats: THREE.MeshStandardMaterial[] = [];
  const bucketTopMats: THREE.MeshBasicMaterial[] = [];
  const dividerGeo = new THREE.BoxGeometry(0.11, 1.25, 0.85);
  const bucketPadGeo = new THREE.BoxGeometry(WORLD_W / 5 - 0.18, 0.92, 0.16);
  const bucketLipGeo = new THREE.BoxGeometry(WORLD_W / 5 - 0.14, 0.08, 0.42);
  localGeos.push(dividerGeo, bucketPadGeo, bucketLipGeo);

  for (let i = 0; i <= 5; i++) {
    const dx = -WORLD_W / 2 + (i * WORLD_W) / 5;
    if (i > 0 && i < 5) {
      const div = new THREE.Mesh(dividerGeo, assets.chromeMat);
      div.position.set(dx, -WORLD_H / 2 + 0.62, -0.1);
      group.add(div);
    }
  }

  buckets.forEach((b) => {
    const cx = boardToWorldX((b.xStart + b.xEnd) / 2);
    const glowMat = new THREE.MeshStandardMaterial({
      color: b.hex,
      emissive: b.hex,
      emissiveIntensity: 0.28,
      roughness: 0.28,
      metalness: 0.2,
      transparent: true,
      opacity: 0.55,
    });
    const topMat = new THREE.MeshBasicMaterial({
      color: b.hex,
      transparent: true,
      opacity: 0.72,
    });
    const pad = new THREE.Mesh(bucketPadGeo, glowMat);
    pad.position.set(cx, -WORLD_H / 2 + 0.48, -0.5);
    const lip = new THREE.Mesh(bucketLipGeo, topMat);
    lip.position.set(cx, -WORLD_H / 2 + 0.08, -0.12);
    group.add(pad, lip);
    bucketGlowMats.push(glowMat);
    bucketTopMats.push(topMat);
    localMats.push(glowMat, topMat);
  });

  // 7. Reflective studio pedestal base beneath arena frame
  const plinthGeo = new THREE.CylinderGeometry(7.2, 8.2, 0.35, 32);
  const plinthMat = new THREE.MeshStandardMaterial({
    color: 0x0b1220,
    roughness: 0.62,
    metalness: 0.45,
  });
  const plinth = new THREE.Mesh(plinthGeo, plinthMat);
  plinth.position.set(0, -WORLD_H / 2 - 0.72, -0.6);
  plinth.receiveShadow = true;
  group.add(plinth);
  localGeos.push(plinthGeo);
  localMats.push(plinthMat);

  return {
    group,
    dangerLineMat,
    bucketGlowMats,
    bucketTopMats,
    dispose: () => {
      localGeos.forEach((g) => g.dispose());
      localMats.forEach((m) => m.dispose());
    },
  };
}

export interface TurretRig {
  root: THREE.Group;
  barrelPivot: THREE.Group;
  collarMat: THREE.MeshStandardMaterial;
  tipMat: THREE.MeshBasicMaterial;
  dispose: () => void;
}

export function buildTurretLauncher(assets: ProceduralAssetPack): TurretRig {
  const root = new THREE.Group();
  root.position.set(boardToWorldX(SHOOTER_X), boardToWorldY(SHOOTER_Y), 0.12);

  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];

  // Base plinth
  const baseGeo = new THREE.CylinderGeometry(0.76, 0.9, 0.32, 32);
  const base = new THREE.Mesh(baseGeo, assets.brushedMetalMat);
  base.rotation.x = Math.PI / 2;
  base.position.z = -0.34;
  root.add(base);
  geos.push(baseGeo);

  // Glowing collar ring tracking armed bubble / power-up
  const collarGeo = new THREE.TorusGeometry(0.62, 0.065, 16, 40);
  const collarMat = new THREE.MeshStandardMaterial({
    color: 0xff2e88,
    emissive: 0xff2e88,
    emissiveIntensity: 1.0,
    roughness: 0.2,
    metalness: 0.4,
  });
  const collar = new THREE.Mesh(collarGeo, collarMat);
  collar.position.z = -0.05;
  root.add(collar);
  geos.push(collarGeo);
  mats.push(collarMat);

  // Rotating barrel pivot
  const barrelPivot = new THREE.Group();
  root.add(barrelPivot);

  const barrelGeo = new THREE.CylinderGeometry(0.2, 0.34, 1.35, 24);
  const barrel = new THREE.Mesh(barrelGeo, assets.brushedMetalMat);
  barrel.rotation.z = -Math.PI / 2; // points along +X when angle = 0
  barrel.position.set(0.62, 0, -0.04);
  barrel.castShadow = true;
  barrelPivot.add(barrel);
  geos.push(barrelGeo);

  // Dual machined chrome cooling rings along barrel
  const finGeo = new THREE.TorusGeometry(0.26, 0.036, 12, 24);
  const fin1 = new THREE.Mesh(finGeo, assets.chromeMat);
  fin1.rotation.y = Math.PI / 2;
  fin1.position.set(0.55, 0, -0.04);
  const fin2 = fin1.clone();
  fin2.position.x = 0.85;
  fin2.scale.setScalar(0.9);
  barrelPivot.add(fin1, fin2);
  geos.push(finGeo);

  // Side trunnion brackets
  const earGeo = new THREE.BoxGeometry(0.45, 0.14, 0.3);
  const earTop = new THREE.Mesh(earGeo, assets.chromeMat);
  earTop.position.set(0.2, 0.34, -0.06);
  const earBot = earTop.clone();
  earBot.position.y = -0.34;
  barrelPivot.add(earTop, earBot);
  geos.push(earGeo);

  // Glowing muzzle tip optic
  const tipGeo = new THREE.TorusGeometry(0.19, 0.038, 12, 24);
  const tipMat = new THREE.MeshBasicMaterial({ color: 0xff2e88 });
  const tip = new THREE.Mesh(tipGeo, tipMat);
  tip.rotation.y = Math.PI / 2;
  tip.position.set(1.28, 0, -0.04);
  barrelPivot.add(tip);
  geos.push(tipGeo);
  mats.push(tipMat);

  return {
    root,
    barrelPivot,
    collarMat,
    tipMat,
    dispose: () => {
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
    },
  };
}

export function buildBubbleMesh(
  assets: ProceduralAssetPack,
  colorName: string,
  powerUp: PowerUpType = 'none',
  isGrid: boolean = false,
  shieldHp: number = 0
): THREE.Group {
  const group = new THREE.Group();

  if (powerUp === 'rainbow') {
    const core = new THREE.Mesh(assets.sphereGeo, assets.rainbowCoreMat);
    core.scale.setScalar(0.92);
    const ring1 = new THREE.Mesh(assets.gyroRingGeo, assets.rainbowRingMat);
    ring1.rotation.x = Math.PI * 0.25;
    ring1.name = 'gyro1';
    const ring2 = new THREE.Mesh(assets.gyroRingGeo, assets.rainbowRingMat);
    ring2.rotation.y = Math.PI * 0.35;
    ring2.name = 'gyro2';
    group.add(core, ring1, ring2);
    return group;
  }

  if (powerUp === 'bomb') {
    const shell = new THREE.Mesh(assets.sphereGeo, assets.bombShellMat);
    shell.scale.setScalar(0.98);
    const core = new THREE.Mesh(assets.innerCoreGeo, assets.bombCoreMat);
    core.scale.setScalar(1.38);
    core.position.z = 0.08;
    core.name = 'bombCore';
    const band = new THREE.Mesh(assets.bombBandGeo, assets.bombCoreMat);
    band.rotation.x = Math.PI * 0.5;
    const flame = new THREE.Mesh(assets.sparkGeo, assets.bombFlameMat);
    flame.position.set(0.18, WORLD_BUBBLE_R * 0.98, 0.1);
    flame.scale.setScalar(0.95);
    flame.name = 'bombFlame';
    group.add(shell, core, band, flame);
    return group;
  }

  if (powerUp === 'laser') {
    const core = new THREE.Mesh(assets.sphereGeo, assets.laserCoreMat);
    core.scale.setScalar(0.68);
    const ring1 = new THREE.Mesh(assets.gyroRingGeo, assets.laserRingMat);
    ring1.name = 'laserRing1';
    const ring2 = new THREE.Mesh(assets.gyroRingGeo, assets.laserRingMat);
    ring2.name = 'laserRing2';
    if (isGrid) {
      // Horizontal emitter alignment hints "clears entire row"
      ring1.rotation.x = Math.PI * 0.5;
      ring1.scale.set(1.16, 0.85, 1.0);
      ring2.rotation.z = Math.PI * 0.5;
      ring2.scale.set(0.88, 1.0, 0.88);
    } else {
      ring1.rotation.x = Math.PI * 0.35;
      ring2.rotation.y = Math.PI * 0.35;
    }
    group.add(core, ring1, ring2);
    return group;
  }

  const mat = assets.bubbleMaterials[colorName] || assets.bubbleMaterials.pink;
  const innerMat = assets.innerCoreMaterials[colorName] || assets.innerCoreMaterials.pink;
  const outer = new THREE.Mesh(assets.sphereGeo, mat);
  outer.castShadow = true;
  const inner = new THREE.Mesh(assets.innerCoreGeo, innerMat);
  inner.position.set(-0.04, 0.05, 0.08);
  group.add(outer, inner);

  if (shieldHp > 0) {
    const shield = new THREE.Mesh(assets.shieldRingGeo, assets.shieldRingMat);
    shield.name = 'shieldRing';
    shield.position.z = 0.08;
    group.add(shield);
  }
  return group;
}

export function buildPegMesh(assets: ProceduralAssetPack, peg: Peg): {
  group: THREE.Group;
  capMat: THREE.MeshPhysicalMaterial;
  dispose: () => void;
} {
  const group = new THREE.Group();
  const r = peg.radius * WORLD_SCALE;
  group.position.set(boardToWorldX(peg.x), boardToWorldY(peg.y), -0.05);

  const baseGeo = new THREE.CylinderGeometry(r * 1.12, r * 1.24, 0.24, 24);
  const capGeo = new THREE.SphereGeometry(r, 24, 18);
  const dotGeo = new THREE.SphereGeometry(r * 0.3, 12, 10);

  let capColor = 0xcbd5e1;
  let emissive = 0x1e293b;
  let emissiveIntensity = 0.2;
  if (peg.type === 'bouncy') {
    capColor = 0x00e5ff;
    emissive = 0x008ba3;
    emissiveIntensity = 0.9;
  } else if (peg.type === 'score-multiplier') {
    capColor = 0xffd400;
    emissive = 0xb38b00;
    emissiveIntensity = 0.75;
  } else if (peg.type === 'bomb') {
    capColor = 0xff3d64;
    emissive = 0xc91438;
    emissiveIntensity = 1.1;
  }

  const capMat = new THREE.MeshPhysicalMaterial({
    color: capColor,
    emissive,
    emissiveIntensity,
    roughness: 0.14,
    metalness: 0.22,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
  });

  const base = new THREE.Mesh(baseGeo, assets.brushedMetalMat);
  base.rotation.x = Math.PI / 2;
  base.position.z = -0.18;

  const cap = new THREE.Mesh(capGeo, capMat);
  cap.castShadow = true;

  const dotMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const dot = new THREE.Mesh(dotGeo, dotMat);
  dot.position.set(0, 0, r * 0.85);

  group.add(base, cap, dot);

  return {
    group,
    capMat,
    dispose: () => {
      baseGeo.dispose();
      capGeo.dispose();
      dotGeo.dispose();
      capMat.dispose();
      dotMat.dispose();
    },
  };
}

export interface ChapterBackdropRig {
  group: THREE.Group;
  update: (elapsed: number) => void;
  dispose: () => void;
}

export function buildChapterBackdrop(chapter: number, accentHex: number): ChapterBackdropRig {
  const group = new THREE.Group();
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const updaters: ((elapsed: number) => void)[] = [];

  const accentMat = new THREE.MeshStandardMaterial({
    color: accentHex,
    emissive: accentHex,
    emissiveIntensity: 0.72,
    metalness: 0.55,
    roughness: 0.2,
    transparent: true,
    opacity: 0.72,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: accentHex,
    emissive: accentHex,
    emissiveIntensity: 0.16,
    roughness: 0.12,
    metalness: 0.25,
    transparent: true,
    opacity: 0.32,
  });
  const metalMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    metalness: 0.88,
    roughness: 0.32,
  });
  const stageFloorMat = new THREE.MeshStandardMaterial({
    color: 0x0b1224,
    metalness: 0.72,
    roughness: 0.38,
  });
  const horizonLineMat = new THREE.MeshBasicMaterial({
    color: accentHex,
    transparent: true,
    opacity: 0.22,
  });
  mats.push(accentMat, glassMat, metalMat, stageFloorMat, horizonLineMat);

  // Sweeping widescreen stage deck & outer wing columns so 16:9 / 21:9 monitors stay immersed
  const floorGeo = new THREE.PlaneGeometry(88, 36);
  const floor = new THREE.Mesh(floorGeo, stageFloorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, -WORLD_H / 2 - 0.85, -8);
  floor.receiveShadow = true;
  group.add(floor);
  geos.push(floorGeo);

  const deckRingGeo = new THREE.RingGeometry(8.5, 8.65, 64);
  const deckRing2Geo = new THREE.RingGeometry(14.5, 14.62, 64);
  const deckRing = new THREE.Mesh(deckRingGeo, horizonLineMat);
  deckRing.rotation.x = -Math.PI / 2;
  deckRing.position.set(0, -WORLD_H / 2 - 0.82, -1.5);
  const deckRing2 = new THREE.Mesh(deckRing2Geo, horizonLineMat);
  deckRing2.rotation.x = -Math.PI / 2;
  deckRing2.position.set(0, -WORLD_H / 2 - 0.82, -1.5);
  group.add(deckRing, deckRing2);
  geos.push(deckRingGeo, deckRing2Geo);

  const outerWingGeo = new THREE.CylinderGeometry(0.18, 0.22, 26, 8);
  geos.push(outerWingGeo);
  [-17.5, -14.2, 14.2, 17.5].forEach((wx, idx) => {
    const col = new THREE.Mesh(outerWingGeo, idx % 2 === 0 ? glassMat : metalMat);
    col.position.set(wx, 0, -6.5 - (idx % 2) * 3.0);
    group.add(col);
  });

  if (chapter === 1) {
    // Glass Atrium — luminous crystalline octahedrons, halo rings, vertical glass pillars
    const pillarGeo = new THREE.CylinderGeometry(0.28, 0.28, 22, 10);
    const crystalGeo = new THREE.OctahedronGeometry(0.9, 0);
    const ringGeo = new THREE.TorusGeometry(9.6, 0.08, 12, 64);
    geos.push(pillarGeo, crystalGeo, ringGeo);

    [-11.5, -9.2, 9.2, 11.5].forEach((px, idx) => {
      const p = new THREE.Mesh(pillarGeo, idx % 2 === 0 ? glassMat : metalMat);
      p.position.set(px, 0, -5.5 - (idx % 2) * 2.5);
      group.add(p);
    });

    const ring = new THREE.Mesh(ringGeo, accentMat);
    ring.position.set(0, 0.4, -7.2);
    group.add(ring);

    const crystals: { mesh: THREE.Mesh; baseY: number; phase: number; speed: number }[] = [];
    for (let i = 0; i < 14; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const m = new THREE.Mesh(crystalGeo, i % 3 === 0 ? accentMat : glassMat);
      const bx = side * (8.2 + (i % 6) * 1.9);
      const by = -6.5 + (i / 13) * 13;
      m.position.set(bx, by, -3.5 - (i % 3) * 2.0);
      m.scale.setScalar(0.55 + (i % 3) * 0.35);
      group.add(m);
      crystals.push({ mesh: m, baseY: by, phase: i * 0.9, speed: 0.45 + (i % 3) * 0.15 });
    }
    updaters.push((t) => {
      ring.rotation.z = t * 0.08;
      ring.rotation.x = Math.sin(t * 0.18) * 0.18;
      crystals.forEach((c) => {
        c.mesh.position.y = c.baseY + Math.sin(t * c.speed + c.phase) * 0.55;
        c.mesh.rotation.y = t * 0.4 + c.phase;
        c.mesh.rotation.x = t * 0.25 + c.phase;
      });
    });
  } else if (chapter === 2) {
    // Emerald Foundry — counter-rotating industrial hex rings and side energy conduits
    const hexRingGeo = new THREE.TorusGeometry(8.8, 0.22, 8, 6);
    const innerHexGeo = new THREE.TorusGeometry(11.4, 0.14, 6, 6);
    const nodeGeo = new THREE.CylinderGeometry(0.45, 0.45, 1.4, 6);
    geos.push(hexRingGeo, innerHexGeo, nodeGeo);

    const outer = new THREE.Mesh(hexRingGeo, metalMat);
    outer.position.set(0, 0.2, -7.0);
    const inner = new THREE.Mesh(innerHexGeo, accentMat);
    inner.position.set(0, 0.2, -8.8);
    group.add(outer, inner);

    const nodes: { mesh: THREE.Mesh; phase: number; baseY: number }[] = [];
    for (let i = 0; i < 8; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const n = new THREE.Mesh(nodeGeo, i % 2 === 0 ? accentMat : metalMat);
      const baseY = -5.5 + Math.floor(i / 2) * 3.6;
      n.position.set(side * (9.2 + (i % 3) * 0.9), baseY, -4.5);
      n.rotation.z = Math.PI * 0.5;
      group.add(n);
      nodes.push({ mesh: n, phase: i * 1.1, baseY });
    }
    updaters.push((t) => {
      outer.rotation.z = t * 0.12;
      inner.rotation.z = -t * 0.09;
      nodes.forEach((n) => {
        n.mesh.position.y = n.baseY + Math.sin(t * 1.1 + n.phase) * 0.35;
      });
    });
  } else if (chapter === 3) {
    // Amber Observatory — nested astrolabe gimbal rings orbiting a solar core
    const r1Geo = new THREE.TorusGeometry(8.6, 0.11, 12, 64);
    const r2Geo = new THREE.TorusGeometry(10.6, 0.14, 12, 64);
    const r3Geo = new THREE.TorusGeometry(12.2, 0.09, 10, 64);
    const orbGeo = new THREE.SphereGeometry(0.45, 16, 12);
    geos.push(r1Geo, r2Geo, r3Geo, orbGeo);

    const r1 = new THREE.Mesh(r1Geo, accentMat);
    const r2 = new THREE.Mesh(r2Geo, metalMat);
    const r3 = new THREE.Mesh(r3Geo, glassMat);
    r1.position.set(0, 0.5, -7.8);
    r2.position.set(0, 0.5, -7.8);
    r3.position.set(0, 0.5, -7.8);
    const sat = new THREE.Mesh(orbGeo, accentMat);
    r1.add(sat);
    sat.position.set(8.6, 0, 0);
    group.add(r1, r2, r3);

    updaters.push((t) => {
      r1.rotation.z = t * 0.22;
      r1.rotation.x = 0.55 + Math.sin(t * 0.25) * 0.22;
      r2.rotation.y = -t * 0.16;
      r2.rotation.x = 0.32;
      r3.rotation.z = -t * 0.08;
      r3.rotation.y = t * 0.12;
    });
  } else if (chapter === 4) {
    // Violet Vault — floating rune monolith slabs & twisted torus portals
    const slabGeo = new THREE.BoxGeometry(1.15, 3.6, 0.45);
    const knotGeo = new THREE.TorusKnotGeometry(7.2, 0.16, 96, 12, 2, 3);
    geos.push(slabGeo, knotGeo);

    const knot = new THREE.Mesh(knotGeo, glassMat);
    knot.position.set(0, 0.4, -9.2);
    group.add(knot);

    const slabs: { mesh: THREE.Mesh; baseY: number; phase: number }[] = [];
    for (let i = 0; i < 8; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const m = new THREE.Mesh(slabGeo, i % 3 === 0 ? accentMat : metalMat);
      const baseY = -5.2 + Math.floor(i / 2) * 3.5;
      m.position.set(side * (9.0 + (i % 2) * 2.2), baseY, -4.0 - (i % 3) * 1.4);
      m.rotation.z = side * 0.12;
      group.add(m);
      slabs.push({ mesh: m, baseY, phase: i * 1.25 });
    }
    updaters.push((t) => {
      knot.rotation.z = t * 0.1;
      knot.rotation.y = t * 0.14;
      slabs.forEach((s) => {
        s.mesh.position.y = s.baseY + Math.sin(t * 0.7 + s.phase) * 0.5;
        s.mesh.rotation.y = Math.sin(t * 0.4 + s.phase) * 0.25;
      });
    });
  } else {
    // Prism Citadel — floating diamond spires & counter-rotating prism halos
    const spireGeo = new THREE.ConeGeometry(0.85, 3.4, 4);
    const haloGeo = new THREE.TorusGeometry(9.4, 0.13, 12, 48);
    const halo2Geo = new THREE.TorusGeometry(11.6, 0.09, 10, 48);
    geos.push(spireGeo, haloGeo, halo2Geo);

    const halo1 = new THREE.Mesh(haloGeo, accentMat);
    const halo2 = new THREE.Mesh(halo2Geo, glassMat);
    halo1.position.set(0, 0.4, -7.2);
    halo2.position.set(0, 0.4, -8.5);
    group.add(halo1, halo2);

    const spires: { mesh: THREE.Mesh; baseY: number; phase: number }[] = [];
    for (let i = 0; i < 10; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const m = new THREE.Mesh(spireGeo, i % 2 === 0 ? accentMat : glassMat);
      const baseY = -6.0 + (i / 9) * 12;
      m.position.set(side * (8.8 + (i % 3) * 1.3), baseY, -4.5 - (i % 2) * 2.0);
      m.rotation.z = i % 2 === 0 ? 0 : Math.PI;
      group.add(m);
      spires.push({ mesh: m, baseY, phase: i * 0.85 });
    }
    updaters.push((t) => {
      halo1.rotation.z = t * 0.2;
      halo1.rotation.x = Math.sin(t * 0.3) * 0.25;
      halo2.rotation.z = -t * 0.15;
      halo2.rotation.y = Math.cos(t * 0.22) * 0.28;
      spires.forEach((s) => {
        s.mesh.position.y = s.baseY + Math.sin(t * 0.85 + s.phase) * 0.45;
        s.mesh.rotation.y = t * 0.5 + s.phase;
      });
    });
  }

  return {
    group,
    update: (elapsed: number) => updaters.forEach((fn) => fn(elapsed)),
    dispose: () => {
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
    },
  };
}

export interface BossCoreRig {
  group: THREE.Group;
  update: (elapsed: number, hpRatio: number, hitFlash: number) => void;
  dispose: () => void;
}

export function buildBossCore(accentHex: number): BossCoreRig {
  const group = new THREE.Group();
  group.position.set(0, WORLD_H / 2 + 0.55, 0.35);

  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];

  const coreGeo = new THREE.IcosahedronGeometry(0.62, 1);
  const ring1Geo = new THREE.TorusGeometry(0.95, 0.065, 10, 32);
  const ring2Geo = new THREE.TorusGeometry(1.18, 0.045, 8, 6);
  geos.push(coreGeo, ring1Geo, ring2Geo);

  const coreMat = new THREE.MeshPhysicalMaterial({
    color: accentHex,
    emissive: 0xff2e88,
    emissiveIntensity: 1.0,
    roughness: 0.14,
    metalness: 0.45,
    clearcoat: 1.0,
  });
  const ringMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    emissive: accentHex,
    emissiveIntensity: 0.65,
    metalness: 0.9,
    roughness: 0.18,
  });
  mats.push(coreMat, ringMat);

  const core = new THREE.Mesh(coreGeo, coreMat);
  const ring1 = new THREE.Mesh(ring1Geo, ringMat);
  const ring2 = new THREE.Mesh(ring2Geo, ringMat);
  ring1.rotation.x = Math.PI * 0.35;
  ring2.rotation.y = Math.PI * 0.4;
  group.add(core, ring1, ring2);

  return {
    group,
    update: (elapsed: number, hpRatio: number, hitFlash: number) => {
      const pulse = 1 + Math.sin(elapsed * (3.5 + (1 - hpRatio) * 5)) * 0.05;
      core.scale.setScalar(pulse + hitFlash * 0.18);
      core.rotation.y = elapsed * 0.8;
      core.rotation.x = elapsed * 0.5;
      ring1.rotation.z = elapsed * (1.2 + (1 - hpRatio) * 1.4);
      ring2.rotation.x = -elapsed * 0.9;
      ring2.rotation.z = elapsed * 0.6;
      if (hitFlash > 0.05) {
        coreMat.emissive.setHex(0xffffff);
        coreMat.emissiveIntensity = 1.6 + hitFlash;
      } else {
        coreMat.emissive.setHex(hpRatio < 0.35 ? 0xf43f5e : accentHex);
        coreMat.emissiveIntensity = 0.85 + Math.sin(elapsed * 5) * 0.25;
      }
    },
    dispose: () => {
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
    },
  };
}

