import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type {
  ActivePowerUpState,
  CharacterId,
  GameMode,
  GameSettings,
  GameStatus,
  HUDState,
  PowerUpType,
} from '../types/game';
import { gameAudio } from '../lib/audio';
import { getCharacterById } from '../lib/characters';
import {
  BASE_SPEED,
  BOOST_MULTIPLIER,
  CHUNK_COUNT,
  CHUNK_LENGTH,
  FAST_FALL_VELOCITY,
  GRAVITY,
  JUMP_BUFFER_WINDOW,
  JUMP_VELOCITY,
  LANE_DAMPING,
  LANE_X,
  MAX_SPEED,
  PLAYER_HALF_DEPTH,
  PLAYER_HALF_WIDTH,
  PLAYER_SLIDING_HEIGHT,
  PLAYER_STANDING_HEIGHT,
  POWERUP_DURATIONS,
  POWERUP_META,
  SLIDE_DURATION,
  SPEED_RAMP_PER_SEC,
} from './constants';
import { generateChunkPlan, type ObstacleKind } from './levelGenerator';
import {
  createCrystalMesh,
  createLowBarrier,
  createOpenSceneryGroup,
  createOverheadGantry,
  createPowerUpMesh,
  createSharedAssets,
  createStaticTrackChunkBase,
  createTrainCar,
  createTunnelSceneryGroup,
  type SharedAssets,
} from './models';
import { createAnimeCharacterRig, type AnimeCharacterRig } from './animeCharacter';
import { createProceduralTextures, type ProceduralTextures } from './textures';

interface ActiveObstacle {
  kind: ObstacleKind;
  lane: 0 | 1 | 2;
  localZ: number;
  mesh: THREE.Group;
  movingSpeed: number; // extra +Z speed for moving trains
}

interface ActiveCoin {
  lane: 0 | 1 | 2;
  localZ: number;
  baseY: number;
  collected: boolean;
  mesh: THREE.Group;
  worldX: number;
  worldY: number;
  worldZ: number;
}

interface ActivePowerUp {
  type: PowerUpType;
  lane: 0 | 1 | 2;
  localZ: number;
  baseY: number;
  collected: boolean;
  mesh: THREE.Group;
}

interface TrackChunk {
  index: number;
  zCenter: number;
  group: THREE.Group;
  openScenery: THREE.Group;
  tunnelScenery: THREE.Group;
  obstacles: ActiveObstacle[];
  coins: ActiveCoin[];
  powerUps: ActivePowerUp[];
}

interface Particle {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
}

export interface FreeRoamInput {
  forward: boolean;
  backward: boolean;
  left: boolean;
  right: boolean;
  walkHold: boolean;
  joyX: number;
  joyY: number;
}

export interface EngineCallbacks {
  onHudUpdate: (hud: HUDState) => void;
  onGameOver: (summary: {
    score: number;
    distance: number;
    coins: number;
    powerUpsCollected: number;
  }) => void;
  onLoadProgress?: (progress: number, label: string) => void;
  onReady?: () => void;
  onContextLost?: () => void;
}

// Pre-allocated scratch helpers (zero GC inside animation loop)
const _scratchColor = new THREE.Color();
const _camLookTarget = new THREE.Vector3();

const FREE_WALK_SPEED = 3.2;
const FREE_RUN_SPEED = 7.8;
const FREE_PLAYER_RADIUS = 0.34;
const FREE_MIN_X = -4.65;
const FREE_MAX_X = 4.65;
const FREE_MIN_Z = -(CHUNK_COUNT - 2) * CHUNK_LENGTH;
const FREE_MAX_Z = 8.0;

