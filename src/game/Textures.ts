import * as THREE from 'three';

export interface SurfaceTextureSet {
  color: THREE.CanvasTexture;
  normal: THREE.CanvasTexture;
  roughness: THREE.CanvasTexture;
}

export function createSnowSurfaceTexture(maxAnisotropy: number): SurfaceTextureSet {
  const size = 256;
  const color = makeCanvas(size, '#d4e0e5');
  const height = makeCanvas(size, '#808080');
  const roughness = makeCanvas(size, '#dedede');
  let seed = 0x5eeda11;
  const random = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 0x100000000;
  };

  for (let i = 0; i < 1600; i++) {
    const x = random() * size;
    const y = random() * size;
    const radius = 0.35 + random() * 1.8;
    const shade = Math.floor(115 + random() * 90);
    color.context.fillStyle = `rgba(${shade}, ${shade + 8}, ${shade + 12}, ${0.08 + random() * 0.2})`;
    color.context.beginPath();
    color.context.arc(x, y, radius, 0, Math.PI * 2);
    color.context.fill();
    const heightValue = Math.floor(105 + random() * 55);
    height.context.fillStyle = `rgba(${heightValue}, ${heightValue}, ${heightValue}, 0.35)`;
    height.context.beginPath();
    height.context.arc(x, y, radius * 1.4, 0, Math.PI * 2);
    height.context.fill();
  }

  for (let i = 0; i < 36; i++) {
    const y = random() * size;
    const bend = (random() - 0.5) * 28;
    const alpha = 0.025 + random() * 0.07;
    color.context.strokeStyle = `rgba(93, 111, 121, ${alpha})`;
    color.context.lineWidth = 1 + random() * 3;
    color.context.beginPath();
    color.context.moveTo(0, y);
    color.context.bezierCurveTo(size * 0.3, y + bend, size * 0.7, y - bend, size, y + bend * 0.4);
    color.context.stroke();
    height.context.strokeStyle = `rgba(65, 65, 65, ${alpha * 2})`;
    height.context.lineWidth = color.context.lineWidth;
    height.context.beginPath();
    height.context.moveTo(0, y);
    height.context.bezierCurveTo(size * 0.3, y + bend, size * 0.7, y - bend, size, y + bend * 0.4);
    height.context.stroke();
    roughness.context.strokeStyle = `rgba(255, 255, 255, ${alpha * 1.5})`;
    roughness.context.lineWidth = 1;
    roughness.context.beginPath();
    roughness.context.moveTo(0, y + 2);
    roughness.context.bezierCurveTo(size * 0.3, y + bend + 2, size * 0.7, y - bend + 2, size, y + bend * 0.4 + 2);
    roughness.context.stroke();
  }

  return makeSurfaceSet(
    color.canvas,
    height.canvas,
    roughness.canvas,
    18,
    18,
    Math.min(8, Math.max(1, maxAnisotropy))
  );
}

export interface ProceduralTextureSet {
  floor: THREE.CanvasTexture;
  floorNormal: THREE.CanvasTexture;
  floorRoughness: THREE.CanvasTexture;
  wall: THREE.CanvasTexture;
  wallNormal: THREE.CanvasTexture;
  wallRoughness: THREE.CanvasTexture;
  containerRed: THREE.CanvasTexture;
  containerRedNormal: THREE.CanvasTexture;
  containerRedRoughness: THREE.CanvasTexture;
  containerOlive: THREE.CanvasTexture;
  containerOliveNormal: THREE.CanvasTexture;
  containerOliveRoughness: THREE.CanvasTexture;
  crate: THREE.CanvasTexture;
  hazard: THREE.CanvasTexture;
  dispose: () => void;
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextureSet {
  const anisotropy = Math.min(8, Math.max(1, maxAnisotropy));
  const floor = makeConcreteFloorTexture(anisotropy);
  const wall = makeIndustrialWallTexture(anisotropy);
  const containerRed = makeCorrugatedContainerTexture('#6b2420', '#471512', anisotropy);
  const containerOlive = makeCorrugatedContainerTexture('#394533', '#242d20', anisotropy);
  const crate = makeMilitaryCrateTexture(anisotropy);
  const hazard = makeHazardStripeTexture(anisotropy);
  const surfaceSets = [floor, wall, containerRed, containerOlive];

  return {
    floor: floor.color,
    floorNormal: floor.normal,
    floorRoughness: floor.roughness,
    wall: wall.color,
    wallNormal: wall.normal,
    wallRoughness: wall.roughness,
    containerRed: containerRed.color,
    containerRedNormal: containerRed.normal,
    containerRedRoughness: containerRed.roughness,
    containerOlive: containerOlive.color,
    containerOliveNormal: containerOlive.normal,
    containerOliveRoughness: containerOlive.roughness,
    crate,
    hazard,
    dispose: () => {
      for (const set of surfaceSets) {
        set.color.dispose();
        set.normal.dispose();
        set.roughness.dispose();
      }
      crate.dispose();
      hazard.dispose();
    },
  };
}

function makeCanvas(size: number, color: string): {
  canvas: HTMLCanvasElement;
  context: CanvasRenderingContext2D;
} {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) {
    throw new Error('Canvas 2D context is unavailable for procedural textures.');
  }
  context.fillStyle = color;
  context.fillRect(0, 0, size, size);
  return { canvas, context };
}

