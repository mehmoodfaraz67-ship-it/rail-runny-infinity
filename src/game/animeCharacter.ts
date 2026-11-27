import * as THREE from 'three';
import type { CharacterDefinition, RunnerAnimState } from '../types/game';
import type { ProceduralTextures } from './textures';

export interface AnimeCharacterRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  hips: THREE.Group;
  shieldShell: THREE.Mesh;
  boostFlameL: THREE.Mesh;
  boostFlameR: THREE.Mesh;
  contactShadow: THREE.Mesh;
  animator: AnimeAnimator;
  applyVariant: (charDef: CharacterDefinition) => void;
  dispose: () => void;
}

export class AnimeAnimator {
  public readonly mixer: THREE.AnimationMixer;
  private readonly actions: Record<RunnerAnimState, THREE.AnimationAction>;
  private currentState: RunnerAnimState = 'idle';
  private locomotionMode = false;
  private idleWeight = 1;
  private walkWeight = 0;
  private runWeight = 0;

  constructor(root: THREE.Object3D, clips: Record<RunnerAnimState, THREE.AnimationClip>) {
    this.mixer = new THREE.AnimationMixer(root);

    const idle = this.mixer.clipAction(clips.idle);
    const walk = this.mixer.clipAction(clips.walk);
    const run = this.mixer.clipAction(clips.run);
    const jump = this.mixer.clipAction(clips.jump);
    const fall = this.mixer.clipAction(clips.fall);
    const slide = this.mixer.clipAction(clips.slide);
    const hit = this.mixer.clipAction(clips.hit);

    jump.setLoop(THREE.LoopOnce, 1);
    jump.clampWhenFinished = true;

    slide.setLoop(THREE.LoopOnce, 1);
    slide.clampWhenFinished = true;

    hit.setLoop(THREE.LoopOnce, 1);
    hit.clampWhenFinished = true;

    this.actions = { idle, walk, run, jump, fall, slide, hit };
    idle.play();
  }

  /**
   * Discrete state switching (used in Endless Run mode and Menu/Airborne/Hit).
   */
  public setState(next: RunnerAnimState, timeScale = 1.0): void {
    if (next === 'run') {
      this.actions.run.timeScale = timeScale;
    } else if (next === 'walk') {
      this.actions.walk.timeScale = timeScale;
    }

    if (this.locomotionMode) {
      this.locomotionMode = false;
      // Cleanly hand off from blended locomotion to discrete action
      const dominant: RunnerAnimState =
        this.runWeight >= this.walkWeight && this.runWeight >= this.idleWeight
          ? 'run'
          : this.walkWeight >= this.idleWeight
            ? 'walk'
            : 'idle';
      (['idle', 'walk', 'run'] as const).forEach((k) => {
        if (k !== dominant && k !== next) {
          this.actions[k].stop();
          this.actions[k].setEffectiveWeight(0);
        }
      });
      this.currentState = dominant;
    }

    if (next === this.currentState) return;

    const prevAction = this.actions[this.currentState];
    const nextAction = this.actions[next];

    const fadeDuration =
      next === 'jump' || next === 'slide' || next === 'hit'
        ? 0.07
        : next === 'fall'
          ? 0.12
          : 0.14;

    nextAction.reset();
    nextAction.setEffectiveWeight(1);
    nextAction.play();
    prevAction.crossFadeTo(nextAction, fadeDuration, true);

    this.currentState = next;
  }

  /**
   * Continuous speed-based locomotion blending (Idle <-> Walk <-> Run) for Free Roam.
   * Ensures smooth acceleration, deceleration, and stride-matched foot grounding.
   */
  public updateLocomotion(
    speed: number,
    walkRefSpeed: number,
    runRefSpeed: number,
    dt: number,
  ): void {
    if (!this.locomotionMode) {
      this.locomotionMode = true;
      // Preserve current state weight smoothly into locomotion blend
      const prev = this.actions[this.currentState];
      if (
        this.currentState !== 'idle' &&
        this.currentState !== 'walk' &&
        this.currentState !== 'run'
      ) {
        prev.fadeOut(0.14);
        this.idleWeight = speed < 0.2 ? 1 : 0.2;
        this.walkWeight = speed >= 0.2 && speed <= walkRefSpeed ? 0.8 : 0.2;
        this.runWeight = speed > walkRefSpeed ? 0.8 : 0;
      } else {
        this.idleWeight = this.currentState === 'idle' ? 1 : 0;
        this.walkWeight = this.currentState === 'walk' ? 1 : 0;
        this.runWeight = this.currentState === 'run' ? 1 : 0;
      }
      this.actions.idle.enabled = true;
      this.actions.walk.enabled = true;
      this.actions.run.enabled = true;
      this.actions.idle.play();
      this.actions.walk.play();
      this.actions.run.play();
    }

    let targetIdle = 0;
    let targetWalk = 0;
    let targetRun = 0;

    if (speed < 0.14) {
      targetIdle = 1;
    } else if (speed <= walkRefSpeed) {
      const t = THREE.MathUtils.clamp((speed - 0.14) / (walkRefSpeed - 0.14), 0, 1);
      targetIdle = 1 - t;
      targetWalk = t;
    } else {
      const t = THREE.MathUtils.clamp(
        (speed - walkRefSpeed) / Math.max(0.1, runRefSpeed - walkRefSpeed),
        0,
        1,
      );
      targetWalk = 1 - t;
      targetRun = t;
    }

    this.idleWeight = THREE.MathUtils.damp(this.idleWeight, targetIdle, 12, dt);
    this.walkWeight = THREE.MathUtils.damp(this.walkWeight, targetWalk, 12, dt);
    this.runWeight = THREE.MathUtils.damp(this.runWeight, targetRun, 12, dt);

    const sum = this.idleWeight + this.walkWeight + this.runWeight || 1;
    const wWalk = this.walkWeight / sum;
    const wRun = this.runWeight / sum;
    this.actions.idle.setEffectiveWeight(this.idleWeight / sum);
    this.actions.walk.setEffectiveWeight(wWalk);
    this.actions.run.setEffectiveWeight(wRun);

    // Synchronize stride speed & phase so legs stay aligned during Walk <-> Run transitions
    this.actions.walk.timeScale = THREE.MathUtils.clamp(speed / 2.65, 0.5, 1.45);
    this.actions.run.timeScale = THREE.MathUtils.clamp(speed / 5.9, 0.72, 1.7);
    if (wWalk > 0.02 && wRun > 0.02) {
      const walkDur = this.actions.walk.getClip().duration;
      const runDur = this.actions.run.getClip().duration;
      this.actions.run.time = ((this.actions.walk.time % walkDur) / walkDur) * runDur;
    }
  }

  public getState(): RunnerAnimState {
    return this.currentState;
  }

