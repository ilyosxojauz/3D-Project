import { BoxGeometry, BufferGeometry, ExtrudeGeometry, Float32BufferAttribute, LatheGeometry, Mesh, Shape, Vector2 } from 'three';
import { mergeGeometries } from '../vendor/BufferGeometryUtils.js';
import { fullTurn, polarPoint } from '../layout/building.js';

// Shares sample angles between adjoining bands. The default chord sagitta
// is about 0.9 mm at the balcony edge.
export function curve(profile, start = 0, end = fullTurn, uvMode = 'surface', resolution = 384) {
  const count = Math.max(2, Math.ceil((end - start) * resolution / fullTurn - 1e-9));
  const geometry = new LatheGeometry(profile.map(([r, y]) => new Vector2(r, y)), count, start, end - start);
  const uv = geometry.attributes.uv;
  const position = geometry.attributes.position;
  const normal = geometry.attributes.normal;
  const crossSection = profile.slice(1).map(([r, y], index) => (
    new Vector2(y - profile[index][1], profile[index][0] - r).normalize()
  ));
  const last = profile.length - 1;
  const closed = profile[0][0] === profile[last][0] && profile[0][1] === profile[last][1];
  const profileNormals = profile.map((_, index) => {
    const previous = crossSection[index - 1] ?? (closed ? crossSection[last - 1] : crossSection[0]);
    const next = crossSection[index] ?? (closed ? crossSection[0] : crossSection[last - 1]);
    return previous.clone().add(next).normalize();
  });
  const span = (end - start) * profile[0][0];
  const distances = [profile[0][1]];
  for (let index = 1; index < profile.length; index++) {
    distances.push(distances[index - 1] + Math.hypot(
      profile[index][0] - profile[index - 1][0], profile[index][1] - profile[index - 1][1],
    ));
  }
  for (let index = 0; index < uv.count; index++) {
    const angle = start + uv.getX(index) * (end - start);
    const direction = profileNormals[index % profile.length];
    normal.setXYZ(index, direction.x * Math.sin(angle), direction.y, direction.x * Math.cos(angle));
    if (uvMode === 'ground') {
      uv.setXY(index, position.getX(index) / 3.2, position.getZ(index) / 3.2);
    } else {
      const vertex = index % profile.length;
      const v = uvMode === 'radial' ? profile[vertex][0] : distances[vertex];
      uv.setXY(index, (start * profile[0][0] + uv.getX(index) * span) / 3.2, v / 3.2);
    }
  }
  return geometry;
}

export function easedProfile(a, b, c, d, segments) {
  return Array.from({ length: segments + 1 }, (_, index) => {
    const t = index / segments;
    const u = 1 - t;
    return a.map((value, axis) => u ** 3 * value + 3 * u * u * t * b[axis] + 3 * u * t * t * c[axis] + t ** 3 * d[axis]);
  });
}

/** A single geometric chamfer on exposed edges, with the original outer dimensions. */
export function chamferBox(width, height, depth, amount) {
  const bevel = Math.min(amount, width * .2, height * .2, depth * .2);
  const x = width / 2 - bevel, y = height / 2 - bevel;
  const shape = new Shape();
  shape.moveTo(-x, -y);
  shape.lineTo(x, -y);
  shape.lineTo(x, y);
  shape.lineTo(-x, y);
  shape.closePath();
  const geometry = new ExtrudeGeometry(shape, {
    depth: depth - bevel * 2, bevelEnabled: true, bevelSize: bevel,
    bevelThickness: bevel, bevelSegments: 1, steps: 1, curveSegments: 1,
  });
  geometry.translate(0, 0, bevel - depth / 2);
  geometry.clearGroups();
  geometry.setIndex(Array.from({ length: geometry.attributes.position.count }, (_, index) => index));
  return geometry;
}

export function radialBox(angle, radius, y, width, height, depth, bevel = 0) {
  const [x, z] = polarPoint(radius, angle);
  const geometry = bevel ? chamferBox(width, height, depth, bevel) : new BoxGeometry(width, height, depth);
  const { uv, normal } = geometry.attributes;
  for (let index = 0; !bevel && index < uv.count; index++) {
    const side = Math.abs(normal.getX(index)) > 0.5;
    const top = Math.abs(normal.getY(index)) > 0.5;
    uv.setXY(index, uv.getX(index) * (side ? depth : width) / 3.2,
      uv.getY(index) * (top ? depth : height) / 3.2);
  }
  return geometry.rotateY(angle).translate(x, y, z);
}

export function authoredGeometry({ positions, normals, indices, uv }) {
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new Float32BufferAttribute(normals, 3));
  geometry.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  geometry.setIndex(indices);
  geometry.normalizeNormals();
  return geometry;
}

export function batches(group, materials) {
  const buffers = new Map();
  return {
    add(material, geometry) {
      if (!buffers.has(material)) buffers.set(material, []);
      buffers.get(material).push(geometry);
    },
    finish() {
      for (const [material, geometries] of buffers) {
        const combined = geometries.length === 1 ? geometries[0] : mergeGeometries(geometries);
        if (geometries.length > 1) for (const geometry of geometries) geometry.dispose();
        combined.computeBoundingSphere();
        const mesh = new Mesh(combined, materials[material]);
        mesh.name = `${group.name}/${material}`;
        group.add(mesh);
      }
    },
  };
}
