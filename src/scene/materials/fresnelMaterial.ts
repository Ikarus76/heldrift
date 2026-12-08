import {
  AdditiveBlending,
  Color,
  DoubleSide,
  MeshPhysicalMaterial,
  type Side,
} from 'three';

/**
 * Fresnel-edged hologram skin (stage 5, commit B).
 *
 * A cheap physical material whose emissive rim and ALPHA are driven by the
 * view-angle falloff, injected with `onBeforeCompile` (screen-space-derivative
 * normals — no extra varyings, no transmission pass, one program for all
 * skins sharing the same parameters). Used by ConstructionHologram and
 * ShieldBubble so both read as "energy" while staying a handful of triangles.
 */
export interface FresnelSkinOptions {
  /** Base tint + rim colour (CSS string, hex number — HDR via rgb>1 okay). */
  color: string | number | Color;
  /** Resting alpha at face-on angles; rim pushes alpha up to ~1 at grazing. */
  opacity?: number;
  /** Rim brightness multiplier. */
  rimStrength?: number;
  /** Falloff exponent: higher = tighter bright edge. */
  power?: number;
  side?: Side;
}

export function createFresnelSkin({
  color,
  opacity = 0.16,
  rimStrength = 0.9,
  power = 2.6,
  side = DoubleSide,
}: FresnelSkinOptions): MeshPhysicalMaterial {
  const tint = color instanceof Color ? color : new Color(color);
  const rimLiteral = `vec3(${tint.r.toFixed(4)}, ${tint.g.toFixed(4)}, ${tint.b.toFixed(4)})`;

  const material = new MeshPhysicalMaterial({
    color: tint,
    transparent: true,
    opacity,
    roughness: 0.4,
    metalness: 0,
    clearcoat: 0.5,
    clearcoatRoughness: 0.35,
    blending: AdditiveBlending,
    depthWrite: false,
    side,
    toneMapped: true,
  });

  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `#include <opaque_fragment>
	{
	  vec3 skinN = normalize( cross( dFdx( vViewPosition ), dFdy( vViewPosition ) ) );
	  float skinFresnel = pow( clamp( 1.0 - abs( dot( skinN, normalize( vViewPosition ) ) ), 0.0, 1.0 ), ${power.toFixed(3)} );
	  gl_FragColor.rgb += ${rimLiteral} * ( skinFresnel * ${rimStrength.toFixed(3)} );
	  gl_FragColor.a = clamp( diffuseColor.a * ( 0.35 + skinFresnel * 1.8 ), 0.0, 1.0 );
	}`,
    );
  };
  // Skins differing only in compiled literals must not share one program.
  material.customProgramCacheKey = () =>
    `fresnel-skin:${tint.getHexString()}:${opacity}:${rimStrength}:${power}:${side}`;

  return material;
}
