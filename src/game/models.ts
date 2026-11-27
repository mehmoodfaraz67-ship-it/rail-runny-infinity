import * as THREE from 'three';
import type { PowerUpType } from '../types/game';
import { CHUNK_LENGTH, LANE_WIDTH, LANE_X, POWERUP_META } from './constants';
import type { ProceduralTextures } from './textures';

export interface SharedAssets {
  crystalGeometry: THREE.BufferGeometry;
  crystalInnerGeometry: THREE.BufferGeometry;
  crystalMaterial: THREE.MeshStandardMaterial;
  crystalInnerMaterial: THREE.MeshStandardMaterial;
  greenBeltTurfMaterial: THREE.MeshStandardMaterial;
  treeTrunkMaterial: THREE.MeshStandardMaterial;
  treeFoliageMaterial: THREE.MeshStandardMaterial;
  railMaterial: THREE.MeshStandardMaterial;
  sleeperMaterial: THREE.MeshStandardMaterial;
  ballastMaterial: THREE.MeshStandardMaterial;
  platformMaterial: THREE.MeshStandardMaterial;
  steelMaterial: THREE.MeshStandardMaterial;
  darkSteelMaterial: THREE.MeshStandardMaterial;
  hazardMaterial: THREE.MeshStandardMaterial;
  trainLiveries: Array<{
    body: THREE.MeshStandardMaterial;
    stripe: THREE.MeshStandardMaterial;
  }>;
  trainRoofMaterial: THREE.MeshStandardMaterial;
  trainDoorMaterial: THREE.MeshStandardMaterial;
  trainGlassMaterial: THREE.MeshStandardMaterial;
  headlightMaterial: THREE.MeshStandardMaterial;
  taillightMaterial: THREE.MeshStandardMaterial;
  tunnelConcreteMaterial: THREE.MeshStandardMaterial;
  tunnelLightCyan: THREE.MeshStandardMaterial;
  tunnelLightAmber: THREE.MeshStandardMaterial;
  buildingMaterial: THREE.MeshStandardMaterial;
  powerUpMaterials: Record<PowerUpType, THREE.MeshStandardMaterial>;
  powerUpGeometries: THREE.BufferGeometry[];
  obstacleGeometries: THREE.BufferGeometry[];
  dispose: () => void;
}

