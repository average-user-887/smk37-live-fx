/* SPDX-License-Identifier: MIT */
(() => {
  "use strict";

  // Position conversion uses the editor's visible units, including one-based
  // algorithms and signed semitones. Initial values are offline examples only.
  // The target index is the version 1 wire ID. Append new targets without reordering.
  const targets = [
    ["algorithm",      "Algorithm",       1,  32, "",    1, "fm"],
    ["feedback",       "Feedback",        0,   7, "",    2, "fm"],
    ["transpose",      "Transpose",     -24,  24, "st",  0, "fm"],
    ["level",          "Track level",     0, 127, "",   96, "track"],
    ["reverb_send",    "Reverb send",     0,  15, "",    4, "track"],
    ["delay_send",     "Delay send",      0,  15, "",    2, "track"],
    ["return",         "FX return",       0, 127, "",   64, "global"],
    ["reverb_time",    "Reverb time",     0, 127, "",   64, "global"],
    ["delay_feedback", "Delay feedback",  0, 127, "",   48, "global"],
    ["lfo_speed",      "LFO speed",       0,  99, "",   35, "fm"],
    ["lfo_delay",      "LFO delay",       0,  99, "",    0, "fm"],
    ["pitch_depth",    "Pitch depth",     0,  99, "",    0, "fm"],
    ["amp_depth",      "Amp depth",       0,  99, "",    0, "fm"],
    ...[1, 2, 3, 4, 5, 6].map(n => [`op${n}_level`, `Op ${n} level`, 0, 99, "", 70, "fm"]),
    ["cutoff",         "Cutoff",          0, 127, "",  127, "global"],
    ["drive",          "Drive",           0, 127, "",    0, "global"],
    ["mono",           "Poly / Mono (FM)",0,   1, "",    0, "track"]
  ].map(([id, label, min, max, unit, initial, scope]) =>
    Object.freeze({id, label, min, max, unit, initial, scope})
  );
  const byId = new Map(targets.map(target => [target.id, target]));

  function targetFor(id) {
    const target = byId.get(id);
    if (!target) throw new RangeError("Unknown synth parameter.");
    return target;
  }

  function scale(input, lower, upper, outLower, outUpper) {
    if (!Number.isFinite(input)) throw new TypeError("Expected a finite number.");
    const bounded = Math.min(upper, Math.max(lower, Math.round(input)));
    return outLower + Math.round((bounded - lower) * (outUpper - outLower) / (upper - lower));
  }

  function value(id, position) {
    const {min, max} = targetFor(id);
    return scale(position, 0, 127, min, max);
  }

  function position(id, displayValue) {
    const {min, max} = targetFor(id);
    return scale(displayValue, min, max, 0, 127);
  }

  // Bindings are always ordered F1–F4, then K1–K4. Two controls can share
  // a target. Preserve that order and never coerce unknown IDs or versions.
  function readPage(page, key) {
    if (!Array.isArray(page) || page.length !== 8 || Reflect.ownKeys(page).length !== 9) {
      throw new TypeError(`${key} requires four faders and four knobs.`);
    }
    return Array.from({length: 8}, (_, i) => {
      const id = Object.getOwnPropertyDescriptor(page, i)?.value;
      if (!byId.has(id)) throw new RangeError(`Unknown parameter at ${key} control ${i + 1}.`);
      return id;
    });
  }

  function validate(profile) {
    const keys = ["version", "name", "quick", "fx"];
    if (!profile || typeof profile !== "object" || Array.isArray(profile) ||
        Reflect.ownKeys(profile).length !== keys.length ||
        keys.some(key => Object.getOwnPropertyDescriptor(profile, key)?.value === undefined)) {
      throw new TypeError("A profile requires exactly version, name, quick and fx.");
    }
    if (profile.version !== 1) throw new RangeError("Only profile version 1 is supported.");
    if (typeof profile.name !== "string" || /[^A-Za-z0-9 +_-]/.test(profile.name)) {
      throw new TypeError("Use letters A–Z, digits, spaces, +, _ or - in the name.");
    }
    const name = profile.name.trim();
    if (!name || name.length > 32) throw new RangeError("Use a name of 1–32 characters.");
    return {version: 1, name, quick: readPage(profile.quick, "quick"), fx: readPage(profile.fx, "fx")};
  }

  const presets = [
    {
      version: 1, name: "OPEN Live",
      quick: ["cutoff", "drive", "reverb_send", "delay_send", "algorithm", "feedback", "mono", "level"],
      fx: ["cutoff", "drive", "reverb_send", "delay_send", "reverb_time", "delay_feedback", "return", "level"]
    },
    {
      version: 1, name: "Operator Mix",
      quick: ["op1_level", "op2_level", "op3_level", "op4_level", "op5_level", "op6_level", "algorithm", "feedback"],
      fx: ["reverb_send", "delay_send", "level", "return", "reverb_time", "delay_feedback", "level", "return"]
    },
    {
      version: 1, name: "Motion Lab",
      quick: ["lfo_speed", "lfo_delay", "pitch_depth", "amp_depth", "algorithm", "feedback", "transpose", "level"],
      fx: ["reverb_send", "delay_send", "reverb_time", "delay_feedback", "level", "return", "reverb_send", "delay_send"]
    },
    {
      version: 1, name: "Stage Mix",
      quick: ["level", "reverb_send", "delay_send", "return", "algorithm", "feedback", "transpose", "lfo_speed"],
      fx: ["reverb_time", "delay_feedback", "level", "return", "reverb_send", "delay_send", "level", "return"]
    }
  ].map(record => {
    const p = validate(record);
    Object.freeze(p.quick);
    Object.freeze(p.fx);
    return Object.freeze(p);
  });

  globalThis.LiveBindings = Object.freeze({
    targets: Object.freeze(targets), presets: Object.freeze(presets), validate, value, position
  });
})();