  public update(dt: number): void {
    this.mixer.update(dt);
  }

  public dispose(): void {
    this.mixer.stopAllAction();
    this.mixer.uncacheRoot(this.mixer.getRoot());
  }
}

// --- Cached Procedural Anime Textures & Shared Clips ---

let cachedClips: Record<RunnerAnimState, THREE.AnimationClip> | null = null;
let cachedEyeTex: THREE.CanvasTexture | null = null;
let cachedJacketTex: THREE.CanvasTexture | null = null;
let cachedSkirtTex: THREE.CanvasTexture | null = null;

function getOrCreateAnimeTextures(): {
  eye: THREE.CanvasTexture;
  jacket: THREE.CanvasTexture;
  skirt: THREE.CanvasTexture;
} {
  if (!cachedEyeTex) {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d')!;

    // Soft off-white sclera
    ctx.fillStyle = '#fbf8f6';
    ctx.fillRect(0, 0, 128, 128);

    // Subtle upper eyelid shadow on sclera
    const sclGrad = ctx.createLinearGradient(0, 0, 0, 50);
    sclGrad.addColorStop(0, 'rgba(140, 115, 130, 0.35)');
    sclGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = sclGrad;
    ctx.fillRect(0, 0, 128, 50);

    // Large anime iris (dark warm brown-black top -> rich espresso-amber bottom)
    const irisGrad = ctx.createLinearGradient(0, 26, 0, 112);
    irisGrad.addColorStop(0, '#130c10');
    irisGrad.addColorStop(0.55, '#2b1920');
    irisGrad.addColorStop(1, '#5c363e');
    ctx.fillStyle = irisGrad;
    ctx.beginPath();
    ctx.ellipse(64, 68, 36, 44, 0, 0, Math.PI * 2);
    ctx.fill();

    // Inner dark pupil
    ctx.fillStyle = '#090608';
    ctx.beginPath();
    ctx.ellipse(64, 68, 17, 22, 0, 0, Math.PI * 2);
    ctx.fill();

    // Soft lower iris crescent reflection
    ctx.fillStyle = 'rgba(255, 210, 215, 0.28)';
    ctx.beginPath();
    ctx.ellipse(64, 92, 22, 10, 0, 0, Math.PI * 2);
    ctx.fill();

    // Primary bright anime specular highlight (top-left)
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(46, 46, 12, 15, -0.2, 0, Math.PI * 2);
    ctx.fill();

    // Secondary smaller highlight (bottom-right)
    ctx.beginPath();
    ctx.arc(82, 86, 6.5, 0, Math.PI * 2);
    ctx.fill();

    // Tiny micro sparkle
    ctx.beginPath();
    ctx.arc(48, 86, 3.2, 0, Math.PI * 2);
    ctx.fill();

    // Bold anime upper eyelash line
    ctx.strokeStyle = '#180d12';
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(16, 36);
    ctx.quadraticCurveTo(64, 12, 112, 36);
    ctx.stroke();

    cachedEyeTex = new THREE.CanvasTexture(canvas);
    cachedEyeTex.colorSpace = THREE.SRGBColorSpace;
    cachedEyeTex.needsUpdate = true;
  }

  if (!cachedJacketTex) {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, 128, 128);
    // Subtle athletic fabric weave & vertical seam shading
    ctx.fillStyle = 'rgba(0, 0, 0, 0.04)';
    for (let y = 0; y < 128; y += 4) {
      ctx.fillRect(0, y, 128, 1);
    }
    ctx.fillStyle = 'rgba(0, 0, 0, 0.08)';
    ctx.fillRect(28, 0, 2, 128);
    ctx.fillRect(98, 0, 2, 128);
    cachedJacketTex = new THREE.CanvasTexture(canvas);
    cachedJacketTex.colorSpace = THREE.SRGBColorSpace;
    cachedJacketTex.needsUpdate = true;
  }

  if (!cachedSkirtTex) {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 128;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, 256, 128);
    // Alternating subtle vertical pleat shading stripes
    const pleats = 16;
    const w = 256 / pleats;
    for (let i = 0; i < pleats; i++) {
      const g = ctx.createLinearGradient(i * w, 0, (i + 1) * w, 0);
      g.addColorStop(0, 'rgba(0, 0, 0, 0.22)');
      g.addColorStop(0.25, 'rgba(255, 255, 255, 0.04)');
      g.addColorStop(0.75, 'rgba(0, 0, 0, 0.06)');
      g.addColorStop(1, 'rgba(0, 0, 0, 0.24)');
      ctx.fillStyle = g;
      ctx.fillRect(i * w, 0, w, 128);
    }
    cachedSkirtTex = new THREE.CanvasTexture(canvas);
    cachedSkirtTex.colorSpace = THREE.SRGBColorSpace;
    cachedSkirtTex.needsUpdate = true;
  }

  return { eye: cachedEyeTex, jacket: cachedJacketTex, skirt: cachedSkirtTex };
}

const _euler = new THREE.Euler();
const _quat = new THREE.Quaternion();

function quatTrack(
  node: string,
  times: number[],
  eulers: Array<[number, number, number]>,
): THREE.QuaternionKeyframeTrack {
  const values: number[] = [];
  for (const [x, y, z] of eulers) {
    _euler.set(x, y, z, 'XYZ');
    _quat.setFromEuler(_euler);
    values.push(_quat.x, _quat.y, _quat.z, _quat.w);
  }
  const track = new THREE.QuaternionKeyframeTrack(`${node}.quaternion`, times, values);
  track.setInterpolation(THREE.InterpolateLinear);
  return track;
}

function posTrack(
  node: string,
  times: number[],
  positions: Array<[number, number, number]>,
): THREE.VectorKeyframeTrack {
  const values: number[] = [];
  for (const [x, y, z] of positions) {
    values.push(x, y, z);
  }
  const track = new THREE.VectorKeyframeTrack(`${node}.position`, times, values);
  track.setInterpolation(THREE.InterpolateSmooth);
  return track;
}