export function createSharedAssets(textures: ProceduralTextures): SharedAssets {
  const crystalGeometry = new THREE.OctahedronGeometry(0.38, 0);
  const crystalInnerGeometry = new THREE.OctahedronGeometry(0.24, 0);

  const crystalMaterial = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0284c7,
    emissiveIntensity: 0.65,
    metalness: 0.2,
    roughness: 0.1,
    transparent: true,
    opacity: 0.92,
  });

  const crystalInnerMaterial = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xfacc15,
    emissiveIntensity: 1.25,
    metalness: 0.3,
    roughness: 0.05,
  });

  const greenBeltTurfMaterial = new THREE.MeshStandardMaterial({
    color: 0x16a34a,
    roughness: 0.85,
    metalness: 0.05,
  });

  const treeTrunkMaterial = new THREE.MeshStandardMaterial({
    color: 0x78350f,
    roughness: 0.9,
    metalness: 0.02,
  });

  const treeFoliageMaterial = new THREE.MeshStandardMaterial({
    color: 0x15803d,
    roughness: 0.75,
    metalness: 0.05,
  });

  const railMaterial = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    metalness: 0.9,
    roughness: 0.25,
  });

  const sleeperMaterial = new THREE.MeshStandardMaterial({
    color: 0x3f2e21,
    metalness: 0.05,
    roughness: 0.85,
  });

  const ballastMaterial = new THREE.MeshStandardMaterial({
    map: textures.trackBed,
    roughness: 0.92,
    metalness: 0.05,
  });

  const platformMaterial = new THREE.MeshStandardMaterial({
    map: textures.platformDeck,
    roughness: 0.78,
    metalness: 0.12,
  });

  const steelMaterial = new THREE.MeshStandardMaterial({
    color: 0x64748b,
    metalness: 0.78,
    roughness: 0.32,
  });

  const darkSteelMaterial = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    metalness: 0.65,
    roughness: 0.42,
  });

  const hazardMaterial = new THREE.MeshStandardMaterial({
    map: textures.hazardStripe,
    roughness: 0.45,
    metalness: 0.15,
  });

  // Rich metallic train coach liveries (Crimson Red, Cobalt Blue, Emerald Green, Express Cyan)
  const trainLiveries = [
    {
      // Metro Crimson & Warm Cream
      body: new THREE.MeshStandardMaterial({
        color: 0xdc2626,
        metalness: 0.42,
        roughness: 0.3,
      }),
      stripe: new THREE.MeshStandardMaterial({
        color: 0xfef3c7,
        metalness: 0.25,
        roughness: 0.35,
      }),
    },
    {
      // Cobalt Express Blue & Gold
      body: new THREE.MeshStandardMaterial({
        color: 0x1d4ed8,
        metalness: 0.48,
        roughness: 0.28,
      }),
      stripe: new THREE.MeshStandardMaterial({
        color: 0xfacc15,
        metalness: 0.3,
        roughness: 0.32,
      }),
    },
    {
      // Emerald City Green & Sun Gold
      body: new THREE.MeshStandardMaterial({
        color: 0x059669,
        metalness: 0.42,
        roughness: 0.3,
      }),
      stripe: new THREE.MeshStandardMaterial({
        color: 0xfde68a,
        metalness: 0.25,
        roughness: 0.34,
      }),
    },
    {
      // Moving Express: Electric Cyan-Teal & Neon Amber
      body: new THREE.MeshStandardMaterial({
        color: 0x0284c7,
        metalness: 0.55,
        roughness: 0.24,
      }),
      stripe: new THREE.MeshStandardMaterial({
        color: 0xfbbf24,
        emissive: 0x78350f,
        emissiveIntensity: 0.35,
        metalness: 0.35,
        roughness: 0.28,
      }),
    },
  ];

  const trainRoofMaterial = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    metalness: 0.55,
    roughness: 0.34,
  });

  const trainDoorMaterial = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    metalness: 0.72,
    roughness: 0.28,
  });

  const trainGlassMaterial = new THREE.MeshStandardMaterial({
    color: 0x0b1324,
    metalness: 0.92,
    roughness: 0.08,
  });

  const headlightMaterial = new THREE.MeshStandardMaterial({
    color: 0xfef9c3,
    emissive: 0xfef08a,
    emissiveIntensity: 2.2,
    roughness: 0.2,
  });

  const taillightMaterial = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xdc2626,
    emissiveIntensity: 1.5,
    roughness: 0.25,
  });

  const tunnelConcreteMaterial = new THREE.MeshStandardMaterial({
    color: 0x1e2638,
    roughness: 0.88,
    metalness: 0.08,
  });

  const tunnelLightCyan = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0ea5e9,
    emissiveIntensity: 1.8,
    roughness: 0.2,
  });

  const tunnelLightAmber = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    emissive: 0xf59e0b,
    emissiveIntensity: 1.6,
    roughness: 0.25,
  });

  const buildingMaterial = new THREE.MeshStandardMaterial({
    map: textures.buildingWindows,
    color: 0x94a3b8,
    roughness: 0.72,
    metalness: 0.25,
    emissive: 0x0f172a,
    emissiveIntensity: 0.35,
  });

  const powerUpMaterials: Record<PowerUpType, THREE.MeshStandardMaterial> = {
    magnet: new THREE.MeshStandardMaterial({
      color: POWERUP_META.magnet.hex,
      emissive: 0x9f1239,
      emissiveIntensity: 0.8,
      metalness: 0.65,
      roughness: 0.22,
    }),
    boost: new THREE.MeshStandardMaterial({
      color: POWERUP_META.boost.hex,
      emissive: 0x0e7490,
      emissiveIntensity: 0.85,
      metalness: 0.72,
      roughness: 0.2,
    }),
    shield: new THREE.MeshStandardMaterial({
      color: POWERUP_META.shield.hex,
      emissive: 0x065f46,
      emissiveIntensity: 0.8,
      metalness: 0.55,
      roughness: 0.24,
    }),
    multiplier: new THREE.MeshStandardMaterial({
      color: POWERUP_META.multiplier.hex,
      emissive: 0x92400e,
      emissiveIntensity: 0.85,
      metalness: 0.8,
      roughness: 0.18,
    }),
  };

  const powerUpGeometries: THREE.BufferGeometry[] = [];
  const obstacleGeometries: THREE.BufferGeometry[] = [];

  return {
    crystalGeometry,
    crystalInnerGeometry,
    crystalMaterial,
    crystalInnerMaterial,
    greenBeltTurfMaterial,
    treeTrunkMaterial,
    treeFoliageMaterial,
    railMaterial,
    sleeperMaterial,
    ballastMaterial,
    platformMaterial,
    steelMaterial,
    darkSteelMaterial,
    hazardMaterial,
    trainLiveries,
    trainRoofMaterial,
    trainDoorMaterial,
    trainGlassMaterial,
    headlightMaterial,
    taillightMaterial,
    tunnelConcreteMaterial,
    tunnelLightCyan,
    tunnelLightAmber,
    buildingMaterial,
    powerUpMaterials,
    powerUpGeometries,
    obstacleGeometries,
    dispose: () => {
      crystalGeometry.dispose();
      crystalInnerGeometry.dispose();
      crystalMaterial.dispose();
      crystalInnerMaterial.dispose();
      greenBeltTurfMaterial.dispose();
      treeTrunkMaterial.dispose();
      treeFoliageMaterial.dispose();
      railMaterial.dispose();
      sleeperMaterial.dispose();
      ballastMaterial.dispose();
      platformMaterial.dispose();
      steelMaterial.dispose();
      darkSteelMaterial.dispose();
      hazardMaterial.dispose();
      trainLiveries.forEach((l) => {
        l.body.dispose();
        l.stripe.dispose();
      });
      trainRoofMaterial.dispose();
      trainDoorMaterial.dispose();
      trainGlassMaterial.dispose();
      headlightMaterial.dispose();
      taillightMaterial.dispose();
      tunnelConcreteMaterial.dispose();
      tunnelLightCyan.dispose();
      tunnelLightAmber.dispose();
      buildingMaterial.dispose();
      Object.values(powerUpMaterials).forEach((m) => m.dispose());
      powerUpGeometries.forEach((g) => g.dispose());
      obstacleGeometries.forEach((g) => g.dispose());
    },
  };
}


