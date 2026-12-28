// SPDX-License-Identifier: MIT
// node tools/test-gestures.cjs path/to/simulator.wasm
"use strict";
const assert = require("node:assert/strict");
const mod = new WebAssembly.Module(require("node:fs").readFileSync(process.argv[2]));
assert.deepEqual(WebAssembly.Module.imports(mod), []);
let e, events, failures = 0;
const state = () => new Uint8Array(e.memory.buffer, e.sim_state(), 168);
const patch = () => !!(e.sim_live_effects() & 65536);
const shift = () => ((e.sim_live_panel() >>> 2) & 31) - 12;
const guide = () => (e.sim_live_panel() & 3) | ((e.sim_live_panel() >>> 24) & 4);
function tick(n = 24) {
  while (n--) {
    e.sim_render();
    for (let v; (v = e.sim_midi_output()); ) {
      const m = new Uint8Array(e.memory.buffer, e.sim_file(), v & 255);
      if (m[0] !== 248) events.push([v >>> 8, ...m]);
    }
  }
}
function test(label, run) {
  try {
    e = new WebAssembly.Instance(mod, {}).exports;
    e._initialize(); e.sim_boot(3); e.sim_midi_capture(1);
    events = []; tick(465); events = [];
    assert.ok(patch() && !shift() && !guide());
    run();
    console.log("PASS", label);
  } catch (error) {
    ++failures;
    console.error("FAIL", label, "-", error.message.trim().split("\n")[0]);
  }
}
function send(kind, id, v) { assert.equal(e.sim_smk37(kind, id, v), 0); tick(); }
const down = id => send(0, id, 1), up = id => send(0, id, 0);
const tap = id => { down(id); up(id); };
const key = (id, v) => send(1, id, v);
const pixels = () => new Uint16Array(e.memory.buffer, e.sim_pixels(), 240 * 240);
function semi() {
  const p = pixels(), rect = [];
  for (let y = 42; y < 49; ++y) rect.push(...p.slice(y * 240 + 196, y * 240 + 220));
  assert.ok(rect.some(Boolean), "missing SEMI digits");
  return rect;
}
// Read the actual five-column LCD glyphs at either scale, independent of ink color.
function line(x, y, scale) {
  const p = pixels(), chars = {"0,0,0,0,0":" ", "62,65,65,65,34":"C",
    "24,20,18,127,16":"4", "127,73,73,73,65":"E", "62,65,73,73,122":"G"};
  return Array.from({length:10}, (_, i) => {
    const glyph = [0,0,0,0,0];
    for (let c = 0; c < 5; ++c) for (let r = 0; r < 7; ++r)
      if (p[240 * (y + r * scale) + x + (6*i + c) * scale]) glyph[c] |= 1 << r;
    return chars[glyph] ?? "?";
  }).join("").trimEnd();
}
function notes(expected) {
  for (const port of [0,1,2])
    assert.deepEqual(events.filter(([p,s]) => p === port && (s & 224) === 128)
      .map(row => row.slice(1)), expected, "wrong note stream on port " + port);
}
test("SEMI reset repaints while BANK stays held", () => {
  down(0); const zero = semi();
  tap(4); tap(4); down(5); assert.equal(shift(), -1);
  assert.notDeepEqual(semi(), zero);
  down(4); up(4); up(5); assert.equal(shift(), 0);
  key(12, 90); key(12, 0); notes([[144,60,90],[128,60,0]]);
  assert.deepEqual(semi(), zero, "stale digit after reset");
  up(0);
});
for (const [label, other] of [["guide LEFT",2],["held PLAY",16]])
  test("BANK + OCTAVE under " + label, () => {
    const oct = state()[7];
    down(0); down(other); down(5);
    assert.equal(state()[7], oct, "modified OCTAVE leaked into octave selection");
    down(4); up(4); up(5); up(other); up(0);
    assert.equal(state()[7], oct); assert.equal(shift(), 0);
  });
