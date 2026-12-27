// SPDX-License-Identifier: MIT
// Standalone Web MIDI input. Permission is requested only by connect().
(() => {
  'use strict';

  function preferred(ports) {
    const model = ports.filter(port => /\bsmk[ _-]?37[ _-]?pro\b/i.test(port.name));
    const primary = model.filter(port =>
      !/\bmidi\s*in\s*[2-9]\b|\b(?:midi|port|in)\s*[2-9]\s*$/i.test(port.name));
    if (primary.length === 1) return primary[0];
    if (ports.length === 1) return ports[0];
    return null;
  }

  function isMusicalMessage(data) {
    if (data?.length === 1 && data[0] === 0xff) return true; // MIDI System Reset
    if (!data || !Number.isInteger(data[0]) || data[0] < 0x80 || data[0] >= 0xf0) return false;
    const length = (data[0] & 0xe0) === 0xc0 ? 2 : 3;
    if (data.length !== length) return false;
    for (let i = 1; i < length; i++) {
      if (!Number.isInteger(data[i]) || data[i] < 0 || data[i] > 127) return false;
    }
    return true;
  }

  function create({ onMessage = () => {}, onChange = () => {} } = {}) {
    const browser = globalThis.navigator;
    const supported = globalThis.isSecureContext !== false &&
      typeof browser?.requestMIDIAccess === 'function';
    let access = null, binding = null, generation = 0, error = '';
    // undefined allows an initial automatic choice. '' is an explicit opt-out.
    let wanted;

    function ports() {
      return access ? [...access.inputs.values()].filter(p => p.state !== 'disconnected') : [];
    }

    function notify() {
      onChange({
        supported, connected: !!access, error,
        inputs: ports().map(p => ({ id: p.id, name: p.name || 'Unnamed MIDI input' })),
        selected: binding?.ready ? binding.port.id : ''
      });
    }

    function release(old) {
      if (!old) return;
      const { port, receive } = old;
      if (port.onmidimessage === receive) port.onmidimessage = null;
      // Some platforms reject close() when the USB cable has already gone.
      try { Promise.resolve(port.close()).catch(() => {}); } catch { /* removed */ }
    }

    async function refresh() {
      const list = ports();
      const port = wanted === undefined ? preferred(list) : list.find(p => p.id === wanted);
      if (port && binding?.port === port) {
        if (binding.ready && port.connection === 'closed') {
          wanted = '';
          error = 'Input closed. Choose a MIDI input to retry.';
          return refresh();
        }
        notify();
        return;
      }
      if (port) wanted = port.id;
      const old = binding;
      const next = binding = port ? { port, ready: false } : null;
      release(old);
      // Always release the previous source's notes before consuming a new input.
      notify();
      if (!next || next !== binding) return;
      try {
        await port.open();
        if (next !== binding) {
          if (binding?.port !== port) release(next);
          return;
        }
        if (port.state === 'disconnected') return refresh();
        next.receive = event => {
          if (binding !== next || port.state === 'disconnected') return;
          if (isMusicalMessage(event.data)) onMessage(event.data, 'midi');
        };
        port.onmidimessage = next.receive;
        next.ready = true;
      } catch {
        if (binding !== next) return;
        binding = null;
        wanted = '';
        error = 'Could not open this MIDI input. Close other MIDI apps and retry.';
        release(next);
      }
      notify();
    }

    async function connect() {
      if (access) return;
      if (!supported) {
        error = 'Web MIDI requires a compatible browser in a secure context.';
        return notify();
      }
      if (browser.userActivation?.isActive === false) {
        error = 'Click Connect to allow MIDI input.';
        return notify();
      }
      const request = ++generation;
      error = '';
      let granted;
      try {
        granted = await browser.requestMIDIAccess({ sysex: false });
      } catch {
        if (request !== generation) return;
        error = 'MIDI access unavailable. Check your browser permissions and try again.';
        return notify();
      }
      if (request !== generation) return;
      access = granted;
      access.onstatechange = () => {
        if (request === generation) return refresh();
      };
      return refresh();
    }

    function select(id) {
      if (!access) return Promise.resolve();
      const valid = ports().some(port => port.id === id);
      wanted = valid ? id : '';
      error = id && !valid ? 'That input is unavailable. Choose another input.' : '';
      return refresh();
    }

    function disconnect() {
      generation++;
      if (access) access.onstatechange = null;
      const old = binding;
      access = binding = null;
      wanted = undefined;
      error = '';
      release(old);
      notify();
    }

    queueMicrotask(() => { if (!generation) notify(); });
    return { connect, select, disconnect };
  }

  globalThis.LiveMidi = { create };
})();