/**
 * Detailed Passenger Metro / Express Train Coach (length = 11.6m, width = 2.24m, height = 3.26m).
 * Features curved arched roof, side passenger doors & windows, steel wheel bogies,
 * LED destination board, twin cab windshields, and colorful metallic liveries.
 * Grounded at y = 0.
 */
export function createTrainCar(
  assets: SharedAssets,
  isMoving: boolean,
  variantIndex = 0,
): THREE.Group {
  const group = new THREE.Group();
  const length = 11.2;
  const livery = isMoving
    ? assets.trainLiveries[3]
    : assets.trainLiveries[Math.abs(variantIndex) % 3];

  // 1. Main painted coach body shell (clean solid metallic color — no vertical stripe artifacts)
  const hullGeo = new THREE.BoxGeometry(2.18, 2.22, length);
  assets.obstacleGeometries.push(hullGeo);
  const hull = new THREE.Mesh(hullGeo, livery.body);
  hull.position.set(0, 1.66, 0);
  hull.castShadow = true;
  hull.receiveShadow = true;
  group.add(hull);

  // Lower dark steel skirt apron
  const skirtGeo = new THREE.BoxGeometry(2.22, 0.28, length + 0.12);
  assets.obstacleGeometries.push(skirtGeo);
  const skirt = new THREE.Mesh(skirtGeo, assets.darkSteelMaterial);
  skirt.position.set(0, 0.56, 0.04);
  group.add(skirt);

  // Horizontal livery waist stripe wrapping sides & nose
  const stripeGeo = new THREE.BoxGeometry(2.21, 0.2, length + 0.68);
  assets.obstacleGeometries.push(stripeGeo);
  const stripe = new THREE.Mesh(stripeGeo, livery.stripe);
  stripe.position.set(0, 1.24, 0.34);
  group.add(stripe);

  // Crisp silver belt molding below windows
  const trimGeo = new THREE.BoxGeometry(2.21, 0.07, length + 0.04);
  assets.obstacleGeometries.push(trimGeo);
  const trim = new THREE.Mesh(trimGeo, assets.trainRoofMaterial);
  trim.position.set(0, 1.5, 0);
  group.add(trim);

  // 2. Curved barrel passenger coach roof (eliminates flat shipping-container silhouette)
  const roofArchGeo = new THREE.CylinderGeometry(1.09, 1.09, length, 16, 1, false, -Math.PI / 2, Math.PI);
  roofArchGeo.rotateX(-Math.PI / 2);
  roofArchGeo.scale(1, 0.38, 1);
  assets.obstacleGeometries.push(roofArchGeo);
  const roofArch = new THREE.Mesh(roofArchGeo, assets.trainRoofMaterial);
  roofArch.position.set(0, 2.75, 0);
  roofArch.castShadow = true;
  group.add(roofArch);

  // 3. Aerodynamic sloped front cab (+Z faces player)
  const noseShape = new THREE.Shape();
  noseShape.moveTo(0, 0);
  noseShape.lineTo(0.74, 0);
  noseShape.lineTo(0.46, 2.08);
  noseShape.lineTo(0, 2.28);
  noseShape.closePath();

  const noseGeo = new THREE.ExtrudeGeometry(noseShape, {
    depth: 2.12,
    bevelEnabled: true,
    bevelThickness: 0.05,
    bevelSize: 0.05,
    bevelSegments: 2,
  });
  noseGeo.rotateY(-Math.PI / 2);
  noseGeo.translate(1.06, 0.56, length / 2);
  assets.obstacleGeometries.push(noseGeo);

  const nose = new THREE.Mesh(noseGeo, livery.body);
  nose.castShadow = true;
  group.add(nose);

  // Sloped silver front roof brow
  const browGeo = new THREE.BoxGeometry(1.98, 0.22, 0.56);
  assets.obstacleGeometries.push(browGeo);
  const brow = new THREE.Mesh(browGeo, assets.trainRoofMaterial);
  brow.position.set(0, 2.8, length / 2 + 0.16);
  brow.rotation.x = 0.26;
  group.add(brow);

  // 4. Front cab black window mask + twin panoramic windshields cleanly proud of nose face
  const cabMaskGeo = new THREE.BoxGeometry(1.86, 0.92, 0.16);
  assets.obstacleGeometries.push(cabMaskGeo);
  const cabMask = new THREE.Mesh(cabMaskGeo, assets.darkSteelMaterial);
  cabMask.position.set(0, 2.06, length / 2 + 0.52);
  cabMask.rotation.x = -0.14;
  group.add(cabMask);

  const frontPaneGeo = new THREE.BoxGeometry(0.76, 0.68, 0.06);
  assets.obstacleGeometries.push(frontPaneGeo);
  for (const wx of [-0.46, 0.46]) {
    const pane = new THREE.Mesh(frontPaneGeo, assets.trainGlassMaterial);
    pane.position.set(wx, 2.03, length / 2 + 0.59);
    pane.rotation.x = -0.14;
    group.add(pane);
  }

  // Glowing LED route / destination headsign above cab windshield
  const ledGeo = new THREE.BoxGeometry(0.96, 0.14, 0.08);
  assets.obstacleGeometries.push(ledGeo);
  const ledBoard = new THREE.Mesh(
    ledGeo,
    isMoving ? assets.tunnelLightCyan : assets.tunnelLightAmber,
  );
  ledBoard.position.set(0, 2.58, length / 2 + 0.44);
  ledBoard.rotation.x = -0.14;
  group.add(ledBoard);

  // 5. Recessed passenger side window bands + stainless-steel double sliding doors
  const sideWinGeo = new THREE.BoxGeometry(2.22, 0.66, length * 0.88);
  assets.obstacleGeometries.push(sideWinGeo);
  const sideWin = new THREE.Mesh(sideWinGeo, assets.trainGlassMaterial);
  sideWin.position.set(0, 2.02, -0.1);
  group.add(sideWin);

  const doorGeo = new THREE.BoxGeometry(2.24, 1.72, 1.12);
  const doorGlassGeo = new THREE.BoxGeometry(2.26, 0.72, 0.4);
  assets.obstacleGeometries.push(doorGeo, doorGlassGeo);
  for (const dz of [-3.3, 0, 3.3]) {
    const door = new THREE.Mesh(doorGeo, assets.trainDoorMaterial);
    door.position.set(0, 1.56, dz);
    group.add(door);

    for (const gx of [-0.26, 0.26]) {
      const dGlass = new THREE.Mesh(doorGlassGeo, assets.trainGlassMaterial);
      dGlass.position.set(0, 1.94, dz + gx);
      group.add(dGlass);
    }
  }

  // 6. Roof HVAC pods
  const hvacGeo = new THREE.BoxGeometry(1.26, 0.2, 2.0);
  assets.obstacleGeometries.push(hvacGeo);
  for (const zOff of [-3.2, 0, 3.2]) {
    const hvac = new THREE.Mesh(hvacGeo, assets.steelMaterial);
    hvac.position.set(0, 3.16, zOff);
    group.add(hvac);
  }

  // 7. Underbody bogie frames + circular steel railway wheels
  const bogieGeo = new THREE.BoxGeometry(1.78, 0.28, length * 0.9);
  assets.obstacleGeometries.push(bogieGeo);
  const bogie = new THREE.Mesh(bogieGeo, assets.darkSteelMaterial);
  bogie.position.set(0, 0.3, 0);
  group.add(bogie);

  const wheelGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.1, 14);
  wheelGeo.rotateZ(Math.PI / 2);
  assets.obstacleGeometries.push(wheelGeo);
  for (const wz of [-4.0, -2.9, 2.9, 4.0]) {
    for (const wx of [-0.66, 0.66]) {
      const wheel = new THREE.Mesh(wheelGeo, assets.railMaterial);
      wheel.position.set(wx, 0.24, wz);
      group.add(wheel);
    }
  }

  // 8. Dual glowing headlights / marker lights + bezel rings on +Z nose
  const bezelGeo = new THREE.CylinderGeometry(0.19, 0.19, 0.1, 12);
  bezelGeo.rotateX(Math.PI / 2);
  const lampGeo = new THREE.CylinderGeometry(0.14, 0.14, 0.13, 12);
  lampGeo.rotateX(Math.PI / 2);
  assets.obstacleGeometries.push(bezelGeo, lampGeo);

  for (const lx of [-0.68, 0.68]) {
    const bezel = new THREE.Mesh(bezelGeo, assets.darkSteelMaterial);
    bezel.position.set(lx, 0.94, length / 2 + 0.66);
    group.add(bezel);

    const lamp = new THREE.Mesh(
      lampGeo,
      isMoving ? assets.headlightMaterial : assets.taillightMaterial,
    );
    lamp.position.set(lx, 0.94, length / 2 + 0.68);
    group.add(lamp);
  }

  // Front safety bumper + center coupler
  const bumperGeo = new THREE.BoxGeometry(2.14, 0.18, 0.26);
  const couplerGeo = new THREE.BoxGeometry(0.32, 0.18, 0.34);
  assets.obstacleGeometries.push(bumperGeo, couplerGeo);

  const bumper = new THREE.Mesh(bumperGeo, assets.hazardMaterial);
  bumper.position.set(0, 0.44, length / 2 + 0.66);
  group.add(bumper);

  const coupler = new THREE.Mesh(couplerGeo, assets.darkSteelMaterial);
  coupler.position.set(0, 0.44, length / 2 + 0.8);
  group.add(coupler);

  return group;
}

