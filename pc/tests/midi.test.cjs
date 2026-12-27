// SPDX-License-Identifier: MIT
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const script = fs.readFileSync(path.join(__dirname, '../midi.js'), 'utf8');

function deferred() {
  let resolve, reject;
  const promise = new Promise((ok, fail) => { resolve = ok; reject = fail; });
  return { promise, resolve, reject };
}

function input(id, name, opening) {
  return {
    id, name, state: 'connected', connection: 'closed',
    opens: 0, closes: 0, onmidimessage: null,
    async open() {
      this.opens++;
      if (opening) await opening.promise;
      this.connection = 'open';
      return this;
    },
    async close() {
      this.closes++;
      this.connection = 'closed';
      return this;
    },
    emit(...bytes) { this.onmidimessage?.({ data: Uint8Array.from(bytes) }); }
  };
}

function session(...ports) {
  return {
    inputs: new Map(ports.map(port => [port.id, port])),
    get outputs() { throw new Error('Output access is forbidden'); },
    onstatechange: null,
    changed() { return this.onstatechange?.(); }
  };
}

function simulate(grant, secure = true) {
  const requests = [], changes = [], messages = [];
  const navigator = { userActivation: { isActive: true } };
  if (grant) navigator.requestMIDIAccess = options => {
    requests.push({ ...options });
    return grant();
  };
  const env = vm.createContext({ navigator, isSecureContext: secure, queueMicrotask });
  vm.runInContext(script, env);
  const midi = env.LiveMidi.create({
    onMessage(data, source) { messages.push([Array.from(data), source]); },
    onChange(state) { changes.push(structuredClone(state)); }
  });
  return { midi, requests, messages, changes, navigator, state: () => changes.at(-1) };
}

test('no startup permission, no automatic retry, explicit gesture required', async () => {
  const sim = simulate(() => { throw new Error('private OS details'); });
  await Promise.resolve();
  assert.deepEqual(sim.state(), {
    supported: true, connected: false, inputs: [], selected: '', error: ''
  });
  await sim.midi.select('unknown');
  sim.navigator.userActivation.isActive = false;
  await sim.midi.connect();
  assert.equal(sim.requests.length, 0);
  assert.match(sim.state().error, /Click/);
  sim.navigator.userActivation.isActive = true;
  await sim.midi.connect();
  assert.deepEqual(sim.requests, [{ sysex: false }]);
  assert.equal(sim.state().connected, false);
  assert.match(sim.state().error, /permissions/);
  assert.doesNotMatch(sim.state().error, /private/);
  sim.midi.disconnect();
  assert.equal(sim.state().error, '');
});

test('unsupported and insecure contexts never request MIDI', async () => {
  for (const sim of [simulate(null), simulate(() => session(), false)]) {
    await sim.midi.connect();
    assert.equal(sim.state().supported, false);
    assert.equal(sim.requests.length, 0);
    assert.ok(sim.state().error);
  }
});

test('SMK primary port wins regardless of enumeration order, only channel bytes and reset pass', async () => {
  const primary = input('main', 'SMK-37 Pro Midi');
  const secondary = input('aux', 'MIDIIN2 (SMK-37 Pro Midi)');
  const third = input('third', 'MIDIIN3 (SMK-37 Pro Midi)');
  const other = input('other', 'Keyboard');
  const access = session(other, third, secondary, primary);
  const sim = simulate(() => access);
  await sim.midi.connect();
  await sim.midi.connect();
  assert.equal(sim.requests.length, 1);
  assert.equal(sim.state().selected, 'main');
  assert.equal(sim.state().inputs.length, 4);
  assert.equal(other.opens + secondary.opens + third.opens, 0);
  primary.emit(0x91, 60, 127);
  primary.emit(0xb1, 64, 0);
  primary.emit(0xd0, 24);
  primary.emit(0xff);
  for (const packet of [[], [0xf8], [0xf0, 1, 0xf7], [0x90], [0x90, 60, 255], [3, 5, 6]]) {
    primary.emit(...packet);
  }
  assert.deepEqual(sim.messages, [
    [[0x91, 60, 127], 'midi'], [[0xb1, 64, 0], 'midi'], [[0xd0, 24], 'midi'], [[0xff], 'midi']
  ]);
  const stale = primary.onmidimessage;
  const before = sim.changes.length;
  await sim.midi.select('aux');
  assert.deepEqual(sim.changes.slice(before).map(s => s.selected), ['', 'aux']);
  assert.equal(primary.closes, 1);
  stale({ data: [0x90, 12, 127] });
  assert.equal(sim.messages.length, 4);
  sim.midi.disconnect();
  assert.equal(secondary.onmidimessage, null);
  assert.equal(access.onstatechange, null);
  assert.equal(sim.state().selected, '');
  assert.equal(sim.state().connected, false);
});

