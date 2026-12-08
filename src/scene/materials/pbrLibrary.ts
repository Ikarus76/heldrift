import {
  CanvasTexture,
  Color,
  DoubleSide,
  MeshStandardMaterial,
  NoColorSpace,
  RepeatWrapping,
  SRGBColorSpace,
  type Texture,
} from 'three';

/*
 * Procedural PBR material library (stage 5 / commit A).
 *
 * Canvas-generated albedo + normal + roughness maps replace the flat-colour
 * look of the station hull with painted-metal panels: grooves, rivets, weld
 * streaks, grime, lit windows and photovoltaic cells. Everything is generated
 * lazily on first use and cached hard — R3F remounts the scene on every
 * hot reload / route transition, and regenerating canvases each time would
 * stall frames.
 *
 * SWAP SLOT — PHOTO TEXTURES: to move to scanned CC0 material sets
 * (ambientCG / PolyHaven), replace the bodies of the per-kind factories below
 * with loaders for the downloaded JPG/PNG (map/normal/roughness triplets),
 * keep the same kind names and the same options shape, and delete the canvas
 * helpers. Everything downstream (getHullMaterials callers, the cache) is
 * written against the kind names, so the public API stays identical.
 */

export type HullMaterialKind =
  | 'hull-light'
  | 'hull-dark'
  | 'accent-rust'
  | 'warm-grey'
  | 'window-band'
  | 'solar-cell'
  | 'wall-finish';

export interface HullMaterialOptions {
  /** Tiling on U/V; textures are cloned (shared GPU upload) per variant. */
  repeatU?: number;
  repeatV?: number;
  metalness?: number;
  roughness?: number;
  emissiveIntensity?: number;
  doubleSide?: boolean;
}

interface MapTriple {
  map: Texture;
  normalMap: Texture;
  roughnessMap: Texture;
}

const TILE = 256;
const GRAIN_STEP = 2; // sample grain on a coarse lattice and blur by pixel-composite

/* ------------------------------------------------------------------ utils */

/** Deterministic tiny PRNG so restarts render identical panels. */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeCanvas(width: number, height = width): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2D canvas context unavailable (headless?)');
  return { canvas, ctx };
}

function rgb(hex: string): [number, number, number] {
  const c = new Color(hex);
  return [Math.round(c.r * 255), Math.round(c.g * 255), Math.round(c.b * 255)];
}

/** Shift an rgb triplet by a multiplicative lightness factor. */
function shade(rgbv: [number, number, number], f: number): string {
  const cl = (v: number) => Math.max(0, Math.min(255, Math.round(v * f)));
  return `rgb(${cl(rgbv[0])},${cl(rgbv[1])},${cl(rgbv[2])})`;
}