/**
 * Jumpable low hazard barricade (height = 1.05m). Grounded at y = 0.
 */
export function createLowBarrier(assets: SharedAssets): THREE.Group {
  const group = new THREE.Group();

  const legGeo = new THREE.BoxGeometry(0.14, 1.0, 0.22);
  assets.obstacleGeometries.push(legGeo);
  for (const x of [-0.95, 0.95]) {
    const leg = new THREE.Mesh(legGeo, assets.darkSteelMaterial);
    leg.position.set(x, 0.5, 0);
    leg.castShadow = true;
    group.add(leg);
  }

  const beamGeo = new THREE.BoxGeometry(2.26, 0.42, 0.22);
  assets.obstacleGeometries.push(beamGeo);
  const beam = new THREE.Mesh(beamGeo, assets.hazardMaterial);
  beam.position.set(0, 0.78, 0);
  beam.castShadow = true;
  group.add(beam);

  const capGeo = new THREE.CylinderGeometry(0.09, 0.11, 0.14, 10);
  assets.obstacleGeometries.push(capGeo);
  for (const x of [-0.95, 0.95]) {
    const beacon = new THREE.Mesh(capGeo, assets.tunnelLightAmber);
    beacon.position.set(x, 1.06, 0);
    group.add(beacon);
  }

  return group;
}

