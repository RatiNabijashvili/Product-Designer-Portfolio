import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { runInNewContext } from 'node:vm';
import ts from 'typescript';

async function loadHook(name, globals) {
  const source = await readFile(new URL(`../src/hooks/${name}.ts`, import.meta.url), 'utf8');
  const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
  const refs = [];
  const effects = [];
  let refIndex = 0;
  let effectIndex = 0;
  const useEffect = (setup, deps) => {
    const index = effectIndex++;
    const previous = effects[index];
    if (previous && deps.every((value, i) => Object.is(value, previous.deps[i]))) return;
    previous?.cleanup?.();
    effects[index] = { deps, cleanup: setup() };
  };
  const react = {
    useRef(initial) { return refs[refIndex++] ??= { current: initial }; },
    useEffect,
    useLayoutEffect: useEffect,
  };
  const exports = {};
  runInNewContext(compiled, { exports, require: () => react, ...globals });
  return {
    mount(...args) { refIndex = 0; effectIndex = 0; Object.values(exports)[0](...args); },
    unmount() { effects.forEach(effect => effect.cleanup?.()); effects.length = 0; },
  };
}

async function videoHarness({ desktop = true } = {}) {
  let onIntersection;
  const events = new EventTarget();
  const pending = [];
  let disconnected = false;
  const observers = [];
  const video = {
    paused: true,
    plays: 0,
    preload: 'none',
    networkState: 0,
    loads: 0,
    load() { this.loads++; this.networkState = 2; },
    pause() { this.paused = true; },
    play() {
      this.plays++;
      return new Promise((resolve, reject) => pending.push({
        resolve: () => { this.paused = false; resolve(); }, reject,
      }));
    },
  };
  const document = {
    hidden: false,
    addEventListener: events.addEventListener.bind(events),
    removeEventListener: events.removeEventListener.bind(events),
  };
  const hook = await loadHook('use-video-playback', {
    document,
    window: { matchMedia: () => ({ matches: desktop }) },
    IntersectionObserver: class {
      constructor(callback, options) { onIntersection = callback; observers.push({ callback, options }); }
      observe() {}
      disconnect() { disconnected = true; }
    },
  });
  const ref = { current: video };
  return {
    video, pending, hook, observers,
    mount(enabled = true, warm = false) { hook.mount(ref, enabled, warm); },
    intersect(isIntersecting) { onIntersection([{ isIntersecting }]); },
    hide(hidden) { document.hidden = hidden; events.dispatchEvent(new Event('visibilitychange')); },
    disconnected: () => disconnected,
  };
}

test('videos play only when visible, enabled and in a foreground tab', async () => {
  const h = await videoHarness();
  h.mount();
  assert.equal(h.video.plays, 0);
  h.intersect(true);
  h.pending.shift().resolve();
  await Promise.resolve();
  assert.equal(h.video.paused, false);
  h.intersect(false);
  assert.equal(h.video.paused, true);
  h.hide(true);
  h.intersect(true);
  assert.equal(h.video.plays, 1);
  h.hide(false);
  assert.equal(h.video.plays, 2);
  h.pending.shift().resolve();
  await Promise.resolve();
  h.hide(true);
  assert.equal(h.video.paused, true);
  h.hook.unmount();
  h.mount(false);
  h.intersect(true);
  h.hide(false);
  assert.equal(h.video.plays, 2, 'unhovered cards must stay paused');
  h.hook.unmount();
});

test('late play completion cannot restart a video after scrolling away or unmounting', async () => {
  for (const unmount of [false, true]) {
    const h = await videoHarness();
    h.mount();
    h.intersect(true);
    if (unmount) h.hook.unmount();
    else h.intersect(false);
    h.pending.shift().resolve();
    await Promise.resolve();
    assert.equal(h.video.paused, true);
    if (unmount) assert.equal(h.disconnected(), true);
    else h.hook.unmount();
  }
});

