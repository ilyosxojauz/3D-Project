import { bayAngle, building, floors, polarPoint, type StoreSpace } from '../layout/building.js';
import { lifts, liftFrame } from '../layout/circulation.js';
import { findStores, mapPoint } from './visitor-data.js';

const svgNS = 'http://www.w3.org/2000/svg';

function shape<K extends keyof SVGElementTagNameMap>(name: K, attributes: Record<string, string | number>) {
  const element = document.createElementNS(svgNS, name);
  for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, String(value));
  return element;
}

function circularMap(interactive: boolean, select: (id: string) => void) {
  const svg = shape('svg', { viewBox: '0 0 160 160' });
  if (interactive) svg.setAttribute('aria-label', 'Qavat xaritasi');
  else svg.setAttribute('aria-hidden', 'true');
  const ring = (radius: number, style: string, fill?: string) =>
    shape('circle', { cx: 80, cy: 80, r: radius * .94, class: style, ...(fill ? { fill } : {}) });
  svg.append(ring(building.perimeterRadius, 'map-shell'),
    ring(building.atriumRadius, 'map-void'), ring(building.storefrontRadius, 'map-line', 'none'));
  for (let i = 0; i < building.storesPerFloor; i++) {
    const [x1, y1] = mapPoint(...polarPoint(building.storefrontRadius, i * bayAngle));
    const [x2, y2] = mapPoint(...polarPoint(building.perimeterRadius, i * bayAngle));
    svg.append(shape('line', { x1, y1, x2, y2, class: 'map-line' }));
  }
  for (const lift of lifts) {
    const [x, y] = mapPoint(...polarPoint(liftFrame.landing, lift.angle));
    svg.append(shape('rect', { x: x - 2, y: y - 2, width: 4, height: 4, rx: .9, class: 'map-lift' }));
  }
  const units = shape('g', {});
  const target = shape('circle', { r: 3.8, class: 'map-target', visibility: 'hidden' });
  const player = shape('path', {
    d: 'M 0 -5 L 3.6 3.4 L 0 2 L -3.6 3.4 Z', class: 'map-player', visibility: 'hidden',
  });
  svg.append(units, target, player);
  let lastMarker = '';
  function showPlayer(x: number, z: number, yaw: number, visible: boolean) {
    const [px, py] = mapPoint(x, z);
    const key = visible ? `${px.toFixed(1)} ${py.toFixed(1)} ${Math.round(-yaw * 180 / Math.PI)}` : '';
    if (key === lastMarker) return;
    lastMarker = key;
    player.setAttribute('visibility', visible ? 'visible' : 'hidden');
    if (visible) {
      const [left, top, angle] = key.split(' ');
      player.setAttribute('transform', `translate(${left} ${top}) rotate(${angle})`);
    }
  }
  function showTarget(store: StoreSpace | undefined, floor: number) {
    const visible = !!store && store.floor === floor + 1;
    target.setAttribute('visibility', visible && !interactive ? 'visible' : 'hidden');
    if (visible && store) {
      const [x, y] = mapPoint(store.entrance[0], store.entrance[2]);
      target.setAttribute('cx', String(x));
      target.setAttribute('cy', String(y));
    }
    for (const node of units.children) node.setAttribute('aria-pressed', String(node.getAttribute('data-id') === store?.id));
  }
  function showFloor(floor: number) {
    if (!interactive) return;
    units.replaceChildren(...floors[floor].stores.map(store => {
      const [cx, cy] = mapPoint(store.entrance[0], store.entrance[2]);
      const dot = shape('circle', {
        cx, cy, r: 3.15, class: 'map-unit', tabindex: 0, role: 'button',
        'data-id': store.id, 'aria-label': `Do‘kon ${store.id}`, 'aria-pressed': 'false',
      });
      dot.addEventListener('click', () => select(store.id));
      dot.addEventListener('keydown', event => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          select(store.id);
        }
      });
      return dot;
    }));
  }
  return { svg, showFloor, showTarget, showPlayer };
}

export function createDirectory() {
  const chooser = document.querySelector<HTMLSelectElement>('#directory-floor')!;
  const search = document.querySelector<HTMLInputElement>('#store-search')!;
  const list = document.querySelector('#store-results')!;
  const count = document.querySelector('#store-count')!;
  const clear = document.querySelector<HTMLButtonElement>('#clear-destination')!;
  const destination = document.querySelector<HTMLElement>('#destination')!;
  const main = circularMap(true, select);
  const mini = circularMap(false, select);
  let floor = 0;
  let playerFloor = 0;
  let playerX = 0;
  let playerZ = 0;
  let heading = 0;
  let selected: StoreSpace | undefined;
  let mapFloor = -1;
  let visible = false;

  document.querySelector('#directory-map')!.append(main.svg);
  document.querySelector('#mini-map')!.append(mini.svg);
  floors.forEach((plan, index) => chooser.add(new Option(`${plan.number}-qavat`, String(index))));

  function showSelection() {
    clear.hidden = !selected;
    destination.hidden = !selected;
    if (selected) {
      const text = `Do‘kon ${selected.id}${selected.floor === playerFloor + 1 ? '' : ` · ${selected.floor}-qavat`}`;
      if (destination.textContent !== text) destination.textContent = text;
    }
    mini.showTarget(selected, playerFloor);
    if (visible) main.showTarget(selected, floor);
    for (const button of list.querySelectorAll('button')) {
      button.setAttribute('aria-pressed', String(button.dataset.id === selected?.id));
    }
  }

  function select(id: string) {
    selected = floors.flatMap(plan => plan.stores).find(store => store.id === id);
    if (selected && selected.floor !== floor + 1) {
      floor = selected.floor - 1;
      refresh();
      return;
    }
    showSelection();
  }

  function refresh() {
    chooser.value = String(floor);
    if (mapFloor !== floor) {
      main.showFloor(floor);
      mapFloor = floor;
    }
    const stores = findStores(search.value, floor);
    count.textContent = stores.length ? `${stores.length} ta do‘kon` : 'Do‘kon topilmadi.';
    list.replaceChildren(...stores.map(store => {
      const li = document.createElement('li');
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.id = store.id;
      button.textContent = `Do‘kon ${store.id} · ${store.floor}-qavat`;
      button.addEventListener('click', () => select(store.id));
      li.append(button);
      return li;
    }));
    main.showPlayer(playerX, playerZ, heading, floor === playerFloor);
    showSelection();
  }

  chooser.addEventListener('change', () => {
    floor = Number(chooser.value);
    search.value = '';
    refresh();
  });
  search.addEventListener('input', refresh);
  clear.addEventListener('click', () => {
    selected = undefined;
    showSelection();
  });

  return {
    open() { visible = true; floor = playerFloor; search.value = ''; refresh(); },
    close() { visible = false; },
    update(x: number, z: number, yaw: number, currentFloor: number) {
      const changed = playerFloor !== currentFloor;
      playerFloor = currentFloor;
      playerX = x;
      playerZ = z;
      heading = yaw;
      mini.showPlayer(x, z, yaw, true);
      if (visible) main.showPlayer(x, z, yaw, floor === playerFloor);
      if (changed) showSelection();
    },
  };
}