/**
 * Slideable overhead signal gantry (clearance under beam = 1.18m, top = 2.65m).
 */
export function createOverheadGantry(assets: SharedAssets): THREE.Group {
  const group = new THREE.Group();

  const postGeo = new THREE.BoxGeometry(0.18, 2.75, 0.22);
  assets.obstacleGeometries.push(postGeo);
  for (const x of [-1.15, 1.15]) {
    const post = new THREE.Mesh(postGeo, assets.steelMaterial);
    post.position.set(x, 1.375, 0);
    post.castShadow = true;
    group.add(post);
  }

  // High warning crossbeam (bottom edge at y = 1.22m so sliding player at 0.82m clears easily)
  const boardGeo = new THREE.BoxGeometry(2.44, 0.92, 0.26);
  assets.obstacleGeometries.push(boardGeo);
  const board = new THREE.Mesh(boardGeo, assets.hazardMaterial);
  board.position.set(0, 1.68, 0);
  board.castShadow = true;
  group.add(board);

  const topFrameGeo = new THREE.BoxGeometry(2.54, 0.24, 0.34);
  assets.obstacleGeometries.push(topFrameGeo);
  const topFrame = new THREE.Mesh(topFrameGeo, assets.darkSteelMaterial);
  topFrame.position.set(0, 2.62, 0);
  group.add(topFrame);

  const lightGeo = new THREE.BoxGeometry(0.24, 0.16, 0.36);
  assets.obstacleGeometries.push(lightGeo);
  for (const x of [-0.7, 0.7]) {
    const sig = new THREE.Mesh(lightGeo, assets.taillightMaterial);
    sig.position.set(x, 2.3, 0);
    group.add(sig);
  }

  return group;
}