export class SubwayEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;

  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private envRenderTarget: THREE.WebGLRenderTarget;
  private keyLight: THREE.DirectionalLight;

  private textures!: ProceduralTextures;
  private assets!: SharedAssets;
  private runner!: AnimeCharacterRig;
  private currentCharacterId: CharacterId;
  private isReady = false;

  // Object pools for zero-allocation chunk recycling
  private obstaclePools: Record<ObstacleKind, THREE.Group[]> = {
    train_static: [],
    train_moving: [],
    low_barrier: [],
    high_gantry: [],
  };
  private coinPool: THREE.Group[] = [];
  private powerUpPools: Record<PowerUpType, THREE.Group[]> = {
    magnet: [],
    boost: [],
    shield: [],
    multiplier: [],
  };

  private chunks: TrackChunk[] = [];
  private nextChunkCounter = 0;

  // Pooled particles
  private particles: Particle[] = [];
  private particleGeo!: THREE.BufferGeometry;
  private particleMaterials: THREE.MeshBasicMaterial[] = [];

  // Loop management
  private frameId = 0;
  private disposed = false;
  private lastTimeMs = 0;
  private hudEmitAccum = 0;

  // Game state & mode
  private status: GameStatus = 'menu';
  private mode: GameMode = 'runner';
  private settings: GameSettings = {
    sfxEnabled: true,
    musicEnabled: true,
    cameraShake: true,
  };

  // Player kinematics (shared + Free Roam)
  private targetLane: 0 | 1 | 2 = 1;
  private playerX = 0;
  private playerY = 0;
  private playerZ = 0;
  private playerVy = 0;
  private playerYaw = 0;
  private isGrounded = true;
  private slideTimer = 0;
  private jumpBufferTimer = 0;
  private runAnimPhase = 0;
  private squashY = 1;

  // Free Roam velocity & input state
  private freeVx = 0;
  private freeVz = 0;
  private walkToggle = false;
  private freeInput: FreeRoamInput = {
    forward: false,
    backward: false,
    left: false,
    right: false,
    walkHold: false,
    joyX: 0,
    joyY: 0,
  };

  // Run progression & scoring
  private baseSpeed = BASE_SPEED;
  private currentSpeed = BASE_SPEED;
  private distance = 0;
  private scoreAccum = 0;
  private coinsCollected = 0;
  private powerUpsCollected = 0;
  private coinCombo = 0;
  private coinComboTimer = 0;

  private powerUpTimers: ActivePowerUpState = {
    magnet: 0,
    boost: 0,
    shield: 0,
    multiplier: 0,
  };
  private invulnTimer = 0;
  private hitstopTimer = 0;
  private shakeIntensity = 0;
  private menuOrbitTime = 0;

  private resizeObserver: ResizeObserver | null = null;
  private boundContextLost: (e: Event) => void;
  private boundContextRestored: () => void;

  constructor(
    container: HTMLElement,
    initialCharacter: CharacterId,
    initialSettings: GameSettings,
    callbacks: EngineCallbacks,
  ) {
    this.container = container;
    this.currentCharacterId = initialCharacter;
    this.settings = { ...initialSettings };
    this.callbacks = callbacks;

    this.isSoftwareGl = SubwayEngine.detectSoftwareWebGL();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const width = Math.max(container.clientWidth, 320);
    const height = Math.max(container.clientHeight, 320);
    this.renderer.setSize(width, height);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0b101d);
    this.scene.fog = new THREE.FogExp2(0x0b101d, 0.0092);

    this.camera = new THREE.PerspectiveCamera(56, width / height, 0.2, 260);
    this.camera.position.set(0, 2.2, 3.6);
    _camLookTarget.set(0, 1.0, 0);
    this.camera.lookAt(_camLookTarget);

    // Mandatory studio environment map via PMREMGenerator
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const roomEnv = new RoomEnvironment();
    this.envRenderTarget = pmrem.fromScene(roomEnv, 0.04);
    this.scene.environment = this.envRenderTarget.texture;
    roomEnv.dispose();
    pmrem.dispose();

    // Warm/cool 3-point lighting rig
    const hemiLight = new THREE.HemisphereLight(0x88ccff, 0x1a2234, 0.95);
    this.scene.add(hemiLight);

    this.keyLight = new THREE.DirectionalLight(0xfff1d6, 2.15);
    this.keyLight.position.set(12, 22, 14);
    this.keyLight.castShadow = !this.isSoftwareGl;
    this.keyLight.shadow.mapSize.width = 1024;
    this.keyLight.shadow.mapSize.height = 1024;
    this.keyLight.shadow.camera.near = 2;
    this.keyLight.shadow.camera.far = 75;
    this.keyLight.shadow.camera.left = -16;
    this.keyLight.shadow.camera.right = 16;
    this.keyLight.shadow.camera.top = 18;
    this.keyLight.shadow.camera.bottom = -18;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.normalBias = 0.02;
    this.scene.add(this.keyLight);
    this.scene.add(this.keyLight.target);
    this.keyLight.target.position.set(0, 0, -14);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.78);
    rimLight.position.set(-10, 8, -28);
    this.scene.add(rimLight);

    // Resize handling
    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(container);

    this.boundContextLost = (e: Event) => {
      e.preventDefault();
      this.stopLoop();
      this.callbacks.onContextLost?.();
    };
    this.boundContextRestored = () => {
      if (!this.disposed && this.isReady) {
        this.startLoop();
      }
    };
    this.renderer.domElement.addEventListener('webglcontextlost', this.boundContextLost);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.boundContextRestored);

    void this.initAsync();
  }

  private async initAsync(): Promise<void> {
    const yieldFrame = () =>
      new Promise<void>((resolve) => {
        requestAnimationFrame(() => resolve());
      });

    this.callbacks.onLoadProgress?.(18, 'Generating track & character textures');
    await yieldFrame();
    if (this.disposed) return;

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.textures = createProceduralTextures(maxAniso);
    this.assets = createSharedAssets(this.textures);

    this.callbacks.onLoadProgress?.(48, 'Building 3D anime runner rig');
    await yieldFrame();
    if (this.disposed) return;

    // Single cached Anime character instance + 7 AnimationClips
    this.runner = createAnimeCharacterRig(getCharacterById(this.currentCharacterId), this.textures);
    this.scene.add(this.runner.root);

    this.callbacks.onLoadProgress?.(78, 'Pooling subway tracks & parkway');
    await yieldFrame();
    if (this.disposed) return;

    this.initPools();
    this.initChunks();
    this.particleGeo = new THREE.OctahedronGeometry(0.11, 0);
    this.initParticles();
    this.resetWorldForMenu();

    this.callbacks.onLoadProgress?.(96, 'Warming shaders');
    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.isReady = true;
    this.callbacks.onLoadProgress?.(100, 'Ready');
    this.callbacks.onReady?.();
    this.startLoop();
  }

  private static detectSoftwareWebGL(): boolean {
    try {
      const probeCanvas = document.createElement('canvas');
      const gl = probeCanvas.getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    } catch {
      return false;
    }
  }

  private initPools(): void {
    for (let i = 0; i < 12; i++) {
      this.obstaclePools.train_static.push(createTrainCar(this.assets, false, i % 3));
      this.obstaclePools.train_moving.push(createTrainCar(this.assets, true, 3));
    }
    for (let i = 0; i < 16; i++) {
      this.obstaclePools.low_barrier.push(createLowBarrier(this.assets));
      this.obstaclePools.high_gantry.push(createOverheadGantry(this.assets));
    }
    for (let i = 0; i < 95; i++) {
      this.coinPool.push(createCrystalMesh(this.assets));
    }
    (['magnet', 'boost', 'shield', 'multiplier'] as PowerUpType[]).forEach((type) => {
      for (let i = 0; i < 4; i++) {
        this.powerUpPools[type].push(createPowerUpMesh(type, this.assets));
      }
    });
  }

  private initChunks(): void {
    for (let i = 0; i < CHUNK_COUNT; i++) {
      const group = new THREE.Group();
      const base = createStaticTrackChunkBase(this.assets);
      const openScenery = createOpenSceneryGroup(this.assets);
      const tunnelScenery = createTunnelSceneryGroup(this.assets);
      tunnelScenery.visible = false;

      group.add(base);
      group.add(openScenery);
      group.add(tunnelScenery);
      this.scene.add(group);

      this.chunks.push({
        index: i,
        zCenter: -i * CHUNK_LENGTH,
        group,
        openScenery,
        tunnelScenery,
        obstacles: [],
        coins: [],
        powerUps: [],
      });
    }
  }

  private initParticles(): void {
    for (let i = 0; i < 40; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.95 });
      this.particleMaterials.push(mat);
      const mesh = new THREE.Mesh(this.particleGeo, mat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.particles.push({ mesh, vx: 0, vy: 0, vz: 0, life: 0, maxLife: 0.4 });
    }
  }

  private spawnBurst(x: number, y: number, z: number, hexColor: number, count = 10): void {
    let spawned = 0;
    _scratchColor.setHex(hexColor);
    for (let i = 0; i < this.particles.length && spawned < count; i++) {
      const p = this.particles[i];
      if (p.life <= 0) {
        p.life = 0.36 + Math.random() * 0.22;
        p.maxLife = p.life;
        p.vx = (Math.random() - 0.5) * 6.5;
        p.vy = 2.0 + Math.random() * 5.2;
        p.vz = (Math.random() - 0.5) * 6.5;
        p.mesh.position.set(x, y, z);
        p.mesh.scale.setScalar(1);
        (p.mesh.material as THREE.MeshBasicMaterial).color.copy(_scratchColor);
        (p.mesh.material as THREE.MeshBasicMaterial).opacity = 1;
        p.mesh.visible = true;
        spawned++;
      }
    }
  }

  private releaseChunkContents(chunk: TrackChunk): void {
    for (const obs of chunk.obstacles) {
      chunk.group.remove(obs.mesh);
      this.obstaclePools[obs.kind].push(obs.mesh);
    }
    chunk.obstacles.length = 0;

    for (const coin of chunk.coins) {
      this.scene.remove(coin.mesh);
      chunk.group.remove(coin.mesh);
      this.coinPool.push(coin.mesh);
    }
    chunk.coins.length = 0;

    for (const pu of chunk.powerUps) {
      chunk.group.remove(pu.mesh);
      this.powerUpPools[pu.type].push(pu.mesh);
    }
    chunk.powerUps.length = 0;
  }

  private populateChunk(
    chunk: TrackChunk,
    chunkIndex: number,
    emptyScenicOnly: boolean,
    staticOnlyForFreeRoam = false,
  ): void {
    this.releaseChunkContents(chunk);

    if (emptyScenicOnly) {
      chunk.openScenery.visible = true;
      chunk.tunnelScenery.visible = false;
      return;
    }

    const speedRatio = staticOnlyForFreeRoam
      ? 0.2
      : THREE.MathUtils.clamp((this.baseSpeed - BASE_SPEED) / (MAX_SPEED - BASE_SPEED), 0, 1);
    const plan = generateChunkPlan(chunkIndex, speedRatio);
    chunk.openScenery.visible = !plan.isTunnel;
    chunk.tunnelScenery.visible = plan.isTunnel;

    for (const obs of plan.obstacles) {
      // In Free Roam mode, keep trains stationary so the player can explore and navigate around them
      const kind: ObstacleKind =
        staticOnlyForFreeRoam && obs.kind === 'train_moving' ? 'train_static' : obs.kind;
      const pool = this.obstaclePools[kind];
      const mesh =
        pool.pop() ??
        (kind === 'train_static'
          ? createTrainCar(this.assets, false, Math.floor(Math.random() * 3))
          : kind === 'train_moving'
            ? createTrainCar(this.assets, true, 3)
            : kind === 'low_barrier'
              ? createLowBarrier(this.assets)
              : createOverheadGantry(this.assets));
      mesh.position.set(LANE_X[obs.lane], 0, obs.localZ);
      chunk.group.add(mesh);
      chunk.obstacles.push({
        kind,
        lane: obs.lane,
        localZ: obs.localZ,
        mesh,
        movingSpeed: kind === 'train_moving' ? 9.5 + speedRatio * 5.0 : 0,
      });
    }

    for (const c of plan.coins) {
      const mesh = this.coinPool.pop() ?? createCrystalMesh(this.assets);
      mesh.position.set(LANE_X[c.lane], c.y, c.localZ);
      mesh.visible = true;
      chunk.group.add(mesh);
      chunk.coins.push({
        lane: c.lane,
        localZ: c.localZ,
        baseY: c.y,
        collected: false,
        mesh,
        worldX: LANE_X[c.lane],
        worldY: c.y,
        worldZ: chunk.zCenter + c.localZ,
      });
    }

    if (!staticOnlyForFreeRoam) {
      for (const pu of plan.powerUps) {
        const pool = this.powerUpPools[pu.type];
        const mesh = pool.pop() ?? createPowerUpMesh(pu.type, this.assets);
        mesh.position.set(LANE_X[pu.lane], pu.y, pu.localZ);
        mesh.visible = true;
        chunk.group.add(mesh);
        chunk.powerUps.push({
          type: pu.type,
          lane: pu.lane,
          localZ: pu.localZ,
          baseY: pu.y,
          collected: false,
          mesh,
        });
      }
    }
  }

  private resetWorldForMenu(): void {
    this.nextChunkCounter = 0;
    for (let i = 0; i < this.chunks.length; i++) {
      const chunk = this.chunks[i];
      chunk.index = i;
      chunk.zCenter = -i * CHUNK_LENGTH;
      chunk.group.position.z = chunk.zCenter;
      this.populateChunk(chunk, i, true);
      this.nextChunkCounter++;
    }
    this.resetPlayerKinematics();
  }

  private resetPlayerKinematics(): void {
    this.targetLane = 1;
    this.playerX = LANE_X[1];
    this.playerY = 0;
    this.playerZ = 0;
    this.playerVy = 0;
    this.playerYaw = 0;
    this.freeVx = 0;
    this.freeVz = 0;
    this.isGrounded = true;
    this.slideTimer = 0;
    this.jumpBufferTimer = 0;
    this.squashY = 1;
    this.invulnTimer = 0;
    this.hitstopTimer = 0;
    this.shakeIntensity = 0;

    this.freeInput = {
      forward: false,
      backward: false,
      left: false,
      right: false,
      walkHold: false,
      joyX: 0,
      joyY: 0,
    };

    if (this.runner) {
      this.runner.root.position.set(0, 0, 0);
      this.runner.root.rotation.set(0, 0, 0);
      this.runner.bodyPivot.position.set(0, 0, 0);
      this.runner.bodyPivot.rotation.set(0, 0, 0);
      this.runner.bodyPivot.scale.set(1, 1, 1);
      this.runner.shieldShell.visible = false;
      this.runner.boostFlameL.visible = false;
      this.runner.boostFlameR.visible = false;
    }
  }

  public startNewRun(): void {
    if (!this.isReady) return;
    this.mode = 'runner';
    this.status = 'playing';
    this.baseSpeed = BASE_SPEED;
    this.currentSpeed = BASE_SPEED;
    this.distance = 0;
    this.scoreAccum = 0;
    this.coinsCollected = 0;
    this.powerUpsCollected = 0;
    this.coinCombo = 0;
    this.coinComboTimer = 0;
    this.powerUpTimers = { magnet: 0, boost: 0, shield: 0, multiplier: 0 };

    this.resetPlayerKinematics();
    this.runner.animator.setState('run', 1.0);

    this.nextChunkCounter = 0;
    for (let i = 0; i < this.chunks.length; i++) {
      const chunk = this.chunks[i];
      chunk.index = i;
      chunk.zCenter = -i * CHUNK_LENGTH;
      chunk.group.position.z = chunk.zCenter;
      this.populateChunk(chunk, i, false, false);
      this.nextChunkCounter++;
    }

    this.keyLight.position.set(12, 22, 14);
    this.keyLight.target.position.set(0, 0, -14);

    this.emitHud();
    gameAudio.startMusic();
  }

  public startFreeRoam(): void {
    if (!this.isReady) return;
    this.mode = 'freeroam';
    this.status = 'playing';
    this.distance = 0;
    this.scoreAccum = 0;
    this.coinsCollected = 0;
    this.powerUpsCollected = 0;
    this.coinCombo = 0;
    this.coinComboTimer = 0;
    this.walkToggle = false;
    this.powerUpTimers = { magnet: 0, boost: 0, shield: 0, multiplier: 0 };

    this.resetPlayerKinematics();
    this.runner.animator.setState('idle');

    // Build explorable world spanning ahead and slightly behind start
    this.nextChunkCounter = 0;
    for (let i = 0; i < this.chunks.length; i++) {
      const chunk = this.chunks[i];
      chunk.index = i;
      chunk.zCenter = -i * CHUNK_LENGTH;
      chunk.group.position.z = chunk.zCenter;
      this.populateChunk(chunk, i, false, true);
      this.nextChunkCounter++;
    }

    // Place camera smoothly behind player in third-person view
    this.camera.position.set(0, 3.15, 6.2);
    _camLookTarget.set(0, 1.15, -1.2);
    this.camera.lookAt(_camLookTarget);
    this.camera.fov = 56;
    this.camera.updateProjectionMatrix();

    this.emitHud();
    gameAudio.stopMusic();
  }

  public returnToMenu(): void {
    if (!this.isReady) return;
    this.status = 'menu';
    this.mode = 'runner';
    this.powerUpTimers = { magnet: 0, boost: 0, shield: 0, multiplier: 0 };
    this.resetWorldForMenu();
    this.runner.animator.setState('idle');
    gameAudio.stopMusic();
  }

  public setPaused(paused: boolean): void {
    if (this.status === 'gameover' || this.status === 'menu') return;
    this.status = paused ? 'paused' : 'playing';
    if (paused) {
      this.freeInput.forward = false;
      this.freeInput.backward = false;
      this.freeInput.left = false;
      this.freeInput.right = false;
      this.freeInput.walkHold = false;
      this.freeInput.joyX = 0;
      this.freeInput.joyY = 0;
      gameAudio.stopMusic();
    } else {
      this.lastTimeMs = performance.now();
      if (this.mode === 'runner') gameAudio.startMusic();
    }
  }

  public setSettings(settings: GameSettings): void {
    this.settings = { ...settings };
    gameAudio.setSettings(settings.sfxEnabled, settings.musicEnabled);
    if (this.status === 'playing' && this.mode === 'runner' && settings.musicEnabled) {
      gameAudio.startMusic();
    }
  }

  public setCharacter(characterId: CharacterId): void {
    if (characterId === this.currentCharacterId) return;
    this.currentCharacterId = characterId;
    if (this.runner) {
      this.runner.applyVariant(getCharacterById(characterId));
    }
  }

  // Free Roam input controls
  public setFreeInput(patch: Partial<FreeRoamInput>): void {
    Object.assign(this.freeInput, patch);
  }

  public toggleWalkMode(): void {
    this.walkToggle = !this.walkToggle;
    this.emitHud();
  }

  // Endless Run discrete actions
  public moveLeft(): void {
    if (this.status !== 'playing' || this.mode !== 'runner') return;
    if (this.targetLane > 0) {
      this.targetLane = (this.targetLane - 1) as 0 | 1 | 2;
      gameAudio.playLaneSwitch();
    }
  }

  public moveRight(): void {
    if (this.status !== 'playing' || this.mode !== 'runner') return;
    if (this.targetLane < 2) {
      this.targetLane = (this.targetLane + 1) as 0 | 1 | 2;
      gameAudio.playLaneSwitch();
    }
  }

  public jump(): void {
    if (this.status !== 'playing') return;
    if (this.isGrounded) {
      this.executeJump();
    } else if (this.mode === 'runner') {
      this.jumpBufferTimer = JUMP_BUFFER_WINDOW;
    }
  }

  private executeJump(): void {
    this.isGrounded = false;
    this.playerVy = this.mode === 'freeroam' ? 12.6 : JUMP_VELOCITY;
    this.slideTimer = 0;
    this.jumpBufferTimer = 0;
    this.squashY = 1.14;
    gameAudio.playJump();
  }

  public slide(): void {
    if (this.status !== 'playing' || this.mode !== 'runner') return;
    if (!this.isGrounded) {
      this.playerVy = Math.min(this.playerVy, FAST_FALL_VELOCITY);
      this.slideTimer = SLIDE_DURATION;
      gameAudio.playSlide();
      return;
    }
    if (this.slideTimer <= 0.12) {
      this.slideTimer = SLIDE_DURATION;
      this.squashY = 0.78;
      gameAudio.playSlide();
    }
  }

  private handleResize(): void {
    if (this.disposed) return;
    const width = Math.max(this.container.clientWidth, 320);
    const height = Math.max(this.container.clientHeight, 320);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  }

  private startLoop(): void {
    this.lastTimeMs = performance.now();
    const tick = () => {
      if (this.disposed) return;
      const now = performance.now();
      const rawDt = (now - this.lastTimeMs) / 1000;
      this.lastTimeMs = now;
      const dt = Math.min(Math.max(rawDt, 0), 0.05);

      this.update(dt);
      this.renderer.render(this.scene, this.camera);

      if (this.isSoftwareGl) {
        this.afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };

    if (this.isSoftwareGl) {
      this.frameId = window.setTimeout(tick, 16);
    } else {
      this.frameId = requestAnimationFrame(tick);
    }
  }

  private stopLoop(): void {
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private update(dt: number): void {
    this.updateParticles(dt);

    if (this.status === 'paused') {
      return;
    }

    if (this.status === 'gameover') {
      this.runner.animator.update(dt);
      if (this.shakeIntensity > 0.001) {
        this.shakeIntensity = THREE.MathUtils.damp(this.shakeIntensity, 0, 10, dt);
        this.updateCamera(dt);
      }
      return;
    }

    if (this.status === 'menu') {
      this.updateMenuShowcase(dt);
      return;
    }

    if (this.mode === 'freeroam') {
      this.updateFreeRoam(dt);
      return;
    }

    // Active Endless Runner Loop
    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      this.shakeIntensity = THREE.MathUtils.damp(this.shakeIntensity, 0, 12, dt);
      this.updateCamera(dt);
      return;
    }

    let powerChanged = false;
    (['magnet', 'boost', 'shield', 'multiplier'] as PowerUpType[]).forEach((key) => {
      if (this.powerUpTimers[key] > 0) {
        this.powerUpTimers[key] = Math.max(0, this.powerUpTimers[key] - dt);
        if (this.powerUpTimers[key] === 0) powerChanged = true;
      }
    });

    if (this.invulnTimer > 0) {
      this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    }

    if (this.coinComboTimer > 0) {
      this.coinComboTimer -= dt;
      if (this.coinComboTimer <= 0) {
        this.coinCombo = 0;
      }
    }

    this.baseSpeed = Math.min(MAX_SPEED, this.baseSpeed + SPEED_RAMP_PER_SEC * dt);
    const targetSpeed =
      this.powerUpTimers.boost > 0 ? this.baseSpeed * BOOST_MULTIPLIER : this.baseSpeed;
    this.currentSpeed = THREE.MathUtils.damp(this.currentSpeed, targetSpeed, 7, dt);

    const stepZ = this.currentSpeed * dt;
    this.distance += stepZ;
    const mult = this.powerUpTimers.multiplier > 0 ? 2 : 1;
    this.scoreAccum += stepZ * 2.4 * mult;

    const targetX = LANE_X[this.targetLane];
    this.playerX = THREE.MathUtils.damp(this.playerX, targetX, LANE_DAMPING, dt);

    if (this.jumpBufferTimer > 0) {
      this.jumpBufferTimer -= dt;
    }
    if (!this.isGrounded) {
      this.playerVy += GRAVITY * dt;
      this.playerY += this.playerVy * dt;
      if (this.playerY <= 0) {
        this.playerY = 0;
        this.playerVy = 0;
        this.isGrounded = true;
        this.squashY = 0.85;
        if (this.jumpBufferTimer > 0) {
          this.executeJump();
        }
      }
    }

    if (this.slideTimer > 0) {
      this.slideTimer = Math.max(0, this.slideTimer - dt);
    }

    this.squashY = THREE.MathUtils.damp(this.squashY, 1, 14, dt);

    this.animateRunner(dt, this.currentSpeed);
    this.advanceChunks(stepZ, dt, false);
    this.checkInteractions(dt);

    this.shakeIntensity = THREE.MathUtils.damp(this.shakeIntensity, 0, 11, dt);
    this.updateCamera(dt);

    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.065 || powerChanged) {
      this.hudEmitAccum = 0;
      this.emitHud();
    }
  }

  /**
   * Free-Roam 3rd-person character controller with buttery-smooth Up/Down/Left/Right movement,
   * Idle <-> Walk <-> Run animation blending, solid obstacle/wall collisions, and wall-safe follow camera.
   */
  private updateFreeRoam(dt: number): void {
    // 1. Read normalized movement input in world space (W/Up = -Z, S/Down = +Z, A/Left = -X, D/Right = +X)
    let ix = (this.freeInput.right ? 1 : 0) - (this.freeInput.left ? 1 : 0) + this.freeInput.joyX;
    let iz = (this.freeInput.backward ? 1 : 0) - (this.freeInput.forward ? 1 : 0) + this.freeInput.joyY;

    const inputMag = Math.hypot(ix, iz);
    if (inputMag > 1) {
      ix /= inputMag;
      iz /= inputMag;
    }

    const hasInput = inputMag > 0.05;
    const isWalkOnly = this.walkToggle || this.freeInput.walkHold;
    const desiredTopSpeed = isWalkOnly ? FREE_WALK_SPEED : FREE_RUN_SPEED;
    const targetVx = ix * desiredTopSpeed * Math.min(inputMag, 1);
    const targetVz = iz * desiredTopSpeed * Math.min(inputMag, 1);

    // Smooth acceleration & crisp deceleration (zero abrupt jumps, zero unwanted ice sliding)
    const accelLambda = hasInput ? 7.5 : 13.5;
    this.freeVx = THREE.MathUtils.damp(this.freeVx, targetVx, accelLambda, dt);
    this.freeVz = THREE.MathUtils.damp(this.freeVz, targetVz, accelLambda, dt);

    const speed = Math.hypot(this.freeVx, this.freeVz);
    if (!hasInput && speed < 0.05) {
      this.freeVx = 0;
      this.freeVz = 0;
    }

    // 2. Gravity & Jump
    if (!this.isGrounded) {
      this.playerVy += GRAVITY * 0.72 * dt;
      this.playerY += this.playerVy * dt;
      if (this.playerY <= 0) {
        this.playerY = 0;
        this.playerVy = 0;
        this.isGrounded = true;
        this.squashY = 0.88;
      }
    }
    this.squashY = THREE.MathUtils.damp(this.squashY, 1, 14, dt);

    // 3. Separate-axis position integration + solid wall & obstacle AABB collision resolution
    const prevX = this.playerX;
    const prevZ = this.playerZ;

    this.playerX = THREE.MathUtils.clamp(this.playerX + this.freeVx * dt, FREE_MIN_X, FREE_MAX_X);
    if (this.resolveFreeRoamCollisions('x')) {
      this.freeVx = 0;
    }

    this.playerZ = THREE.MathUtils.clamp(this.playerZ + this.freeVz * dt, FREE_MIN_Z, FREE_MAX_Z);
    if (this.resolveFreeRoamCollisions('z')) {
      this.freeVz = 0;
    }

    const stepDist = Math.hypot(this.playerX - prevX, this.playerZ - prevZ);
    this.distance += stepDist;

    // 4. Natural facing rotation toward movement direction (local -Z is forward)
    const actualSpeed = Math.hypot(this.freeVx, this.freeVz);
    if (actualSpeed > 0.14) {
      const targetYaw = Math.atan2(-this.freeVx, -this.freeVz);
      let diff = targetYaw - this.playerYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.playerYaw += diff * (1 - Math.exp(-14 * dt));
    }

    // 5. Apply transforms cleanly to rig
    this.runner.root.position.set(this.playerX, this.playerY, this.playerZ);
    this.runner.root.rotation.set(0, this.playerYaw, 0);
    this.runner.bodyPivot.rotation.set(0, 0, 0);
    this.runner.bodyPivot.visible = true;
    this.runner.bodyPivot.scale.set(
      1 / Math.sqrt(this.squashY),
      this.squashY,
      1 / Math.sqrt(this.squashY),
    );
    this.runner.contactShadow.position.y = -this.playerY + 0.025;
    this.runner.contactShadow.scale.setScalar(Math.max(0.45, 1 - this.playerY * 0.16));

    // 6. Smooth blended animation (Airborne Jump/Fall OR Grounded Idle <-> Walk <-> Run)
    if (!this.isGrounded) {
      if (this.playerVy > -1.0) {
        this.runner.animator.setState('jump');
      } else {
        this.runner.animator.setState('fall');
      }
    } else {
      this.runner.animator.updateLocomotion(actualSpeed, FREE_WALK_SPEED, FREE_RUN_SPEED, dt);
    }
    this.runner.animator.update(dt);

    // 7. Animate nearby Energy Crystals & collect them in Free Roam
    this.runAnimPhase += dt * 4.5;
    for (let i = 0; i < this.chunks.length; i++) {
      const chunk = this.chunks[i];
      for (let j = 0; j < chunk.coins.length; j++) {
        const coin = chunk.coins[j];
        if (coin.collected) continue;
        coin.mesh.rotation.y += dt * 3.0;
        const bobY = coin.baseY + Math.sin(this.runAnimPhase * 0.5 + j) * 0.08;
        coin.mesh.position.y = bobY;

        const worldZ = chunk.zCenter + coin.localZ;
        if (
          Math.abs(coin.worldX - this.playerX) < 0.95 &&
          Math.abs(bobY - (this.playerY + 0.85)) < 1.2 &&
          Math.abs(worldZ - this.playerZ) < 0.95
        ) {
          coin.collected = true;
          coin.mesh.visible = false;
          this.coinsCollected += 1;
          this.scoreAccum += 15;
          gameAudio.playCoin(0);
          this.spawnBurst(coin.worldX, bobY, worldZ, 0x38bdf8, 8);
        }
      }
    }

    // 8. Move directional shadow light with player + update wall-safe camera
    this.keyLight.position.set(this.playerX + 12, 22, this.playerZ + 14);
    this.keyLight.target.position.set(this.playerX, 0, this.playerZ - 10);
    this.updateFreeRoamCamera(dt);

    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.08) {
      this.hudEmitAccum = 0;
      this.emitHud();
    }
  }

  private resolveFreeRoamCollisions(axis: 'x' | 'z'): boolean {
    let collided = false;
    const r = FREE_PLAYER_RADIUS;

    for (let i = 0; i < this.chunks.length; i++) {
      const chunk = this.chunks[i];
      if (Math.abs(chunk.zCenter - this.playerZ) > CHUNK_LENGTH * 0.9) continue;

      for (let j = 0; j < chunk.obstacles.length; j++) {
        const obs = chunk.obstacles[j];
        const ox = LANE_X[obs.lane];
        const oz = chunk.zCenter + obs.localZ;

        if (obs.kind === 'train_static' || obs.kind === 'train_moving') {
          const halfW = 1.12;
          const halfD = 5.95;
          if (this.pushOutAABB(ox, oz, halfW, halfD, r, axis)) collided = true;
        } else if (obs.kind === 'low_barrier') {
          // Jumpable low barrier
          if (this.playerY < 0.95) {
            if (this.pushOutAABB(ox, oz, 1.05, 0.22, r, axis)) collided = true;
          }
        } else if (obs.kind === 'high_gantry') {
          // Player can walk freely under the crossbar, only collide with the 2 side steel posts!
          if (this.pushOutAABB(ox - 1.15, oz, 0.14, 0.16, r, axis)) collided = true;
          if (this.pushOutAABB(ox + 1.15, oz, 0.14, 0.16, r, axis)) collided = true;
        }
      }
    }
    return collided;
  }

  private pushOutAABB(
    cx: number,
    cz: number,
    halfW: number,
    halfD: number,
    radius: number,
    axis: 'x' | 'z',
  ): boolean {
    const minX = cx - halfW - radius;
    const maxX = cx + halfW + radius;
    const minZ = cz - halfD - radius;
    const maxZ = cz + halfD + radius;

    if (this.playerX > minX && this.playerX < maxX && this.playerZ > minZ && this.playerZ < maxZ) {
      if (axis === 'x') {
        const dLeft = Math.abs(this.playerX - minX);
        const dRight = Math.abs(maxX - this.playerX);
        this.playerX = dLeft < dRight ? minX : maxX;
      } else {
        const dFront = Math.abs(this.playerZ - minZ);
        const dBack = Math.abs(maxZ - this.playerZ);
        this.playerZ = dFront < dBack ? minZ : maxZ;
      }
      return true;
    }
    return false;
  }

  private updateFreeRoamCamera(dt: number): void {
    let targetCamX = THREE.MathUtils.clamp(this.playerX * 0.78, -4.3, 4.3);
    let targetCamY = Math.min(3.15 + this.playerY * 0.45, 5.4);
    let targetCamZ = this.playerZ + 6.1;

    // Prevent camera from clipping inside any train car
    for (let i = 0; i < this.chunks.length; i++) {
      const chunk = this.chunks[i];
      if (Math.abs(chunk.zCenter - targetCamZ) > CHUNK_LENGTH * 0.9) continue;
      for (let j = 0; j < chunk.obstacles.length; j++) {
        const obs = chunk.obstacles[j];
        if (obs.kind === 'train_static' || obs.kind === 'train_moving') {
          const ox = LANE_X[obs.lane];
          const oz = chunk.zCenter + obs.localZ;
          if (Math.abs(targetCamX - ox) < 1.45 && Math.abs(targetCamZ - oz) < 6.25) {
            // Smoothly elevate camera above train roof while staying safely under tunnel ceiling
            targetCamY = Math.max(targetCamY, 4.65);
          }
        }
      }
    }

    this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, targetCamX, 8, dt);
    this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, targetCamY, 8, dt);
    this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, targetCamZ, 8, dt);

    const targetFov = 56;
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 6, dt);
      this.camera.updateProjectionMatrix();
    }

    const lookX = THREE.MathUtils.damp(_camLookTarget.x, this.playerX, 10, dt);
    const lookY = THREE.MathUtils.damp(_camLookTarget.y, 1.15 + this.playerY * 0.45, 10, dt);
    const lookZ = THREE.MathUtils.damp(_camLookTarget.z, this.playerZ - 1.2, 10, dt);
    _camLookTarget.set(lookX, lookY, lookZ);
    this.camera.lookAt(_camLookTarget);
  }

  private updateMenuShowcase(dt: number): void {
    this.menuOrbitTime += dt;
    // Face character toward the camera on the starting track so her anime face & outfit are clear
    this.runner.root.position.set(0, 0, 0);
    this.runner.root.rotation.set(0, Math.PI + Math.sin(this.menuOrbitTime * 0.45) * 0.28, 0);
    this.runner.bodyPivot.rotation.set(0, 0, 0);
    this.runner.bodyPivot.scale.set(1, 1, 1);
    this.runner.bodyPivot.visible = true;
    this.runner.contactShadow.position.y = 0.025;
    this.runner.contactShadow.scale.setScalar(1);
    this.runner.animator.setState('idle');
    this.runner.animator.update(dt);

    const panX = Math.sin(this.menuOrbitTime * 0.4) * 1.1;
    const panY = 1.68 + Math.cos(this.menuOrbitTime * 0.35) * 0.14;
    const panZ = 3.25 + Math.sin(this.menuOrbitTime * 0.25) * 0.2;
    this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, panX, 4, dt);
    this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, panY, 4, dt);
    this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, panZ, 4, dt);
    this.camera.fov = THREE.MathUtils.damp(this.camera.fov, 46, 4, dt);
    this.camera.updateProjectionMatrix();
    this.camera.lookAt(0, 0.96, 0);
  }

  private animateRunner(dt: number, speed: number): void {
    this.runner.root.position.set(this.playerX, this.playerY, 0);
    this.runner.root.rotation.set(0, 0, 0);

    if (this.invulnTimer > 0) {
      this.runner.bodyPivot.visible = Math.floor(this.invulnTimer * 18) % 2 === 0;
    } else {
      this.runner.bodyPivot.visible = true;
    }

    this.runner.shieldShell.visible = this.powerUpTimers.shield > 0;
    if (this.runner.shieldShell.visible) {
      this.runner.shieldShell.rotation.y += dt * 2.4;
      this.runner.shieldShell.rotation.x += dt * 1.1;
    }

    const isBoost = this.powerUpTimers.boost > 0;
    this.runner.boostFlameL.visible = isBoost;
    this.runner.boostFlameR.visible = isBoost;
    if (isBoost) {
      const flicker = 0.85 + Math.random() * 0.45;
      this.runner.boostFlameL.scale.set(1, flicker, 1);
      this.runner.boostFlameR.scale.set(1, flicker, 1);
    }

    this.runner.contactShadow.position.y = -this.playerY + 0.025;
    const shadowScale = Math.max(0.45, 1 - this.playerY * 0.16);
    this.runner.contactShadow.scale.setScalar(shadowScale);

    this.runner.bodyPivot.rotation.set(0, 0, 0);
    this.runner.bodyPivot.scale.set(
      1 / Math.sqrt(this.squashY),
      this.squashY,
      1 / Math.sqrt(this.squashY),
    );

    const isSliding = this.slideTimer > 0 && this.isGrounded;
    const runTimeScale = THREE.MathUtils.clamp(speed / BASE_SPEED, 0.95, 2.0);

    if (isSliding) {
      this.runner.animator.setState('slide');
    } else if (!this.isGrounded) {
      if (this.playerVy > -1.2) {
        this.runner.animator.setState('jump');
      } else {
        this.runner.animator.setState('fall');
      }
    } else {
      this.runner.animator.setState('run', runTimeScale);
    }

    this.runner.animator.update(dt);
    this.runAnimPhase += dt * speed * 0.72;
  }

  private advanceChunks(stepZ: number, dt: number, emptyScenicOnly: boolean): void {
    let minZ = Infinity;
    for (let i = 0; i < this.chunks.length; i++) {
      const c = this.chunks[i];
      c.zCenter += stepZ;
      c.group.position.z = c.zCenter;
      if (c.zCenter < minZ) minZ = c.zCenter;

      for (let j = 0; j < c.obstacles.length; j++) {
        const obs = c.obstacles[j];
        if (obs.movingSpeed > 0 && c.zCenter < 20) {
          obs.localZ += obs.movingSpeed * dt;
          obs.mesh.position.z = obs.localZ;
        }
      }

      for (let j = 0; j < c.coins.length; j++) {
        const coin = c.coins[j];
        if (!coin.collected) {
          coin.mesh.rotation.y += dt * 3.4;
          const worldZ = c.zCenter + coin.localZ;
          if (!emptyScenicOnly && this.powerUpTimers.magnet > 0 && worldZ > -22 && worldZ < 2.2) {
            coin.worldX = THREE.MathUtils.damp(coin.worldX, this.playerX, 14, dt);
            coin.worldY = THREE.MathUtils.damp(coin.worldY, this.playerY + 1.0, 14, dt);
            coin.worldZ = THREE.MathUtils.damp(coin.worldZ, 0, 14, dt);
            coin.mesh.position.set(coin.worldX, coin.worldY, coin.worldZ - c.zCenter);
          } else {
            coin.worldX = LANE_X[coin.lane];
            coin.worldY = coin.baseY + Math.sin(this.runAnimPhase * 0.5 + j) * 0.08;
            coin.worldZ = worldZ;
            coin.mesh.position.set(coin.worldX, coin.worldY, coin.localZ);
          }
        }
      }

      for (let j = 0; j < c.powerUps.length; j++) {
        const pu = c.powerUps[j];
        if (!pu.collected) {
          pu.mesh.rotation.y += dt * 2.2;
          pu.mesh.position.y = pu.baseY + Math.sin(this.runAnimPhase * 0.6 + j) * 0.14;
        }
      }
    }

    const recycleThreshold = CHUNK_LENGTH * 1.15;
    for (let i = 0; i < this.chunks.length; i++) {
      const c = this.chunks[i];
      if (c.zCenter > recycleThreshold) {
        minZ -= CHUNK_LENGTH;
        c.zCenter = minZ;
        c.group.position.z = c.zCenter;
        c.index = this.nextChunkCounter;
        this.populateChunk(c, this.nextChunkCounter, emptyScenicOnly);
        this.nextChunkCounter++;
      }
    }
  }

  private checkInteractions(dt: number): void {
    const isSliding = this.slideTimer > 0 && this.isGrounded;
    const playerMinX = this.playerX - PLAYER_HALF_WIDTH;
    const playerMaxX = this.playerX + PLAYER_HALF_WIDTH;
    const playerMinY = this.playerY;
    const playerMaxY = this.playerY + (isSliding ? PLAYER_SLIDING_HEIGHT : PLAYER_STANDING_HEIGHT);
    const playerMinZ = -PLAYER_HALF_DEPTH;
    const playerMaxZ = PLAYER_HALF_DEPTH;

    const isInvincible = this.powerUpTimers.boost > 0 || this.invulnTimer > 0;

    for (let i = 0; i < this.chunks.length; i++) {
      const chunk = this.chunks[i];
      if (chunk.zCenter < -32 || chunk.zCenter > 26) continue;

      // 1. Crystals
      for (let j = 0; j < chunk.coins.length; j++) {
        const coin = chunk.coins[j];
        if (coin.collected) continue;

        const dx = Math.abs(coin.worldX - this.playerX);
        const dy = Math.abs(coin.worldY - (this.playerY + 0.9));
        const dz = Math.abs(coin.worldZ);
        const pickupRadius = this.powerUpTimers.magnet > 0 ? 1.55 : 0.95;

        if (dx < pickupRadius && dy < 1.2 && dz < pickupRadius) {
          coin.collected = true;
          coin.mesh.visible = false;
          const mult = this.powerUpTimers.multiplier > 0 ? 2 : 1;
          this.coinsCollected += 1 * mult;
          this.scoreAccum += 15 * mult;
          this.coinCombo += 1;
          this.coinComboTimer = 1.1;
          gameAudio.playCoin(this.coinCombo);
          this.spawnBurst(coin.worldX, coin.worldY, coin.worldZ, 0x38bdf8, 7);
        }
      }

      // 2. Power-Ups
      for (let j = 0; j < chunk.powerUps.length; j++) {
        const pu = chunk.powerUps[j];
        if (pu.collected) continue;
        const puWorldX = LANE_X[pu.lane];
        const puWorldZ = chunk.zCenter + pu.localZ;

        if (
          Math.abs(puWorldX - this.playerX) < 1.05 &&
          Math.abs(pu.baseY - (this.playerY + 0.95)) < 1.35 &&
          Math.abs(puWorldZ) < 1.15
        ) {
          pu.collected = true;
          pu.mesh.visible = false;
          this.powerUpTimers[pu.type] = POWERUP_DURATIONS[pu.type];
          this.powerUpsCollected += 1;
          this.scoreAccum += 50;
          gameAudio.playPowerUp(pu.type);
          this.spawnBurst(puWorldX, pu.baseY, puWorldZ, POWERUP_META[pu.type].hex, 14);
          this.emitHud();
        }
      }

      // 3. Obstacles
      if (isInvincible) continue;

      for (let j = 0; j < chunk.obstacles.length; j++) {
        const obs = chunk.obstacles[j];
        const ox = LANE_X[obs.lane];
        const oz = chunk.zCenter + obs.localZ;

        let halfW = 0.95;
        let halfD = 0.34;
        let minY = 0;
        let maxY = 1.0;

        if (obs.kind === 'train_static' || obs.kind === 'train_moving') {
          halfW = 0.98;
          halfD = 5.9;
          minY = 0;
          maxY = 3.25;
        } else if (obs.kind === 'low_barrier') {
          halfW = 0.98;
          halfD = 0.28;
          minY = 0;
          maxY = 0.98;
        } else if (obs.kind === 'high_gantry') {
          halfW = 1.02;
          halfD = 0.3;
          minY = 1.18;
          maxY = 2.75;
        }

        const hitX = playerMaxX > ox - halfW && playerMinX < ox + halfW;
        const hitY = playerMaxY > minY && playerMinY < maxY;
        const hitZ = playerMaxZ > oz - halfD && playerMinZ < oz + halfD;

        if (hitX && hitY && hitZ) {
          if (this.powerUpTimers.shield > 0) {
            this.powerUpTimers.shield = 0;
            this.invulnTimer = 1.35;
            this.hitstopTimer = 0.055;
            if (this.settings.cameraShake) this.shakeIntensity = 0.42;
            gameAudio.playShieldBreak();
            this.spawnBurst(this.playerX, this.playerY + 1.0, 0, 0x10b981, 18);
            this.emitHud();
            return;
          }

          this.triggerCrash(dt);
          return;
        }
      }
    }
  }

  private triggerCrash(_dt: number): void {
    this.status = 'gameover';
    this.hitstopTimer = 0.075;
    if (this.settings.cameraShake) this.shakeIntensity = 0.65;

    this.runner.animator.setState('hit');
    this.runner.boostFlameL.visible = false;
    this.runner.boostFlameR.visible = false;

    this.spawnBurst(this.playerX, this.playerY + 1.0, 0, 0xf97316, 22);
    gameAudio.stopMusic();
    gameAudio.playCrash();
    window.setTimeout(() => {
      if (!this.disposed) gameAudio.playGameOver();
    }, 180);

    this.emitHud();
    this.callbacks.onGameOver({
      score: Math.floor(this.scoreAccum),
      distance: Math.floor(this.distance),
      coins: this.coinsCollected,
      powerUpsCollected: this.powerUpsCollected,
    });
  }

  private updateCamera(dt: number): void {
    const targetCamX = this.playerX * 0.62;
    const targetCamY = Math.min(4.2 + this.playerY * 0.5, 5.45);
    const targetCamZ = 7.4;

    this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, targetCamX, 9, dt);
    this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, targetCamY, 8, dt);
    this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, targetCamZ, 8, dt);

    if (this.shakeIntensity > 0.005) {
      this.camera.position.x += (Math.random() - 0.5) * this.shakeIntensity;
      this.camera.position.y += (Math.random() - 0.5) * this.shakeIntensity;
    }

    const speedRatio =
      (this.currentSpeed - BASE_SPEED) / (MAX_SPEED * BOOST_MULTIPLIER - BASE_SPEED);
    const targetFov = 58 + THREE.MathUtils.clamp(speedRatio, 0, 1) * 13;
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 6, dt);
      this.camera.updateProjectionMatrix();
    }

    this.camera.lookAt(this.playerX * 0.35, 1.35 + this.playerY * 0.4, -14);
  }

  private updateParticles(dt: number): void {
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      if (p.life > 0) {
        p.life -= dt;
        if (p.life <= 0) {
          p.mesh.visible = false;
          continue;
        }
        p.vy -= 18 * dt;
        p.mesh.position.x += p.vx * dt;
        p.mesh.position.y += p.vy * dt;
        p.mesh.position.z += p.vz * dt;
        const ratio = p.life / p.maxLife;
        p.mesh.scale.setScalar(ratio);
        (p.mesh.material as THREE.MeshBasicMaterial).opacity = ratio;
      }
    }
  }

  private emitHud(): void {
    let movementState: HUDState['movementState'] = 'idle';
    if (this.mode === 'freeroam') {
      if (!this.isGrounded) {
        movementState = 'airborne';
      } else {
        const spd = Math.hypot(this.freeVx, this.freeVz);
        if (spd < 0.14) movementState = 'idle';
        else if (spd <= FREE_WALK_SPEED + 0.35) movementState = 'walking';
        else movementState = 'running';
      }
    }

    this.callbacks.onHudUpdate({
      mode: this.mode,
      score: Math.floor(this.scoreAccum),
      distance: Math.floor(this.distance),
      coins: this.coinsCollected,
      speedMultiplier:
        this.mode === 'freeroam'
          ? Number(Math.hypot(this.freeVx, this.freeVz).toFixed(1))
          : Number((this.currentSpeed / BASE_SPEED).toFixed(1)),
      comboMultiplier: this.powerUpTimers.multiplier > 0 ? 2 : 1,
      activePowerUps: { ...this.powerUpTimers },
      movementState,
      walkOnly: this.walkToggle || this.freeInput.walkHold,
    });
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.stopLoop();
    gameAudio.stopMusic();

    this.resizeObserver?.disconnect();
    this.renderer.domElement.removeEventListener('webglcontextlost', this.boundContextLost);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.boundContextRestored);

    this.chunks.forEach((c) => this.releaseChunkContents(c));

    this.runner?.dispose();
    this.assets?.dispose();
    this.textures?.dispose();
    this.particleGeo?.dispose();
    this.particleMaterials.forEach((m) => m.dispose());
    this.envRenderTarget.dispose();
    this.renderer.dispose();

    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
