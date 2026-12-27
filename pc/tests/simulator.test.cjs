// SPDX-License-Identifier: MIT
// Set LIVE_FX_WASM to the local Live FX build/web/simulator.wasm for the
// integration suite. No compiled modules are distributed with these tests.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
require("../bindings.js");
require("../profile-codec.js");
require("../simulator.js");

const { create } = globalThis.LiveSimulator;
const { presets, targets } = globalThis.LiveBindings;
const classic = {
  version: 1, name: "Original mapping",
  quick: ["algorithm", "feedback", "transpose", "level", "algorithm", "feedback", "transpose", "level"],
  fx: ["reverb_send", "delay_send", "level", "return", "reverb_send", "delay_send", "level", "return"]
};
const alternate = { ...classic, name: "Operator controls",
  quick: ["op1_level", "op2_level", "op3_level", "op4_level", "op5_level", "op6_level", "algorithm", "feedback"] };
const file = process.env.LIVE_FX_WASM;
const moduleBytes = file && fs.readFileSync(file);
const hasPatch = moduleBytes && WebAssembly.Module.exports(new WebAssembly.Module(moduleBytes))
  .some(entry => entry.name === "sim_live_effects");
const withBuild = (name, fn) => test(name, { skip: file ? false : "Set LIVE_FX_WASM" }, fn);

test("virtual links and momentary help stay inside the simulator", async () => {
  const calls = [];
  const memory = { buffer: new ArrayBuffer(8192) };
  const file = new Uint8Array(memory.buffer, 128);
  const target = {
    memory, _initialize() {}, sim_boot() {}, sim_render() {}, sim_pixels() {}, sim_frame_revision() {},
    sim_state: () => 0, sim_live_effects: () => 1 << 16, sim_smk37_state: () => 0,
    sim_file: () => 128, sim_panic() {}, sim_midi_capture() {},
    sim_export() { file[3852] = 4; return 0; },
    sim_midi_output: () => 256 + 6,
    sim_midi_from() { file[0] = 0xf0; file[5] = 0x7e; return 0; },
    sim_midi_ports(mask, second) { calls.push(["ports", mask, second]); },
    sim_smk37(type, index, value) { calls.push([type, index, value]); return 0; }
  };
  const scope = {
    setTimeout, clearTimeout,
    LiveBindings: globalThis.LiveBindings,
    LiveProfileCodec: { ...globalThis.LiveProfileCodec, decode: () => presets[0] },
    WebAssembly: {
      compile: async () => target,
      Module: { exports: () => Object.keys(target).map(name => ({ name })), imports: () => [] },
      Instance: class { constructor() { this.exports = target; } }
    }
  };
  require("node:vm").runInNewContext(fs.readFileSync(require.resolve("../simulator.js"), "utf8"), scope);
  const sim = scope.LiveSimulator.create();
  const start = await sim.load(new Uint8Array(), null, "patch");
  assert.ok(start.usb && start.ble && start.portsAvailable);
  assert.deepEqual(calls, [["ports", 7, 0]]);
  for (const [usb, ble] of [[false, true], [true, false], [false, false]]) sim.ports(usb, ble);
  assert.deepEqual(calls.slice(1), [["ports", 5, 0], ["ports", 3, 0], ["ports", 1, 0]]);
  assert.throws(() => sim.ports(1, false), /USB/);
  assert.throws(() => sim.shift("yes"), /boolean/);
  sim.shift(true);
  sim.shift(true);
  const released = sim.knob(4, 1);
  assert.equal(released.shiftHeld, false);
  assert.deepEqual(calls.slice(-3), [[0, 0, 1], [0, 0, 0], [4, 4, 1]]);
  sim.shift(true);
  sim.setProfile(presets[0]);
  assert.deepEqual(calls.slice(-7), [
    [0, 0, 0], ["ports", 3, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0], [0, 0, 0], ["ports", 1, 0]
  ]);
  assert.equal(sim.snapshot().usb, false);
  assert.equal(sim.snapshot().ble, false);
  sim.shift(true);
  sim.destroy();
  assert.deepEqual(calls.at(-1), [0, 0, 0]);
});

