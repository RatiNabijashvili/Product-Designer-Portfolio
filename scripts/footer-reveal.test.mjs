import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { runInNewContext } from 'node:vm';
import ts from 'typescript';

const source = await readFile(new URL('../src/lib/footer-reveal.ts', import.meta.url), 'utf8');
const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;

function footerHarness() {
  let callback;
  let disconnected = false;
  let reveals = 0;
  let observed;
  let options;
  const exports = {};
  runInNewContext(compiled, {
    exports,
    IntersectionObserver: class {
      constructor(onChange, config) { callback = onChange; options = config; }
      observe(marker) { observed = marker; }
      disconnect() { disconnected = true; }
    },
  });
  const marker = {};
  const stop = exports.whenFooterBottomVisible(marker, () => { reveals++; });
  return {
    marker, stop,
    get reveals() { return reveals; },
    get disconnected() { return disconnected; },
    get observed() { return observed; },
    get options() { return options; },
    deliver(...visibleStates) { callback(visibleStates.map(isIntersecting => ({ isIntersecting }))); },
  };
}

test('cold visit reveals at the footer bottom after startup layout changes', () => {
  const footer = footerHarness();
  assert.equal(footer.observed, footer.marker);
  // Initial layout, font fitting, pin spacing and loader unlock can all move
  // the marker before the visitor reaches it. None should reveal the footer.
  footer.deliver(false);
  footer.deliver(false);
  assert.equal(footer.reveals, 0);
  footer.deliver(true);
  assert.equal(footer.reveals, 1);
  assert.equal(footer.disconnected, true);
  assert.equal(footer.options.rootMargin, '0px 0px 1px 0px');
});

test('a visit restored at the page bottom reveals on the initial observation', () => {
  const footer = footerHarness();
  footer.deliver(true);
  assert.equal(footer.reveals, 1);
});

test('scrolling away and back does not replay the desktop footer', () => {
  const footer = footerHarness();
  footer.deliver(true);
  footer.deliver(false, true);
  assert.equal(footer.reveals, 1);
});

test('navigation or a mobile breakpoint change cancels queued desktop reveals', () => {
  const footer = footerHarness();
  footer.stop();
  footer.deliver(true);
  assert.equal(footer.disconnected, true);
  assert.equal(footer.reveals, 0);
});
