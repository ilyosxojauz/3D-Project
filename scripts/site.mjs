import { copyFile, cp, mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, resolve, sep } from 'node:path';
import { promisify } from 'node:util';
import { brotliCompress, constants } from 'node:zlib';

const root = resolve('dist');
const mode = process.argv[2];
await mkdir(resolve(root, 'vendor'), { recursive: true });
await Promise.all(['loaders', 'utils'].map(name => mkdir(resolve(root, 'vendor', name), { recursive: true })));
await Promise.all([
  copyFile('src/index.html', resolve(root, 'index.html')),
  copyFile('src/site.css', resolve(root, 'site.css')),
  copyFile('node_modules/three/build/three.module.min.js', resolve(root, 'vendor/three.js')),
  copyFile('node_modules/three/LICENSE', resolve(root, 'vendor/three.LICENSE')),
  copyFile('node_modules/three/examples/jsm/utils/BufferGeometryUtils.js', resolve(root, 'vendor/BufferGeometryUtils.js')),
  copyFile('node_modules/three/examples/jsm/loaders/RGBELoader.js', resolve(root, 'vendor/RGBELoader.js')),
  copyFile('node_modules/three/examples/jsm/loaders/GLTFLoader.js', resolve(root, 'vendor/loaders/GLTFLoader.js')),
  copyFile('node_modules/three/examples/jsm/libs/meshopt_decoder.module.js', resolve(root, 'vendor/meshopt_decoder.js')),
  copyFile('node_modules/three/examples/jsm/utils/BufferGeometryUtils.js', resolve(root, 'vendor/utils/BufferGeometryUtils.js')),
  cp('public/assets', resolve(root, 'assets'), { recursive: true }),
]);

if (!mode) {
  const compress = promisify(brotliCompress);
  const files = (await readdir(root, { recursive: true })).filter(name => /\.(js|css|html)$/.test(name));
  await Promise.all(files.map(async name => {
    const path = resolve(root, name);
    const source = await readFile(path);
    const packed = await compress(source, { params: { [constants.BROTLI_PARAM_QUALITY]: 6 } });
    await writeFile(path + '.br', packed);
  }));
}

if (mode === 'dev' || mode === 'preview') {
  const port = Number(process.env.MALL_PORT ?? 4173);
  const mime = {
    '.html': 'text/html; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8',
    '.jpg': 'image/jpeg',
    '.webp': 'image/webp',
    '.hdr': 'application/octet-stream',
    '.glb': 'model/gltf-binary',
  };

  createServer(async (request, response) => {
    try {
      const url = new URL(request.url, 'http://localhost');
      const path = decodeURIComponent(url.pathname);
      const file = resolve(root, '.' + (path === '/' ? '/index.html' : path));
      const type = mime[extname(file)];
      if (!file.startsWith(root + sep) || !type) {
        response.writeHead(404).end();
        return;
      }
      const compressible = /\.(js|css|html)$/.test(file);
      const acceptsBrotli = request.headers['accept-encoding']?.split(',').some(value => {
        const [name, quality = 'q=1'] = value.trim().split(';');
        return name.trim() === 'br' && Number(quality.split('=')[1]) > 0;
      });
      const packed = compressible && acceptsBrotli ? await readFile(file + '.br').catch(() => null) : null;
      const body = packed ?? await readFile(file);
      response.writeHead(200, {
        'Content-Type': type,
        'Content-Length': body.length,
        'Cache-Control': mode === 'dev' || file.endsWith('.html') ? 'no-store' : 'public, max-age=300',
        ...(compressible ? { Vary: 'Accept-Encoding' } : {}),
        ...(packed ? { 'Content-Encoding': 'br' } : {}),
      });
      response.end(body);
    } catch {
      response.writeHead(404).end();
    }
  }).listen(port, '127.0.0.1', () => console.log(`http://127.0.0.1:${port}`));
}