test("PATCH releases help before controls, page changes, remapping and clear", {
  skip: hasPatch ? false : "Needs a Live FX build with PATCH telemetry"
}, async () => {
  const sim = create();
  const start = await sim.load(moduleBytes, presets[0], "patch");
  assert.ok(start.usb && start.ble);
  assert.ok(sim.shift(true).shiftHeld);
  assert.equal(sim.shift(false).shiftHeld, false);
  for (const [usb, ble] of [[false, true], [false, false], [true, false], [true, true]]) {
    sim.shift(true);
    const ports = sim.ports(usb, ble);
    assert.deepEqual([ports.usb, ports.ble, ports.shiftHeld], [usb, ble, false]);
    sim.shift(true);
    const mapped = sim.setProfile(alternate);
    assert.deepEqual(mapped.profile, alternate);
    assert.deepEqual([mapped.usb, mapped.ble, mapped.shiftHeld], [usb, ble, false]);
    sim.shift(true);
    assert.equal(sim.knob(4, 1).shiftHeld, false);
    sim.shift(true);
    assert.equal(sim.fader(1, 64).shiftHeld, false);
    sim.shift(true);
    assert.equal(sim.key(60, 90).shiftHeld, false);
    sim.key(60, 0);
    sim.shift(true);
    const cleared = sim.clear();
    assert.deepEqual([cleared.usb, cleared.ble, cleared.shiftHeld], [usb, ble, false]);
  }
  sim.shift(true);
  assert.equal(sim.setPage("quick").shiftHeld, false);
  assert.throws(() => sim.shift(true), /PATCH/);
  sim.destroy();
});

test("unloaded or incompatible modules cannot accept panel commands", async () => {
  const calls = [];
  const sim = create({ onError: error => calls.push(error) });
  assert.equal(sim.snapshot().ready, false);
  assert.throws(() => sim.fader(0, 100), /Load/);
  await assert.rejects(sim.load(Uint8Array.of(0)), WebAssembly.CompileError);
  const empty = Uint8Array.of(0, 97, 115, 109, 1, 0, 0, 0);
  await assert.rejects(sim.load(empty), /self-contained/);
  assert.equal(calls.length, 2);
  assert.match(sim.snapshot().error, /self-contained/);
  assert.equal(sim.destroy().error, "");
});

test("destroy cancels a late asynchronous load", async () => {
  let resolve;
  const sim = create();
  const late = sim.load({ arrayBuffer: () => new Promise(done => { resolve = done; }) });
  sim.destroy();
  resolve(Uint8Array.of(0));
  assert.equal((await late).ready, false);
  assert.equal(sim.snapshot().error, "");
});

withBuild("canvas receives genuine OPEN pixels, page switches and held keys", async () => {
  const states = [];
  let lcd;
  const canvas = {
    getContext(type) {
      assert.equal(type, "2d");
      return {
        createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }),
        clearRect() { lcd = null; },
        putImageData(image) { lcd = image.data.slice(); }
      };
    }
  };
  const sim = create({ canvas, onChange: state => states.push(state) });
  const start = await sim.load(moduleBytes, classic);
  assert.equal(start.screen, "DX7 QUICK EDIT");
  assert.equal(canvas.width, 240);
  assert.equal(canvas.height, 240);
  assert.equal(lcd.length, 240 * 240 * 4);
  assert.ok(new Set(lcd).size > 8);
  const home = lcd;
  sim.key(60, 100); sim.key(64, 87); sim.key(67, 55);
  // Newer layouts dedicate a row in the main panel to the played notes.
  // Earlier builds use the bottom status strip.
  const row = hasPatch ? 153 : 228;
  const notePixels = frame => frame.slice(row * 240 * 4, (row + 12) * 240 * 4);
  const chord = notePixels(lcd);
  assert.notDeepEqual(chord, notePixels(home));
  const next = sim.setPage("fx");
  assert.equal(next.screen, "TRACK FX");
  assert.deepEqual(next.notes, [60, 64, 67]);
  assert.notDeepEqual(lcd, home);
  if (hasPatch) {
    // Check native held-note state via actual LCD pixels, independently of
    // the wrapper's JS key list. The note strip is shared between pages.
    assert.deepEqual(notePixels(lcd), chord);
    sim.setPage("patch");
    assert.deepEqual(notePixels(lcd), chord);
  }
  assert.deepEqual(sim.setProfile(alternate).notes, [60, 64, 67]);
  if (hasPatch) assert.deepEqual(notePixels(lcd), chord);
  sim.key(60, 0); sim.pedal(true);
  assert.deepEqual(sim.setPage("quick").notes, [64, 67]);
  const cleared = sim.clear();
  assert.equal(cleared.pedal, false);
  assert.deepEqual(cleared.notes, []);
  if (hasPatch) assert.deepEqual(notePixels(lcd), notePixels(home));
  assert.deepEqual(cleared.profile, alternate);
  assert.equal(cleared.page, "quick");
  assert.deepEqual(cleared, states.at(-1));
  assert.equal(sim.destroy().ready, false);
  assert.equal(lcd, null);
});

