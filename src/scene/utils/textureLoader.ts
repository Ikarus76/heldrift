import { TextureLoader } from 'three';
import type { BodyId } from '../../simulation/index.ts';
import type * as THREE from 'three';

// Texture mapping based on the requirements
// NOTE: variant textures (-b/-c) are deliberately assigned to the HELIOS
// system bodies so the home system shows the most distinct AI looks — the
// base textures resemble the old procedural palette too closely.
const TEXTURE_MAP: Partial<Record<BodyId, string>> = {
  cinder: '/art/planets/lava-b_eq.jpg',
  hephaest: '/art/planets/lava_eq.jpg',
  aurora: '/art/planets/terran-c_eq.jpg',
  calyx: '/art/planets/terran-b_eq.jpg',
  nyx: '/art/planets/ice-b_eq.jpg',
  boreas: '/art/planets/ice_eq.jpg',
  nivalis: '/art/planets/ice-c_eq.jpg',
  tethys: '/art/planets/gasgiant_eq.jpg',
  phlegethon: '/art/planets/gasgiant-c_eq.jpg',
  vesper: '/art/planets/gasgiant-b_eq.jpg',
};

// Cache for loaded textures
const textureCache = new Map<string, THREE.Texture>();

/**
 * Load a texture for a planet with proper settings.
 * Uses imperative loading like StationCore.tsx to avoid suspense issues.
 */
export function loadPlanetTexture(bodyId: BodyId): Promise<THREE.Texture | null> {
  const texturePath = TEXTURE_MAP[bodyId];
  
  // Return null for bodies without assigned textures (like belts)
  if (!texturePath) {
    return Promise.resolve(null);
  }
  
  // Return cached texture if available
  if (textureCache.has(texturePath)) {
    return Promise.resolve(textureCache.get(texturePath)!);
  }
  
  // Create a new promise for loading the texture
  return new Promise((resolve, _reject) => {
    const loader = new TextureLoader();
    
    loader.load(
      texturePath,
      (texture) => {
        // Set texture properties as specified
        texture.colorSpace = 'srgb';
        texture.anisotropy = 4;
        
        // Cache the loaded texture
        textureCache.set(texturePath, texture);
        resolve(texture);
      },
      undefined, // onProgress callback
      (_error) => {
        console.warn(`Failed to load texture ${texturePath}`);
        resolve(null); // Resolve with null to allow fallback to procedural visuals
      }
    );
  });
}

/**
 * Preload all planet textures at startup.
 * This ensures textures are ready when needed.
 */
export function preloadAllPlanetTextures(): Promise<void> {
  const texturePromises: Promise<THREE.Texture | null>[] = [];
  
  (Object.keys(TEXTURE_MAP) as BodyId[]).forEach((bodyId) => {
    texturePromises.push(loadPlanetTexture(bodyId));
  });
  
  return Promise.all(texturePromises).then(() => {
    console.info(`Preloaded ${textureCache.size} planet textures`);
  });
}