// Probe 4: ring tube inner/outer radius + tower max radius, in GLB units.
import { readFileSync } from 'node:fs';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { Vector3 } from 'three';

if (!globalThis.self) globalThis.self = globalThis;
const buf = readFileSync(new URL('../public/models/helios-station.glb', import.meta.url));
const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
const loader = new GLTFLoader();
loader.setMeshoptDecoder(MeshoptDecoder);
const gltf = await new Promise((res, rej) => loader.parse(ab, '', res, rej));
let attr;
gltf.scene.traverse((o) => { if (o.isMesh) attr = o.geometry.attributes.position; });
const v = new Vector3();
let rmin = 1e9, rmax = 0, towerR = 0;
for (let i = 0; i < attr.count; i++) {
  v.fromBufferAttribute(attr, i);
  const r = Math.hypot(v.x, v.z);
  if (v.y > 0.33 && v.y < 0.39 && r < 0.4) {
    rmin = Math.min(rmin, r);
    rmax = Math.max(rmax, r);
  }
  if (v.y > 0.42) towerR = Math.max(towerR, r);
}
console.log('ring tube (y0.33-0.39, r<0.4): rmin', rmin.toFixed(4), 'rmax', rmax.toFixed(4));
console.log('tower above ring: maxR', towerR.toFixed(4));
const hist = {};
for (let i = 0; i < attr.count; i++) {
  v.fromBufferAttribute(attr, i);
  const r = Math.hypot(v.x, v.z);
  if (v.y > 0.33 && v.y < 0.39) {
    const k = (Math.round(r * 25) / 25).toFixed(2);
    hist[k] = (hist[k] ?? 0) + 1;
  }
}
console.log('r-histogram in ring band:', hist);
