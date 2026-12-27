// SPDX-License-Identifier: MIT
// Verify the compiled startup assignments using a fresh virtual USB port.
// No runtime mapping is sent before either check.
"use strict";
const fs = require("node:fs");
const assert = require("node:assert/strict");
require("../pc/bindings.js");
require("../pc/profile-codec.js");
const [wasmFile, profileFile] = process.argv.slice(2);
for (const name of [wasmFile, profileFile]) {
  if (!name || /^(?:[a-z]+:\/\/|[\\/]{2})/i.test(name))
    throw new Error("Supply a local simulator.wasm and its local profile JSON");
}
const expected = JSON.parse(fs.readFileSync(profileFile, "utf8"));
const mod = new WebAssembly.Module(fs.readFileSync(wasmFile));
assert.equal(WebAssembly.Module.imports(mod).length, 0);
const e = new WebAssembly.Instance(mod, {}).exports;
e._initialize();

for (const mode of [3, 2]) {
  e.sim_boot(mode);
  e.sim_midi_capture(1);
  const flash = e.sim_flash_revision();
  const flags = e.sim_live_effects();
  assert.equal((flags >>> 17) & 127, 0, "Start on A01");
  assert.ok(flags & (1 << 16), "PATCH must start latched");
  assert.ok(!(flags & (1 << 25)), "Start with FX faders");
  const frame = LiveProfileCodec.query(mode);
  new Uint8Array(e.memory.buffer, e.sim_file(), frame.length).set(frame);
  e.sim_midi_from(1, frame.length);
  for (let i = 0; i < 16; ++i) e.sim_render();
  let replies = 0, n;
  while ((n = e.sim_midi_output())) {
    const bytes = new Uint8Array(e.memory.buffer, e.sim_file(), n & 255);
    if (bytes[0] !== 0xf0) continue;
    assert.equal(n >>> 8, 1);
    const actual = LiveProfileCodec.decode(mode, Array.from(bytes));
    assert.deepEqual(LiveProfileCodec.profileBytes(actual), LiveProfileCodec.profileBytes(expected));
    ++replies;
  }
  assert.equal(replies, 1);
  assert.equal(e.sim_flash_revision(), flash);
}
console.log("PASS startup and soft reboot, all 16 assignments,", expected.name);