test('rapid hover reentry keeps the current playback request active', async () => {
  const h = await videoHarness();
  h.mount();
  h.intersect(true);
  h.hook.unmount();
  h.mount();
  h.intersect(true);
  h.pending[1].resolve();
  await Promise.resolve();
  h.pending[0].resolve();
  await Promise.resolve();
  assert.equal(h.video.paused, false);
  h.hook.unmount();
});

test('autoplay denial is handled without an unhandled rejection', async () => {
  const h = await videoHarness();
  h.mount();
  h.intersect(true);
  h.pending.shift().reject(new Error('NotAllowedError'));
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(h.video.paused, true);
  h.hook.unmount();
});

test('hover starts playback immediately using the existing visibility observation', async () => {
  const h = await videoHarness();
  h.mount(false);
  h.intersect(true);
  assert.equal(h.video.plays, 0);
  h.mount(true);
  assert.equal(h.observers.length, 1, 'hover must not recreate the observer');
  assert.equal(h.video.plays, 1, 'no new observer callback is needed to play');
  h.pending.shift().resolve();
  await Promise.resolve();
  h.mount(false);
  assert.equal(h.video.paused, true);
  h.hook.unmount();
});

test('desktop previews prepare near the viewport without autoplaying', async () => {
  const h = await videoHarness();
  h.mount(false, true);
  const warm = h.observers.find(observer => observer.options?.rootMargin);
  warm.callback([{ isIntersecting: false }]);
  assert.equal(h.video.loads, 0);
  warm.callback([{ isIntersecting: true }]);
  assert.equal(h.video.preload, 'auto');
  assert.equal(h.video.loads, 1);
  assert.equal(h.video.plays, 0);
  warm.callback([{ isIntersecting: true }]);
  assert.equal(h.video.loads, 1, 'warmup must not reload a prepared video');
  h.hook.unmount();
});

test('touch devices and unmounted cards do not preload hover videos', async () => {
  const touch = await videoHarness({ desktop: false });
  touch.mount(false, true);
  assert.equal(touch.observers.length, 1, 'only playback visibility is observed');
  assert.equal(touch.video.loads, 0);
  touch.hook.unmount();
  const desktop = await videoHarness();
  desktop.mount(false, true);
  const warm = desktop.observers.find(observer => observer.options?.rootMargin);
  desktop.hook.unmount();
  warm.callback([{ isIntersecting: true }]);
  assert.equal(desktop.video.loads, 0);
});

test('text fitting ignores height-only resize feedback and coalesces width changes', async () => {
  let onResize;
  const frames = new Map();
  let frameId = 0;
  const sizes = [];
  const container = {
    clientWidth: 1000,
    style: { removeProperty() {}, setProperty(_, size) { sizes.push(size); } },
  };
  const hook = await loadHook('use-fit-text-width', {
    document: { fonts: { status: 'loaded', ready: Promise.resolve() } },
    window: {
      requestAnimationFrame(callback) { frames.set(++frameId, callback); return frameId; },
      cancelAnimationFrame(id) { frames.delete(id); },
      getComputedStyle() { return { fontSize: '100px' }; },
    },
    ResizeObserver: class {
      constructor(callback) { onResize = callback; }
      observe() {}
      disconnect() {}
    },
  });
  const tick = () => { const callbacks = [...frames.values()]; frames.clear(); callbacks.forEach(fn => fn()); };
  hook.mount({ current: container }, { current: { offsetWidth: 500 } }, { variableName: '--title-size' });
  await Promise.resolve();
  tick();
  const initialFits = sizes.length;
  for (let i = 0; i < 5; i++) { onResize(); tick(); }
  assert.equal(sizes.length, initialFits, 'height changes must not restart fitting');
  container.clientWidth = 800;
  onResize();
  container.clientWidth = 600;
  onResize();
  assert.equal(frames.size, 1);
  tick();
  assert.equal(sizes.at(-1), '120px');
  assert.equal(sizes.length, initialFits + 1);
  onResize();
  hook.unmount();
  assert.equal(frames.size, 0, 'unmount cancels queued work');
});
