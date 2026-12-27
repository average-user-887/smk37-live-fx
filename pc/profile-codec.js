// SPDX-License-Identifier: MIT
// Live FX profile protocol v1. This codec has no MIDI access. Its caller owns
// the request queue and must use a fresh token for each new request.
(function (root) {
  "use strict";

  const HEADER = [0xf0, 0x7d, 0x46, 0x4d, 0x02];
  const COMMAND = 0x3e;
  const SIGNATURE = [0x4c, 0x46, 0x58, 1]; // "LFX" and the map version
  const PAGE_SIZE = 8;
  const MAP_SIZE = PAGE_SIZE * 2;
  const ERROR_BYTES = 1;
  const REPLY_BYTES = 1 + SIGNATURE.length + MAP_SIZE;
  const frameSize = count => 10 + Math.ceil(count * 8 / 7);

  function checkToken(token) {
    if (!Number.isInteger(token) || token < 1 || token > 0x3fff) {
      throw new RangeError("Expected a request token from 1 to 16383");
    }
  }

  function bindings() {
    const api = root.LiveBindings;
    if (!api || typeof api.validate !== "function" || !Array.isArray(api.targets)) {
      throw new Error("Load LiveBindings before using profiles");
    }
    const ids = api.targets.map(t => t.id);
    if (!ids.length || ids.length > 256 || new Set(ids).size !== ids.length ||
        ids.some(id => typeof id !== "string" || !id)) {
      throw new Error("Invalid target catalog");
    }
    return { api, ids };
  }

  function profileBytes(profile) {
    const { api, ids } = bindings();
    const clean = api.validate(profile);
    const slots = [...clean.quick, ...clean.fx]; // F1..4 then K1..4 on each page
    if (slots.length !== MAP_SIZE) throw new RangeError("Expected 16 assignments");
    return Uint8Array.from(slots, id => {
      const index = ids.indexOf(id);
      if (index < 0) throw new RangeError("Unknown binding");
      return index;
    });
  }

  // Pack least significant bits first, carrying at most 14 bits between steps.
  function request(token, payload) {
    checkToken(token);
    const frame = [...HEADER, COMMAND, token & 127, token >> 7];
    let value = 0, bits = 0;
    for (const byte of payload) {
      value |= byte << bits;
      bits += 8;
      while (bits >= 7) {
        frame.push(value & 127);
        value >>= 7;
        bits -= 7;
      }
    }
    if (bits) frame.push(value);
    const sum = frame.slice(1).reduce((total, byte) => total + byte, 0);
    frame.push((-sum) & 127, 0xf7);
    return Uint8Array.from(frame);
  }

  function query(token) {
    return request(token, []);
  }

  function encode(token, profile) {
    return request(token, [...SIGNATURE, ...profileBytes(profile)]);
  }

  function decode(token, reply) {
    checkToken(token);
    if (!(reply instanceof Uint8Array) && !Array.isArray(reply)) {
      throw new TypeError("Expected one complete SysEx frame");
    }
    const n = reply.length;
    if (n !== frameSize(ERROR_BYTES) && n !== frameSize(REPLY_BYTES)) {
      throw new RangeError("Invalid reply length");
    }
    if (HEADER.some((byte, i) => byte !== reply[i]) ||
        reply[5] !== (COMMAND | 0x40) || reply[n - 1] !== 0xf7) {
      throw new Error("Unexpected Live FX reply header or terminator");
    }
    let sum = 0;
    for (let i = 1; i < n - 1; i++) {
      const byte = reply[i];
      if (!Number.isInteger(byte) || byte < 0 || byte > 127) {
        throw new RangeError("Invalid MIDI data byte");
      }
      sum += byte;
    }
    if (sum & 127) throw new Error("Invalid reply checksum");
    if (token !== (reply[6] | (reply[7] << 7))) throw new Error("Mismatched reply token");

    const bytes = [];
    let value = 0, bits = 0;
    for (let i = 8; i < n - 2; i++) {
      value |= reply[i] << bits;
      bits += 7;
      if (bits >= 8) {
        bytes.push(value & 255);
        value >>= 8;
        bits -= 8;
      }
    }
    if (value || bits >= 7) throw new Error("Noncanonical reply padding");
    if (bytes[0]) {
      const error = new Error("Profile request rejected (status " + bytes[0] + ")");
      error.status = bytes[0];
      throw error;
    }
    if (bytes.length !== REPLY_BYTES || SIGNATURE.some((b, i) => b !== bytes[i + 1])) {
      throw new Error("Expected Live FX profile v1");
    }
    const { api, ids } = bindings();
    const slots = bytes.slice(1 + SIGNATURE.length).map(index => {
      if (index >= ids.length) throw new RangeError("Unknown device binding");
      return ids[index];
    });
    return api.validate({
      version: 1, name: "Device",
      quick: slots.slice(0, PAGE_SIZE), fx: slots.slice(PAGE_SIZE)
    });
  }

  root.LiveProfileCodec = Object.freeze({ query, encode, decode, profileBytes });
})(globalThis);
