import {
  ACESFilmicToneMapping, PerspectiveCamera, Scene, SRGBColorSpace, WebGLRenderer,
} from 'three';
import { staticInstanceCuller } from './instance-culling.js';

/** @param {HTMLCanvasElement} canvas */
export function createStage(canvas) {
  const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = ACESFilmicToneMapping;

  const scene = new Scene();
  const camera = new PerspectiveCamera(62, 1, 0.08, 185);
  camera.rotation.order = 'YXZ';
  let lastWidth = 0;
  let lastHeight = 0;
  let lastRatio = 0;
  let cullInstances = () => {};

  function render(scale = 1) {
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (!width || !height || renderer.getContext().isContextLost()) return;
    const ratio = Math.round(Math.min(window.devicePixelRatio, 1.5) * scale * 100) / 100;
    if (width !== lastWidth || height !== lastHeight || ratio !== lastRatio) {
      renderer.setDrawingBufferSize(width, height, ratio);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      lastWidth = width;
      lastHeight = height;
    }
    lastRatio = ratio;
    cullInstances(camera);
    renderer.render(scene, camera);
  }

  async function warmup() {
    await renderer.compileAsync(scene, camera);
    cullInstances = staticInstanceCuller(scene);
    render(.68);
  }

  function dispose() {
    cullInstances = () => {};
    const geometries = new Set();
    const materials = new Set();
    scene.traverse((object) => {
      if (!object.isMesh) return;
      geometries.add(object.geometry);
      for (const material of [object.material].flat()) materials.add(material);
      if (object.isInstancedMesh) object.dispose();
    });
    for (const geometry of geometries) geometry.dispose();
    const textures = new Set();
    for (const material of materials) {
      for (const slot of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'lightMap']) {
        if (material[slot]) textures.add(material[slot]);
      }
    }
    for (const texture of textures) texture.dispose();
    for (const material of materials) material.dispose();
    scene.environment?.dispose();
    renderer.dispose();
  }

  return { scene, camera, renderer, render, warmup, dispose };
}
