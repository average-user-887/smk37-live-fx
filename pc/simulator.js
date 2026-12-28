// SPDX-License-Identifier: MIT
// Adapter for a trusted, locally built SMK37 Live FX simulator. All commands,
// including the profile handshake, stay inside a fresh WASM instance.
(() => {
  "use strict";

  const pages = { quick: { button: 13, id: 15 }, fx: { button: 14, id: 10 } };
  const SIZE = 240;
  const USB = 1; // The simulator's in-memory USB queue only.
  const required = [
    "_initialize", "sim_boot", "sim_render", "sim_state", "sim_smk37",
    "sim_smk37_state", "sim_panic", "sim_pixels", "sim_frame_revision",
    "sim_export", "sim_file", "sim_midi_capture", "sim_midi_output", "sim_midi_from"
  ];

  function integer(value, low, high, name) {
    if (!Number.isInteger(value) || value < low || value > high) {
      throw new RangeError(name + " must be an integer from " + low + " to " + high);
    }
    return value;
  }

  function checkPage(page) {
    if (page !== "quick" && page !== "fx" && page !== "patch") throw new RangeError("Choose quick, fx or patch");
  }

  // Read only the exported OPEN v4 project record (app/instrument.h).
  // This avoids relying on the linker addresses of any engine globals.
  function readValues(vm, track, slots, flags) {
    if (vm.sim_export() !== 0) throw new Error("Cannot read the simulated project");
    const data = new Uint8Array(vm.memory.buffer, vm.sim_file(), 4064);
    const presets = 8 * 64 * 4; // Eight tracks of four-byte sequencer steps.
    const preset = presets + track * 223;
    const fx = presets + 8 * 223 + 16;
    if (data[fx + 4] !== 4 || data[preset] !== 0) {
      throw new Error("Expected an OPEN v4 project with an FM voice");
    }
    const patch = preset + 11;
    const sends = data[patch + 209];
    const fields = {
      algorithm: data[patch + 134] + 1, feedback: data[patch + 135],
      transpose: data[patch + 144] - 24, level: data[preset + 1],
      reverb_send: sends & 15, delay_send: sends >> 4, return: data[fx + 3],
      reverb_time: data[fx], delay_feedback: data[fx + 2],
      cutoff: flags === null ? null : flags & 127,
      drive: flags === null ? null : (flags >> 8) & 127,
      mono: flags === null ? data[preset + 10] : (flags >> 24) & 1,
      lfo_speed: data[patch + 137], lfo_delay: data[patch + 138],
      pitch_depth: data[patch + 139], amp_depth: data[patch + 140]
    };
    for (let op = 1; op <= 6; op++) {
      fields["op" + op + "_level"] = data[patch + (6 - op) * 21 + 16];
    }
    return slots.map(id => fields[id] ?? null);
  }

  function makeLCD(canvas) {
    if (!canvas) return () => {};
    canvas.width = canvas.height = SIZE;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas 2D is unavailable");
    const image = ctx.createImageData(SIZE, SIZE);
    let revision;
    return vm => {
      if (!vm) {
        ctx.clearRect(0, 0, SIZE, SIZE);
        revision = undefined;
        return;
      }
      const next = vm.sim_frame_revision();
      if (next === revision) return;
      const rgb = new Uint16Array(vm.memory.buffer, vm.sim_pixels(), SIZE * SIZE);
      const rgba = image.data;
      for (let i = 0, j = 0; i < rgb.length; i++, j += 4) {
        const c = rgb[i];
        rgba[j] = (c >> 11) * 255 / 31;
        rgba[j + 1] = ((c >> 5) & 63) * 255 / 63;
        rgba[j + 2] = (c & 31) * 255 / 31;
        rgba[j + 3] = 255;
      }
      ctx.putImageData(image, 0, 0);
      revision = next;
    };
  }

  function create({ canvas, onChange = () => {}, onError = () => {} } = {}) {
    const draw = makeLCD(canvas);
    let vm, bindings, codec, timer, epoch = 0, serial = 0;
    let pagedPatch = false;
    let page = "quick", profile = null, heldPedal = false, failure = "";
    let portMask = 7; // Virtual DIN, USB and BLE, independent of Web MIDI.
    let shiftHeld = false;
    const keys = new Set();
    const heldPads = new Set();
    const monitor = globalThis.LiveAudio?.create({
      render() {
        const address = vm.sim_render();
        return new Float32Array(vm.memory.buffer, address, 256);
      },
      held: () => keys.size > 0 || heldPads.size > 0 || heldPedal,
      draw: () => draw(vm),
      changed: () => { if (vm && profile) publish(); }
    });

    const arrows=()=>typeof vm?.sim_panel_stat==="function";
    function guidePage() {
      if (arrows()) return vm.sim_panel_stat(7);
      const panel=vm.sim_live_panel()>>>0;
      return (panel&3)|((panel>>>24)&4);
    }
    function closeHelp() { if (arrows() && guidePage()) tap(0); }
    function releaseShift() {
      if (!shiftHeld) return;
      send(0,0,0);
      shiftHeld=false;
      // The editor previews the held track colors. A short mouse press
      // must not leave the tap-to-open guide covering the next control.
      closeHelp();
    }
    function checkReady(keepShift = false) {
      if (!vm) throw new Error("Load the Live FX simulator first");
      // A held help preview must never turn a normal edit into a binding.
      if (!keepShift) releaseShift();
    }
    function step(blocks) {
      // In an audible session only the audio scheduler advances DSP time.
      // Events still pass through the synchronous OPEN control callback.
      if (monitor?.playing()) return;
      for (let i = 0; i < blocks; i++) vm.sim_render();
    }
    function send(kind, index, value) {
      if (vm.sim_smk37(kind, index, value)) throw new Error("Simulator refused panel input");
      step(14);
    }
    function patchFlags() {
      return vm.sim_live_effects ? vm.sim_live_effects() >>> 0 : null;
    }
    function tap(button) {
      send(0, button, 1);
      send(0, button, 0);
    }
    // These are physical SMK-37 Pro button IDs, not browser key codes.
    // Always release the modifier, including on an unsuccessful second tap.
    function withButton(id, action) {
      send(0, id, 1);
      try { action(); }
      finally { send(0, id, 0); }
    }
    function checkPanel(needsPatch = true) {
      checkReady();
      if (!vm.sim_live_panel) throw new Error("Updated virtual panel unavailable");
      if (needsPatch && page !== "patch") throw new Error("Turn PATCH on first");
    }
    function changePage(next) {
      checkPage(next);
      const current = () => new Uint8Array(vm.memory.buffer, vm.sim_state(), 2)[1];
      // Physical taps keep held keys sounding across navigation.
      if (next === "patch" && !vm.sim_live_effects) {
        throw new Error("PATCH requires the updated Live FX simulator");
      }
      const latched = () => !!(patchFlags() & (1 << 16));
      if (arrows()) {
        closeHelp();
        if (next === "patch") tap(12);
        else if (current() !== pages[next].id || (next==="fx" && vm.sim_panel_stat(4))) {
          if(next==="fx" && vm.sim_panel_stat(4)===2)tap(12);
          tap(pages[next].button);
        }
      } else if (latched() !== (next === "patch")) tap(12);
      if (next === "patch") {
        if (!latched()) throw new Error("Simulator did not enter PATCH");
      } else {
        if (current() !== pages[next].id) tap(pages[next].button);
        if (latched() || current() !== pages[next].id) throw new Error("Simulator page switch failed");
      }
      page = next;
    }
    function exchange(next) {
      serial = (serial % 16383) + 1;
      const request = next ? codec.encode(serial, next) : codec.query(serial);
      vm.sim_midi_capture(1);
      try {
        new Uint8Array(vm.memory.buffer, vm.sim_file(), request.length).set(request);
        if (vm.sim_midi_from(USB, request.length)) throw new Error("Virtual USB rejected profile");
        step(14);
        for (let i = 0; i < 64; i++) {
          const packet = vm.sim_midi_output();
          if (!packet) break;
          if ((packet >> 8) !== USB) continue;
          const frame = new Uint8Array(vm.memory.buffer, vm.sim_file(), packet & 255);
          if (frame[0] === 0xf0 && frame[5] === 0x7e) return codec.decode(serial, frame);
        }
        throw new Error("No Live FX profile reply from the simulator");
      } finally {
        vm.sim_midi_capture(0);
      }
    }
    function applyProfile(next) {
      const checked = bindings.validate(next);
      const ids = codec.profileBytes(checked);
      if (!vm.sim_live_effects && ids.some(id => id >= 19)) {
        throw new Error("This profile needs a simulator with cutoff, drive and mono support");
      }
      const verify = reply => {
        if (codec.profileBytes(reply).some((id, i) => id !== ids[i])) {
          throw new Error("Simulator profile readback mismatch");
        }
      };
      // Profile readback uses the simulator's internal USB queue. If the
      // user turned its link off, restore that choice before publishing.
      const bridge = !(portMask & 2);
      if (bridge) vm.sim_midi_ports(portMask | 2, 0);
      try {
        if (arrows()) {
          const sound=page==="patch" && (vm.sim_live_panel() & (1<<27));
          const guide=guidePage();
          closeHelp();
          tap(12); tap(14);
          for(let i=0;i<3;i++)tap(3);
          try {
            if (vm.sim_panel_stat(4)!==3) throw new Error("Cannot reach PATCH FADER assignments");
            withButton(1,()=>verify(exchange(checked)));
          } finally {
            changePage(page);
            if (sound) tap(3);
            if (guide) {
              tap(0);
              for(let i=1;i<guide;i++)tap(3);
            }
          }
        } else {
          withButton(0,()=>withButton(1,()=>verify(exchange(checked))));
        }
        verify(exchange());
        profile = checked;
      } finally {
        if (bridge) {
          vm.sim_midi_ports(portMask, 0);
          step(14);
        }
      }
    }
    function snapshot() {
      const state = {
        audible: false, audioBusy: false, audioAvailable: false, audioError: "",
        ...monitor?.snapshot(),
        ready: !!vm, page, profile: profile && bindings.validate(profile),
        notes: Array.from(keys).sort((a, b) => a - b), pedal: heldPedal, error: failure,
        pickup: Array(4).fill(false), targets: Array(4).fill(null), values: Array(8).fill(null),
        screen: "", program: null, daw: false, latched: false, patchAvailable: false,
        portsAvailable: typeof vm?.sim_midi_ports === "function", shiftHeld,
        panelAvailable: typeof vm?.sim_live_panel === "function",
        pagedPatch, guidePages: vm?.sim_live_guide_pages?.() || (pagedPatch ? 4 : 3), soundPage: false, master: null, guidePage: 0, keyShift: 0, lastPad: null, padColors: [],
        heldPads: Array.from(heldPads).sort((a, b) => a - b),
        usb: !!vm && !!(portMask & 2), ble: !!vm && !!(portMask & 4)
      };
      state.audioAvailable = state.audioAvailable && !!vm && vm.sim_block_frames?.() === 128;
      if (!vm) return state;
      const [track, id] = new Uint8Array(vm.memory.buffer, vm.sim_state(), 2);
      const flags = patchFlags();
      state.patchAvailable = flags !== null;
      state.latched = !!(flags & (1 << 16));
      state.daw = !!(flags & (1 << 25));
      const patch = page === "patch";
      if (track >= 8 || state.latched !== patch || (!patch && id !== pages[page].id)) {
        throw new Error("Unexpected simulator page");
      }
      state.program = flags === null
        ? new Uint8Array(vm.memory.buffer, vm.sim_state() + 9 + 20 * track, 1)[0]
        : (flags >> 17) & 127;
      const mask = vm.sim_smk37_state() >> 8;
      if (state.panelAvailable) {
        const panel = vm.sim_live_panel() >>> 0;
        state.soundPage = !!(panel & (1 << 27));
        state.master = Math.round((vm.sim_smk37_state() >>> 16) * 127 / 1023);
        state.guidePage = guidePage();
        state.keyShift = ((panel >> 2) & 31) - 12;
        const pad = (panel >> 7) & 31;
        if (pad) state.lastPad = { id: pad, note: (panel >> 12) & 127, velocity: (panel >> 19) & 127 };
        if (vm.sim_live_pad_rgb) {
          state.padColors = Array.from({ length: 16 }, (_, i) => vm.sim_live_pad_rgb(i) & 0xffffff);
        }
      }
      state.screen = state.guidePage ? "GUIDE " + state.guidePage + "/" + state.guidePages :
        shiftHeld ? (arrows() ? "TRACK COLORS" : "SHORTCUTS") :
        patch ? "PATCH" : page === "quick" ? "DX7 QUICK EDIT" : "TRACK FX";
      state.pickup = state.pickup.map((_, i) => !!(mask & (1 << i)));
      const slots = patch ? [...profile.fx.slice(0, 4), ...profile.quick.slice(4)] : profile[page];
      state.values = readValues(vm, track, slots, flags);
      state.targets = state.values.slice(0, 4).map((value, i) =>
        value === null ? null : bindings.position(slots[i], value));
      if (patch) {
        const banks = Array(4).fill(null);
        banks[state.program >> 5] = 1 + (state.program & 31);
        state.values.splice(4, 0, ...banks);
      }
      return state;
    }
    function publish() {
      const state = snapshot();
      draw(vm);
      onChange(state);
      return state;
    }
    function settle() {
      // Let a temporary LCD pickup/assignment notice expire. No perpetual
      // display loop while the editor is idle.
      if (!canvas || typeof document === "undefined") return;
      clearTimeout(timer);
      let ticks = 17;
      function tick() {
        if (!vm) return;
        step(35);
        draw(vm);
        if (--ticks) timer = setTimeout(tick, 100);
      }
      timer = setTimeout(tick, 100);
    }
    function stop() {
      monitor?.stop();
      clearTimeout(timer);
      try { releaseShift(); } catch { /* Dropping a failed instance also releases its controls. */ }
      shiftHeld = false;
      portMask = 7;
      vm = profile = null;
      pagedPatch = false;
      heldPedal = false;
      keys.clear();
      heldPads.clear();
    }
    async function load(input, next, nextPage = "quick") {
      const run = ++epoch;
      stop();
      failure = "";
      try {
        checkPage(nextPage);
        bindings = globalThis.LiveBindings;
        codec = globalThis.LiveProfileCodec;
        if (!codec || !bindings) throw new Error("Load bindings and the profile codec first");
        const source = input?.arrayBuffer ? await input.arrayBuffer() : input;
        const module = await WebAssembly.compile(source);
        if (run !== epoch) return snapshot();
        const exported = new Set(WebAssembly.Module.exports(module).map(e => e.name));
        if (WebAssembly.Module.imports(module).length || !exported.has("memory") ||
            required.some(name => !exported.has(name))) {
          throw new Error("Expected a self-contained Live FX simulator");
        }
        vm = new WebAssembly.Instance(module, {}).exports;
        vm._initialize();
        vm.sim_boot(1);
        vm.sim_midi_ports?.(portMask, 0);
        step(14);
        // RC6 starts in PATCH BANKS. Older snapshots boot with the
        // four parameter fields and route all eight encoders directly.
        if (vm.sim_knobs && vm.sim_live_panel && (patchFlags() & (1 << 16))) {
          const fields = new Uint8Array(vm.memory.buffer,vm.sim_knobs(),128);
          pagedPatch = arrows() || [0,32,64,96].some(at =>
            String.fromCharCode(...fields.subarray(at,at+5)) === "BANK\0");
        }
        changePage(nextPage);
        profile = exchange();
        if (next) applyProfile(next);
      } catch (error) {
        if (run !== epoch) return snapshot();
        stop();
        failure = error.message;
        publish();
        onError(error);
        throw error;
      }
      draw(null);
      return publish();
    }

    return Object.freeze({
      load, snapshot,
      ports(usb, ble) {
        checkReady();
        if (typeof usb !== "boolean" || typeof ble !== "boolean") throw new TypeError("Expected USB and BLE switches");
        if (!vm.sim_midi_ports) throw new Error("Virtual links are unavailable in this build");
        portMask = 1 | (usb ? 2 : 0) | (ble ? 4 : 0);
        vm.sim_midi_ports(portMask, 0);
        step(14);
        return publish();
      },
      shift(down) {
        checkReady(true);
        if (typeof down !== "boolean") throw new TypeError("KNOB BANK state must be boolean");
        if (down && page !== "patch" && !vm.sim_live_panel) throw new Error("Onboard help requires PATCH");
        if (down !== shiftHeld) {
          if (!down) releaseShift();
          else {
            closeHelp();
            send(0,0,1);
            shiftHeld=true;
          }
        }
        return publish();
      },
      guide(command) {
        checkPanel();
        const pinned=guidePage();
        if (command === "pin") {
          if (!pinned) {
            if (arrows()) tap(0);
            else withButton(0, () => tap(2));
          }
        } else if (command === "prev" && arrows()) {
          if (pinned) tap(2);
        } else if (command === "next" || command === "exit") {
          if (pinned) tap(command === "next" ? 3 : arrows()?0:2);
        } else throw new RangeError("Choose pin, next or exit");
        return publish();
      },
      transpose(step) {
        checkPanel();
        integer(step, -1, 1, "Semitone step");
        if (arrows()) {
          closeHelp();
          const delta=step || 12-((vm.sim_live_panel()>>>2)&31);
          if(delta) send(4,4,delta);
        } else withButton(0, () => {
          if (step === 0) withButton(4, () => tap(5));
          else tap(step < 0 ? 4 : 5);
        });
        return publish();
      },
      pad(index, velocity = 96) {
        checkPanel(false);
        integer(index, 0, 15, "Pad index");
        integer(velocity, 0, 127, "Velocity");
        if (velocity) monitor?.trigger();
        send(3, index, velocity);
        if (velocity) heldPads.add(index + 1);
        else heldPads.delete(index + 1);
        return publish();
      },
      async audio(enabled) {
        releaseShift();
        if (typeof enabled !== "boolean") throw new TypeError("Audio state must be boolean");
        if (!enabled) {
          monitor?.stop();
          return publish();
        }
        checkReady();
        if (monitor && vm.sim_block_frames?.() === 128) await monitor.start();
        return snapshot();
      },
      setPage(next) {
        checkReady();
        changePage(next);
        return publish();
      },
      setProfile(next) {
        checkReady();
        applyProfile(next);
        return publish();
      },
      fader(index, value) {
        checkReady();
        send(7, integer(index, 0, 3, "Fader"), integer(value, 0, 127, "Position"));
        settle();
        return publish();
      },
      knob(index, ticks) {
        checkReady();
        integer(index, 0, page === "patch" ? 7 : 3, "Knob");
        integer(ticks, -127, 127, "Ticks");
        if (page === "patch" && pagedPatch) {
          // The editor shows both sets of four for MIDI learn. Choose
          // their real page before dispatching a physical K1–K4 turn.
          if (arrows()) closeHelp();
          else if (guidePage()) tap(2);
          const sound = index >= 4;
          if (!!(vm.sim_live_panel() & (1 << 27)) !== sound) {
            if(arrows()) tap(sound?3:2);
            else send(4, 4, sound ? 1 : -1);
          }
          if (!!(vm.sim_live_panel() & (1 << 27)) !== sound) {
            throw new Error("Firmware did not enter the requested PATCH page");
          }
          index &= 3;
        }
        send(4, index, ticks);
        settle();
        return publish();
      },
      key(note, velocity = 100) {
        checkReady();
        integer(note, 48, 84, "Note");
        integer(velocity, 0, 127, "Velocity");
        if (velocity) monitor?.trigger();
        send(1, note - 48, velocity);
        if (velocity) keys.add(note);
        else keys.delete(note);
        return publish();
      },
      pedal(down) {
        checkReady();
        if (typeof down !== "boolean") throw new TypeError("Pedal state must be boolean");
        send(6, 0, down ? 127 : 0);
        heldPedal = down;
        return publish();
      },
      clear() {
        monitor?.stop();
        if (vm) {
          releaseShift();
          vm.sim_panic();
          vm.sim_midi_ports?.(portMask, 0);
          step(14);
          // OPEN panic also unlatches PATCH. Restore the editor surface,
          // keeping every virtual key and the pedal released.
          changePage(page);
          keys.clear();
          heldPads.clear();
          heldPedal = false;
        }
        return publish();
      },
      destroy() {
        ++epoch;
        stop();
        failure = "";
        return publish();
      }
    });
  }

  globalThis.LiveSimulator = Object.freeze({ create });
})();
