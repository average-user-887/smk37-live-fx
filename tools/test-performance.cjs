// SPDX-License-Identifier: MIT
// Stress the exact self-contained bundle without requesting MIDI or an audio device.
"use strict";
const fs = require("node:fs");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");

const filename = process.argv[2];
if (!filename || /^(?:[a-z]+:\/\/|[\\/]{2})/i.test(filename))
  throw new Error("Supply a local Live FX HTML file with the Pro simulator");
const html = fs.readFileSync(filename, "utf8");
const embedded = html.match(/<script id="simulator-data" [^>]+data-sha256="([a-f0-9]{64})">([^<]+)<\/script>/);
assert.ok(embedded, "The simulator bundle is required");
const bytes = Buffer.from(embedded[2], "base64");
assert.equal(crypto.createHash("sha256").update(bytes).digest("hex"), embedded[1]);
const moduleBytes = new WebAssembly.Module(bytes);
assert.equal(WebAssembly.Module.imports(moduleBytes).length, 0);
const e = new WebAssembly.Instance(moduleBytes, {}).exports;
e._initialize();

const stats = {
  wasm: embedded[1], frames: 0, samples: 0, peak: 0, fullScaleSamples: 0,
  attacks: [0, 0, 0], releases: [0, 0, 0], chords: 0, programs: 0,
  keyChannelPairs: 0, modeSwitches: 0, events: 0, dawCCs: 0
};
const pending = [new Set(), new Set(), new Set()];
let context = "startup", daw = false;
function drain() {
  let n;
  while ((n = e.sim_midi_output())) {
    const port = n >>> 8;
    const [status, a, b] = new Uint8Array(e.memory.buffer, e.sim_file(), n & 255);
    if (status === 0xf8) continue;
    const code = status & 0xf0;
    if (code === 0xb0 && a >= 20 && a <= 23) {
      assert.ok(daw, "DAW output outside its mode at " + context);
      assert.equal(port, 1, "DAW messages must stay on USB");
      ++stats.dawCCs;
      continue;
    }
    if (code !== 0x80 && code !== 0x90) continue;
    const id = (status & 15) * 128 + a;
    if (code === 0x90 && b) {
      assert.ok(!pending[port].has(id), "Duplicate attack at " + context);
      pending[port].add(id);
      ++stats.attacks[port];
    } else {
      assert.ok(pending[port].delete(id), "Orphan release at " + context);
      ++stats.releases[port];
    }
  }
}

function render(blocks) {
  while (blocks-- > 0) {
    const addr = e.sim_render(), frames = e.sim_block_frames();
    const pcm = new Float32Array(e.memory.buffer, addr, 2 * frames);
    for (const x of pcm) {
      if (!(x >= -1 && x < 1)) throw new Error("Out-of-range sample at " + context);
      stats.peak = Math.max(stats.peak, Math.abs(x));
      if (Math.abs(x) >= 0.99997) ++stats.fullScaleSamples;
    }
    stats.frames += frames;
    stats.samples += pcm.length;
    drain();
  }
}

function event(kind, index, value) {
  assert.equal(e.sim_smk37(kind, index, value), 0, context);
  ++stats.events;
  render(7);
}
function button(i) { event(0, i, 1); event(0, i, 0); }
const slide = (i, x) => event(7, i, x);
const turn = (i, delta) => event(4, i, delta);
const key = (i, velocity) => event(1, i, velocity);
const flags = () => e.sim_live_effects();
const voice = () => (flags() >>> 17) & 127;
const fx = () => [flags() & 127, (flags() >> 8) & 127];
function exactPending(n) {
  for (const [i, p] of pending.entries())
    assert.equal(p.size, n, "Unexpected held notes on port " + i + " at " + context);
}
function boot() {
  exactPending(0);
  e.sim_boot(3);
  e.sim_midi_capture(1);
  drain();
  assert.ok(flags() & (1 << 16));
  assert.ok(!(flags() & (1 << 25)));
  assert.equal(voice(), 0);
  return e.sim_flash_revision();
}

// Move all four FX controls during the same chord on every factory voice.
const beforeVoices = boot();
for (let bank = 0; bank < 4; ++bank) {
  turn(bank, -127);
  for (let slot = 0; slot < 32; ++slot) {
    if (slot) turn(bank, 1);
    context = "program " + (bank * 32 + slot + 1);
    assert.equal(voice(), bank * 32 + slot);
    ++stats.programs;
    const at = stats.attacks[1];
    for (const i of [12, 16, 19]) key(i, 90);
    exactPending(3);
    ++stats.chords;
    for (let k = 0; k < 4; ++k) {
      slide(k, 0);
      slide(k, 127);
      slide(k, [78, 52, 46, 46][k]);
      exactPending(3);
    }
    assert.deepEqual(fx(), [78, 52]);
    render(26);
    for (const i of [16, 19, 12]) key(i, 0);
    exactPending(0);
    assert.equal(stats.attacks[1], at + 3);
    assert.equal(e.sim_flash_revision(), beforeVoices, "Unexpected storage edit at " + context);
  }
}

// Check every key on all sixteen channels. Change banks and switch to
// DAW while pressed. Both the pitch and its channel must remain held.
boot();
for (let ch = 0; ch < 16; ++ch) {
  context = "channel " + (ch + 1);
  if (ch) { e.sim_midi_edit(0, 1, 1); render(16); }
  assert.equal(e.sim_midi_setting(0, 1), ch);
  const sent = stats.attacks[2];
  for (let i = 0; i < 37; ++i) {
    key(i, 65 + i);
    for (const p of pending) assert.ok(p.has(ch * 128 + 48 + i), context + " key " + i);
    if (i === 2 || i === 17 || i === 31) {
      turn((ch + i) % 4, 1);
      exactPending(1);
      const before = fx();
      button(1);
      daw = true;
      ++stats.modeSwitches;
      assert.ok(flags() & (1 << 25));
      for (let j = 0; j < 4; ++j) {
        const previous = stats.dawCCs;
        slide(j, 12);
        assert.equal(previous, stats.dawCCs);
        slide(j, 92);
        assert.equal(previous + 1, stats.dawCCs);
      }
      assert.deepEqual(fx(), before);
      button(1);
      daw = false;
      ++stats.modeSwitches;
      assert.ok(!(flags() & (1 << 25)));
      exactPending(1);
    }
    key(i, 0);
    exactPending(0);
    ++stats.keyChannelPairs;
  }
  assert.equal(stats.attacks[2], sent + 37);
  assert.ok(flags() & (1 << 16));
}

// These are external MIDI gates, independent of local voice stealing.
const beforeFullChords = boot();
context = "all keys with shuffled releases";
for (let n = 0; n < 3; ++n) {
  const before = stats.attacks[2];
  for (let i = 0; i < 37; ++i) key(i, 100);
  exactPending(37);
  ++stats.chords;
  assert.equal(stats.attacks[2], before + 37);
  slide(0, 127);
  slide(0, 54);
  slide(1, 0);
  slide(1, 100);
  render(64);
  for (let i = 0; i < 37; ++i) key((i * 17 + n) % 37, 0);
  exactPending(0);
  render(20);
  assert.equal(e.sim_flash_revision(), beforeFullChords);
}
assert.deepEqual(stats.attacks, stats.releases);
assert.deepEqual(stats.attacks, [1087, 1087, 1087]);
assert.equal(stats.dawCCs, 192);
assert.equal(stats.keyChannelPairs, 592);
assert.ok(stats.peak > 0);
console.log(JSON.stringify(stats, null, 2));