function configureTexture(
  canvas: HTMLCanvasElement,
  repeatX: number,
  repeatY: number,
  anisotropy: number,
  isColor: boolean
): THREE.CanvasTexture {
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(repeatX, repeatY);
  texture.anisotropy = anisotropy;
  texture.needsUpdate = true;
  return texture;
}

function makeSurfaceSet(
  colorCanvas: HTMLCanvasElement,
  heightCanvas: HTMLCanvasElement,
  roughnessCanvas: HTMLCanvasElement,
  repeatX: number,
  repeatY: number,
  anisotropy: number
): SurfaceTextureSet {
  for (const canvas of [colorCanvas, heightCanvas, roughnessCanvas]) {
    sealCanvasEdges(canvas);
  }
  const normalCanvas = makeNormalCanvas(heightCanvas, 2.4);
  return {
    color: configureTexture(colorCanvas, repeatX, repeatY, anisotropy, true),
    normal: configureTexture(normalCanvas, repeatX, repeatY, anisotropy, false),
    roughness: configureTexture(roughnessCanvas, repeatX, repeatY, anisotropy, false),
  };
}

function sealCanvasEdges(canvas: HTMLCanvasElement): void {
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) {
    throw new Error('Canvas 2D context is unavailable for seamless procedural textures.');
  }
  const size = canvas.width;
  const pixels = context.getImageData(0, 0, size, size);
  for (let i = 0; i < size; i++) {
    const firstColumn = i * size * 4;
    const lastColumn = firstColumn + (size - 1) * 4;
    pixels.data.copyWithin(lastColumn, firstColumn, firstColumn + 4);
    const firstRow = i * 4;
    const lastRow = ((size - 1) * size + i) * 4;
    pixels.data.copyWithin(lastRow, firstRow, firstRow + 4);
  }
  context.putImageData(pixels, 0, 0);
}

function makeNormalCanvas(heightCanvas: HTMLCanvasElement, strength: number): HTMLCanvasElement {
  const size = heightCanvas.width;
  const context = heightCanvas.getContext('2d', { willReadFrequently: true });
  if (!context) {
    throw new Error('Canvas 2D context is unavailable for procedural normal maps.');
  }

  const height = context.getImageData(0, 0, size, size);
  const normalCanvas = document.createElement('canvas');
  normalCanvas.width = size;
  normalCanvas.height = size;
  const normalContext = normalCanvas.getContext('2d', { willReadFrequently: true });
  if (!normalContext) {
    throw new Error('Canvas 2D context is unavailable for procedural normal maps.');
  }

  const normal = normalContext.createImageData(size, size);
  const sample = (x: number, y: number) => height.data[((y + size) % size) * size * 4 + ((x + size) % size) * 4];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const nx = (sample(x - 1, y) - sample(x + 1, y)) * strength / 255;
      const ny = (sample(x, y - 1) - sample(x, y + 1)) * strength / 255;
      const length = Math.sqrt(nx * nx + ny * ny + 1);
      const index = (y * size + x) * 4;
      normal.data[index] = Math.round(((nx / length) * 0.5 + 0.5) * 255);
      normal.data[index + 1] = Math.round(((ny / length) * 0.5 + 0.5) * 255);
      normal.data[index + 2] = Math.round(((1 / length) * 0.5 + 0.5) * 255);
      normal.data[index + 3] = 255;
    }
  }
  normalContext.putImageData(normal, 0, 0);
  return normalCanvas;
}

function addWrappedStain(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  radiusX: number,
  radiusY: number,
  size: number,
  color: string
): void {
  const rotation = Math.random() * Math.PI;
  for (const offsetX of [-size, 0, size]) {
    for (const offsetY of [-size, 0, size]) {
      if (x + offsetX + radiusX < 0 || x + offsetX - radiusX > size ||
          y + offsetY + radiusY < 0 || y + offsetY - radiusY > size) continue;
      context.fillStyle = color;
      context.beginPath();
      context.ellipse(x + offsetX, y + offsetY, radiusX, radiusY, rotation, 0, Math.PI * 2);
      context.fill();
    }
  }
}