export function createCrystalMesh(assets: SharedAssets): THREE.Group {
  const group = new THREE.Group();
  const outer = new THREE.Mesh(assets.crystalGeometry, assets.crystalMaterial);
  const inner = new THREE.Mesh(assets.crystalInnerGeometry, assets.crystalInnerMaterial);
  outer.castShadow = true;
  group.add(outer);
  group.add(inner);
  return group;
}
export const createCoinMesh = createCrystalMesh;

export function createPowerUpMesh(type: PowerUpType, assets: SharedAssets): THREE.Group {
  const group = new THREE.Group();
  const mat = assets.powerUpMaterials[type];

  const ringGeo = new THREE.TorusGeometry(0.55, 0.045, 8, 24);
  assets.powerUpGeometries.push(ringGeo);
  const auraRing = new THREE.Mesh(ringGeo, mat);
  auraRing.rotation.x = Math.PI / 2;
  auraRing.position.y = -0.35;
  group.add(auraRing);

  if (type === 'magnet') {
    const uGeo = new THREE.TorusGeometry(0.32, 0.11, 10, 18, Math.PI);
    assets.powerUpGeometries.push(uGeo);
    const uMesh = new THREE.Mesh(uGeo, mat);
    uMesh.rotation.z = Math.PI;
    uMesh.position.y = 0.18;
    group.add(uMesh);

    const tipGeo = new THREE.BoxGeometry(0.22, 0.22, 0.22);
    assets.powerUpGeometries.push(tipGeo);
    const tipL = new THREE.Mesh(tipGeo, assets.crystalInnerMaterial);
    tipL.position.set(-0.32, 0.29, 0);
    group.add(tipL);
    const tipR = new THREE.Mesh(tipGeo, assets.crystalInnerMaterial);
    tipR.position.set(0.32, 0.29, 0);
    group.add(tipR);
  } else if (type === 'boost') {
    const bodyGeo = new THREE.ConeGeometry(0.24, 0.72, 10);
    assets.powerUpGeometries.push(bodyGeo);
    const body = new THREE.Mesh(bodyGeo, mat);
    body.rotation.z = -Math.PI / 6;
    group.add(body);

    const finGeo = new THREE.BoxGeometry(0.46, 0.16, 0.08);
    assets.powerUpGeometries.push(finGeo);
    const fin = new THREE.Mesh(finGeo, assets.crystalInnerMaterial);
    fin.position.set(-0.08, -0.18, 0);
    fin.rotation.z = -Math.PI / 6;
    group.add(fin);
  } else if (type === 'shield') {
    const coreGeo = new THREE.OctahedronGeometry(0.34, 0);
    assets.powerUpGeometries.push(coreGeo);
    const core = new THREE.Mesh(coreGeo, mat);
    group.add(core);

    const haloGeo = new THREE.TorusGeometry(0.48, 0.055, 8, 6);
    assets.powerUpGeometries.push(haloGeo);
    const halo = new THREE.Mesh(haloGeo, assets.crystalInnerMaterial);
    group.add(halo);
  } else {
    // multiplier
    const starGeo = new THREE.OctahedronGeometry(0.38, 0);
    assets.powerUpGeometries.push(starGeo);
    const starA = new THREE.Mesh(starGeo, mat);
    const starB = new THREE.Mesh(starGeo, assets.crystalInnerMaterial);
    starB.rotation.y = Math.PI / 4;
    starB.scale.setScalar(0.84);
    group.add(starA);
    group.add(starB);
  }

  return group;
}