withBuild("USB profile round-trip preserves all built-ins, pickup and negative knob steps", async () => {
  const sim = create();
  const initial = await sim.load(moduleBytes);
  assert.equal(initial.profile.name, "Device");
  for (const profile of presets) {
    if (!hasPatch && globalThis.LiveProfileCodec.profileBytes(profile).some(id => id >= 19)) {
      assert.throws(() => sim.setProfile(profile), /support/);
      continue;
    }
    const readback = sim.setProfile(profile);
    assert.deepEqual(readback.profile, profile);
    assert.deepEqual(readback.pickup, [true, true, true, true]);
  }
  const quick = sim.setProfile(classic);
  assert.deepEqual(quick.values.slice(0, 4), quick.values.slice(4));
  const first = sim.fader(0, 0);
  assert.deepEqual(first.values, quick.values);
  assert.equal(sim.fader(0, 127).values[0], 32);
  assert.equal(sim.knob(0, -2).values[0], 30);
  const waiting = sim.fader(0, 126);
  assert.equal(waiting.pickup[0], true);
  assert.equal(waiting.values[0], 30);
  assert.equal(sim.fader(0, 0).values[0], 1);
  const fx = sim.setPage("fx");
  assert.deepEqual(fx.pickup, [true, true, true, true]);
  assert.equal(sim.knob(1, 127).values[1], 15);
  assert.equal(sim.knob(3, -127).values[3], 0);
  assert.equal(sim.setPage("quick").values[0], 1);
  sim.destroy();
});

withBuild("every mapped parameter covers its full native range on both pages", async () => {
  const sim = create();
  await sim.load(moduleBytes, classic, "fx");
  for (const target of hasPatch ? targets : targets.slice(0, 19)) {
    const { id, min, max } = target;
    const profile = { version: 1, name: "All Slots", quick: Array(8).fill(id), fx: Array(8).fill(id) };
    sim.setProfile(profile);
    for (const page of ["quick", "fx"]) {
      sim.setPage(page);
      const slot = targets.indexOf(target) % 4;
      const low = sim.knob(slot, -127);
      assert.deepEqual(low.values, Array(8).fill(min), page + " " + id);
      assert.deepEqual(low.targets, Array(4).fill(0));
      assert.equal(sim.fader(slot, 0).pickup[slot], false);
      const high = sim.fader(slot, 127);
      assert.deepEqual(high.values, Array(8).fill(max), page + " " + id);
      assert.deepEqual(high.targets, Array(4).fill(127));
    }
  }
  sim.destroy();
});

withBuild("37 key events, isolation and bad inputs leave no phantom state", async () => {
  const left = create(), right = create();
  await left.load(moduleBytes, classic);
  const unaffected = await right.load(moduleBytes, alternate);
  for (let midi = 48; midi <= 84; midi++) {
    assert.deepEqual(left.key(midi, 64).notes, [midi]);
    assert.deepEqual(left.key(midi, 0).notes, []);
  }
  const before = left.snapshot();
  assert.throws(() => left.setProfile({ ...classic, version: 2 }));
  assert.throws(() => left.setPage("unknown"));
  assert.throws(() => left.key(47));
  assert.throws(() => left.key(85));
  assert.throws(() => left.key(60, 128));
  assert.throws(() => left.pedal(127));
  assert.throws(() => left.knob(-1, 3));
  assert.throws(() => left.knob(0, -128));
  assert.throws(() => left.fader(4, 64));
  assert.throws(() => left.fader(0, 0.5));
  assert.deepEqual(left.snapshot(), before);
  left.knob(0, 3);
  assert.deepEqual(right.snapshot(), unaffected);
  left.destroy();
  right.destroy();
});