function makeConcreteFloorTexture(anisotropy: number): SurfaceTextureSet {
  const size = 512;
  const color = makeCanvas(size, '#34383d');
  const height = makeCanvas(size, '#808080');
  const roughness = makeCanvas(size, '#d4d4d4');

  for (let i = 0; i < 180; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const radius = 8 + Math.random() * 32;
    addWrappedStain(color.context, x, y, radius, radius * (0.4 + Math.random()), size, `rgba(8, 11, 14, ${0.025 + Math.random() * 0.07})`);
    addWrappedStain(height.context, x, y, radius, radius * (0.4 + Math.random()), size, `rgba(0, 0, 0, ${0.08 + Math.random() * 0.14})`);
    addWrappedStain(roughness.context, x, y, radius, radius * (0.4 + Math.random()), size, `rgba(255, 255, 255, ${Math.random() * 0.22})`);
  }

  for (let i = 0; i < 2800; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const shade = Math.floor(45 + Math.random() * 45);
    color.context.fillStyle = `rgba(${shade}, ${shade + 2}, ${shade + 5}, 0.14)`;
    color.context.fillRect(x, y, 1 + Math.random() * 2, 1 + Math.random() * 2);
  }

  for (const coordinate of [0, size / 2, size - 1]) {
    color.context.fillStyle = 'rgba(9, 12, 16, 0.78)';
    color.context.fillRect(coordinate - 2, 0, 5, size);
    color.context.fillRect(0, coordinate - 2, size, 5);
    color.context.fillStyle = 'rgba(175, 181, 185, 0.12)';
    color.context.fillRect(coordinate + 3, 0, 1, size);
    color.context.fillRect(0, coordinate + 3, size, 1);
    height.context.fillStyle = '#363636';
    height.context.fillRect(coordinate - 3, 0, 7, size);
    height.context.fillRect(0, coordinate - 3, size, 7);
    height.context.fillStyle = '#a0a0a0';
    height.context.fillRect(coordinate + 4, 0, 1, size);
    height.context.fillRect(0, coordinate + 4, size, 1);
    roughness.context.fillStyle = '#f2f2f2';
    roughness.context.fillRect(coordinate - 2, 0, 5, size);
    roughness.context.fillRect(0, coordinate - 2, size, 5);
  }

  for (let i = 0; i < 10; i++) {
    const startX = 28 + Math.random() * (size - 56);
    const startY = 28 + Math.random() * (size - 56);
    const endX = startX + (Math.random() - 0.5) * 80;
    const endY = startY + 28 + Math.random() * 90;
    color.context.strokeStyle = 'rgba(10, 12, 14, 0.45)';
    color.context.lineWidth = 1 + Math.random() * 2;
    color.context.beginPath();
    color.context.moveTo(startX, startY);
    color.context.lineTo(startX + (endX - startX) * 0.55 + 7, startY + (endY - startY) * 0.55);
    color.context.lineTo(endX, endY);
    color.context.stroke();
    height.context.strokeStyle = '#414141';
    height.context.lineWidth = 2;
    height.context.beginPath();
    height.context.moveTo(startX, startY);
    height.context.lineTo(endX, endY);
    height.context.stroke();
    roughness.context.strokeStyle = '#f1f1f1';
    roughness.context.lineWidth = 1;
    roughness.context.beginPath();
    roughness.context.moveTo(startX, startY);
    roughness.context.lineTo(endX, endY);
    roughness.context.stroke();
  }

  return makeSurfaceSet(color.canvas, height.canvas, roughness.canvas, 18, 18, anisotropy);
}

function makeIndustrialWallTexture(anisotropy: number): SurfaceTextureSet {
  const size = 256;
  const color = makeCanvas(size, '#343a40');
  const height = makeCanvas(size, '#808080');
  const roughness = makeCanvas(size, '#d8d8d8');

  const seamYs = [0, Math.floor(size * 0.55), size - 1];
  for (const y of seamYs) {
    color.context.fillStyle = 'rgba(8, 11, 15, 0.72)';
    color.context.fillRect(0, y - 2, size, 5);
    color.context.fillStyle = 'rgba(180, 190, 195, 0.16)';
    color.context.fillRect(0, y + 3, size, 1);
    height.context.fillStyle = '#343434';
    height.context.fillRect(0, y - 3, size, 7);
    height.context.fillStyle = '#a0a0a0';
    height.context.fillRect(0, y + 4, size, 1);
  }
  for (let x = 0; x <= size; x += 64) {
    color.context.fillStyle = 'rgba(12, 15, 19, 0.52)';
    color.context.fillRect(x - 2, 0, 4, size);
    height.context.fillStyle = '#454545';
    height.context.fillRect(x - 2, 0, 4, size);
  }

  const grime = color.context.createLinearGradient(0, size * 0.62, 0, size);
  grime.addColorStop(0, 'rgba(12, 13, 14, 0)');
  grime.addColorStop(1, 'rgba(5, 7, 9, 0.46)');
  color.context.fillStyle = grime;
  color.context.fillRect(0, size * 0.62, size, size * 0.38);

  for (let i = 0; i < 110; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const length = 4 + Math.random() * 26;
    color.context.strokeStyle = `rgba(8, 10, 12, ${0.1 + Math.random() * 0.3})`;
    color.context.lineWidth = 1;
    color.context.beginPath();
    color.context.moveTo(x, y);
    color.context.lineTo(x + (Math.random() - 0.5) * 5, y + length);
    color.context.stroke();
    height.context.fillStyle = Math.random() > 0.5 ? '#6d6d6d' : '#909090';
    height.context.fillRect(x, y, 1, length);
    roughness.context.fillStyle = '#eeeeee';
    roughness.context.fillRect(x, y, 1, length);
  }

  return makeSurfaceSet(color.canvas, height.canvas, roughness.canvas, 6, 2, anisotropy);
}