/**
 * Builds the static track geometry for one CHUNK_LENGTH segment (rails, sleepers, track bed, curbs).
 * Obstacles, coins, and environment theme props (station vs tunnel) are attached separately.
 */
export function createStaticTrackChunkBase(assets: SharedAssets): THREE.Group {
  const base = new THREE.Group();

  // Main track bed
  const bedGeo = new THREE.PlaneGeometry(LANE_WIDTH * 3 + 2.2, CHUNK_LENGTH);
  bedGeo.rotateX(-Math.PI / 2);
  assets.obstacleGeometries.push(bedGeo);
  const bed = new THREE.Mesh(bedGeo, assets.ballastMaterial);
  bed.receiveShadow = true;
  base.add(bed);

  // Side curbs
  const curbGeo = new THREE.BoxGeometry(0.55, 0.32, CHUNK_LENGTH);
  assets.obstacleGeometries.push(curbGeo);
  for (const side of [-1, 1]) {
    const curb = new THREE.Mesh(curbGeo, assets.darkSteelMaterial);
    curb.position.set(side * (LANE_WIDTH * 1.5 + 1.05), 0.16, 0);
    curb.receiveShadow = true;
    base.add(curb);
  }

  // Rails (2 per lane)
  const railGeo = new THREE.BoxGeometry(0.11, 0.1, CHUNK_LENGTH);
  assets.obstacleGeometries.push(railGeo);
  for (const lx of LANE_X) {
    for (const rOff of [-0.62, 0.62]) {
      const rail = new THREE.Mesh(railGeo, assets.railMaterial);
      rail.position.set(lx + rOff, 0.05, 0);
      base.add(rail);
    }
  }

  // Instanced railway sleepers across the 3 lanes (16 sleepers * 3 lanes = 48 instances)
  const sleeperGeo = new THREE.BoxGeometry(1.75, 0.06, 0.34);
  assets.obstacleGeometries.push(sleeperGeo);
  const rows = 13;
  const sleepers = new THREE.InstancedMesh(sleeperGeo, assets.sleeperMaterial, rows * 3);
  const dummy = new THREE.Object3D();
  let idx = 0;
  for (let r = 0; r < rows; r++) {
    const z = -CHUNK_LENGTH / 2 + (r + 0.5) * (CHUNK_LENGTH / rows);
    for (let l = 0; l < 3; l++) {
      dummy.position.set(LANE_X[l], 0.03, z);
      dummy.updateMatrix();
      sleepers.setMatrixAt(idx++, dummy.matrix);
    }
  }
  sleepers.instanceMatrix.needsUpdate = true;
  sleepers.computeBoundingSphere();
  base.add(sleepers);

  return base;
}

/**
 * Open elevated city/station backdrop scenery for a chunk.
 */
