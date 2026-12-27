// SPDX-License-Identifier: MIT
// These tests never open a real audio output. Set LIVE_FX_WASM to a trusted
// local simulator.wasm for the sample and virtual-control integration tests.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

function browser(mode = "normal") {
  let now = 0, id = 0;
  const timers = new Map(), listeners = new Map(), contexts = [];
  const events = {
    addEventListener(name, fn) { listeners.set(name, fn); },
    removeEventListener(name, fn) { if (listeners.get(name) === fn) listeners.delete(name); }
  };
  class FakeContext {
    constructor(options) {
      this.options = options;
      this.state = mode === "running" ? "running" : "suspended";
      this.destination = {};
      this.sources = [];
      contexts.push(this);
    }
    get currentTime() { return now / 1000; }
    resume() {
      if (mode === "blocked") return Promise.reject(new Error("Blocked"));
      if (mode === "pending") return new Promise(resolve => { this.release = resolve; });
      this.state = "running";
      return Promise.resolve();
    }
    close() { this.state = "closed"; return Promise.resolve(); }
    createBuffer(channels, length, sampleRate) {
      const data = Array.from({ length: channels }, () => new Float32Array(length));
      return { data, length, sampleRate, getChannelData: ch => data[ch] };
    }
    createBufferSource() {
      const ctx = this;
      return {
        connect(out) { assert.equal(out, ctx.destination); },
        start(when) { this.when = when; ctx.sources.push(this); },
        stop() { this.stopped = true; },
        disconnect() { this.disconnected = true; }
      };
    }
  }
  const scope = vm.createContext({
    ...events,
    navigator: { userActivation: { isActive: true } },
    document: { ...events, hidden: false },
    AudioContext: mode === "missing" ? undefined : FakeContext,
    setTimeout(fn, after) { timers.set(++id, { fn, due: now + after }); return id; },
    clearTimeout(handle) { timers.delete(handle); }
  });
  for (const name of ["bindings", "profile-codec", "audio", "simulator"]) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, "..", name + ".js"), "utf8"), scope);
  }
  function advance(ms) {
    const target = now + ms;
    let limit = 10000;
    for (;;) {
      const next = Array.from(timers).sort((a, b) => a[1].due - b[1].due)[0];
      if (!next || next[1].due > target) break;
      assert.ok(--limit, "scheduler loop");
      timers.delete(next[0]);
      now = Math.max(now, next[1].due);
      next[1].fn();
    }
    now = target;
  }
  const monitor = (extra = {}) => scope.LiveAudio.create({
    render: () => new Float32Array(256), held: () => false,
    changed() {}, draw() {}, ...extra
  });
  return { scope, contexts, timers, listeners, advance, monitor, delay(ms) { now += ms; } };
}

test("arming requires activation, does not play, and stays muted after page hide", async () => {
  const b = browser();
  const monitor = b.monitor();
  assert.equal(monitor.snapshot().audible, false);
  monitor.trigger();
  assert.equal(b.contexts.length, 0);
  b.scope.navigator.userActivation.isActive = false;
  await monitor.start();
  assert.match(monitor.snapshot().audioError, /Click/);
  assert.equal(b.contexts.length, 0);
  b.scope.navigator.userActivation.isActive = true;
  await monitor.start();
  await monitor.start();
  b.advance(500);
  assert.equal(monitor.snapshot().audible, true);
  assert.equal(b.contexts.length, 1);
  assert.equal(b.contexts[0].sources.length, 0);
  assert.equal(b.timers.size, 0);
  b.scope.document.hidden = true;
  b.listeners.get("visibilitychange")();
  b.scope.document.hidden = false;
  assert.equal(b.contexts[0].state, "closed");
  assert.equal(b.listeners.size, 0);
  assert.equal(monitor.snapshot().audible, false);
  await monitor.start();
  b.listeners.get("pagehide")();
  assert.equal(b.contexts[1].state, "closed");
});

test("44.1 kHz stereo blocks are bounded, scheduled once, and never catch up in bursts", async () => {
  const b = browser("running");
  const block = new Float32Array(256);
  block.set([0.5, -0.5, Infinity, NaN, 5, -4]);
  const m = b.monitor({ render: () => block });
  await m.start();
  const ctx = b.contexts[0];
  assert.equal(ctx.options.sampleRate, 44100);
  m.trigger();
  m.trigger();
  assert.equal(b.timers.size, 1);
  b.advance(200);
  assert.ok(ctx.sources.length >= 18);
  const first = ctx.sources[0];
  assert.equal(first.buffer.length, 512);
  assert.equal(first.buffer.sampleRate, 44100);
  assert.deepEqual(Array.from(first.buffer.data[0].slice(0, 3)), [0.0625, 0, 0.125]);
  assert.deepEqual(Array.from(first.buffer.data[1].slice(0, 3)), [-0.0625, 0, -0.125]);
  ctx.sources.forEach((s, i) => assert.ok(Math.abs(s.when - first.when - i * 512 / 44100) < 1e-10));
  const n = ctx.sources.length;
  b.delay(1500);
  b.advance(0);
  assert.ok(ctx.sources.length > n && ctx.sources.length <= n + 4);
  assert.ok(ctx.sources[n].when >= ctx.currentTime);
  first.onended();
  assert.equal(first.disconnected, true);
  m.stop();
  assert.equal(ctx.state, "closed");
  assert.ok(ctx.sources.slice(1).every(s => s.disconnected && s.stopped));
  assert.equal(b.timers.size, 0);
});

