import { Group } from 'three';
import { bayPosition, building, floors } from '../layout/building.js';
import { storeConfigurations } from '../layout/stores.js';

function dispose(root) {
  const resources = new Set();
  const bitmaps = new Set();
  root.traverse(object => {
    if (object.geometry) resources.add(object.geometry);
    for (const material of [object.material].flat()) {
      if (!material) continue;
      resources.add(material);
      for (const texture of Object.values(material)) {
        if (!texture?.isTexture) continue;
        resources.add(texture);
        if (typeof texture.image?.close === 'function') bitmaps.add(texture.image);
      }
    }
  });
  for (const resource of resources) resource.dispose();
  for (const bitmap of bitmaps) bitmap.close();
}

async function loadModel(file, signal) {
  if (!/^[a-z0-9][a-z0-9._-]*\.glb$/i.test(file)) throw new Error('Invalid showroom filename');
  const asset = new URL(`../assets/showrooms/${encodeURIComponent(file)}`, import.meta.url);
  const [{ GLTFLoader }, { MeshoptDecoder }, response] = await Promise.all([
    import('../vendor/loaders/GLTFLoader.js'),
    import('../vendor/meshopt_decoder.js'),
    fetch(asset, { signal }),
  ]);
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const { scene } = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
    .parseAsync(await response.arrayBuffer(), new URL('.', asset).href);
  return scene;
}

export function createShowrooms(scene, invalidate, loader = loadModel) {
  const loaded = new Map();
  const failed = new Set();
  let target;
  let busy = false;
  let request;
  let disposed = false;

  function trim() {
    while (loaded.size > 3) {
      const id = [...loaded.keys()].find(id => id !== target?.id);
      const entry = loaded.get(id);
      loaded.delete(id);
      entry.removeFromParent();
      dispose(entry);
    }
  }

  async function loadNearby() {
    if (disposed || busy || !target || loaded.has(target.id) || failed.has(target.id)) return;
    const { id, store, configuration } = target;
    busy = true;
    request = new AbortController();
    try {
      const model = await loader(configuration.file, request.signal);
      if (disposed) {
        dispose(model);
        return;
      }
      const anchor = new Group();
      anchor.name = `Showroom ${id}`;
      anchor.position.fromArray(store.entrance);
      anchor.rotation.y = store.inwardYaw - Math.PI;
      const placement = new Group();
      placement.position.fromArray(configuration.offset);
      placement.rotation.y = configuration.yaw;
      placement.scale.setScalar(configuration.scale);
      placement.add(model);
      anchor.add(placement);
      anchor.visible = target?.id === id;
      loaded.set(id, anchor);
      scene.add(anchor);
      trim();
      invalidate();
    } catch (error) {
      if (error?.name !== 'AbortError') {
        failed.add(id);
        console.warn(`Showroom unavailable: ${id}`, error);
      }
    } finally {
      busy = false;
      request = undefined;
      void loadNearby();
    }
  }

  return {
    update(floor, x, z) {
      const { index } = bayPosition(x, z);
      const store = floors[floor].stores[index];
      const inside = Math.hypot(x, z) >= building.storefrontRadius;
      const near = Math.hypot(x - store.entrance[0], z - store.entrance[2]) <= 18;
      const configuration = (inside || near) && storeConfigurations.get(store.id)?.showroom;
      const next = configuration ? { id: store.id, store, configuration } : undefined;
      if (target?.id === next?.id) return;
      request?.abort();
      target = next;
      for (const [id, root] of loaded) root.visible = id === target?.id;
      if (target && loaded.has(target.id)) {
        const root = loaded.get(target.id);
        loaded.delete(target.id);
        loaded.set(target.id, root);
      }
      void loadNearby();
    },
    dispose() {
      disposed = true;
      request?.abort();
      for (const root of loaded.values()) {
        root.removeFromParent();
        dispose(root);
      }
      loaded.clear();
    },
  };
}