function toTexture(canvas: HTMLCanvasElement, srgb: boolean): CanvasTexture {
  const tex = new CanvasTexture(canvas);
  tex.wrapS = RepeatWrapping;
  tex.wrapT = RepeatWrapping;
  tex.colorSpace = srgb ? SRGBColorSpace : NoColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/* ------------------------------------------------------- height → normal */

/** Sobel-filter a grayscale height canvas into a tangent-space normal map. */
function normalFromHeight(height: HTMLCanvasElement, strength: number): HTMLCanvasElement {
  const size = height.width;
  const src = height.getContext('2d')!.getImageData(0, 0, size, size).data;
  const { canvas, ctx } = makeCanvas(size);
  const img = ctx.createImageData(size, size);
  const at = (x: number, y: number) =>
    src[((y + size) % size) * size * 4 + ((x + size) % size) * 4] / 255;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx =
        at(x + 1, y - 1) + 2 * at(x + 1, y) + at(x + 1, y + 1) -
        (at(x - 1, y - 1) + 2 * at(x - 1, y) + at(x - 1, y + 1));
      const dy =
        at(x - 1, y + 1) + 2 * at(x, y + 1) + at(x + 1, y + 1) -
        (at(x - 1, y - 1) + 2 * at(x, y - 1) + at(x + 1, y - 1));
      const nx = -dx * strength;
      const ny = -dy * strength;
      const len = Math.sqrt(nx * nx + ny * ny + 1);
      const i = (y * size + x) * 4;
      img.data[i] = ((nx / len) * 0.5 + 0.5) * 255;
      img.data[i + 1] = ((ny / len) * 0.5 + 0.5) * 255;
      img.data[i + 2] = ((1 / len) * 0.5 + 0.5) * 255;
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

/** Fine monochrome grain composited onto any canvas. */
function addGrain(ctx: CanvasRenderingContext2D, size: number, seed: number, alpha: number): void {
  const rand = mulberry32(seed);
  ctx.save();
  ctx.globalAlpha = alpha;
  for (let y = 0; y < size; y += GRAIN_STEP) {
    for (let x = 0; x < size; x += GRAIN_STEP) {
      const v = Math.floor(rand() * 255);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(x, y, GRAIN_STEP, GRAIN_STEP);
    }
  }
  ctx.restore();
}

/* --------------------------------------------------------- metal panels */

interface PanelStyle {
  base: [number, number, number];
  /** Per-panel lightness jitter (fraction). */
  jitter: number;
  /** Probability of a recessed inset rectangle inside a panel. */
  insetProb: number;
  rivets: boolean;
  /** Vertical drips / streaks along panel joints. */
  grime: number;
  /** Probability + palette of weathering blotches (rust scorches). */
  weather?: { prob: number; colors: string[] };
  seamEveryRows?: number;
}

/**
 * Paints albedo + height + roughness in one pass so grooves/rivets line up
 * across all three maps. The canvas is a GRID of panels; the repeat factors
 * on the texture then choose panel density per part.
 */
function paintPanelSet(style: PanelStyle, seed: number): MapTriple {
  const rand = mulberry32(seed);
  const albedo = makeCanvas(TILE);
  const height = makeCanvas(TILE);
  const rough = makeCanvas(TILE);

  const cells = 4;
  const cw = TILE / cells;
  const BASE_HEIGHT = 128;
  const BASE_ROUGH = 165;

  const heightCtx = height.ctx;
  const roughCtx = rough.ctx;
  heightCtx.fillStyle = `rgb(${BASE_HEIGHT},${BASE_HEIGHT},${BASE_HEIGHT})`;
  heightCtx.fillRect(0, 0, TILE, TILE);
  roughCtx.fillStyle = `rgb(${BASE_ROUGH},${BASE_ROUGH},${BASE_ROUGH})`;
  roughCtx.fillRect(0, 0, TILE, TILE);

  for (let cy = 0; cy < cells; cy++) {
    for (let cx = 0; cx < cells; cx++) {
      const x = cx * cw;
      const y = cy * cw;
      const j = 1 + (rand() - 0.5) * 2 * style.jitter;
      albedo.ctx.fillStyle = shade(style.base, j);
      albedo.ctx.fillRect(x, y, cw, cw);

      // panel-scale roughness variance: cleaner panels are glossier
      const rv = BASE_ROUGH - (j - 1) * 120 + (rand() - 0.5) * 18;
      roughCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
      roughCtx.fillRect(x + 2, y + 2, cw - 4, cw - 4);

      // recessed inset square
      if (rand() < style.insetProb) {
        const m = 8 + rand() * 10;
        const iv = 0.82 + rand() * 0.1;
        albedo.ctx.fillStyle = shade(style.base, j * iv);
        albedo.ctx.fillRect(x + m, y + m, cw - 2 * m, cw - 2 * m);
        heightCtx.fillStyle = 'rgb(96,96,96)';
        heightCtx.fillRect(x + m, y + m, cw - 2 * m, cw - 2 * m);
      }

      // corner rivets
      if (style.rivets) {
        for (const [rx, ry] of [[6, 6], [cw - 6, 6], [6, cw - 6], [cw - 6, cw - 6]] as const) {
          const bright = 200 + rand() * 40;
          albedo.ctx.fillStyle = shade(style.base, bright / 180);
          albedo.ctx.beginPath();
          albedo.ctx.arc(x + rx, y + ry, 2.2, 0, Math.PI * 2);
          albedo.ctx.fill();
          heightCtx.fillStyle = 'rgb(225,225,225)';
          heightCtx.beginPath();
          heightCtx.arc(x + rx, y + ry, 2.4, 0, Math.PI * 2);
          heightCtx.fill();
        }
      }

      // grooves between panels
      albedo.ctx.strokeStyle = 'rgba(10,14,20,0.75)';
      albedo.ctx.lineWidth = 2;
      albedo.ctx.strokeRect(x + 1, y + 1, cw - 2, cw - 2);
      heightCtx.strokeStyle = 'rgb(60,60,60)';
      heightCtx.lineWidth = 3;
      heightCtx.strokeRect(x + 1.5, y + 1.5, cw - 3, cw - 3);
      roughCtx.strokeStyle = 'rgb(210,210,210)'; // scratched seams are matte
      roughCtx.lineWidth = 2;
      roughCtx.strokeRect(x + 1, y + 1, cw - 2, cw - 2);
    }
  }

  // weld streaks along random panel borders
  albedo.ctx.strokeStyle = 'rgba(255,255,255,0.10)';
  for (let i = 0; i < 10; i++) {
    const horiz = rand() < 0.5;
    const p = Math.floor(rand() * cells) * cw + (horiz ? 0 : cw / 2);
    albedo.ctx.lineWidth = 1.5;
    albedo.ctx.beginPath();
    if (horiz) {
      albedo.ctx.moveTo(0, p);
      albedo.ctx.lineTo(TILE, p);
    } else {
      albedo.ctx.moveTo(p, 0);
      albedo.ctx.lineTo(p, TILE);
    }
    albedo.ctx.stroke();
  }

  // grime: vertical drip streaks from joint intersections
  if (style.grime > 0) {
    for (let i = 0; i < 26; i++) {
      const x = rand() * TILE;
      const y = rand() * TILE;
      const h = 14 + rand() * 46;
      albedo.ctx.strokeStyle = `rgba(20,18,14,${0.05 + rand() * 0.1 * style.grime})`;
      albedo.ctx.lineWidth = 1 + rand() * 2;
      albedo.ctx.beginPath();
      albedo.ctx.moveTo(x, y);
      albedo.ctx.lineTo(x + (rand() - 0.5) * 4, y + h);
      albedo.ctx.stroke();
      roughCtx.strokeStyle = 'rgba(235,235,235,0.25)';
      roughCtx.lineWidth = 2;
      roughCtx.beginPath();
      roughCtx.moveTo(x, y);
      roughCtx.lineTo(x + 1, y + h);
      roughCtx.stroke();
    }
  }

  // weathering blotches (rust/scorch)
  if (style.weather && rand() < 99) {
    for (const w of style.weather.colors) {
      for (let i = 0; i < 5; i++) {
        if (rand() > style.weather.prob) continue;
        const x = rand() * TILE;
        const y = rand() * TILE;
        const r = 6 + rand() * 20;
        albedo.ctx.globalAlpha = 0.12 + rand() * 0.2;
        albedo.ctx.fillStyle = w;
        albedo.ctx.beginPath();
        albedo.ctx.ellipse(x, y, r, r * (0.5 + rand() * 0.6), rand() * Math.PI, 0, Math.PI * 2);
        albedo.ctx.fill();
        roughCtx.globalAlpha = 0.2;
        roughCtx.fillStyle = 'rgb(240,240,240)';
        roughCtx.beginPath();
        roughCtx.ellipse(x, y, r, r * 0.7, 0, 0, Math.PI * 2);
        roughCtx.fill();
        albedo.ctx.globalAlpha = 1;
        roughCtx.globalAlpha = 1;
      }
    }
  }

  addGrain(albedo.ctx, TILE, seed + 11, 0.04);
  addGrain(height.ctx, TILE, seed + 12, 0.05);
  addGrain(rough.ctx, TILE, seed + 13, 0.06);

  return {
    map: toTexture(albedo.canvas, true),
    normalMap: toTexture(normalFromHeight(height.canvas, 2.2), false),
    roughnessMap: toTexture(rough.canvas, false),
  };
}

/* ------------------------------------------------------------ window band */

interface WindowTriple extends MapTriple {
  emissiveMap: Texture;
}

/** Dark facade with glowing slit windows (cyan / amber / off). */
function paintWindowSet(seed: number): WindowTriple {
  const rand = mulberry32(seed);
  const albedo = makeCanvas(TILE);
  const height = makeCanvas(TILE);
  const rough = makeCanvas(TILE);
  const emissive = makeCanvas(TILE);

  const FACADE = rgb('#141a24');
  const FRAME = rgb('#232d3b');

  albedo.ctx.fillStyle = `rgb(${FRAME.join(',')})`;
  albedo.ctx.fillRect(0, 0, TILE, TILE);
  height.ctx.fillStyle = 'rgb(70,70,70)';
  height.ctx.fillRect(0, 0, TILE, TILE);
  rough.ctx.fillStyle = 'rgb(150,150,150)';
  rough.ctx.fillRect(0, 0, TILE, TILE);
  emissive.ctx.fillStyle = '#000000';
  emissive.ctx.fillRect(0, 0, TILE, TILE);

  const cols = 8;
  const rows = 4;
  const cw = TILE / cols;
  const ch = TILE / rows;
  const GLOW = ['#8ef3ff', '#ffc985', '#dff8ff'];
  for (let ry = 0; ry < rows; ry++) {
    for (let cxi = 0; cxi < cols; cxi++) {
      const x = cxi * cw;
      const y = ry * ch;
      // facade plate between windows
      const f = 0.9 + rand() * 0.25;
      albedo.ctx.fillStyle = `rgb(${Math.round(FACADE[0] * f)},${Math.round(FACADE[1] * f)},${Math.round(
        FACADE[2] * f,
      )})`;
      albedo.ctx.fillRect(x + 2, y + 2, cw - 4, ch - 4);

      // window slit
      const wx = x + 5;
      const wy = y + ch * 0.28;
      const ww = cw - 10;
      const wh = ch * 0.44;
      const lit = rand() < 0.72;
      const tint = GLOW[Math.floor(rand() * GLOW.length)];

      albedo.ctx.fillStyle = lit ? tint : '#05070c';
      albedo.ctx.fillRect(wx, wy, ww, wh);
      height.ctx.fillStyle = lit ? 'rgb(110,110,110)' : 'rgb(58,58,58)';
      height.ctx.fillRect(wx, wy, ww, wh);
      rough.ctx.fillStyle = lit ? 'rgb(70,70,70)' : 'rgb(60,60,60)'; // glass: glossy
      rough.ctx.fillRect(wx, wy, ww, wh);
      if (lit) {
        emissive.ctx.fillStyle = tint;
        emissive.ctx.fillRect(wx, wy, ww, wh);
        // soft bleed
        emissive.ctx.globalAlpha = 0.25;
        emissive.ctx.fillRect(wx - 2, wy - 2, ww + 4, wh + 4);
        emissive.ctx.globalAlpha = 1;
      }
    }
  }

  addGrain(albedo.ctx, TILE, seed + 21, 0.05);
  addGrain(height.ctx, TILE, seed + 22, 0.05);

  return {
    map: toTexture(albedo.canvas, true),
    normalMap: toTexture(normalFromHeight(height.canvas, 1.8), false),
    roughnessMap: toTexture(rough.canvas, false),
    emissiveMap: toTexture(emissive.canvas, true),
  };
}

/* ------------------------------------------------------------ solar cells */

/** Photovoltaic blanket: navy cells, silver busbars + finger grid, Al frame. */
function paintSolarSet(seed: number): MapTriple {
  const rand = mulberry32(seed);
  const albedo = makeCanvas(TILE);
  const height = makeCanvas(TILE);
  const rough = makeCanvas(TILE);

  const CELL_A = rgb('#0b2145');
  const CELL_B = rgb('#14417f');
  const GRID = rgb('#aab4bf');
  const FRAME = rgb('#8f9aa6');

  albedo.ctx.fillStyle = `rgb(${FRAME.join(',')})`;
  albedo.ctx.fillRect(0, 0, TILE, TILE);
  height.ctx.fillStyle = 'rgb(210,210,210)';
  height.ctx.fillRect(0, 0, TILE, TILE);
  rough.ctx.fillStyle = 'rgb(120,120,120)';
  rough.ctx.fillRect(0, 0, TILE, TILE);

  const cols = 4;
  const rows = 4;
  const cw = TILE / cols;
  const ch = TILE / rows;
  for (let ry = 0; ry < rows; ry++) {
    for (let cxi = 0; cxi < cols; cxi++) {
      const x = cxi * cw + 4;
      const y = ry * ch + 4;
      const w = cw - 8;
      const h = ch - 8;
      const t = rand();
      albedo.ctx.fillStyle = `rgb(${Math.round(
        CELL_A[0] + (CELL_B[0] - CELL_A[0]) * t,
      )},${Math.round(CELL_A[1] + (CELL_B[1] - CELL_A[1]) * t)},${Math.round(
        CELL_A[2] + (CELL_B[2] - CELL_A[2]) * t,
      )})`;
      albedo.ctx.fillRect(x, y, w, h);
      height.ctx.fillStyle = 'rgb(180,180,180)';
      height.ctx.fillRect(x, y, w, h);
      rough.ctx.fillStyle = 'rgb(78,78,78)'; // glassy cells
      rough.ctx.fillRect(x, y, w, h);

      // silver busbars
      for (let b = 0; b < 3; b++) {
        const bx = x + ((b + 1) * w) / 4 - 1.5;
        albedo.ctx.fillStyle = `rgb(${GRID.join(',')})`;
        albedo.ctx.fillRect(bx, y, 3, h);
        height.ctx.fillStyle = 'rgb(230,230,230)';
        height.ctx.fillRect(bx, y, 3, h);
        rough.ctx.fillStyle = 'rgb(60,60,60)';
        rough.ctx.fillRect(bx, y, 3, h);
      }
      // fine finger lines
      albedo.ctx.globalAlpha = 0.35;
      albedo.ctx.strokeStyle = `rgb(${GRID.join(',')})`;
      albedo.ctx.lineWidth = 1;
      for (let fx = x + 3; fx < x + w; fx += 5) {
        albedo.ctx.beginPath();
        albedo.ctx.moveTo(fx, y);
        albedo.ctx.lineTo(fx, y + h);
        albedo.ctx.stroke();
      }
      albedo.ctx.globalAlpha = 1;
    }
  }

  addGrain(albedo.ctx, TILE, seed + 31, 0.03);

  return {
    map: toTexture(albedo.canvas, true),
    normalMap: toTexture(normalFromHeight(height.canvas, 1.4), false),
    roughnessMap: toTexture(rough.canvas, false),
  };
}

/* ------------------------------------------------------------ wall finish */

/** Interior-style plated wall finish: scuffed boards, sooty stains. */
function paintWallSet(seed: number): MapTriple {
  const rand = mulberry32(seed);
  const albedo = makeCanvas(TILE);
  const height = makeCanvas(TILE);
  const rough = makeCanvas(TILE);

  const BASE = rgb('#8d8577');
  albedo.ctx.fillStyle = `rgb(${BASE.join(',')})`;
  albedo.ctx.fillRect(0, 0, TILE, TILE);
  height.ctx.fillStyle = 'rgb(130,130,130)';
  height.ctx.fillRect(0, 0, TILE, TILE);
  rough.ctx.fillStyle = 'rgb(205,205,205)';
  rough.ctx.fillRect(0, 0, TILE, TILE);

  // boards
  const bands = 6;
  for (let i = 0; i < bands; i++) {
    const y = (i * TILE) / bands;
    const f = 0.86 + rand() * 0.28;
    albedo.ctx.fillStyle = `rgb(${Math.round(BASE[0] * f)},${Math.round(BASE[1] * f)},${Math.round(
      BASE[2] * f,
    )})`;
    albedo.ctx.fillRect(0, y + 1, TILE, TILE / bands - 2);
    height.ctx.fillStyle = 'rgb(112,112,112)';
    height.ctx.fillRect(0, y, TILE, 2);
    rough.ctx.fillStyle = 'rgb(228,228,228)';
    roughCtxStroke(rough.ctx, y);
  }
  function roughCtxStroke(ctx: CanvasRenderingContext2D, y: number): void {
    ctx.fillRect(0, y, TILE, 2);
  }

  // soot + scuffs
  for (let i = 0; i < 30; i++) {
    const x = rand() * TILE;
    const y = rand() * TILE;
    albedo.ctx.globalAlpha = 0.05 + rand() * 0.08;
    albedo.ctx.fillStyle = rand() < 0.5 ? '#2a2620' : '#efece6';
    albedo.ctx.beginPath();
    albedo.ctx.ellipse(x, y, 6 + rand() * 22, 3 + rand() * 9, rand() * Math.PI, 0, Math.PI * 2);
    albedo.ctx.fill();
    albedo.ctx.globalAlpha = 1;
  }

  addGrain(albedo.ctx, TILE, seed + 41, 0.09);
  addGrain(height.ctx, TILE, seed + 42, 0.05);

  return {
    map: toTexture(albedo.canvas, true),
    normalMap: toTexture(normalFromHeight(height.canvas, 1.2), false),
    roughnessMap: toTexture(rough.canvas, false),
  };
}

/* ----------------------------------------------------------------- cache */

/**
 * Strong cache for the seven preset kinds: they live for the app lifetime on
 * purpose (rebuilding them on every R3F remount would cost noticeable boot
 * time). Custom option objects go through a WeakMap keyed by the options
 * object, so ad-hoc variants are freed together with their holder.
 */
const presetCache = new Map<HullMaterialKind, MeshStandardMaterial>();
const variantCache = new WeakMap<object, MeshStandardMaterial>();

interface KindRecipe {
  seed: number;
  metalness: number;
  roughness: number;
  build: () => MapTriple;
}

const RECIPES: Record<HullMaterialKind, KindRecipe> = {
  'hull-light': {
    seed: 1337,
    metalness: 0.62,
    roughness: 0.55,
    build: () =>
      paintPanelSet(
        {
          base: rgb('#a9b6c6'),
          jitter: 0.09,
          insetProb: 0.28,
          rivets: true,
          grime: 0.7,
        },
        1337,
      ),
  },
  'hull-dark': {
    seed: 2401,
    metalness: 0.72,
    roughness: 0.62,
    build: () =>
      paintPanelSet(
        {
          base: rgb('#4a5566'),
          jitter: 0.11,
          insetProb: 0.35,
          rivets: true,
          grime: 1,
        },
        2401,
      ),
  },
  'accent-rust': {
    seed: 3803,
    metalness: 0.45,
    roughness: 0.68,
    build: () =>
      paintPanelSet(
        {
          base: rgb('#d98c3a'),
          jitter: 0.13,
          insetProb: 0.18,
          rivets: false,
          grime: 1.2,
          weather: { prob: 0.6, colors: ['#7a4322', '#5b3a20', '#a4552c'] },
        },
        3803,
      ),
  },
  'warm-grey': {
    seed: 5209,
    metalness: 0.5,
    roughness: 0.6,
    build: () =>
      paintPanelSet(
        {
          base: rgb('#8d8577'),
          jitter: 0.1,
          insetProb: 0.22,
          rivets: true,
          grime: 0.9,
        },
        5209,
      ),
  },
  'window-band': {
    seed: 6607,
    metalness: 0.75,
    roughness: 0.5,
    build: () => paintWindowSet(6607),
  },
  'solar-cell': {
    seed: 7703,
    metalness: 0.55,
    roughness: 0.38,
    build: () => paintSolarSet(7703),
  },
  'wall-finish': {
    seed: 8807,
    metalness: 0.25,
    roughness: 0.8,
    build: () => paintWallSet(8807),
  },
};

function buildMaterial(kind: HullMaterialKind): MeshStandardMaterial {
  const recipe = RECIPES[kind];
  const triple = recipe.build();
  const material = new MeshStandardMaterial({
    map: triple.map,
    normalMap: triple.normalMap,
    roughnessMap: triple.roughnessMap,
    metalness: recipe.metalness,
    roughness: recipe.roughness,
    // Faceted silhouettes stay — flat shading is part of the game's look;
    // the normal maps only add fine topography on top of each facet.
    flatShading: true,
  });
  if (kind === 'window-band') {
    const win = triple as WindowTriple;
    material.emissiveMap = win.emissiveMap;
    material.emissive = new Color('#9adcff');
    material.emissiveIntensity = 1.15;
  }
  if (kind === 'solar-cell') {
    material.emissive = new Color('#0a2a55');
    material.emissiveIntensity = 0.22;
  }
  recipe.build();
  return material;
}

function applyOptions(material: MeshStandardMaterial, kind: HullMaterialOptions): MeshStandardMaterial {
  if (material.userData.appliedKey === JSON.stringify(kind)) return material;
  const { repeatU = 1, repeatV = 1, metalness, roughness, emissiveIntensity, doubleSide } = kind;
  for (const slot of ['map', 'normalMap', 'roughnessMap', 'emissiveMap'] as const) {
    const tex = material[slot] as Texture | null;
    if (!tex) continue;
    if (repeatU !== 1 || repeatV !== 1) {
      const clone = tex.clone();
      clone.needsUpdate = true;
      clone.repeat.set(repeatU, repeatV);
      material[slot] = clone;
    }
  }
  if (metalness !== undefined) material.metalness = metalness;
  if (roughness !== undefined) material.roughness = roughness;
  if (emissiveIntensity !== undefined && material.emissiveMap) {
    material.emissiveIntensity = emissiveIntensity;
  }
  if (doubleSide) material.side = DoubleSide;
  material.userData.appliedKey = JSON.stringify(kind);
  return material;
}

/**
 * Cached MeshStandardMaterial for a hull kind. Same call → same material
 * instance across the whole app, so draw-call state changes stay cheap and
 * remounts never rebuild textures.
 *
 * @param kind   one of the preset hull/window/solar/finish kinds
 * @param options optional overrides; pass a STABLE object (module constant)
 *                to hit the WeakMap variant cache.
 */
export function getHullMaterials(
  kind: HullMaterialKind,
  options?: HullMaterialOptions,
): MeshStandardMaterial {
  if (!options) {
    let preset = presetCache.get(kind);
    if (!preset) {
      preset = buildMaterial(kind);
      presetCache.set(kind, preset);
    }
    return preset;
  }
  const hit = variantCache.get(options);
  if (hit) return hit;
  const built = applyOptions(buildMaterial(kind), options);
  variantCache.set(options, built);
  return built;
}
