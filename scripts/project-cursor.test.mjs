import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { runInNewContext } from 'node:vm';
import ts from 'typescript';

const source = await readFile(new URL('../src/lib/project-cursor.ts', import.meta.url), 'utf8');
const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;

function eventSource() {
  const listeners = new Map();
  return {
    addEventListener(type, callback) {
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type).add(callback);
    },
    removeEventListener(type, callback) { listeners.get(type)?.delete(callback); },
    fire(type, event = {}) { [...(listeners.get(type) || [])].forEach(callback => callback(event)); },
    count() { return [...listeners.values()].reduce((sum, callbacks) => sum + callbacks.size, 0); },
  };
}

function cursorHarness() {
  const frames = new Map();
  let frameId = 0;
  let hit = null;
  let hitTests = 0;
  const window = eventSource();
  const document = {
    ...eventSource(), hidden: false,
    elementFromPoint() { hitTests++; return hit; },
  };
  const media = { ...eventSource(), matches: true };
  window.matchMedia = () => media;
  window.requestAnimationFrame = callback => { frames.set(++frameId, callback); return frameId; };
  window.cancelAnimationFrame = id => frames.delete(id);
  const exports = {};
  runInNewContext(compiled, { exports, window, document });
  const cursor = { style: {}, textContent: '' };
  const controller = exports.createProjectCursor(cursor);
  const addCard = label => {
    const element = { dataset: {}, closest() { return element; } };
    let activations = 0;
    let resets = 0;
    const unregister = controller.register(element, label, () => { activations++; }, () => { resets++; });
    return { element, unregister, get activations() { return activations; }, get resets() { return resets; } };
  };
  const card = addCard('View Project');
  const challenges = addCard('View Challenges');
  return {
    controller, cursor, card, challenges, window, document, media, frames,
    get hitTests() { return hitTests; },
    hit(element) { hit = element; },
    point(x = 20, y = 30, pointerType = 'mouse') { document.fire('pointermove', { clientX: x, clientY: y, pointerType }); },
    hover(target = card) { hit = target.element; this.point(); this.tick(); },
    tick() { const callbacks = [...frames.values()]; frames.clear(); callbacks.forEach(callback => callback()); },
  };
}

test('scrolling within a card keeps the custom cursor and preview active', () => {
  const h = cursorHarness();
  h.hover();
  for (let i = 0; i < 5; i++) { h.window.fire('scroll'); h.tick(); }
  assert.equal(h.cursor.style.visibility, 'visible');
  assert.equal(h.cursor.textContent, 'View Project');
  assert.equal(h.card.element.dataset.projectHover, 'true');
  assert.equal(h.card.activations, 1);
  assert.equal(h.card.resets, 0, 'scroll must not stop/restart the current preview');
  h.controller.dispose();
});

test('stationary pointer switches project labels as different cards scroll beneath it', () => {
  const h = cursorHarness();
  h.hover();
  h.hit(h.challenges.element);
  h.window.fire('scroll');
  h.tick();
  assert.equal(h.cursor.style.visibility, 'visible');
  assert.equal(h.cursor.textContent, 'View Challenges');
  assert.equal(h.card.element.dataset.projectHover, undefined);
  assert.equal(h.card.resets, 1);
  assert.equal(h.challenges.element.dataset.projectHover, 'true');
  assert.equal(h.challenges.activations, 1);
  h.controller.dispose();
});

test('scrolling away from the last card clears View Challenges without mouseleave', () => {
  const h = cursorHarness();
  h.hover(h.challenges);
  h.hit(null);
  h.window.fire('scroll');
  h.tick();
  assert.equal(h.cursor.style.visibility, 'hidden');
  assert.equal(h.challenges.element.dataset.projectHover, undefined);
  assert.equal(h.challenges.resets, 1);
  h.controller.dispose();
});

test('scrolling from outside the cards into a card activates it without mouse movement', () => {
  const h = cursorHarness();
  h.point();
  h.tick();
  h.hit(h.card.element);
  h.window.fire('scroll');
  h.tick();
  assert.equal(h.cursor.style.visibility, 'visible');
  assert.equal(h.card.activations, 1);
  h.controller.dispose();
});

test('a pending frame uses the live hit target instead of showing a stale label', () => {
  const h = cursorHarness();
  h.hit(h.card.element);
  h.point();
  h.hit(null);
  h.window.fire('scroll');
  h.tick();
  assert.equal(h.cursor.style.visibility, 'hidden');
  assert.equal(h.card.activations, 0);
  h.controller.dispose();
});

test('pointer and scroll events share one hit-test per frame with the latest coordinates', () => {
  const h = cursorHarness();
  h.hit(h.card.element);
  for (let i = 0; i < 100; i++) { h.point(i, i + 10); h.window.fire('scroll'); }
  assert.equal(h.frames.size, 1);
  h.tick();
  assert.equal(h.hitTests, 1);
  assert.equal(h.cursor.style.transform, 'translate3d(99px, 109px, 0) translate(-50%, -50%)');
  h.controller.dispose();
});

test('hit-testing a card child or link resolves to its registered card', () => {
  const h = cursorHarness();
  h.hit({ closest: () => h.card.element });
  h.point();
  h.tick();
  assert.equal(h.cursor.textContent, 'View Project');
  assert.equal(h.card.activations, 1);
  h.controller.dispose();
});

test('a resize reevaluates the card at the pointer', () => {
  const h = cursorHarness();
  h.hover();
  h.hit(h.challenges.element);
  h.window.fire('resize');
  h.tick();
  assert.equal(h.cursor.textContent, 'View Challenges');
  h.controller.dispose();
});

test('leaving the browser, hiding the tab, or disabling hover clears the cursor', () => {
  for (const event of ['blur', 'pointercancel', 'visibilitychange', 'pointerout', 'mediachange']) {
    const h = cursorHarness();
    h.hover();
    if (event === 'visibilitychange') { h.document.hidden = true; h.document.fire(event); }
    else if (event === 'pointerout') h.document.fire(event, { relatedTarget: null });
    else if (event === 'mediachange') { h.media.matches = false; h.media.fire('change'); }
    else h.window.fire(event);
    assert.equal(h.cursor.style.visibility, 'hidden', event);
    assert.equal(h.card.resets, 1, event);
    h.controller.dispose();
  }
});

test('touch movement does not activate the custom mouse cursor', () => {
  const h = cursorHarness();
  h.hit(h.card.element);
  h.point(20, 30, 'touch');
  h.window.fire('scroll');
  h.tick();
  assert.equal(h.card.activations, 0);
  h.controller.dispose();
});

test('unregistering a card and unmounting the controller restore the native cursor', () => {
  const h = cursorHarness();
  h.hover();
  h.card.unregister();
  assert.equal(h.card.element.dataset.projectHover, undefined);
  assert.equal(h.card.resets, 1);
  h.window.fire('scroll');
  h.controller.dispose();
  assert.equal(h.window.count() + h.document.count() + h.media.count(), 0);
  assert.equal(h.frames.size, 0);
  h.point();
  assert.equal(h.frames.size, 0);
});
