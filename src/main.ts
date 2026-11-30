import { createStage } from './rendering/stage.js';
import { buildMall } from './rendering/mall.js';
import { finishAssetCount, loadFinishes } from './rendering/load-finishes.js';
import { addCirculation } from './rendering/circulation.js';
import { createShowrooms } from './rendering/showrooms.js';
import { bayPosition, building, floors, interiorSpawn } from './layout/building.js';
import { advanceWalker, createWalker } from './navigation/walking.js';
import { createCirculation } from './navigation/circulation.js';
import { createDirectory } from './ui/directory.js';
import { qualityModes, validQuality, type Quality } from './ui/visitor-data.js';
import { frameTiming } from './rendering/frame-timing.js';

const canvas = document.querySelector('canvas')!;
const start = document.querySelector<HTMLButtonElement>('#start')!;
const enter = document.querySelector<HTMLButtonElement>('#enter')!;
const liftMenu = document.querySelector<HTMLDialogElement>('#lift-menu')!;
const liftFloors = document.querySelector<HTMLElement>('#lift-floors')!;
const liftTitle = document.querySelector('#lift-title')!;
const hint = document.querySelector<HTMLElement>('#lift-hint')!;
const closeLift = document.querySelector<HTMLButtonElement>('#lift-close')!;
const status = document.querySelector<HTMLElement>('#status')!;
const floorLabel = document.querySelector('#location')!;
const metrics = document.querySelector<HTMLOutputElement>('#metrics')!;
const loading = document.querySelector<HTMLElement>('#loading')!;
const loadingProgress = document.querySelector<HTMLProgressElement>('#loading-progress')!;
const loadingText = document.querySelector<HTMLElement>('#loading-text')!;
const panel = document.querySelector<HTMLDialogElement>('#visitor-panel')!;
const fullscreen = document.querySelector<HTMLButtonElement>('#fullscreen')!;
const qualitySelect = document.querySelector<HTMLSelectElement>('#quality')!;
const qualityNote = document.querySelector<HTMLElement>('#quality-note')!;
const directory = createDirectory();
const panels = { directory: 'Do‘konlar xaritasi', help: 'Boshqaruv', graphics: 'Grafika', order: 'Do‘kon buyurtmasi' };
let pauseForPanel = () => {};

function announce(message: string) {
  status.textContent = message;
  status.hidden = !message;
}

function openPanel(which: keyof typeof panels) {
  pauseForPanel();
  for (const key of Object.keys(panels)) {
    document.querySelector<HTMLElement>(`#${key}-panel`)!.hidden = key !== which;
  }
  document.querySelector('#panel-title')!.textContent = panels[which];
  if (which === 'directory') directory.open();
  if (!panel.open) panel.showModal();
  if (which === 'directory') document.querySelector<HTMLInputElement>('#store-search')!.focus();
}

document.querySelector('#order')!.addEventListener('click', () => openPanel('order'));
document.querySelector('#panel-close')!.addEventListener('click', () => panel.close());
panel.addEventListener('close', () => directory.close());

async function toggleFullscreen() {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch {
    announce('To‘liq ekran rejimini ochib bo‘lmadi.');
  }
}
fullscreen.hidden = !document.fullscreenEnabled;
fullscreen.addEventListener('click', toggleFullscreen);
document.addEventListener('fullscreenchange', () => {
  fullscreen.textContent = document.fullscreenElement ? 'To‘liq ekrandan chiqish' : 'To‘liq ekran';
});

loadingProgress.max = finishAssetCount + 1;
loadingProgress.value = 0;