export function getOrCreateAnimeAnimationClips(): Record<RunnerAnimState, THREE.AnimationClip> {
  if (cachedClips) return cachedClips;

  // 1. IDLE (2.4s poised upright anime stance matching reference image)
  const idleClip = new THREE.AnimationClip('idle', 2.4, [
    posTrack('hips', [0, 1.2, 2.4], [
      [0, 0.86, 0],
      [0, 0.872, 0],
      [0, 0.86, 0],
    ]),
    quatTrack('hips', [0, 1.2, 2.4], [
      [0, 0, 0],
      [0, 0.02, 0],
      [0, 0, 0],
    ]),
    quatTrack('spine', [0, 1.2, 2.4], [
      [-0.01, 0, 0],
      [0.015, 0, 0],
      [-0.01, 0, 0],
    ]),
    quatTrack('neck', [0, 1.2, 2.4], [
      [-0.01, -0.02, 0],
      [0.01, 0.02, 0],
      [-0.01, -0.02, 0],
    ]),
    quatTrack('hairBack', [0, 1.2, 2.4], [
      [-0.03, 0, 0],
      [-0.06, 0, 0.015],
      [-0.03, 0, 0],
    ]),
    quatTrack('upperArmL', [0, 1.2, 2.4], [
      [0.03, 0, -0.22],
      [0.05, 0, -0.24],
      [0.03, 0, -0.22],
    ]),
    quatTrack('forearmL', [0, 1.2, 2.4], [
      [0.14, 0, 0.05],
      [0.18, 0, 0.05],
      [0.14, 0, 0.05],
    ]),
    quatTrack('upperArmR', [0, 1.2, 2.4], [
      [0.03, 0, 0.22],
      [0.01, 0, 0.24],
      [0.03, 0, 0.22],
    ]),
    quatTrack('forearmR', [0, 1.2, 2.4], [
      [0.14, 0, -0.05],
      [0.18, 0, -0.05],
      [0.14, 0, -0.05],
    ]),
    quatTrack('thighL', [0, 1.2, 2.4], [
      [0, 0, 0.015],
      [0, 0, 0.015],
      [0, 0, 0.015],
    ]),
    quatTrack('shinL', [0, 1.2, 2.4], [
      [-0.02, 0, 0],
      [-0.02, 0, 0],
      [-0.02, 0, 0],
    ]),
    quatTrack('footL', [0, 1.2, 2.4], [
      [0.02, 0, 0],
      [0.02, 0, 0],
      [0.02, 0, 0],
    ]),
    quatTrack('thighR', [0, 1.2, 2.4], [
      [0, 0, -0.015],
      [0, 0, -0.015],
      [0, 0, -0.015],
    ]),
    quatTrack('shinR', [0, 1.2, 2.4], [
      [-0.02, 0, 0],
      [-0.02, 0, 0],
      [-0.02, 0, 0],
    ]),
    quatTrack('footR', [0, 1.2, 2.4], [
      [0.02, 0, 0],
      [0.02, 0, 0],
      [0.02, 0, 0],
    ]),
  ]);

  // 2. WALK (0.86s balanced stride: +thigh = forward -Z, -shin = natural backward knee flex)
  const wt = [0, 0.215, 0.43, 0.645, 0.86];
  const walkClip = new THREE.AnimationClip('walk', 0.86, [
    posTrack('hips', wt, [
      [0, 0.83, 0],
      [0, 0.868, 0],
      [0, 0.83, 0],
      [0, 0.868, 0],
      [0, 0.83, 0],
    ]),
    quatTrack('hips', wt, [
      [0.01, -0.05, 0.01],
      [0, 0, -0.01],
      [0.01, 0.05, -0.01],
      [0, 0, 0.01],
      [0.01, -0.05, 0.01],
    ]),
    quatTrack('spine', wt, [
      [-0.06, 0.05, 0],
      [-0.04, 0, 0],
      [-0.06, -0.05, 0],
      [-0.04, 0, 0],
      [-0.06, 0.05, 0],
    ]),
    quatTrack('neck', wt, [
      [0.04, -0.03, 0],
      [0.03, 0, 0],
      [0.04, 0.03, 0],
      [0.03, 0, 0],
      [0.04, -0.03, 0],
    ]),
    quatTrack('hairBack', wt, [
      [-0.09, 0, 0.02],
      [-0.12, 0, 0],
      [-0.09, 0, -0.02],
      [-0.12, 0, 0],
      [-0.09, 0, 0.02],
    ]),
    // Left leg: heel strike (+thigh) -> mid stance -> rear push-off (-thigh) -> knee-bent swing
    quatTrack('thighL', wt, [
      [0.40, 0, 0],
      [0.02, 0, 0],
      [-0.36, 0, 0],
      [0.24, 0, 0],
      [0.40, 0, 0],
    ]),
    quatTrack('shinL', wt, [
      [-0.08, 0, 0],
      [-0.06, 0, 0],
      [-0.24, 0, 0],
      [-0.76, 0, 0],
      [-0.08, 0, 0],
    ]),
    quatTrack('footL', wt, [
      [-0.16, 0, 0],
      [0.04, 0, 0],
      [0.34, 0, 0],
      [0.14, 0, 0],
      [-0.16, 0, 0],
    ]),
    // Right leg (exact half-cycle offset)
    quatTrack('thighR', wt, [
      [-0.36, 0, 0],
      [0.24, 0, 0],
      [0.40, 0, 0],
      [0.02, 0, 0],
      [-0.36, 0, 0],
    ]),
    quatTrack('shinR', wt, [
      [-0.24, 0, 0],
      [-0.76, 0, 0],
      [-0.08, 0, 0],
      [-0.06, 0, 0],
      [-0.24, 0, 0],
    ]),
    quatTrack('footR', wt, [
      [0.34, 0, 0],
      [0.14, 0, 0],
      [-0.16, 0, 0],
      [0.04, 0, 0],
      [0.34, 0, 0],
    ]),
    // Opposite arm swing (+upperArm = forward -Z, +forearm = forward elbow bend)
    quatTrack('upperArmL', wt, [
      [-0.32, 0, -0.14],
      [-0.02, 0, -0.14],
      [0.34, 0, -0.14],
      [-0.02, 0, -0.14],
      [-0.32, 0, -0.14],
    ]),
    quatTrack('forearmL', wt, [
      [0.22, 0, 0.04],
      [0.28, 0, 0.04],
      [0.42, 0, 0.04],
      [0.28, 0, 0.04],
      [0.22, 0, 0.04],
    ]),
    quatTrack('upperArmR', wt, [
      [0.34, 0, 0.14],
      [-0.02, 0, 0.14],
      [-0.32, 0, 0.14],
      [-0.02, 0, 0.14],
      [0.34, 0, 0.14],
    ]),
    quatTrack('forearmR', wt, [
      [0.42, 0, -0.04],
      [0.28, 0, -0.04],
      [0.22, 0, -0.04],
      [0.28, 0, -0.04],
      [0.42, 0, -0.04],
    ]),
  ]);

  // 3. RUN (0.56s athletic sprint with forward knee drive & natural backward knee fold)
  const rt = [0, 0.14, 0.28, 0.42, 0.56];
  const runClip = new THREE.AnimationClip('run', 0.56, [
    posTrack('hips', rt, [
      [0, 0.80, 0],
      [0, 0.87, 0],
      [0, 0.80, 0],
      [0, 0.87, 0],
      [0, 0.80, 0],
    ]),
    quatTrack('hips', rt, [
      [-0.02, -0.09, 0],
      [0, 0, 0],
      [-0.02, 0.09, 0],
      [0, 0, 0],
      [-0.02, -0.09, 0],
    ]),
    quatTrack('spine', rt, [
      [-0.18, 0.10, 0],
      [-0.21, 0, 0],
      [-0.18, -0.10, 0],
      [-0.21, 0, 0],
      [-0.18, 0.10, 0],
    ]),
    quatTrack('neck', rt, [
      [0.14, -0.04, 0],
      [0.16, 0, 0],
      [0.14, 0.04, 0],
      [0.16, 0, 0],
      [0.14, -0.04, 0],
    ]),
    quatTrack('hairBack', rt, [
      [-0.28, 0, 0.05],
      [-0.38, 0, 0],
      [-0.28, 0, -0.05],
      [-0.38, 0, 0],
      [-0.28, 0, 0.05],
    ]),
    quatTrack('thighL', rt, [
      [0.78, 0, 0],
      [0.08, 0, 0],
      [-0.68, 0, 0],
      [0.42, 0, 0],
      [0.78, 0, 0],
    ]),
    quatTrack('shinL', rt, [
      [-0.22, 0, 0],
      [-0.30, 0, 0],
      [-0.74, 0, 0],
      [-1.16, 0, 0],
      [-0.22, 0, 0],
    ]),
    quatTrack('footL', rt, [
      [-0.28, 0, 0],
      [0.14, 0, 0],
      [0.42, 0, 0],
      [0.20, 0, 0],
      [-0.28, 0, 0],
    ]),
    quatTrack('thighR', rt, [
      [-0.68, 0, 0],
      [0.42, 0, 0],
      [0.78, 0, 0],
      [0.08, 0, 0],
      [-0.68, 0, 0],
    ]),
    quatTrack('shinR', rt, [
      [-0.74, 0, 0],
      [-1.16, 0, 0],
      [-0.22, 0, 0],
      [-0.30, 0, 0],
      [-0.74, 0, 0],
    ]),
    quatTrack('footR', rt, [
      [0.42, 0, 0],
      [0.20, 0, 0],
      [-0.28, 0, 0],
      [0.14, 0, 0],
      [0.42, 0, 0],
    ]),
    quatTrack('upperArmL', rt, [
      [-0.68, 0, -0.14],
      [-0.04, 0, -0.14],
      [0.76, 0, -0.14],
      [-0.04, 0, -0.14],
      [-0.68, 0, -0.14],
    ]),
    quatTrack('forearmL', rt, [
      [0.85, 0, 0.08],
      [1.02, 0, 0.08],
      [1.12, 0, 0.08],
      [1.02, 0, 0.08],
      [0.85, 0, 0.08],
    ]),
    quatTrack('upperArmR', rt, [
      [0.76, 0, 0.14],
      [-0.04, 0, 0.14],
      [-0.68, 0, 0.14],
      [-0.04, 0, 0.14],
      [0.76, 0, 0.14],
    ]),
    quatTrack('forearmR', rt, [
      [1.12, 0, -0.08],
      [1.02, 0, -0.08],
      [0.85, 0, -0.08],
      [1.02, 0, -0.08],
      [1.12, 0, -0.08],
    ]),
  ]);

  // 4. JUMP (0.42s upward leap — front knee driven forward toward chest, back leg neatly bent)
  const jt = [0, 0.18, 0.42];
  const jumpClip = new THREE.AnimationClip('jump', 0.42, [
    posTrack('hips', jt, [
      [0, 0.85, 0],
      [0, 0.94, 0],
      [0, 0.92, 0],
    ]),
    quatTrack('hips', jt, [
      [0, 0, 0],
      [-0.04, 0, 0],
      [-0.02, 0, 0],
    ]),
    quatTrack('spine', jt, [
      [-0.12, 0, 0],
      [-0.06, 0, 0],
      [-0.08, 0, 0],
    ]),
    quatTrack('neck', jt, [
      [0.06, 0, 0],
      [0.09, 0, 0],
      [0.06, 0, 0],
    ]),
    quatTrack('hairBack', jt, [
      [-0.2, 0, 0],
      [-0.42, 0, 0],
      [-0.36, 0, 0],
    ]),
    quatTrack('thighL', jt, [
      [0.42, 0, 0],
      [0.95, 0, 0],
      [0.88, 0, 0],
    ]),
    quatTrack('shinL', jt, [
      [-0.65, 0, 0],
      [-1.15, 0, 0],
      [-1.05, 0, 0],
    ]),
    quatTrack('footL', jt, [
      [0.2, 0, 0],
      [0.35, 0, 0],
      [0.3, 0, 0],
    ]),
    quatTrack('thighR', jt, [
      [0.10, 0, 0],
      [0.26, 0, 0],
      [0.22, 0, 0],
    ]),
    quatTrack('shinR', jt, [
      [-0.35, 0, 0],
      [-0.68, 0, 0],
      [-0.58, 0, 0],
    ]),
    quatTrack('footR', jt, [
      [0.15, 0, 0],
      [0.28, 0, 0],
      [0.22, 0, 0],
    ]),
    quatTrack('upperArmL', jt, [
      [0.35, 0, -0.2],
      [1.05, 0, -0.34],
      [0.9, 0, -0.3],
    ]),
    quatTrack('forearmL', jt, [
      [0.5, 0, 0],
      [0.75, 0, 0],
      [0.68, 0, 0],
    ]),
    quatTrack('upperArmR', jt, [
      [0.3, 0, 0.2],
      [0.85, 0, 0.34],
      [0.72, 0, 0.3],
    ]),
    quatTrack('forearmR', jt, [
      [0.5, 0, 0],
      [0.75, 0, 0],
      [0.68, 0, 0],
    ]),
  ]);

  // 5. FALL (0.6s airborne descent)
  const ft = [0, 0.3, 0.6];
  const fallClip = new THREE.AnimationClip('fall', 0.6, [
    posTrack('hips', ft, [
      [0, 0.88, 0],
      [0, 0.9, 0],
      [0, 0.88, 0],
    ]),
    quatTrack('hips', ft, [
      [-0.02, 0, 0],
      [-0.04, 0, 0],
      [-0.02, 0, 0],
    ]),
    quatTrack('spine', ft, [
      [-0.12, 0, 0],
      [-0.16, 0, 0],
      [-0.12, 0, 0],
    ]),
    quatTrack('neck', ft, [
      [0.08, 0, 0],
      [0.1, 0, 0],
      [0.08, 0, 0],
    ]),
    quatTrack('hairBack', ft, [
      [-0.45, 0, 0.03],
      [-0.54, 0, -0.03],
      [-0.45, 0, 0.03],
    ]),
    quatTrack('thighL', ft, [
      [0.36, 0, 0],
      [0.28, 0, 0],
      [0.36, 0, 0],
    ]),
    quatTrack('shinL', ft, [
      [-0.52, 0, 0],
      [-0.44, 0, 0],
      [-0.52, 0, 0],
    ]),
    quatTrack('footL', ft, [
      [0.22, 0, 0],
      [0.18, 0, 0],
      [0.22, 0, 0],
    ]),
    quatTrack('thighR', ft, [
      [0.16, 0, 0],
      [0.22, 0, 0],
      [0.16, 0, 0],
    ]),
    quatTrack('shinR', ft, [
      [-0.36, 0, 0],
      [-0.42, 0, 0],
      [-0.36, 0, 0],
    ]),
    quatTrack('footR', ft, [
      [0.2, 0, 0],
      [0.16, 0, 0],
      [0.2, 0, 0],
    ]),
    quatTrack('upperArmL', ft, [
      [0.45, 0, -0.58],
      [0.55, 0, -0.66],
      [0.45, 0, -0.58],
    ]),
    quatTrack('forearmL', ft, [
      [0.35, 0, 0],
      [0.4, 0, 0],
      [0.35, 0, 0],
    ]),
    quatTrack('upperArmR', ft, [
      [0.45, 0, 0.58],
      [0.55, 0, 0.66],
      [0.45, 0, 0.58],
    ]),
    quatTrack('forearmR', ft, [
      [0.35, 0, 0],
      [0.4, 0, 0],
      [0.35, 0, 0],
    ]),
  ]);

  // 6. SLIDE (0.32s balanced athletic crouch — BOTH knees point forward -Z, BOTH feet stay grounded underneath, zero backward leg extension)
  const st = [0, 0.15, 0.32];
  const slideClip = new THREE.AnimationClip('slide', 0.32, [
    posTrack('hips', st, [
      [0, 0.68, 0],
      [0, 0.64, -0.02],
      [0, 0.635, -0.02],
    ]),
    quatTrack('hips', st, [
      [0, 0, 0],
      [0, 0, 0],
      [0, 0, 0],
    ]),
    quatTrack('spine', st, [
      [-0.26, 0, 0],
      [-0.36, 0, 0],
      [-0.38, 0, 0],
    ]),
    quatTrack('neck', st, [
      [0.20, 0, 0],
      [0.28, 0, 0],
      [0.30, 0, 0],
    ]),
    quatTrack('hairBack', st, [
      [-0.22, 0, 0],
      [-0.28, 0, 0],
      [-0.25, 0, 0],
    ]),
    quatTrack('thighL', st, [
      [0.88, 0, -0.05],
      [1.02, 0, -0.05],
      [1.05, 0, -0.05],
    ]),
    quatTrack('shinL', st, [
      [-1.32, 0, 0],
      [-1.50, 0, 0],
      [-1.54, 0, 0],
    ]),
    quatTrack('footL', st, [
      [0.44, 0, 0],
      [0.48, 0, 0],
      [0.49, 0, 0],
    ]),
    quatTrack('thighR', st, [
      [0.84, 0, 0.05],
      [0.98, 0, 0.05],
      [1.01, 0, 0.05],
    ]),
    quatTrack('shinR', st, [
      [-1.28, 0, 0],
      [-1.46, 0, 0],
      [-1.51, 0, 0],
    ]),
    quatTrack('footR', st, [
      [0.44, 0, 0],
      [0.48, 0, 0],
      [0.50, 0, 0],
    ]),
    quatTrack('upperArmL', st, [
      [0.25, 0, -0.32],
      [0.35, 0, -0.42],
      [0.40, 0, -0.45],
    ]),
    quatTrack('forearmL', st, [
      [0.50, 0, 0],
      [0.60, 0, 0],
      [0.65, 0, 0],
    ]),
    quatTrack('upperArmR', st, [
      [0.25, 0, 0.32],
      [0.35, 0, 0.42],
      [0.40, 0, 0.45],
    ]),
    quatTrack('forearmR', st, [
      [0.50, 0, 0],
      [0.60, 0, 0],
      [0.65, 0, 0],
    ]),
  ]);

  // 7. HIT (0.42s collision recoil)
  const ht = [0, 0.14, 0.42];
  const hitClip = new THREE.AnimationClip('hit', 0.42, [
    posTrack('hips', ht, [
      [0, 0.85, 0],
      [0, 0.78, 0.14],
      [0, 0.68, 0.22],
    ]),
    quatTrack('hips', ht, [
      [0, 0, 0],
      [0.18, 0.1, 0],
      [0.26, 0.15, 0.05],
    ]),
    quatTrack('spine', ht, [
      [-0.08, 0, 0],
      [0.34, -0.08, 0],
      [0.44, -0.12, 0],
    ]),
    quatTrack('neck', ht, [
      [0, 0, 0],
      [0.25, 0, 0],
      [0.32, 0, 0],
    ]),
    quatTrack('hairBack', ht, [
      [-0.16, 0, 0],
      [0.12, 0, 0],
      [0.06, 0, 0],
    ]),
    quatTrack('upperArmL', ht, [
      [0, 0, -0.25],
      [0.75, 0, -0.82],
      [0.6, 0, -0.92],
    ]),
    quatTrack('forearmL', ht, [
      [0.2, 0, 0],
      [0.4, 0, 0],
      [0.3, 0, 0],
    ]),
    quatTrack('upperArmR', ht, [
      [0, 0, 0.25],
      [0.7, 0, 0.82],
      [0.55, 0, 0.92],
    ]),
    quatTrack('forearmR', ht, [
      [0.2, 0, 0],
      [0.4, 0, 0],
      [0.3, 0, 0],
    ]),
    quatTrack('thighL', ht, [
      [0.16, 0, 0],
      [0.36, 0, 0],
      [0.45, 0, 0],
    ]),
    quatTrack('shinL', ht, [
      [-0.2, 0, 0],
      [-0.4, 0, 0],
      [-0.48, 0, 0],
    ]),
    quatTrack('footL', ht, [
      [0, 0, 0],
      [0, 0, 0],
      [0, 0, 0],
    ]),
    quatTrack('thighR', ht, [
      [0.12, 0, 0],
      [0.28, 0, 0],
      [0.36, 0, 0],
    ]),
    quatTrack('shinR', ht, [
      [-0.15, 0, 0],
      [-0.32, 0, 0],
      [-0.4, 0, 0],
    ]),
    quatTrack('footR', ht, [
      [0, 0, 0],
      [0, 0, 0],
      [0, 0, 0],
    ]),
  ]);

  idleClip.optimize();
  walkClip.optimize();
  runClip.optimize();
  jumpClip.optimize();
  fallClip.optimize();
  slideClip.optimize();
  hitClip.optimize();

  cachedClips = {
    idle: idleClip,
    walk: walkClip,
    run: runClip,
    jump: jumpClip,
    fall: fallClip,
    slide: slideClip,
    hit: hitClip,
  };
  return cachedClips;
}