test("guide exit with overlapping RIGHT never opens SAVE", () => {
  down(0); tap(2); up(0); assert.equal(guide(), 1);
  down(2); down(3); up(2); up(3);
  assert.ok(!guide() && patch() && state()[1] === 0, "escaped guide into page " + state()[1]);
  assert.deepEqual(events, []);
});
for (const [label, id, page] of [["STEPS",15,1],["PRESET_BROWSER",2,16]])
  test("one PATCH from " + label, () => {
    send(4,0,1); assert.equal(state()[9], 1); // distinguish an unwanted A01 reload
    const revision = e.sim_project_revision(), flash = e.sim_flash_revision();
    tap(id); assert.equal(state()[1], page); events = [];
    tap(12); tick(40);
    assert.equal(state()[1], 0); assert.equal(state()[9], 1);
    assert.equal(e.sim_project_revision(), revision); assert.equal(e.sim_flash_revision(), flash);
    assert.ok(!state()[14] && !state()[4] && !events.length, "transport, record or MIDI side effect");
    assert.ok(patch(), "returned to HOME without PATCH ON");
  });
for (const steps of [false,true]) test((steps ? "STEPS footer" : "PATCH") + " held note and chord", () => {
  if (steps) tap(15);
  const text = () => steps ? line(6,231,1) : line(8,150,2);
  const idle = text();
  key(12,90); const single = text();
  key(16,91); key(19,92); const chord = text();
  key(19,0); key(16,0); key(12,0);
  notes([[144,60,90],[144,64,91],[144,67,92],[128,67,0],[128,64,0],[128,60,0]]);
  assert.equal(text(), idle, "held text stayed after release");
  assert.equal(single, "C4", "missing C4");
  assert.equal(chord, "C C4 E4 G4", "missing chord label or held pitches");
});
for (const fromMenu of [false,true]) test("PATCH returns from drum focus" + (fromMenu ? " through PRESETS" : ""), () => {
  down(0); send(3,7,67); send(3,7,0); up(0);
  assert.ok(!patch());
  if (fromMenu) { tap(2); assert.equal(state()[1],16); }
  events=[]; tap(12); tick(40);
  assert.ok(patch()); assert.equal(state()[1],0);
  assert.ok(!state()[14] && !state()[4] && !events.length);
  key(12,85);key(12,0);
  notes([[144,60,85],[128,60,0]]);
});
test("PATCH clears pad step mode and returns pitched keys", () => {
  down(0); tap(7); up(0); assert.equal(state()[1],1);
  tap(12); assert.ok(patch());
  events=[];send(3,15,80);send(3,15,0);key(12,87);key(12,0);
  notes([[153,44,80],[137,44,0],[144,60,87],[128,60,0]]);
  down(0);tap(2);up(0);assert.equal(guide(),1);
});
// An edited voice and an active note must survive selecting a different page.
for (const [label, command] of [["MIX", 10], ["PRESETS", 2], ["STEPS", 15]]) {
  test("resume an edited slot from " + label + " while held", () => {
    send(4, 0, 1); assert.equal(state()[9], 1);
    down(0); tap(5); up(0); assert.equal(shift(), 1);
    events = [];
    key(12, 82); tap(command);
    assert.ok(!patch()); tap(12); assert.ok(patch());
    assert.equal(state()[1], 0);
    assert.equal(state()[9], 1);
    assert.equal(shift(), 1);
    key(12, 0); key(12, 82); key(12, 0);
    notes([[144,61,82],[128,61,0],[144,61,82],[128,61,0]]);
  });
}
test("80 returns including guide and SEMI while holding a chord", () => {
  const stored = e.sim_flash_revision();
  for (let i = 0; i < 80; ++i) {
    events = [];
    key(12, 93); key(16, 87); key(19, 80);
    tap([15,2,10,15][i % 4]); assert.ok(!patch()); tap(12);
    assert.ok(patch()); assert.equal(state()[1], 0);
    assert.equal(line(8,150,2), "C C4 E4 G4");
    down(0); tap(2); up(0); assert.equal(guide(), 1);
    tap(3); tap(3); tap(2); assert.equal(guide(), 0);
    down(0); tap(5); up(0); assert.equal(shift(), 1);
    down(0); down(5); down(4); up(5); up(4); up(0); assert.equal(shift(), 0);
    key(19, 0); key(16, 0); key(12, 0);
    notes([[144,60,93],[144,64,87],[144,67,80],[128,67,0],[128,64,0],[128,60,0]]);
    assert.equal(e.sim_flash_revision(), stored);
  }
});
if (failures) process.exitCode = 1;
