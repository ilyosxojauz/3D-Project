import assert from 'node:assert/strict';
import { createDirectory } from '../dist/ui/directory.js';
import { findStores, mapPoint, qualityModes, validQuality } from '../dist/ui/visitor-data.js';

assert.deepEqual(findStores('', 3).map(store => store.floor), Array(16).fill(4));
assert.deepEqual(findStores('Do‘kon 3–08', 0).map(store => store.id), ['3-08']);
assert.deepEqual(findStores('508', 0).map(store => store.id), ['5-08']);
assert.equal(findStores('do‘kon', 1).length, 0);
assert.deepEqual(mapPoint(0, 0), [80, 80]);
assert.deepEqual(Object.values(qualityModes).map(mode => mode.scale), [1, .68, .84, 1, 1.2]);
assert.equal(validQuality('high'), true);
assert.equal(validQuality('constructor'), false);

class Element {
  constructor(tag) {
    this.tag = tag;
    this.children = [];
    this.attributes = new Map();
    this.events = new Map();
    this.dataset = {};
    this.value = '';
    this.textContent = '';
  }
  setAttribute(key, value) { this.attributes.set(key, value); }
  getAttribute(key) { return this.attributes.get(key); }
  addEventListener(event, handler) { this.events.set(event, handler); }
  emit(type, event = {}) { this.events.get(type)?.(event); }
  append(...elements) { this.children.push(...elements); }
  add(element) { this.append(element); }
  replaceChildren(...elements) { this.children = elements; }
  querySelectorAll(tag) {
    return this.children.flatMap(node => [...(node.tag === tag ? [node] : []), ...node.querySelectorAll(tag)]);
  }
}
const elements = new Map();
const element = (id) => {
  if (!elements.has(id)) elements.set(id, new Element(id));
  return elements.get(id);
};
globalThis.document = {
  querySelector: element,
  createElement: tag => new Element(tag),
  createElementNS: (_namespace, tag) => new Element(tag),
};
globalThis.Option = class extends Element {
  constructor(text, value) {
    super('option');
    this.textContent = text;
    this.value = value;
  }
};

const directory = createDirectory();
directory.update(14, 33, .54, 1);
directory.open();
assert.equal(element('#directory-floor').value, '1');
assert.equal(element('#store-results').children.length, 16);
const search = element('#store-search');
search.value = '4-11';
search.emit('input');
const result = element('#store-results').querySelectorAll('button')[0];
assert.ok(result);
result.emit('click');
assert.equal(element('#directory-floor').value, '3');
assert.equal(element('#destination').textContent, 'Do‘kon 4-11 · 4-qavat');
const markers = element('#directory-map').querySelectorAll('circle');
const marker = markers.find(node => node.getAttribute('data-id') === '4-09');
assert.ok(marker);
marker.emit('keydown', { key: 'Enter', preventDefault() {} });
assert.equal(marker.getAttribute('aria-pressed'), 'true');
directory.update(20, 30, 0, 3);
assert.equal(element('#destination').textContent, 'Do‘kon 4-09');
element('#clear-destination').emit('click');
assert.equal(element('#destination').hidden, true);
directory.close();
console.log('Five floor directories, cross-floor search, keyboard map markers, live destination and graphics presets passed.');
