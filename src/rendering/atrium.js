import { BufferGeometry, CircleGeometry, Float32BufferAttribute } from 'three';
import { building, fullTurn } from '../layout/building.js';
import { curve, easedProfile, radialBox } from './geometry.js';
import { railingSpans } from '../layout/circulation.js';

const { atriumRadius: edge, storefrontRadius: front } = building;

export function buildBalcony(add, level, floor) {
  const profile = (points) => points.map(([offset, height]) => [edge + offset, level + height]);
  const limestone = [
    ...easedProfile([.18, 0], [.04, 0], [-.035, -.016], [-.035, -.085], 3),
    ...easedProfile([-.035, -.43], [-.035, -.66], [.34, -.775], [.87, -.775], 5),
    [1.28, -.775],
  ];
  add('limestone', curve(profile(limestone)));
  add('shadow', curve(profile([[-0.039, -0.26], [-0.039, -0.35]])));
  add('brass', curve(profile([[-0.042, -0.27], [-0.042, -0.29]])));
  add('light', curve(profile([[0.11, -0.637], [0.18, -0.669]])));
  const spans = railingSpans(floor);
  for (const [start, end] of spans) {
    add('brass', curve(profile([[0.06, 0.0], [0.06, 0.12], [0.085, 0.14], [0.16, 0.14]]), start, end));
    add('railGlass', curve(profile([[0.105, 0.145], [0.105, 1.115]]), start, end));
    add('brass', curve(profile([
      [0.054, 1.112], [0.040, 1.125], [0.040, 1.151], [0.056, 1.168],
      [0.151, 1.168], [building.guardOuterOffset, 1.154], [building.guardOuterOffset, 1.124],
      [0.154, 1.112], [0.054, 1.112],
    ]), start, end));
    for (const terminal of [start, end]) {
      if (terminal === 0 || terminal === fullTurn) continue;
      add('bronze', radialBox(terminal, edge + .105, level + .63, .025, .97, .077));
    }
  }

  // Silicone seams separate nominal glass panels without introducing faceted chords.
  for (let index = 0; index < 80; index++) {
    const angle = index / 80 * fullTurn;
    if (!spans.some(([start, end]) => angle >= start && angle <= end)) continue;
    add('railJoint', radialBox(angle, edge + 0.105, level + 0.63, 0.012, 0.975, 0.014));
  }
}

export function buildCeiling(add, level) {
  const soffit = level + building.floorHeight - 0.67;
  const ribbon = (finish, profile) => add(finish, curve(profile, 0, fullTurn, 'radial', 256));
  ribbon('limestone', [
    [edge + .92, soffit - .065],
    ...easedProfile([edge + 2.08, soffit - .065], [edge + 2.67, soffit - .065],
      [edge + 2.98, soffit - .33], [edge + 3.12, soffit - .33], 4),
  ]);
  ribbon('shadow', [
    [edge + 3.12, soffit - 0.33], [edge + 3.19, soffit - 0.30],
    [edge + 3.34, soffit - 0.21], [edge + 3.47, soffit - 0.21],
  ]);
  ribbon('light', [[edge + 3.18, soffit - 0.29], [edge + 3.27, soffit - 0.242]]);
  ribbon('walnut', [
    [edge + 3.47, soffit - 0.21], [edge + 3.53, soffit - 0.28],
    [edge + 3.61, soffit - 0.305], [edge + 6.38, soffit - 0.305],
    [edge + 6.45, soffit - 0.28], [edge + 6.49, soffit - 0.14],
  ]);
  for (const offset of [3.68, 4.17, 4.66, 5.15, 5.64, 6.13]) {
    const radius = edge + offset;
    ribbon('shadow', [[radius, soffit - 0.312], [radius + 0.025, soffit - 0.312]]);
  }
  ribbon('ceiling', [
    [edge + 6.49, soffit - 0.14], [edge + 6.71, soffit - 0.12],
    [front - 1.92, soffit - 0.12], [front - 1.76, soffit - 0.095],
    [front - 1.71, soffit - 0.02], [front, soffit - 0.02],
  ]);
  ribbon('light', [[front - 1.99, soffit - 0.126], [front - 1.88, soffit - 0.126]]);
  add('plaster', curve([[front - .025, soffit - .018], [building.perimeterRadius, soffit - .018]],
    0, fullTurn, 'radial'));
}

const skyRadius = edge;
const crown = building.floorCount * building.floorHeight - 0.82;
const rise = 5.3;
const oculus = 1.85;
const roofY = (radius) => crown + rise * (1 - (radius / skyRadius) ** 2);

// A continuous eight-sided rib follows the dome rather than overlapping straight beams.
function roofRib(angle) {
  const outline = [
    [-0.075, -0.173], [0.075, -0.173], [0.102, -0.145], [0.102, -0.031],
    [0.075, 0], [-0.075, 0], [-0.102, -0.031], [-0.102, -0.145],
  ];
  const vertices = [];
  const uv = [];
  const indices = [];
  const count = 12;
  const sin = Math.sin(angle);
  const cos = Math.cos(angle);
  for (let step = 0; step <= count; step++) {
    const r = oculus + (skyRadius - oculus) * step / count;
    for (let side = 0; side < outline.length; side++) {
      const [x, y] = outline[side];
      vertices.push(r * sin + x * cos, roofY(r) - 0.04 + y, r * cos - x * sin);
      uv.push(r / 3.2, side * 0.024);
    }
  }
  for (let step = 0; step < count; step++) {
    for (let side = 0; side < outline.length; side++) {
      const current = step * outline.length + side;
      const next = step * outline.length + (side + 1) % outline.length;
      indices.push(current, next, current + 8, next, next + 8, current + 8);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(vertices, 3));
  geometry.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

export function buildSkylight(add) {
  const sections = 32;
  const radialSteps = 16;
  const glass = Array.from({ length: radialSteps + 1 }, (_, index) => {
    const r = oculus + (skyRadius - oculus) * index / radialSteps;
    return [r, roofY(r)];
  });
  for (let sector = 0; sector < sections; sector++) {
    const start = sector * fullTurn / sections;
    const end = (sector + 1) * fullTurn / sections;
    add(sector % 3 === 0 ? 'roofGlassTint' : 'roofGlass', curve(glass, start, end, 'surface', 192));
    add('brass', roofRib(start));
  }
  const hub = new CircleGeometry(oculus, 80);
  hub.rotateX(-Math.PI / 2).translate(0, roofY(oculus), 0);
  add('roofGlass', hub);

  for (const radius of [oculus, 5.9, 9.9, 13.9, 17.9, 21.9, 25.9]) {
    const y = roofY(radius);
    add('roofFrame', curve([
      [radius - 0.07, y - 0.025], [radius - 0.07, y - 0.13], [radius - 0.046, y - 0.16],
      [radius + 0.046, y - 0.16], [radius + 0.07, y - 0.13], [radius + 0.07, y - 0.025],
    ], 0, fullTurn, 'surface', 192));
  }
  add('limestone', curve([
    [skyRadius, crown - 0.18], [skyRadius + 0.22, crown - 0.25],
    [skyRadius + 0.54, crown - 0.24], [skyRadius + 0.94, crown - 0.04],
    [skyRadius + 1.20, crown + 0.10],
  ]));
  add('roofFrame', curve([
    [skyRadius - 0.15, crown + 0.015], [skyRadius - 0.15, crown - 0.17],
    [skyRadius - 0.1, crown - 0.215], [skyRadius + 0.15, crown - 0.215],
    [skyRadius + 0.20, crown - 0.16], [skyRadius + 0.20, crown + 0.015],
  ]));
}
