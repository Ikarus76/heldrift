// Probe 3: what is out at r>0.4 in the ring band — prongs or a full ring?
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
let count = 0;
let xmin = 1e9, xmax = -1e9, ymin = 1e9, ymax = -1e9, zmin = 1e9, zmax = -1e9;
for (let i = 0; i < attr.count; i++) {
  v.fromBufferAttribute(attr, i);
  if (v.y < 0.3 || v.y > 0.42) continue;
  if (Math.hypot(v.x, v.z) < 0.4) continue;
  count++;
  xmin = Math.min(xmin, v.x); xmax = Math.max(xmax, v.x);
  ymin = Math.min(ymin, v.y); ymax = Math.max(ymax, v.y);
  zmin = Math.min(zmin, v.z); zmax = Math.max(zmax, v.z);
}
console.log('verts with r>0.4 in band y0.3-0.42:', count);
console.log('x', xmin.toFixed(3), xmax.toFixed(3), 'y', ymin.toFixed(3), ymax.toFixed(3), 'z', zmin.toFixed(3), zmax.toFixed(3));
// histogram over y for those verts
const hist = {};
for (let i = 0; i < attr.count; i++) {
  v.fromBufferAttribute(attr, i);
  if (v.y < 0.3 || v.y > 0.42) continue;
  if (Math.hypot(v.x, v.z) < 0.4) continue;
  const k = (Math.round(v.y * 40) / 40).toFixed(2);
  hist[k] = (hist[k] ?? 0) + 1;
}
console.log(hist);
