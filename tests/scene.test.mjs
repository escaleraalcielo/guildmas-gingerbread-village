import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

const source = await readFile(new URL('../scene.js', import.meta.url), 'utf8');

class FakeCanvas {
  constructor() {
    this.width = 300;
    this.height = 150;
    this.textContent = '';
    this.listeners = new Map();
    this.context = new Proxy({
      canvas: this,
      createLinearGradient: () => ({ addColorStop() {} }),
      createRadialGradient: () => ({ addColorStop() {} }),
      measureText: () => ({ width: 10 })
    }, {
      get(target, key) {
        if (key in target) return target[key];
        return () => {};
      },
      set(target, key, value) { target[key] = value; return true; }
    });
  }
  getContext(type) { return type === '2d' ? this.context : null; }
  getBoundingClientRect() { return { width: 800, height: 500, left: 0, top: 0 }; }
  addEventListener(type, fn) { this.listeners.set(type, fn); }
  removeEventListener(type) { this.listeners.delete(type); }
}

function setup({ motion = true, reducedMotion = false, withResizeObserver = true } = {}) {
  const frames = new Map();
  let nextFrame = 1;
  const canvas = new FakeCanvas();
  const media = {
    matches: reducedMotion,
    addEventListener() {}, removeEventListener() {}
  };
  const window = {
    devicePixelRatio: 2,
    matchMedia: () => media,
    addEventListener() {}, removeEventListener() {},
    requestAnimationFrame(fn) { const id = nextFrame++; frames.set(id, fn); return id; },
    cancelAnimationFrame(id) { frames.delete(id); },
    ResizeObserver: withResizeObserver ? class {
      constructor(fn) { this.fn = fn; this.disconnected = false; }
      observe() {}
      disconnect() { this.disconnected = true; }
    } : undefined
  };
  vm.runInNewContext(source, { window, globalThis: window });
  const scene = new window.GingerbreadScene(canvas, { reducedMotion: !motion });
  return { scene, canvas, frames, media, window };
}

test('constructor is a browser global, seeds particles, and adds fallback', () => {
  const { scene, canvas } = setup();
  assert.equal(scene.getStats().houses, 6);
  assert.equal(scene.getStats().litHouses, 6);
  assert.equal(scene.getStats().snowflakes, 110);
  assert.ok(canvas.textContent.includes('gingerbread village'));
  assert.equal(canvas.width, 1600);
  assert.equal(canvas.height, 1000);
});

test('DPR, zero-size resize, and deterministic draw are handled', () => {
  const { scene, canvas } = setup({ motion: false });
  const first = Array.from({ length: 5 }, () => [scene.snowflakes[0].x, scene.snowflakes[0].y]);
  scene.draw();
  assert.equal(canvas.width, 1600);
  canvas.getBoundingClientRect = () => ({ width: 0, height: 0 });
  scene.resize();
  assert.equal(canvas.width, 0);
  assert.equal(canvas.height, 0);
  assert.doesNotThrow(() => scene.draw());
  assert.deepEqual(Array.from({ length: 5 }, () => [scene.snowflakes[0].x, scene.snowflakes[0].y]), first);
});

test('state setters, valid focus, and lit-house statistics stay consistent', () => {
  const { scene } = setup({ motion: false });
  scene.setHouseFocus('bakery');
  assert.equal(scene.getStats().litHouses, 1);
  scene.setNight(false);
  assert.equal(scene.getStats().litHouses, 0);
  scene.setNight(true);
  assert.equal(scene.getStats().litHouses, 1);
  scene.setSnow(false);
  assert.equal(scene.getStats().snowflakes, 0);
  scene.setCandy(false);
  assert.equal(scene.getStats().candy, 0);
  scene.setHouseFocus('not-a-house');
  assert.equal(scene.focus, null);
  assert.equal(scene.getStats().litHouses, 6);
});

test('animation starts and stops cleanly, including reduced motion', () => {
  const { scene, frames } = setup();
  scene.start();
  assert.equal(frames.size, 1);
  const callback = [...frames.values()][0];
  frames.clear();
  callback(16);
  assert.equal(frames.size, 1);
  scene.destroy();
  assert.equal(frames.size, 0);
  assert.doesNotThrow(() => scene.start());
  scene.destroy();

  const reduced = setup({ reducedMotion: true });
  reduced.scene.start();
  assert.equal(reduced.frames.size, 0);
  reduced.scene.destroy();
});

test('destroy removes canvas listeners and disconnects the observer', () => {
  const { scene, canvas } = setup();
  const observer = scene.resizeObserver;
  scene.destroy();
  assert.equal(canvas.listeners.size, 0);
  assert.equal(observer.disconnected, true);
});

test('invalid canvas input fails clearly', () => {
  const context = { window: {}, globalThis: {} };
  vm.runInNewContext(source, context);
  assert.throws(() => new context.window.GingerbreadScene(null), (error) => error.name === 'TypeError');
});
