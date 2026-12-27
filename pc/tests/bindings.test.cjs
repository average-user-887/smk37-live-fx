/* SPDX-License-Identifier: MIT */
"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

require("../bindings.js");
const { targets, presets, validate, value, position } = globalThis.LiveBindings;
const valid = () => validate(presets[0]);

test("stable wire order and display ranges", () => {
  const ids = [
    "algorithm", "feedback", "transpose", "level", "reverb_send", "delay_send", "return",
    "reverb_time", "delay_feedback", "lfo_speed", "lfo_delay", "pitch_depth", "amp_depth",
    ...[1, 2, 3, 4, 5, 6].map(n => "op" + n + "_level"), "cutoff", "drive", "mono"
  ];
  assert.deepEqual(targets.map(t => t.id), ids);
  assert.deepEqual(targets.map(t => t.min), [1, 0, -24, ...Array(19).fill(0)]);
  assert.deepEqual(targets.map(t => t.max), [32, 7, 24, 127, 15, 15, 127, 127, 127, ...Array(10).fill(99), 127, 127, 1]);
  assert.deepEqual(targets.slice(19).map(t => t.initial), [127, 0, 0]);
  assert.deepEqual(targets.filter(t => t.scope === "global").map(t => t.id),
    ["return", "reverb_time", "delay_feedback", "cutoff", "drive"]);
  assert.deepEqual(targets.filter(t => t.scope === "track").map(t => t.id),
    ["level", "reverb_send", "delay_send", "mono"]);
  for (const t of targets) {
    assert(t.label && ["fm", "track", "global"].includes(t.scope));
    assert(Number.isInteger(t.initial) && t.initial >= t.min && t.initial <= t.max);
    assert(Object.isFrozen(t));
  }
});

test("all parameter steps are reachable, monotonic and centered like the firmware", () => {
  for (const { id, min, max } of targets) {
    const span = max - min;
    let previous = min;
    for (let p = 0; p < 128; p++) {
      const shown = value(id, p);
      assert.equal(shown, min + Math.floor((p * span + 63) / 127));
      assert(shown >= previous && shown <= previous + 1);
      previous = shown;
    }
    for (let v = min; v <= max; v++) {
      const p = position(id, v);
      assert.equal(p, Math.floor(((v - min) * 127 + Math.floor(span / 2)) / span));
      assert.equal(value(id, p), v);
    }
    assert.equal(value(id, -1), min);
    assert.equal(value(id, 128), max);
    assert.equal(position(id, min - 1), 0);
    assert.equal(position(id, max + 1), 127);
  }
  assert.equal(position("transpose", 0), 64);
});

test("poly and mono split at the MIDI midpoint and legacy assignments still load", () => {
  assert.equal(value("mono", 63), 0);
  assert.equal(value("mono", 64), 1);
  assert.equal(position("mono", 0), 0);
  assert.equal(position("mono", 1), 127);
  const old = valid();
  old.quick = ["algorithm", "feedback", "transpose", "level", "algorithm", "feedback", "transpose", "level"];
  old.fx = ["reverb_send", "delay_send", "level", "return", "reverb_send", "delay_send", "level", "return"];
  assert.deepEqual(validate(old), old);
});

test("reject non-numbers and unknown synth targets", () => {
  for (const fn of [position, value]) {
    for (const bad of [NaN, Infinity, -Infinity, false, "4", null, undefined, {}, []]) {
      assert.throws(() => fn("level", bad), TypeError);
    }
    for (const bad of ["toString", "__proto__", "level ", 0, ["level"]]) {
      assert.throws(() => fn(bad, 0), RangeError);
    }
  }
});

test("default page order, duplicate targets and fresh mutable copies", () => {
  const p = valid();
  assert.equal(p.name, "OPEN Live");
  const faders = ["cutoff", "drive", "reverb_send", "delay_send"];
  assert.deepEqual(p.quick, [...faders, "algorithm", "feedback", "mono", "level"]);
  assert.deepEqual(p.fx, [...faders, "reverb_time", "delay_feedback", "return", "level"]);
  const ids = [...p.quick, ...p.fx].map(id => targets.findIndex(t => t.id === id));
  assert.deepEqual(ids, [19, 20, 4, 5, 0, 1, 21, 3, 19, 20, 4, 5, 7, 8, 6, 3]);
  p.quick.fill("level");
  p.fx.fill("return");
  const copy = validate(p);
  copy.quick[0] = "algorithm";
  copy.fx[0] = "delay_send";
  assert.equal(p.quick[0], "level");
  assert.equal(p.fx[0], "return");
  assert.equal(valid().quick[0], "cutoff");
  assert.equal(valid().fx[0], "cutoff");
});

test("validate trims safe names and rejects malformed or unsafe profile data", () => {
  const named = name => validate({...valid(), name});
  assert.equal(named("  A-z +0_  ").name, "A-z +0_");
  assert.equal(named("A".repeat(32)).name.length, 32);
  for (const name of ["", " ", "A".repeat(33), "hi\n", "a\tb", "🎵", "a\u0000", "<x>", "a/b", {}, null]) {
    assert.throws(() => named(name));
  }
  for (const bad of [undefined, [], null, true, "{}", {}, {...valid(), version: "1"},
    {...valid(), version: 2}, {...valid(), extra: true}, {...valid(), name: undefined},
    Object.create(valid()), {...valid(), ["__proto__"]: {}}]) {
    assert.throws(() => validate(bad));
  }
  for (const page of ["quick", "fx"]) {
    for (const bad of [null, {}, "12345678", [], Array(8), Array(9).fill("level"),
      Array(7).fill("level"), Array(8).fill("LEVEL"), Array(8).fill(["level"]),
      Object.assign(Array(8).fill("level"), {payload: 1})]) {
      assert.throws(() => validate({...valid(), [page]: bad}));
    }
  }
});

test("all bundled JSON examples match the built-in profiles and cover every parameter", () => {
  const dir = path.join(__dirname, "..", "profiles");
  const read = fs.readdirSync(dir).filter(n => n.endsWith(".json")).map(n => {
    const p = JSON.parse(fs.readFileSync(path.join(dir, n), "utf8"));
    assert.deepEqual(validate(p), p);
    return p;
  });
  assert.equal(read.length, presets.length);
  for (const p of presets) {
    assert.deepEqual(read.find(one => one.name === p.name), p);
    assert(Object.isFrozen(p) && Object.isFrozen(p.quick) && Object.isFrozen(p.fx));
  }
  const covered = new Set(read.flatMap(p => [...p.quick, ...p.fx]));
  assert.deepEqual(covered, new Set(targets.map(t => t.id)));
});
