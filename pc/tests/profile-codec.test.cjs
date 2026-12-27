// SPDX-License-Identifier: MIT
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

require("../profile-codec.js");
require("../bindings.js");
const codec = globalThis.LiveProfileCodec;
const { presets, targets } = globalThis.LiveBindings;
const classic = {
  version: 1, name: "Original mapping",
  quick: ["algorithm", "feedback", "transpose", "level", "algorithm", "feedback", "transpose", "level"],
  fx: ["reverb_send", "delay_send", "level", "return", "reverb_send", "delay_send", "level", "return"]
};
const token = 0x2356;
const fromHex = str => Uint8Array.from(Buffer.from(str.replace(/ /g, ""), "hex"));
const command = fromHex("f0 7d 46 4d 02 3e 56 46 4c 0c 61 0a 00 20 00 01 03 00 04 10 30 00 41 02 03 0c 10 28 30 40 01 6e f7");
const reply = fromHex("f0 7d 46 4d 02 7e 56 46 00 18 19 42 15 00 40 00 02 06 00 08 20 60 00 02 05 06 18 20 50 60 00 03 04 f7");
const error = fromHex("f0 7d 46 4d 02 7e 56 46 41 00 13 f7");

// Independent reference packing uses a single little-endian integer instead
// of the streaming accumulator, so every group boundary is checked.
function checksum(frame) {
  frame[frame.length - 2] = (-frame.slice(1, -2).reduce((a, b) => a + b, 0)) & 127;
  return frame;
}
function reference(op, t, payload) {
  const frame = [240, 125, 70, 77, 2, op, t % 128, Math.floor(t / 128)];
  let word = payload.reduceRight((n, byte) => n * 256n + BigInt(byte), 0n);
  for (let bits = 0; bits < payload.length * 8; bits += 7) {
    frame.push(Number(word % 128n));
    word /= 128n;
  }
  return checksum([...frame, 0, 247]);
}

test("codec loads before the editor and never requests MIDI access", () => {
  const sandbox = {};
  vm.runInNewContext(fs.readFileSync(require.resolve("../profile-codec.js"), "utf8"), sandbox);
  const api = sandbox.LiveProfileCodec;
  assert.deepEqual([...api.query(1)], [...fromHex("f0 7d 46 4d 02 3e 01 00 2f f7")]);
  assert.throws(() => api.profileBytes(classic), /LiveBindings/);
  sandbox.LiveBindings = globalThis.LiveBindings;
  assert.deepEqual([...api.encode(token, classic)], [...command]);
});

test("v1 wire IDs stay aligned with the firmware table", () => {
  assert.deepEqual(targets.map(t => t.id), [
    "algorithm", "feedback", "transpose", "level", "reverb_send", "delay_send",
    "return", "reverb_time", "delay_feedback", "lfo_speed", "lfo_delay",
    "pitch_depth", "amp_depth", "op1_level", "op2_level", "op3_level",
    "op4_level", "op5_level", "op6_level", "cutoff", "drive", "mono"
  ]);
  assert.deepEqual(codec.profileBytes(presets[0]),
    Uint8Array.of(19, 20, 4, 5, 0, 1, 21, 3, 19, 20, 4, 5, 7, 8, 6, 3));
  assert.deepEqual(codec.profileBytes(classic),
    Uint8Array.of(0, 1, 2, 3, 0, 1, 2, 3, 4, 5, 3, 6, 4, 5, 3, 6));
  assert.deepEqual(codec.encode(token, classic), command);
  assert.deepEqual(codec.encode(token, { ...classic, name: "Do not transmit" }), command);
  assert.deepEqual(codec.decode(token, reply), { ...classic, name: "Device" });
});

test("all built-ins and all target IDs in every slot round-trip", () => {
  const custom = targets.map((_, shift) => {
    const ids = Array.from({ length: 16 }, (_, i) => targets[(i + shift) % targets.length].id);
    return { version: 1, name: "Test", quick: ids.slice(0, 8), fx: ids.slice(8) };
  });
  for (const profile of [...presets, ...custom]) {
    const map = [...profile.quick, ...profile.fx].map(id => targets.findIndex(t => t.id === id));
    const data = [76, 70, 88, 1, ...map];
    for (const t of [1, 127, 128, 16383]) {
      assert.deepEqual([...codec.query(t)], reference(62, t, []));
      assert.deepEqual([...codec.encode(t, profile)], reference(62, t, data));
      assert.deepEqual(codec.decode(t, reference(126, t, [0, ...data])),
        { ...profile, name: "Device" });
    }
  }
});

test("invalid profiles and non-integer or out-of-range request tokens are rejected", () => {
  for (const t of [0, -1, 16384, NaN, 1.5, "12", null, undefined]) {
    assert.throws(() => codec.query(t), RangeError);
    assert.throws(() => codec.encode(t, classic), RangeError);
    assert.throws(() => codec.decode(t, reply), RangeError);
  }
  for (const bad of [null, {}, { ...classic, version: 2 }, { ...classic, name: "" },
    { ...classic, quick: new Array(8) }, { ...classic, fx: Array(8).fill("unknown") },
    { ...classic, fx: [] }, { ...classic, extra: 1 }]) {
    assert.throws(() => codec.encode(token, bad));
    assert.throws(() => codec.profileBytes(bad));
  }
});

test("no partial, corrupted, stale, unrelated, or non-7-bit reply is accepted", () => {
  assert.throws(() => codec.decode(token + 1, reply), /token/);
  for (const bad of [null, "frame", Uint16Array.from(reply), reply.slice(1), [...reply, 0],
    reference(62, token, [0, 76, 70, 88, 1, ...Array(16).fill(0)])]) {
    assert.throws(() => codec.decode(token, bad));
  }
  for (let i = 0; i < reply.length; i++) {
    const frame = reply.slice();
    frame[i] ^= 1;
    assert.throws(() => codec.decode(token, frame));
  }
  for (const byte of [-1, 128, 255, 0.1, "0", NaN, undefined]) {
    const frame = [...reply];
    frame[8] = byte;
    assert.throws(() => codec.decode(token, frame));
  }
});

test("valid checksums cannot hide bad status, padding, signature, version or assignments", () => {
  assert.throws(() => codec.decode(token, error), e => e.status === 65);
  const badPadding = error.slice();
  badPadding[9] |= 2;
  assert.throws(() => codec.decode(token, checksum(badPadding)), /padding/);
  const map = Array(16).fill(0);
  for (const bad of [[0], [1, 76, 70, 88, 1, ...map], [0, 76, 69, 88, 1, ...map],
    [0, 76, 70, 88, 2, ...map], [0, 76, 70, 88, 1, targets.length, ...map.slice(1)],
    [0, 76, 70, 88, 1, ...map.slice(1), 255]]) {
    assert.throws(() => codec.decode(token, reference(126, token, bad)));
  }
});
