import { DynamicDrawUsage, Frustum, Matrix4 } from 'three';

export function staticInstanceCuller(scene) {
  const groups = [];
  const frustum = new Frustum();
  const viewProjection = new Matrix4();
  const lastView = new Matrix4();
  const world = new Matrix4();
  scene.updateMatrixWorld(true);
  scene.traverse(mesh => {
    if (!mesh.isInstancedMesh || !mesh.userData.staticInstances) return;
    mesh.geometry.computeBoundingSphere();
    const original = mesh.instanceMatrix.array.slice();
    const colors = mesh.instanceColor?.array.slice();
    const bounds = [];
    for (let i = 0; i < mesh.count; i++) {
      world.fromArray(original, i * 16).premultiply(mesh.matrixWorld);
      bounds.push(mesh.geometry.boundingSphere.clone().applyMatrix4(world));
    }
    mesh.frustumCulled = false;
    mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    mesh.instanceColor?.setUsage(DynamicDrawUsage);
    groups.push({ mesh, original, colors, bounds, order: new Int32Array(mesh.count).fill(-1) });
  });

  return function cull(camera) {
    camera.updateMatrixWorld();
    viewProjection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    if (viewProjection.equals(lastView)) return;
    lastView.copy(viewProjection);
    frustum.setFromProjectionMatrix(viewProjection);
    for (const { mesh, original, colors, bounds, order } of groups) {
      let count = 0;
      let changed = false;
      for (let index = 0; index < bounds.length; index++) {
        if (!frustum.intersectsSphere(bounds[index])) continue;
        if (order[count] !== index) {
          order[count] = index;
          mesh.instanceMatrix.array.set(original.subarray(index * 16, index * 16 + 16), count * 16);
          if (colors) mesh.instanceColor.array.set(colors.subarray(index * 3, index * 3 + 3), count * 3);
          changed = true;
        }
        count++;
      }
      mesh.count = count;
      mesh.visible = count > 0;
      if (changed) {
        for (const attribute of [mesh.instanceMatrix, mesh.instanceColor]) {
          if (!attribute) continue;
          attribute.clearUpdateRanges();
          attribute.addUpdateRange(0, count * attribute.itemSize);
          attribute.needsUpdate = true;
        }
      }
    }
  };
}