test("PATCH uses all eight encoders and four faders, preserves notes and restores page", {
  skip: hasPatch ? false : "Needs a Live FX build with PATCH telemetry"
}, async () => {
  const sim = create();
  const start = await sim.load(moduleBytes, presets[0], "patch");
  assert.ok(start.latched && start.patchAvailable);
  assert.equal(start.screen, "PATCH");
  assert.equal(start.values.length, 12);
  for (const bank of [0, 1, 2, 3]) {
    const low = sim.knob(bank, -127);
    assert.equal(low.program, bank * 32);
    assert.deepEqual(low.values.slice(4, 8), [0, 1, 2, 3].map(i => i === bank ? 1 : null));
    const high = sim.knob(bank, 127);
    assert.equal(high.program, bank * 32 + 31);
    assert.equal(high.values[bank + 4], 32);
  }
  for (let i = 0; i < 4; i++) {
    sim.fader(i, 0);
    const result = sim.fader(i, 127);
    assert.equal(result.values[i], [127, 127, 15, 15][i]);
    const low = sim.knob(i + 4, -127);
    assert.equal(low.values[i + 8], [1, 0, 0, 0][i]);
    const high = sim.knob(i + 4, 127);
    assert.equal(high.values[i + 8], [32, 7, 1, 127][i]);
  }
  sim.key(60);
  assert.deepEqual(sim.setProfile(alternate).notes, [60]);
  assert.equal(sim.setPage("quick").latched, false);
  assert.equal(sim.setPage("patch").latched, true);
  assert.equal(sim.setPage("fx").page, "fx");
  assert.deepEqual(sim.key(60, 0).notes, []);
  assert.equal(sim.setPage("patch").page, "patch");
  assert.equal(sim.clear().latched, true);
  sim.destroy();
});

withBuild("reloading resets notes and project state, with no mutable aliases to the UI", async () => {
  const sim = create();
  const original = await sim.load(moduleBytes, classic);
  const external = sim.snapshot();
  external.profile.quick[0] = "feedback";
  external.notes.push(57);
  external.targets[0] = 127;
  assert.deepEqual(sim.snapshot(), original);
  sim.key(57, 78);
  sim.pedal(true);
  sim.knob(0, -127);
  sim.setPage("fx");
  const reset = await sim.load(new Blob([moduleBytes]), classic);
  assert.deepEqual(reset, original);
  sim.destroy();
});

withBuild("stale asynchronous load cannot replace a newer simulator session", async () => {
  const sim = create();
  let resolve;
  const old = sim.load({ arrayBuffer: () => new Promise(done => { resolve = done; }) }, classic);
  const current = await sim.load(moduleBytes, alternate, "fx");
  resolve(moduleBytes);
  await old;
  assert.deepEqual(sim.snapshot(), current);
  sim.destroy();
});

test("live remapping on PATCH with a held chord survives page changes and clear", {
  skip: hasPatch ? false : "Needs a Live FX build with PATCH telemetry"
}, async () => {
  const sim = create();
  const map = globalThis.LiveBindings.validate(presets[0]);
  await sim.load(moduleBytes, map, "patch");
  for (const n of [60, 64, 67]) sim.key(n);
  assert.deepEqual(sim.setPage("fx").notes, [60, 64, 67]);
  assert.deepEqual(sim.setPage("patch").notes, [60, 64, 67]);
  map.fx[0] = "reverb_time";
  sim.setProfile(map);
  map.quick[4] = "mono";
  const loaded = sim.setProfile(map);
  assert.deepEqual(loaded.notes, [60, 64, 67]);
  assert.deepEqual(loaded.profile, map);
  assert.equal(loaded.daw, false);
  assert.equal(sim.knob(4, 1).values[8], 1);
  const cleared = sim.clear();
  assert.equal(cleared.latched, true);
  assert.equal(cleared.page, "patch");
  assert.deepEqual(cleared.notes, []);
  assert.deepEqual(cleared.profile, map);
  sim.fader(0, 0);
  assert.equal(sim.fader(0, 127).values[0], 127);
  assert.equal(sim.knob(4, -1).values[8], 0);
  sim.destroy();
});