/**
 * Builds the 3D Anime Character Rig faithful to the reference model:
 * - Crimson-red layered anime hairstyle with front bangs & side locks
 * - Expressive large anime eyes, delicate face & warm porcelain skin
 * - Crimson zip-up track jacket with yellow standing collar, cuffs, waist hem & white zipper
 * - Flared 3D pleated dark-brown skirt
 * - Knee-high dark-brown socks & teal sneakers with white toe caps and soles
 */
export function createAnimeCharacterRig(
  charDef: CharacterDefinition,
  textures: ProceduralTextures,
): AnimeCharacterRig {
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const animeTex = getOrCreateAnimeTextures();

  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  // PBR Materials (varied roughness & metalness for clean depth read)
  const skinMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xfce2d2,
      roughness: 0.62,
      metalness: 0.0,
    }),
  );
  const jacketMat = track(
    new THREE.MeshStandardMaterial({
      color: charDef.jacketColor,
      map: animeTex.jacket,
      roughness: 0.68,
      metalness: 0.04,
    }),
  );
  const trimMat = track(
    new THREE.MeshStandardMaterial({
      color: charDef.trimColor,
      roughness: 0.52,
      metalness: 0.08,
    }),
  );
  const whiteMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.48,
      metalness: 0.05,
    }),
  );
  const skirtMat = track(
    new THREE.MeshStandardMaterial({
      color: charDef.skirtColor,
      map: animeTex.skirt,
      roughness: 0.84,
      metalness: 0.02,
      side: THREE.DoubleSide,
    }),
  );
  const sockMat = track(
    new THREE.MeshStandardMaterial({
      color: charDef.sockColor,
      roughness: 0.86,
      metalness: 0.02,
    }),
  );
  const shoeMat = track(
    new THREE.MeshStandardMaterial({
      color: charDef.shoeColor,
      roughness: 0.56,
      metalness: 0.08,
    }),
  );
  const hairMat = track(
    new THREE.MeshStandardMaterial({
      color: charDef.hairColor,
      roughness: 0.42,
      metalness: 0.14,
    }),
  );
  const eyeMat = track(
    new THREE.MeshStandardMaterial({
      map: animeTex.eye,
      roughness: 0.2,
      metalness: 0.05,
    }),
  );
  const browMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x3b1218,
      roughness: 0.5,
      metalness: 0.05,
    }),
  );
  const lipMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xd97d7a,
      roughness: 0.5,
      metalness: 0.02,
    }),
  );

  // 1. HIPS & PLEATED SKIRT
  const hips = new THREE.Group();
  hips.name = 'hips';
  hips.position.set(0, 0.86, 0);
  bodyPivot.add(hips);

  const pelvisShorts = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.12, 0.135, 0.16, 12)),
    skirtMat,
  );
  pelvisShorts.scale.set(1.06, 1, 0.78);
  pelvisShorts.position.set(0, -0.02, 0);
  hips.add(pelvisShorts);

  // Flared pleated anime skirt
  const skirtGroup = new THREE.Group();
  skirtGroup.position.set(0, -0.08, 0);
  hips.add(skirtGroup);

  const skirtCone = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.135, 0.245, 0.28, 18, 1, false)),
    skirtMat,
  );
  skirtCone.scale.set(1.08, 1, 0.84);
  skirtCone.castShadow = true;
  skirtCone.receiveShadow = true;
  skirtGroup.add(skirtCone);

  // Raised 3D pleat fins around the skirt
  const pleatGeo = track(new THREE.BoxGeometry(0.016, 0.27, 0.042));
  const pleatCount = 12;
  for (let i = 0; i < pleatCount; i++) {
    const angle = (i / pleatCount) * Math.PI * 2;
    const pleat = new THREE.Mesh(pleatGeo, skirtMat);
    const rx = Math.sin(angle) * 0.19 * 1.08;
    const rz = Math.cos(angle) * 0.19 * 0.84;
    pleat.position.set(rx, -0.005, rz);
    pleat.rotation.y = angle;
    pleat.rotation.x = Math.cos(angle) * 0.18;
    pleat.rotation.z = -Math.sin(angle) * 0.18;
    pleat.castShadow = true;
    skirtGroup.add(pleat);
  }

  // 2. SPINE & CRIMSON-YELLOW ZIP-UP JACKET
  const spine = new THREE.Group();
  spine.name = 'spine';
  spine.position.set(0, 0.08, 0);
  hips.add(spine);

  const torsoMesh = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.145, 0.125, 0.36, 14)),
    jacketMat,
  );
  torsoMesh.scale.set(1.08, 1, 0.74);
  torsoMesh.position.set(0, 0.18, 0);
  torsoMesh.castShadow = true;
  spine.add(torsoMesh);

  // Subtle upper chest contour on front (-Z)
  const chestContour = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.115, 12, 10)),
    jacketMat,
  );
  chestContour.scale.set(1.12, 0.75, 0.65);
  chestContour.position.set(0, 0.24, -0.045);
  spine.add(chestContour);

  // Bright yellow jacket waist hem band
  const waistHem = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.132, 0.138, 0.046, 14)),
    trimMat,
  );
  waistHem.scale.set(1.1, 1, 0.78);
  waistHem.position.set(0, 0.015, 0);
  spine.add(waistHem);

  // Bright yellow standing jacket collar
  const collarRing = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.068, 0.078, 0.068, 14)),
    trimMat,
  );
  collarRing.position.set(0, 0.372, 0);
  spine.add(collarRing);

  // Crisp white vertical center zipper placket along front (-Z)
  const zipperStrip = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.022, 0.37, 0.025)),
    whiteMat,
  );
  zipperStrip.position.set(0, 0.195, -0.102);
  zipperStrip.rotation.x = 0.05;
  spine.add(zipperStrip);

  // Boost thruster flames (hidden unless Turbo Boost active)
  const flameGeo = track(new THREE.ConeGeometry(0.048, 0.28, 8));
  flameGeo.rotateX(Math.PI);
  const flameMat = track(
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.88,
    }),
  );
  const boostFlameL = new THREE.Mesh(flameGeo, flameMat);
  boostFlameL.position.set(-0.065, 0.12, 0.16);
  boostFlameL.visible = false;
  spine.add(boostFlameL);

  const boostFlameR = new THREE.Mesh(flameGeo, flameMat);
  boostFlameR.position.set(0.065, 0.12, 0.16);
  boostFlameR.visible = false;
  spine.add(boostFlameR);

  // 3. NECK, ANIME HEAD, EXPRESSIVE EYES & LAYERED CRIMSON HAIR
  const neck = new THREE.Group();
  neck.name = 'neck';
  neck.position.set(0, 0.39, 0);
  spine.add(neck);

  const neckCyl = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.042, 0.048, 0.1, 12)),
    skinMat,
  );
  neckCyl.position.set(0, 0.04, 0);
  neck.add(neckCyl);

  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.185, 0);
  neck.add(headPivot);

  // Rounded anime cranium + soft jawline chin
  const headCranium = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.136, 20, 16)),
    skinMat,
  );
  headCranium.scale.set(0.95, 1.02, 0.92);
  headCranium.castShadow = true;
  headPivot.add(headCranium);

  const chinMesh = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.104, 16, 12)),
    skinMat,
  );
  chinMesh.scale.set(0.86, 0.82, 0.84);
  chinMesh.position.set(0, -0.048, -0.015);
  headPivot.add(chinMesh);

  // Subtle ears
  const earGeo = track(new THREE.SphereGeometry(0.022, 8, 8));
  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(earGeo, skinMat);
    ear.scale.set(0.55, 1.15, 0.8);
    ear.position.set(side * 0.126, -0.015, 0.005);
    headPivot.add(ear);
  }

  // Large expressive anime eyes (contoured curved patches facing -Z)
  const eyePatchGeo = track(new THREE.PlaneGeometry(0.052, 0.068));
  const eyeL = new THREE.Mesh(eyePatchGeo, eyeMat);
  eyeL.position.set(-0.045, -0.012, -0.118);
  eyeL.rotation.y = Math.PI + 0.16;
  headPivot.add(eyeL);

  const eyeR = new THREE.Mesh(eyePatchGeo, eyeMat);
  eyeR.position.set(0.045, -0.012, -0.118);
  eyeR.rotation.y = Math.PI - 0.16;
  headPivot.add(eyeR);

  // Delicate anime eyebrows
  const browGeo = track(new THREE.BoxGeometry(0.036, 0.007, 0.008));
  const browL = new THREE.Mesh(browGeo, browMat);
  browL.position.set(-0.046, 0.04, -0.124);
  browL.rotation.z = -0.1;
  browL.rotation.y = 0.16;
  headPivot.add(browL);

  const browR = new THREE.Mesh(browGeo, browMat);
  browR.position.set(0.046, 0.04, -0.124);
  browR.rotation.z = 0.1;
  browR.rotation.y = -0.16;
  headPivot.add(browR);

  // Subtle anime nose & friendly smile
  const nose = new THREE.Mesh(
    track(new THREE.ConeGeometry(0.008, 0.022, 6)),
    skinMat,
  );
  nose.rotation.x = -Math.PI / 2;
  nose.position.set(0, -0.042, -0.126);
  headPivot.add(nose);

  const mouth = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.026, 0.007, 0.008)),
    lipMat,
  );
  mouth.position.set(0, -0.076, -0.114);
  headPivot.add(mouth);

  // Crimson-Red Anime Hair Helmet / Crown
  const hairCrown = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.148, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.58)),
    hairMat,
  );
  hairCrown.scale.set(0.98, 1.04, 0.98);
  hairCrown.position.set(0, 0.012, 0.01);
  hairCrown.castShadow = true;
  headPivot.add(hairCrown);

  // Layered Front Bangs (parted locks framing forehead & between eyes)
  const bangGeo = track(new THREE.ConeGeometry(0.034, 0.145, 8));
  bangGeo.rotateX(Math.PI);

  const centerBang = new THREE.Mesh(bangGeo, hairMat);
  centerBang.scale.set(0.65, 1.0, 0.42);
  centerBang.position.set(0, 0.05, -0.132);
  centerBang.rotation.x = -0.12;
  headPivot.add(centerBang);

  const innerBangL = new THREE.Mesh(bangGeo, hairMat);
  innerBangL.scale.set(0.9, 0.95, 0.48);
  innerBangL.position.set(-0.042, 0.058, -0.126);
  innerBangL.rotation.set(-0.1, 0.25, -0.18);
  headPivot.add(innerBangL);

  const innerBangR = new THREE.Mesh(bangGeo, hairMat);
  innerBangR.scale.set(0.9, 0.95, 0.48);
  innerBangR.position.set(0.042, 0.058, -0.126);
  innerBangR.rotation.set(-0.1, -0.25, 0.18);
  headPivot.add(innerBangR);

  // Long Signature Side Locks Framing Cheeks & Collar
  const sideLockGeo = track(new THREE.CylinderGeometry(0.035, 0.011, 0.3, 10));
  const sideLockL = new THREE.Mesh(sideLockGeo, hairMat);
  sideLockL.scale.set(0.85, 1, 0.65);
  sideLockL.position.set(-0.115, -0.055, -0.068);
  sideLockL.rotation.set(-0.06, 0, -0.1);
  sideLockL.castShadow = true;
  headPivot.add(sideLockL);

  const sideLockR = new THREE.Mesh(sideLockGeo, hairMat);
  sideLockR.scale.set(0.85, 1, 0.65);
  sideLockR.position.set(0.115, -0.055, -0.068);
  sideLockR.rotation.set(-0.06, 0, 0.1);
  sideLockR.castShadow = true;
  headPivot.add(sideLockR);

  // Small Anime Hair Tufts / Crown Flicks (matching reference silhouette)
  const tuftGeo = track(new THREE.ConeGeometry(0.022, 0.075, 7));
  const tuftL = new THREE.Mesh(tuftGeo, hairMat);
  tuftL.position.set(-0.085, 0.135, -0.02);
  tuftL.rotation.z = 0.72;
  headPivot.add(tuftL);

  const tuftR = new THREE.Mesh(tuftGeo, hairMat);
  tuftR.position.set(0.085, 0.135, -0.02);
  tuftR.rotation.z = -0.72;
  headPivot.add(tuftR);

  // Articulated Back Hair Curtain (medium shoulder/upper-back length matching rear thumbnail)
  const hairBack = new THREE.Group();
  hairBack.name = 'hairBack';
  hairBack.position.set(0, 0.025, 0.088);
  headPivot.add(hairBack);

  const backCurtain = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.125, 0.095, 0.31, 12)),
    hairMat,
  );
  backCurtain.scale.set(1.06, 1, 0.56);
  backCurtain.position.set(0, -0.145, 0.015);
  backCurtain.castShadow = true;
  hairBack.add(backCurtain);

  const backTip = new THREE.Mesh(
    track(new THREE.ConeGeometry(0.096, 0.12, 10)),
    hairMat,
  );
  backTip.scale.set(1.04, 1, 0.54);
  backTip.rotation.x = Math.PI;
  backTip.position.set(0, -0.35, 0.015);
  hairBack.add(backTip);

  // 4. ARMS (Crimson Sleeves + Yellow Wrist Cuffs + Hands)
  const shoulderGeo = track(new THREE.SphereGeometry(0.044, 10, 8));
  const upperArmGeo = track(new THREE.CylinderGeometry(0.039, 0.033, 0.24, 10));
  const forearmGeo = track(new THREE.CylinderGeometry(0.032, 0.024, 0.21, 10));
  const cuffGeo = track(new THREE.CylinderGeometry(0.029, 0.028, 0.034, 10));
  const handGeo = track(new THREE.SphereGeometry(0.029, 8, 8));

  const buildArm = (side: -1 | 1, upperName: string, foreName: string) => {
    const upper = new THREE.Group();
    upper.name = upperName;
    upper.position.set(side * 0.175, 0.32, 0);

    const shoulder = new THREE.Mesh(shoulderGeo, jacketMat);
    upper.add(shoulder);

    const uMesh = new THREE.Mesh(upperArmGeo, jacketMat);
    uMesh.position.set(0, -0.12, 0);
    uMesh.castShadow = true;
    upper.add(uMesh);

    const forearm = new THREE.Group();
    forearm.name = foreName;
    forearm.position.set(0, -0.24, 0);
    upper.add(forearm);

    const fMesh = new THREE.Mesh(forearmGeo, jacketMat);
    fMesh.position.set(0, -0.105, 0);
    fMesh.castShadow = true;
    forearm.add(fMesh);

    // Bright yellow cuff ring at wrist
    const cuff = new THREE.Mesh(cuffGeo, trimMat);
    cuff.position.set(0, -0.205, 0);
    forearm.add(cuff);

    const hand = new THREE.Mesh(handGeo, skinMat);
    hand.scale.set(0.78, 1.22, 0.65);
    hand.position.set(0, -0.242, 0);
    forearm.add(hand);

    spine.add(upper);
  };

  buildArm(-1, 'upperArmL', 'forearmL');
  buildArm(1, 'upperArmR', 'forearmR');

  // 5. LEGS (Thighs + Articulated Knees + Knee-High Brown Socks + Teal/White Sneakers)
  const thighGeo = track(new THREE.CylinderGeometry(0.068, 0.052, 0.38, 12));
  const kneeGeo = track(new THREE.CylinderGeometry(0.051, 0.047, 0.09, 12));
  const sockGeo = track(new THREE.CylinderGeometry(0.049, 0.036, 0.27, 12));
  const sockCuffGeo = track(new THREE.CylinderGeometry(0.052, 0.05, 0.025, 12));
  const shoeUpperGeo = track(new THREE.BoxGeometry(0.078, 0.048, 0.15));
  const shoeToeGeo = track(new THREE.BoxGeometry(0.076, 0.044, 0.055));
  const shoeSoleGeo = track(new THREE.BoxGeometry(0.082, 0.022, 0.205));

  const buildLeg = (
    side: -1 | 1,
    thighName: string,
    shinName: string,
    footName: string,
  ) => {
    const thigh = new THREE.Group();
    thigh.name = thighName;
    thigh.position.set(side * 0.088, -0.05, 0);

    const tMesh = new THREE.Mesh(thighGeo, skinMat);
    tMesh.position.set(0, -0.19, 0);
    tMesh.castShadow = true;
    thigh.add(tMesh);

    const shin = new THREE.Group();
    shin.name = shinName;
    shin.position.set(0, -0.38, 0);
    thigh.add(shin);

    // Upper knee skin section (0 to -0.09)
    const kneeMesh = new THREE.Mesh(kneeGeo, skinMat);
    kneeMesh.position.set(0, -0.045, 0);
    kneeMesh.castShadow = true;
    shin.add(kneeMesh);

    // Knee-high dark-brown sock cuff & shaft (-0.09 to -0.36)
    const sockCuff = new THREE.Mesh(sockCuffGeo, sockMat);
    sockCuff.position.set(0, -0.095, 0);
    shin.add(sockCuff);

    const sockMesh = new THREE.Mesh(sockGeo, sockMat);
    sockMesh.position.set(0, -0.225, 0);
    sockMesh.castShadow = true;
    shin.add(sockMesh);

    const foot = new THREE.Group();
    foot.name = footName;
    foot.position.set(0, -0.36, 0);
    shin.add(foot);

    // Teal sneaker rear/mid upper
    const shoeUpper = new THREE.Mesh(shoeUpperGeo, shoeMat);
    shoeUpper.position.set(0, -0.024, -0.015);
    shoeUpper.castShadow = true;
    foot.add(shoeUpper);

    // Crisp white sneaker toe cap
    const shoeToe = new THREE.Mesh(shoeToeGeo, whiteMat);
    shoeToe.position.set(0, -0.026, -0.112);
    shoeToe.castShadow = true;
    foot.add(shoeToe);

    // White sneaker sole (bottom flush at y = -0.07 -> world y = 0.00!)
    const sole = new THREE.Mesh(shoeSoleGeo, whiteMat);
    sole.position.set(0, -0.059, -0.038);
    foot.add(sole);

    hips.add(thigh);
  };

  buildLeg(-1, 'thighL', 'shinL', 'footL');
  buildLeg(1, 'thighR', 'shinR', 'footR');

  // 6. Shield Bubble
  const shieldGeo = track(new THREE.IcosahedronGeometry(1.08, 1));
  const shieldMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x34d399,
      emissive: 0x10b981,
      emissiveIntensity: 0.75,
      transparent: true,
      opacity: 0.24,
      wireframe: true,
      depthWrite: false,
    }),
  );
  const shieldShell = new THREE.Mesh(shieldGeo, shieldMat);
  shieldShell.position.set(0, 0.88, 0);
  shieldShell.visible = false;
  root.add(shieldShell);

  // 7. Grounded Contact Shadow
  const shadowGeo = track(new THREE.PlaneGeometry(1.15, 1.15));
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = track(
    new THREE.MeshBasicMaterial({
      map: textures.contactShadow,
      transparent: true,
      depthWrite: false,
      opacity: 0.58,
    }),
  );
  const contactShadow = new THREE.Mesh(shadowGeo, shadowMat);
  contactShadow.position.set(0, 0.025, 0);
  root.add(contactShadow);

  const clips = getOrCreateAnimeAnimationClips();
  const animator = new AnimeAnimator(bodyPivot, clips);

  const applyVariant = (nextDef: CharacterDefinition) => {
    jacketMat.color.set(nextDef.jacketColor);
    trimMat.color.set(nextDef.trimColor);
    skirtMat.color.set(nextDef.skirtColor);
    sockMat.color.set(nextDef.sockColor);
    shoeMat.color.set(nextDef.shoeColor);
    hairMat.color.set(nextDef.hairColor);
  };

  return {
    root,
    bodyPivot,
    hips,
    shieldShell,
    boostFlameL,
    boostFlameR,
    contactShadow,
    animator,
    applyVariant,
    dispose: () => {
      animator.dispose();
      disposables.forEach((d) => d.dispose());
    },
  };
}