test('ambiguous devices require a choice, blank explicitly opts out', async () => {
  const a = input('a', 'Synth A'), b = input('b', 'Synth B');
  const access = session(a, b);
  const sim = simulate(() => access);
  await sim.midi.connect();
  assert.equal(sim.state().selected, '');
  assert.equal(a.opens + b.opens, 0);
  await sim.midi.select('bad');
  assert.ok(sim.state().error);
  await sim.midi.select('a');
  assert.equal(sim.state().selected, 'a');
  await sim.midi.select('');
  access.inputs.delete('b');
  await access.changed();
  assert.equal(sim.state().selected, '');
  assert.equal(a.opens, 1);
});

test('removal releases notes without taking an unrelated input, same ID can return', async () => {
  const access = session();
  const sim = simulate(() => access);
  await sim.midi.connect();
  assert.equal(sim.state().connected, true);
  assert.equal(sim.state().selected, '');
  const main = input('one', 'SMK-37 Pro Midi');
  access.inputs.set('one', main);
  await access.changed();
  assert.equal(sim.state().selected, 'one');
  main.state = 'disconnected';
  const second = input('two', 'Other controller');
  access.inputs.set('two', second);
  await access.changed();
  assert.equal(sim.state().selected, '');
  assert.deepEqual(sim.state().inputs, [{ id: 'two', name: 'Other controller' }]);
  assert.equal(second.opens, 0);
  assert.equal(main.onmidimessage, null);
  const replacement = input('one', 'SMK-37 Pro Midi');
  access.inputs.set('one', replacement);
  await access.changed();
  await access.changed();
  assert.equal(sim.state().selected, 'one');
  assert.equal(replacement.opens, 1);
  replacement.connection = 'closed';
  await access.changed();
  assert.equal(sim.state().selected, '');
  assert.match(sim.state().error, /closed/i);
});

test('out-of-order permission grants and disconnect invalidate stale listeners', async () => {
  const first = deferred(), second = deferred(), third = deferred();
  const queue = [first, second, third];
  const sim = simulate(() => queue.shift().promise);
  const stale = sim.midi.connect();
  const recent = sim.midi.connect();
  const old = session(input('old', 'Old')), fresh = session(input('fresh', 'New'));
  second.resolve(fresh);
  await recent;
  first.resolve(old);
  await stale;
  assert.equal(sim.state().selected, 'fresh');
  assert.equal(old.inputs.get('old').opens, 0);
  const oldListener = fresh.onstatechange;
  sim.midi.disconnect();
  const pending = sim.midi.connect();
  sim.midi.disconnect();
  third.resolve(old);
  await pending;
  await oldListener();
  assert.equal(sim.state().connected, false);
  assert.equal(old.onstatechange, null);
});

test('an unfinished open cannot claim a later selection or survive disconnect', async () => {
  const gate = deferred(), a = input('a', 'SMK-37 Pro Midi', gate), b = input('b', 'Keys');
  const access = session(a, b);
  const sim = simulate(() => access);
  const started = sim.midi.connect();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(a.opens, 1);
  await sim.midi.select('b');
  gate.resolve();
  await started;
  assert.equal(sim.state().selected, 'b');
  assert.equal(a.onmidimessage, null);
  assert.equal(a.connection, 'closed');
  const late = deferred(), c = input('c', 'Late', late);
  access.inputs.set('c', c);
  const opening = sim.midi.select('c');
  sim.midi.disconnect();
  late.resolve();
  await opening;
  assert.equal(c.connection, 'closed');
  assert.equal(c.onmidimessage, null);
  assert.equal(sim.state().connected, false);
});

test('port rejection is recoverable and never displays native error text', async () => {
  const gate = deferred(), p = input('p', 'Only input', gate);
  const access = session(p), sim = simulate(() => access);
  const started = sim.midi.connect();
  gate.reject(new Error('private driver failure'));
  await started;
  assert.equal(sim.state().selected, '');
  assert.match(sim.state().error, /open/);
  assert.doesNotMatch(sim.state().error, /private/);
  const good = input('p', 'Only input');
  access.inputs.set('p', good);
  await access.changed();
  assert.equal(good.opens, 0);
  await sim.midi.select('p');
  assert.equal(sim.state().selected, 'p');
  assert.equal(sim.state().error, '');
});
