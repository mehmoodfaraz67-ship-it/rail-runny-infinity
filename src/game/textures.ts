import * as THREE from 'three';

export interface ProceduralTextures {
  trackBed: THREE.CanvasTexture;
  hazardStripe: THREE.CanvasTexture;
  platformDeck: THREE.CanvasTexture;
  trainLivery: THREE.CanvasTexture;
  buildingWindows: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextures {
  const configureColorTex = (tex: THREE.CanvasTexture, repeatX = 1, repeatY = 1) => {
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    tex.anisotropy = maxAnisotropy;
    tex.needsUpdate = true;
    return tex;
  };

  // 1. Track Ballast & Concrete Bed
  const [trackCanvas, tCtx] = makeCanvas(512, 512);
  tCtx.fillStyle = '#1b2232';
  tCtx.fillRect(0, 0, 512, 512);
  // Subtle gravel speckles
  for (let i = 0; i < 3600; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const shade = 22 + Math.floor(Math.random() * 28);
    tCtx.fillStyle = `rgb(${shade}, ${shade + 6}, ${shade + 16})`;
    tCtx.fillRect(x, y, 3, 3);
  }
  // Lane divider concrete strips
  tCtx.fillStyle = '#2b354b';
  tCtx.fillRect(164, 0, 12, 512);
  tCtx.fillRect(336, 0, 12, 512);
  const trackBed = configureColorTex(new THREE.CanvasTexture(trackCanvas), 1, 2);

  // 2. Hazard Warning Stripes (amber / charcoal)
  const [hazCanvas, hCtx] = makeCanvas(256, 256);
  hCtx.fillStyle = '#f59e0b';
  hCtx.fillRect(0, 0, 256, 256);
  hCtx.fillStyle = '#111827';
  for (let i = -256; i < 512; i += 48) {
    hCtx.beginPath();
    hCtx.moveTo(i, 0);
    hCtx.lineTo(i + 24, 0);
    hCtx.lineTo(i - 104, 256);
    hCtx.lineTo(i - 128, 256);
    hCtx.closePath();
    hCtx.fill();
  }
  const hazardStripe = configureColorTex(new THREE.CanvasTexture(hazCanvas), 2, 1);

  // 3. Platform Decking (tactile edge + tiled concrete)
  const [platCanvas, pCtx] = makeCanvas(256, 512);
  pCtx.fillStyle = '#2d3748';
  pCtx.fillRect(0, 0, 256, 512);
  pCtx.strokeStyle = '#1f2937';
  pCtx.lineWidth = 3;
  for (let y = 0; y < 512; y += 64) {
    pCtx.beginPath();
    pCtx.moveTo(0, y);
    pCtx.lineTo(256, y);
    pCtx.stroke();
  }
  // Yellow safety tactile edge strip
  pCtx.fillStyle = '#eab308';
  pCtx.fillRect(0, 0, 22, 512);
  pCtx.fillRect(234, 0, 22, 512);
  const platformDeck = configureColorTex(new THREE.CanvasTexture(platCanvas), 1, 2);

  // 4. Train Livery (clean brushed metal with accent racing band)
  const [trainCanvas, trCtx] = makeCanvas(512, 256);
  const grad = trCtx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#e2e8f0');
  grad.addColorStop(0.55, '#cbd5e1');
  grad.addColorStop(1, '#64748b');
  trCtx.fillStyle = grad;
  trCtx.fillRect(0, 0, 512, 256);
  trCtx.fillStyle = '#0f172a';
  trCtx.fillRect(0, 58, 512, 62);
  trCtx.fillStyle = '#f97316';
  trCtx.fillRect(0, 128, 512, 14);
  const trainLivery = configureColorTex(new THREE.CanvasTexture(trainCanvas), 1, 1);

  // 5. Building Windows Texture (city skyline)
  const [bldCanvas, bCtx] = makeCanvas(256, 512);
  bCtx.fillStyle = '#131b2e';
  bCtx.fillRect(0, 0, 256, 512);
  for (let row = 16; row < 496; row += 28) {
    for (let col = 16; col < 240; col += 32) {
      const lit = Math.random() > 0.42;
      if (lit) {
        bCtx.fillStyle = Math.random() > 0.3 ? '#38bdf8' : '#fbbf24';
        bCtx.globalAlpha = 0.28 + Math.random() * 0.45;
      } else {
        bCtx.fillStyle = '#1e293b';
        bCtx.globalAlpha = 0.9;
      }
      bCtx.fillRect(col, row, 18, 14);
    }
  }
  bCtx.globalAlpha = 1;
  const buildingWindows = configureColorTex(new THREE.CanvasTexture(bldCanvas), 1, 1);

  // 6. Soft Radial Contact Shadow
  const [shCanvas, sCtx] = makeCanvas(128, 128);
  const sGrad = sCtx.createRadialGradient(64, 64, 8, 64, 64, 62);
  sGrad.addColorStop(0, 'rgba(3, 6, 14, 0.72)');
  sGrad.addColorStop(0.55, 'rgba(3, 6, 14, 0.34)');
  sGrad.addColorStop(1, 'rgba(3, 6, 14, 0)');
  sCtx.fillStyle = sGrad;
  sCtx.fillRect(0, 0, 128, 128);
  const contactShadow = new THREE.CanvasTexture(shCanvas);
  contactShadow.colorSpace = THREE.SRGBColorSpace;
  contactShadow.needsUpdate = true;

  return {
    trackBed,
    hazardStripe,
    platformDeck,
    trainLivery,
    buildingWindows,
    contactShadow,
    dispose: () => {
      trackBed.dispose();
      hazardStripe.dispose();
      platformDeck.dispose();
      trainLivery.dispose();
      buildingWindows.dispose();
      contactShadow.dispose();
    },
  };
}
