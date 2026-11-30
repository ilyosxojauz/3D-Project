import { EquirectangularReflectionMapping, RepeatWrapping, SRGBColorSpace, TextureLoader } from 'three';
import { RGBELoader } from '../vendor/RGBELoader.js';
import { finishFiles } from './finish-assets.js';

export const finishAssetCount = Object.values(finishFiles).flat().filter(Boolean).length + 2;

export async function loadFinishes(anisotropy, onProgress = (_count) => {}) {
  const base = new URL('../assets/finishes/', import.meta.url);
  const loader = new TextureLoader();
  const hdrLoader = new RGBELoader();
  let completed = 0;
  const optional = async (load, name) => {
    try {
      if (!name.endsWith('.webp')) return await load(new URL(name, base).href);
      return await load(new URL(name, base).href).catch(() =>
        load(new URL(name.replace(/\.webp$/, '.jpg'), base).href));
    } catch (error) {
      console.warn(`Asset unavailable: ${name}`, error);
      return null;
    } finally {
      onProgress(++completed);
    }
  };
  const maps = Promise.all(Object.entries(finishFiles).map(async ([name, files]) => {
    const textures = await Promise.all(files.map(async (file, channel) => {
      if (!file) return null;
      const texture = await optional(loader.loadAsync.bind(loader), file);
      if (!texture) return null;
      if (channel === 0) texture.colorSpace = SRGBColorSpace;
      texture.wrapS = texture.wrapT = RepeatWrapping;
      texture.anisotropy = anisotropy;
      return texture;
    }));
    return [name, textures];
  }));
  const [entries, lightMap, environment] = await Promise.all([
    maps,
    optional(loader.loadAsync.bind(loader), 'floor-irradiance.jpg'),
    optional(hdrLoader.loadAsync.bind(hdrLoader), 'atrium-probe.hdr'),
  ]);
  if (lightMap) {
    lightMap.colorSpace = SRGBColorSpace;
    lightMap.channel = 1;
  }
  if (environment) environment.mapping = EquirectangularReflectionMapping;
  return { maps: Object.fromEntries(entries), lightMap, environment };
}