function makeCorrugatedContainerTexture(
  baseColor: string,
  ribColor: string,
  anisotropy: number
): SurfaceTextureSet {
  const size = 256;
  const color = makeCanvas(size, baseColor);
  const height = makeCanvas(size, '#808080');
  const roughness = makeCanvas(size, '#c2c2c2');

  for (let x = 0; x < size; x += 16) {
    color.context.fillStyle = ribColor;
    color.context.fillRect(x, 0, 6, size);
    color.context.fillStyle = 'rgba(255,255,255,0.12)';
    color.context.fillRect(x + 7, 0, 2, size);
    color.context.fillStyle = 'rgba(0,0,0,0.18)';
    color.context.fillRect(x + 10, 0, 3, size);

    height.context.fillStyle = '#4b4b4b';
    height.context.fillRect(x, 0, 5, size);
    height.context.fillStyle = '#b7b7b7';
    height.context.fillRect(x + 6, 0, 5, size);
    height.context.fillStyle = '#686868';
    height.context.fillRect(x + 11, 0, 5, size);
    roughness.context.fillStyle = '#e8e8e8';
    roughness.context.fillRect(x, 0, 6, size);
    roughness.context.fillStyle = '#a6a6a6';
    roughness.context.fillRect(x + 6, 0, 5, size);
  }

  for (let i = 0; i < 18; i++) {
    const x = Math.random() * size;
    const length = 18 + Math.random() * 100;
    const width = 1 + Math.random() * 4;
    color.context.fillStyle = `rgba(110, 53, 28, ${0.14 + Math.random() * 0.3})`;
    color.context.fillRect(x, Math.random() * size, width, length);
    height.context.fillStyle = '#555555';
    height.context.fillRect(x, 0, width, length);
    roughness.context.fillStyle = '#f2f2f2';
    roughness.context.fillRect(x, 0, width, length);
  }
  for (let i = 0; i < 85; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    color.context.strokeStyle = 'rgba(190, 185, 164, 0.22)';
    color.context.beginPath();
    color.context.moveTo(x, y);
    color.context.lineTo(x + 2 + Math.random() * 11, y + (Math.random() - 0.5) * 2);
    color.context.stroke();
    roughness.context.fillStyle = '#aaaaaa';
    roughness.context.fillRect(x, y, 6 + Math.random() * 10, 1);
  }

  return makeSurfaceSet(color.canvas, height.canvas, roughness.canvas, 2, 1, anisotropy);
}

function makeMilitaryCrateTexture(anisotropy: number): THREE.CanvasTexture {
  const size = 128;
  const { canvas, context } = makeCanvas(size, '#40483a');
  context.strokeStyle = '#242921';
  context.lineWidth = 8;
  context.strokeRect(4, 4, size - 8, size - 8);
  context.strokeStyle = '#2d3328';
  context.lineWidth = 4;
  context.beginPath();
  context.moveTo(10, 10);
  context.lineTo(size - 10, size - 10);
  context.moveTo(size - 10, 10);
  context.lineTo(10, size - 10);
  context.stroke();
  context.fillStyle = '#c8a951';
  context.fillRect(42, 56, 44, 14);
  return configureTexture(canvas, 1, 1, anisotropy, true);
}

function makeHazardStripeTexture(anisotropy: number): THREE.CanvasTexture {
  const size = 128;
  const { canvas, context } = makeCanvas(size, '#b47b17');
  context.fillStyle = '#18191c';
  for (let x = -size; x < size * 2; x += 32) {
    context.beginPath();
    context.moveTo(x, 0);
    context.lineTo(x + 16, 0);
    context.lineTo(x - 16, size);
    context.lineTo(x - 32, size);
    context.closePath();
    context.fill();
  }
  return configureTexture(canvas, 4, 1, anisotropy, true);
}
