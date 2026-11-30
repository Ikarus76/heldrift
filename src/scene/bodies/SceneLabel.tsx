import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Vector3, type Group } from 'three';
import { clamp } from '../../simulation/index.ts';

interface SceneLabelProps {
  text: string;
  offsetY: number;
  color: string;
  highlighted?: boolean;
}

const EDGE_MARGIN = 56;
const BASE_CLASS =
  'pointer-events-none select-none absolute left-0 top-0 whitespace-nowrap font-mono text-[10px] uppercase tracking-[0.25em] transition-opacity duration-300';

/**
 * Lightweight DOM label anchored to a 3D object. Instead of a separate React
 * root (drei's <Html>), a single DOM node is created imperatively and moved
 * every frame; it is clamped to the viewport edges and never captures input.
 */
export function SceneLabel({ text, offsetY, color, highlighted = false }: SceneLabelProps) {
  const anchorRef = useRef<Group>(null);
  const gl = useThree((s) => s.gl);
  const projected = useMemo(() => new Vector3(), []);
  const element = useMemo(() => {
    const el = document.createElement('div');
    el.className = BASE_CLASS;
    el.style.textShadow = '0 0 6px rgb(0 0 0 / 0.9)';
    el.style.willChange = 'transform';
    el.style.display = 'none';
    return el;
  }, []);

  useEffect(() => {
    const container = gl.domElement.parentElement;
    if (!container) return;
    container.appendChild(element);
    return () => element.remove();
  }, [gl, element]);

  useEffect(() => {
    element.textContent = text;
    element.style.color = color;
    element.style.opacity = highlighted ? '1' : '0.55';
  }, [element, text, color, highlighted]);

  useFrame(({ camera, size }) => {
    const anchor = anchorRef.current;
    if (!anchor) return;
    anchor.getWorldPosition(projected).project(camera);
    const visible = projected.z > -1 && projected.z < 1 && Math.abs(projected.x) < 1.1 && Math.abs(projected.y) < 1.1;
    element.style.display = visible ? '' : 'none';
    if (!visible) return;
    const x = clamp((projected.x * 0.5 + 0.5) * size.width, EDGE_MARGIN, size.width - EDGE_MARGIN);
    const y = (-projected.y * 0.5 + 0.5) * size.height;
    element.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -50%)`;
  });

  return <group ref={anchorRef} position={[0, offsetY, 0]} />;
}
