import { DoubleSide, MeshBasicMaterial, MeshStandardMaterial, Vector2 } from 'three';

export function createMaterials({ maps = {}, lightMap = null } = {}) {
  const solid = (options) => new MeshStandardMaterial({ side: DoubleSide, ...options });
  const finish = (name, scale, strength, roughness, metallic = false) => {
    const [map = null, normalMap = null, arm = null] = maps[name] ?? [];
    for (const texture of [map, normalMap, arm]) texture?.repeat.setScalar(scale);
    return {
      map, normalMap, normalScale: new Vector2(strength, strength),
      roughnessMap: arm, roughness: arm ? roughness : Math.min(roughness, 0.65),
      aoMap: name === 'travertine' || name === 'walnut' ? arm : null,
      aoMapIntensity: 0.38, metalnessMap: metallic ? arm : null,
      userData: { finish: name, texScale: scale, normalStrength: strength, roughnessScale: roughness, hasMetalness: metallic },
    };
  };
  const marble = finish('marble', 1, 0.19, 0.82);
  const stone = finish('travertine', 3.2 / 1.2, 0.28, 0.92);
  const walnut = finish('walnut', 3.2, 0.24, 0.95);
  const bronze = finish('bronze', 3.2, 0.16, 0.81, true);
  const baked = {
    lightMap, lightMapIntensity: 1.8,
    envMapIntensity: lightMap ? 0.48 : 0.8,
  };

  function glass(color, opacity, roughness, reflection = 1.1) {
    const material = solid({
      color, roughness, metalness: 0, envMapIntensity: reflection,
      opacity, transparent: true, depthWrite: false, forceSinglePass: true,
    });
    material.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
        float glassFacing = abs(dot(normalize(vViewPosition), normal));
        diffuseColor.a = mix(diffuseColor.a, 0.58, pow(1.0 - glassFacing, 4.0));
        #include <opaque_fragment>
      `);
    };
    return material;
  }

  return {
    pavement: solid({ ...marble, ...baked, color: '#fff0de', roughness: marble.map ? 0.82 : 0.39 }),
    floorBorder: solid({ ...stone, ...baked, color: '#d4c1a8' }),
    threshold: solid({ ...baked, color: '#7a6c5b', roughness: 0.53 }),
    plaster: solid({ color: '#c2b5a4', roughness: 0.83 }),
    limestone: solid({ ...stone, color: '#ece0ce' }),
    store: solid({ color: '#ae9e8c', roughness: 0.81 }),
    back: solid({ color: '#c6b9a8', roughness: 0.77 }),
    ceiling: solid({ color: '#bab0a1', roughness: 0.79 }),
    walnut: solid({ ...walnut, color: '#e8d6c5' }),
    bronze: solid({ ...bronze, color: '#a88e78', metalness: 0.83 }),
    brass: solid({ ...bronze, color: '#bfaa94', metalness: 0.83 }),
    shadow: solid({ color: '#574d45', roughness: 0.82 }),
    railJoint: solid({ color: '#79827d', roughness: 0.64, opacity: 0.36, transparent: true, depthWrite: false, forceSinglePass: true }),
    railGlass: glass('#c4d8d1', 0.11, 0.14),
    glass: glass('#c8d7d0', 0.09, 0.17),
    roofFrame: solid({ ...bronze, color: '#958778', metalness: 0.78 }),
    roofGlass: glass('#b3cad4', 0.26, 0.20, 0.68),
    roofGlassTint: glass('#8ea9b6', 0.32, 0.22, 0.68),
    light: new MeshBasicMaterial({ color: '#ffe8cf', side: DoubleSide, toneMapped: false }),
  };
}