test("missing, blocked, timed out and aborted outputs do not reactivate", async () => {
  for (const mode of ["missing", "blocked", "pending"]) {
    const b = browser(mode), m = b.monitor();
    const starting = m.start();
    if (mode === "pending") {
      assert.equal(m.snapshot().audioBusy, true);
      b.advance(3100);
    }
    await starting;
    assert.equal(m.snapshot().audible, false);
    assert.ok(m.snapshot().audioError);
    assert.equal(m.snapshot().audioAvailable, mode !== "missing");
    assert.ok(b.contexts.every(ctx => ctx.state === "closed"));
    assert.equal(b.timers.size, 0);
    assert.equal(b.listeners.size, 0);
  }
  const b = browser("pending"), m = b.monitor();
  const starting = m.start();
  m.stop();
  await starting;
  b.contexts[0].release();
  await Promise.resolve();
  assert.equal(m.snapshot().audible, false);
  assert.equal(m.snapshot().audioBusy, false);
  assert.equal(m.snapshot().audioError, "");
});

test("quiet tails idle the render loop, interruption and bad blocks mute it", async () => {
  const b = browser();
  let held = true;
  const m = b.monitor({ held: () => held });
  await m.start();
  m.trigger();
  b.advance(3000);
  assert.equal(m.playing(), true);
  held = false;
  b.advance(3000);
  assert.equal(m.playing(), false);
  assert.equal(b.timers.size, 0);
  assert.equal(b.contexts[0].sources.length, 0);
  m.trigger();
  assert.equal(m.playing(), true);
  b.contexts[0].state = "suspended";
  b.contexts[0].onstatechange();
  assert.equal(m.snapshot().audible, false);
  assert.equal(b.timers.size, 0);
  const bad = b.monitor({ render: () => new Float32Array(2) });
  await bad.start();
  bad.trigger();
  b.advance(0);
  assert.equal(bad.snapshot().audible, false);
  assert.ok(bad.snapshot().audioError);
  assert.equal(b.contexts[1].state, "closed");
});

const file = process.env.LIVE_FX_WASM;
const moduleBytes = file && fs.readFileSync(file);
const withBuild = (name, fn) => test(name, { skip: file ? false : "Set LIVE_FX_WASM" }, fn);

withBuild("the WASM synth renders real low-level stereo while panel and profile edits continue", async () => {
  const b = browser();
  const states = [];
  const sim = b.scope.LiveSimulator.create({ onChange: s => states.push(s) });
  const start = await sim.load(moduleBytes);
  assert.equal(start.audioAvailable, true);
  assert.equal(start.audible, false);
  assert.equal(b.contexts.length, 0);
  const armed = await sim.audio(true);
  assert.ok(states.some(s => s.audioBusy));
  assert.equal(armed.audible, true);
  const ctx = b.contexts[0];
  b.advance(80);
  assert.equal(ctx.sources.length, 0);
  assert.throws(() => sim.key(60, 128), /Velocity/);
  assert.equal(b.timers.size, 0);
  sim.key(60, 100);
  b.advance(85);
  assert.ok(ctx.sources.length > 4);
  for (const ch of [0, 1]) {
    const samples = ctx.sources.flatMap(s => Array.from(s.buffer.data[ch]));
    const peak = samples.reduce((p, x) => Math.max(p, Math.abs(x)), 0);
    assert.ok(peak > 0.0001 && peak <= 0.125);
  }
  const count = ctx.sources.length;
  sim.setPage("fx");
  sim.setProfile(start.profile);
  sim.fader(0, 64);
  sim.knob(0, 1);
  if (start.patchAvailable) sim.setPage("patch");
  assert.equal(sim.snapshot().notes[0], 60);
  b.advance(80);
  assert.ok(ctx.sources.length > count);
  sim.pedal(true);
  sim.key(60, 0);
  b.advance(50);
  sim.pedal(false);
  const clear = sim.clear();
  assert.equal(clear.page, start.patchAvailable ? "patch" : "fx");
  assert.equal(clear.notes.length, 0);
  assert.equal(clear.audible, false);
  assert.equal(ctx.state, "closed");
  assert.equal(b.timers.size, 0);
  await sim.audio(true);
  await sim.audio(false);
  assert.equal(b.contexts[1].state, "closed");
  await sim.audio(true);
  sim.destroy();
  assert.equal(b.contexts[2].state, "closed");
  assert.equal(b.listeners.size, 0);
  assert.equal(sim.snapshot().audioAvailable, false);
});

withBuild("audio activation errors leave the silent panel usable", async () => {
  for (const mode of ["missing", "blocked"]) {
    const b = browser(mode);
    const sim = b.scope.LiveSimulator.create();
    await sim.load(moduleBytes);
    await assert.rejects(sim.audio(1), /boolean/);
    const state = await sim.audio(true);
    assert.ok(state.audioError);
    assert.equal(state.audible, false);
    assert.equal(sim.setPage("fx").screen, "TRACK FX");
    assert.equal(sim.snapshot().error, "");
    sim.destroy();
  }
});