try {
  const preparationStarted = performance.now();
  const stage = createStage(canvas);
  const { camera, renderer, scene } = stage;
  const finishes = await loadFinishes(Math.min(8, renderer.capabilities.getMaxAnisotropy()), (count: number) => {
    loadingProgress.value = count;
    loadingText.textContent = `Yuklanmoqda · ${Math.round(count * 100 / loadingProgress.max)}%`;
  });
  const showNearby = buildMall(scene, finishes);
  const transport = createCirculation();
  const animateTransport = addCirculation(scene, transport.cars, finishes);
  const showrooms = createShowrooms(scene, queueFrame);
  const events = new AbortController();
  const options = { signal: events.signal };
  const keys = new Set<string>();
  const movementKeys = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD']);
  const diagnostic = new URLSearchParams(window.location.search).has('diagnostika');
  const timing = frameTiming(diagnostic);
  const walker = createWalker();
  let activeMenu = -1;
  let entered = false;
  let yaw: number = interiorSpawn.yaw;
  let pitch: number = interiorSpawn.pitch;
  let lookYaw = yaw;
  let lookPitch = pitch;
  let request = 0;
  let lastFrame = 0;
  let contextLost = false;
  let quality: Quality = 'auto';
  try {
    const saved = localStorage.getItem('mall-graphics') ?? '';
    if (validQuality(saved)) quality = saved;
  } catch { /* Private browsing can disable storage. */ }
  let lastReport = 0;
  let preparationMs = 0;
  let lastLabel = '';
  let lastHint = '';
  const renderScale = () => quality === 'auto' ? timing.scale() : qualityModes[quality].scale;
  if (diagnostic) Object.defineProperty(window, 'mallPerformance', {
    configurable: true,
    value: {
      reset: timing.reset,
      snapshot: () => ({
        ...timing.summary(),
        preparationMs,
        preset: qualityModes[quality].label,
        scale: renderScale(),
        buffer: [canvas.width, canvas.height],
        msaa: renderer.getContext().getParameter(renderer.getContext().SAMPLES),
        ...renderer.info.memory,
        calls: renderer.info.render.calls,
        triangles: renderer.info.render.triangles,
        programs: renderer.info.programs?.length,
      }),
    },
  });

  function queueFrame() {
    if (entered && !request && !contextLost) request = requestAnimationFrame(render);
  }

  function stopInput() {
    keys.clear();
    lastFrame = 0;
  }

  function render(now: number) {
    request = 0;
    if (contextLost) return;
    const locked = document.pointerLockElement === canvas;
    const moving = locked && keys.size > 0 && !transport.riding() && activeMenu < 0 && !panel.open;
    const actualElapsed = lastFrame ? now - lastFrame : 0;
    const elapsed = Math.min(actualElapsed, 100);
    const looking = Math.abs(lookYaw - yaw) + Math.abs(lookPitch - pitch) > .0003;
    if (looking) {
      const blend = 1 - Math.exp(-(elapsed || 16.7) / 13);
      yaw += (lookYaw - yaw) * blend;
      pitch += (lookPitch - pitch) * blend;
    }
    transport.tick(walker, elapsed / 1000);
    if (moving && elapsed > 0 && !transport.riding()) {
      const axis = (positive: string, negative: string) => Number(keys.has(positive)) - Number(keys.has(negative));
      const { x, z } = walker;
      advanceWalker(walker, axis('KeyD', 'KeyA'), axis('KeyW', 'KeyS'), yaw, elapsed / 1000, transport.support);
      transport.board(walker, x, z, elapsed / 1000);
    }
    const animate = animateTransport(walker, transport.time());
    const nextFrame = moving || (locked && looking) || transport.active(walker) || (locked && animate);
    if (moving || looking || transport.riding() || (locked && animate)) timing.update(actualElapsed, quality === 'auto');
    lastFrame = nextFrame ? now : 0;
    camera.position.set(walker.x, walker.y + building.eyeHeight, walker.z);
    camera.rotation.set(pitch, yaw, 0);
    showNearby(walker.floor, walker.x, walker.z);
    showrooms.update(walker.floor, walker.x, walker.z);
    stage.render(renderScale());
    directory.update(walker.x, walker.z, yaw, walker.floor);

    const floor = floors[walker.floor];
    const inRoom = Math.hypot(walker.x, walker.z) > building.storefrontRadius + building.facadeHalfDepth;
    const name = inRoom ? ` · Do‘kon ${floor.stores[bayPosition(walker.x, walker.z).index].id}` : '';
    const label = `${floor.number}-qavat${name}`;
    if (label !== lastLabel) {
      floorLabel.textContent = label;
      lastLabel = label;
    }
    const point = transport.interaction(walker);
    const car = point && transport.cars[point.index];
    const guidance = transport.riding() ? 'Qavatlar oralig‘ida harakatlanmoqda…'
      : point?.inside ? `E · Lift ${point.index + 1} — qavatni tanlash`
        : car?.mode === 'travel' ? `Lift ${point!.index + 1} kelmoqda…`
          : point ? `E · Lift ${point.index + 1}ni chaqirish` : '';
    if (guidance !== lastHint) {
      hint.textContent = guidance;
      hint.hidden = !guidance;
      lastHint = guidance;
    }
    if (diagnostic && now - lastReport > 500) {
      lastReport = now;
      const { calls, triangles } = renderer.info.render;
      const sample = timing.summary();
      const measured = sample.count ? `${sample.fps} kadr/s · ${sample.p95} ms (95%) · ` : '';
      metrics.textContent = `${measured}${calls} chizish chaqiruvi · ${triangles} uchburchak · ${Math.round(renderScale() * 100)}%`;
    }
    if (nextFrame) queueFrame();
  }

  function lockChanged() {
    const locked = document.pointerLockElement === canvas;
    document.body.classList.toggle('walking', locked);
    if (locked) announce('');
    stopInput();
    queueFrame();
  }

  function closeMenu() {
    activeMenu = -1;
    if (liftMenu.open) liftMenu.close();
  }

  function openMenu(index: number) {
    stopInput();
    activeMenu = index;
    liftTitle.textContent = `Lift ${index + 1} · Qavatni tanlang`;
    liftFloors.replaceChildren(...floors.map((floor, i) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = `${floor.number}`;
      button.setAttribute('aria-label', `${floor.number}-qavat`);
      button.disabled = i === walker.floor;
      button.addEventListener('click', () => travel(i));
      return button;
    }));
    if (document.pointerLockElement) document.exitPointerLock();
    liftMenu.showModal();
    liftFloors.querySelector<HTMLButtonElement>('button:enabled')?.focus();
  }

  function travel(floor: number) {
    if (!transport.select(activeMenu, floor, walker)) return;
    closeMenu();
    queueFrame();
    void capturePointer();
  }

  closeLift.addEventListener('click', () => {
    closeMenu();
    start.focus();
  }, options);
  liftMenu.addEventListener('close', () => { activeMenu = -1; }, options);
  pauseForPanel = () => {
    closeMenu();
    stopInput();
    if (document.pointerLockElement) document.exitPointerLock();
  };
  for (const [id, key] of [['directory', 'directory'], ['map-toggle', 'directory'],
    ['help', 'help'], ['graphics', 'graphics']] as const) {
    document.querySelector(`#${id}`)!.addEventListener('click', () => openPanel(key), options);
  }
  for (const [key, preset] of Object.entries(qualityModes)) {
    qualitySelect.add(new Option(preset.label, key));
  }
  qualitySelect.value = quality;
  qualityNote.textContent = qualityModes[quality].note;
  qualitySelect.addEventListener('change', () => {
    if (!validQuality(qualitySelect.value)) return;
    quality = qualitySelect.value;
    qualityNote.textContent = qualityModes[quality].note;
    timing.restartQuality();
    try { localStorage.setItem('mall-graphics', quality); } catch { /* Optional preference. */ }
    queueFrame();
  }, options);
  start.disabled = false;
  metrics.hidden = !diagnostic;
  async function capturePointer() {
    if (contextLost || panel.open || !entered) return;
    closeMenu();
    try {
      await canvas.requestPointerLock();
    } catch {
      announce('Sichqonchani ulab bo‘lmadi. Qayta urinib ko‘ring.');
    }
  }
  start.addEventListener('click', capturePointer, options);
  enter.addEventListener('click', () => {
    if (contextLost || panel.open) return;
    entered = true;
    document.body.classList.add('entered');
    document.querySelector<HTMLElement>('#entrance')!.hidden = true;
    document.querySelector<HTMLElement>('#inside')!.hidden = false;
    announce('');
    start.focus();
    queueFrame();
    void capturePointer();
  }, options);
  document.addEventListener('pointerlockchange', lockChanged, options);
  document.addEventListener('pointerlockerror', () => {
    announce('Sichqonchani ulab bo‘lmadi. Qayta urinib ko‘ring.');
  }, options);
  document.addEventListener('mousemove', (event) => {
    if (document.pointerLockElement !== canvas || panel.open || activeMenu >= 0) return;
    lookYaw -= event.movementX * 0.00205;
    lookPitch = Math.max(-1.48, Math.min(1.48, lookPitch - event.movementY * 0.00205));
    queueFrame();
  }, options);
  document.addEventListener('keydown', (event) => {
    if (!entered || panel.open) return;
    if (activeMenu >= 0) {
      if (/^Digit[1-5]$/.test(event.code)) travel(Number(event.code.at(-1)) - 1);
      if (event.code === 'Escape') closeMenu();
      return;
    }
    if (!event.repeat && event.code === 'KeyM') {
      event.preventDefault();
      openPanel('directory');
      return;
    }
    if (!event.repeat && event.code === 'KeyF' && document.fullscreenEnabled) {
      event.preventDefault();
      void toggleFullscreen();
      return;
    }
    if (document.pointerLockElement === canvas && event.code === 'KeyE' && !event.repeat) {
      const point = transport.interaction(walker);
      if (point?.inside) openMenu(point.index);
      else if (point) transport.call(point.index, walker.floor);
      queueFrame();
      return;
    }
    if (document.pointerLockElement !== canvas || !movementKeys.has(event.code)) return;
    event.preventDefault();
    keys.add(event.code);
    queueFrame();
  }, options);
  document.addEventListener('keyup', (event) => keys.delete(event.code), options);
  window.addEventListener('blur', stopInput, options);
  document.addEventListener('visibilitychange', stopInput, options);
  const observer = new ResizeObserver(queueFrame);
  observer.observe(canvas);
  canvas.addEventListener('webglcontextlost', (event) => {
    event.preventDefault();
    contextLost = true;
    stopInput();
    if (document.pointerLockElement === canvas) document.exitPointerLock();
    start.disabled = true;
    enter.disabled = true;
    announce('3D ko‘rinish uzildi. Tiklanishi kutilmoqda.');
  }, options);
  canvas.addEventListener('webglcontextrestored', () => {
    contextLost = false;
    start.disabled = false;
    enter.disabled = false;
    announce(entered ? '3D ko‘rinish tiklandi. Yurishni davom ettiring.' : '');
    queueFrame();
  }, options);
  window.addEventListener('pagehide', (event) => {
    stopInput();
    if (event.persisted) return;
    events.abort();
    observer.disconnect();
    cancelAnimationFrame(request);
    showrooms.dispose();
    stage.dispose();
  }, options);
  camera.position.set(walker.x, walker.y + building.eyeHeight, walker.z);
  camera.rotation.set(pitch, yaw, 0);
  showNearby(walker.floor, walker.x, walker.z);
  animateTransport(walker, 0);
  loadingText.textContent = 'Tasvir tayyorlanmoqda…';
  await stage.warmup();
  preparationMs = Math.round(performance.now() - preparationStarted);
  loadingProgress.value = loadingProgress.max;
  loading.hidden = true;
  enter.disabled = false;
} catch (error) {
  console.error(error);
  loading.hidden = true;
  announce('3D ko‘rinishni ochib bo‘lmadi. Brauzeringizda WebGL 2 ishlashini tekshiring.');
}