export function createGreenBeltSceneryGroup(assets: SharedAssets): THREE.Group {
  const group = new THREE.Group();

  // Lush Green Turf Berms (sloping grassy banks on left & right)
  const bermGeo = new THREE.BoxGeometry(5.2, 0.9, CHUNK_LENGTH);
  assets.obstacleGeometries.push(bermGeo);
  for (const side of [-1, 1]) {
    const berm = new THREE.Mesh(bermGeo, assets.greenBeltTurfMaterial);
    berm.position.set(side * (LANE_WIDTH * 1.5 + 3.2), 0.45, 0);
    berm.receiveShadow = true;
    group.add(berm);
  }

  // Rows of lush park trees along both sides
  for (const zOff of [-CHUNK_LENGTH * 0.3, 0, CHUNK_LENGTH * 0.3]) {
    for (const side of [-1, 1]) {
      const tree = new THREE.Group();
      const trunk = new THREE.Mesh(
        new THREE.CylinderGeometry(0.2, 0.28, 2.2, 8),
        assets.treeTrunkMaterial
      );
      trunk.position.y = 1.1;
      trunk.castShadow = true;
      tree.add(trunk);

      const foliage = new THREE.Mesh(
        new THREE.ConeGeometry(1.3, 3.0, 8),
        assets.treeFoliageMaterial
      );
      foliage.position.y = 3.0;
      foliage.castShadow = true;
      tree.add(foliage);

      tree.position.set(side * (LANE_WIDTH * 1.5 + 4.6), 0, zOff);
      group.add(tree);
    }
  }

  // Modern Park Light Posts
  const postGeo = new THREE.BoxGeometry(0.16, 4.2, 0.16);
  assets.obstacleGeometries.push(postGeo);
  for (const zPos of [-CHUNK_LENGTH * 0.25, CHUNK_LENGTH * 0.25]) {
    for (const side of [-1, 1]) {
      const pole = new THREE.Mesh(postGeo, assets.steelMaterial);
      pole.position.set(side * (LANE_WIDTH * 1.5 + 2.1), 2.1, zPos);
      pole.castShadow = true;
      group.add(pole);

      const lamp = new THREE.Mesh(
        new THREE.SphereGeometry(0.22, 10, 10),
        assets.tunnelLightAmber
      );
      lamp.position.set(side * (LANE_WIDTH * 1.5 + 2.1), 4.2, zPos);
      group.add(lamp);
    }
  }

  return group;
}
export const createOpenSceneryGroup = createGreenBeltSceneryGroup;

/**
 * Underground tunnel scenery for a chunk (ribbed arches + cyan/amber wall strips).
 */
export function createTunnelSceneryGroup(assets: SharedAssets): THREE.Group {
  const group = new THREE.Group();

  const wallGeo = new THREE.BoxGeometry(1.2, 6.4, CHUNK_LENGTH);
  assets.obstacleGeometries.push(wallGeo);
  for (const side of [-1, 1]) {
    const wall = new THREE.Mesh(wallGeo, assets.tunnelConcreteMaterial);
    wall.position.set(side * (LANE_WIDTH * 1.5 + 2.0), 3.2, 0);
    wall.receiveShadow = true;
    group.add(wall);
  }

  // Tunnel roof deck
  const roofGeo = new THREE.BoxGeometry(LANE_WIDTH * 3 + 4.8, 0.8, CHUNK_LENGTH);
  assets.obstacleGeometries.push(roofGeo);
  const roof = new THREE.Mesh(roofGeo, assets.tunnelConcreteMaterial);
  roof.position.set(0, 6.6, 0);
  group.add(roof);

  // Ribbed arches + LED strip lights
  const ribGeo = new THREE.BoxGeometry(LANE_WIDTH * 3 + 3.4, 0.45, 0.55);
  const stripGeo = new THREE.BoxGeometry(0.14, 0.18, 4.4);
  assets.obstacleGeometries.push(ribGeo, stripGeo);

  for (const zOff of [-8.5, 0, 8.5]) {
    const rib = new THREE.Mesh(ribGeo, assets.darkSteelMaterial);
    rib.position.set(0, 6.0, zOff);
    group.add(rib);

    const lightL = new THREE.Mesh(stripGeo, assets.tunnelLightCyan);
    lightL.position.set(-(LANE_WIDTH * 1.5 + 1.35), 3.8, zOff);
    group.add(lightL);

    const lightR = new THREE.Mesh(stripGeo, assets.tunnelLightAmber);
    lightR.position.set(LANE_WIDTH * 1.5 + 1.35, 3.8, zOff);
    group.add(lightR);
  }

  return group;
}
