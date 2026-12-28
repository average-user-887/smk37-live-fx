// SPDX-License-Identifier: MIT
// Local bindings, opt-in virtual audio and read-only MIDI CCs. No MIDI output.
(() => {
  "use strict";

  function boot() {
    const { LiveBindings: bindings, LiveNotes: notes, LiveMidi } = globalThis;
    const byId = id => document.getElementById(id);
    const all = selector => [...document.querySelectorAll(selector)];
    const storageKey = "smk37.live-fx.presets.v1";
    const slotIds = ["F1", "F2", "F3", "F4", "K1", "K2", "K3", "K4", "K5", "K6", "K7", "K8"];
    const pages = all("[data-page]");
    const targets = new Map(bindings.targets.map(target => [target.id, target]));
    const values = new Map(bindings.targets.map(target => [target.id, target.initial]));
    const tracker = notes.create();
    const library = new Map();
    const ccLinks = new Map();
    const undo = [];
    const strips = [];
    const physicalKeys = new Map();
    const pianoKeys = new Map();
    const keyboard = byId("keyboard");
    const keyboardLayout = "AWSEDFTGYHUJK";
    const defaultStatus = byId("status").textContent;
    let profile = bindings.validate(bindings.presets[0]);
    let page = byId("simulator-data")?.dataset.format === "classic" ? "quick" : "patch";
    let learning = null;
    let midiStatus = { connected: false, selected: "", inputs: [] };
    let pending = false;
    let base = 48;
    let focusedOctave = false;
    let hold = false;
    let statusTimer;
    let access;
    let hasStorage = true;

    // Virtual OPEN is opt-in. The plain editor never loads a WASM file.
    const embedded = byId("simulator-data");
    const toggle = byId("simulate");
    const sound = byId("sound");
    const screenDialog = byId("screen-dialog");
    const linkRow = byId("sim-switches");
    const shiftButton = byId("sim-shift");
    let shiftOwner = null;
    const padButtons = [];
    const padOwners = new Map();
    const virtualNotes = new Set();
    const positions = [0, 0, 0, 0];
    const targetCells = positions.map(() => document.createElement("span"));
    const normalHint = byId("surface-note").textContent;
    const virtualHint = "Move each fader through its gold mark to pick up the value.";
    let engine = null;
    let telemetry = null;
    let virtual = false;
    let loading = false;
    let soundState = "";

    function sessionHint() {
      if (!virtual) return defaultStatus;
      if (!telemetry?.audioAvailable) return "Audio preview is unavailable here. The virtual controls still work.";
      return telemetry.audible ? "Sound on at low volume. Play C3–C6. Clear releases the keys and mutes the synth." :
        "Sound off. Use the speaker button to hear the virtual synth from C3 to C6.";
    }

    function describePiano() {
      const mode = virtual && telemetry?.audible ? "virtual" : "silent";
      keyboard.setAttribute("aria-label", (focusedOctave ? 13 : 37) + "-key " + mode +
        " piano. Left and right arrows select notes. Hold Enter or Space to play.");
    }

    function drawSound() {
      const available = virtual && Boolean(telemetry?.audioAvailable);
      const audible = virtual && Boolean(telemetry?.audible);
      const busy = virtual && Boolean(telemetry?.audioBusy);
      const failure = virtual && telemetry?.audioError;
      const next = [virtual, available, audible, busy, failure].join("|");
      if (next === soundState) return;
      soundState = next;
      sound.hidden = !virtual;
      sound.disabled = !available || busy;
      sound.setAttribute("aria-busy", String(busy));
      sound.setAttribute("aria-pressed", String(audible));
      sound.querySelector("span").textContent = busy ? "Starting…" : audible ? "Sound on" : "Sound off";
      sound.title = !available ? "Audio preview is unavailable in this browser" :
        audible ? "Mute the virtual synth" : "Hear the virtual synth at low volume";
      byId("clear").title = audible || busy ? "Clear notes and mute the synth (Esc)" : "Clear notes (Esc)";
      describePiano();
      if (failure) setStatus("The synth is muted. " + failure, true);
      else if (virtual && !busy) setStatus(sessionHint());
    }

    function actualValue(slot) {
      const current = telemetry?.values?.[controlIndex(slot)];
      return Number.isFinite(current) ? current : null;
    }

    function pickupTarget(slot) {
      const raw = telemetry?.targets?.[slot.index];
      return Number.isFinite(raw) ? clamp(Math.round(raw), 0, 127) : null;
    }

    function forgetShift() {
      const owner = shiftOwner;
      shiftOwner = null;
      if (owner?.pointer !== undefined && shiftButton.hasPointerCapture(owner.pointer)) {
        shiftButton.releasePointerCapture(owner.pointer);
      }
    }

    function endShift() {
      forgetShift();
      if (telemetry?.shiftHeld) sendVirtual(sim => sim.shift(false));
    }

    function showSwitches() {
      for (const link of ["usb", "ble"]) {
        const button = byId("sim-" + link);
        button.disabled = !telemetry.portsAvailable;
        button.setAttribute("aria-pressed", String(telemetry[link]));
        button.title = "Simulated " + link.toUpperCase() + (telemetry[link] ? " on" : " off") +
          ". Click to switch. PC MIDI is independent.";
      }
      shiftButton.disabled = !telemetry.latched && !telemetry.panelAvailable;
      shiftButton.setAttribute("aria-pressed", String(telemetry.shiftHeld));
      shiftButton.title = !shiftButton.disabled ? "Hold for onboard shortcuts and track colors (Space or Enter)" :
        "Select PATCH for onboard shortcuts";
      if (!telemetry.shiftHeld) forgetShift();
    }

    function enableSwitches() {
      for (const link of ["usb", "ble"]) {
        byId("sim-" + link).addEventListener("click", () => {
          if (!virtual || !telemetry.portsAvailable) return;
          const usb = link === "usb" ? !telemetry.usb : telemetry.usb;
          const ble = link === "ble" ? !telemetry.ble : telemetry.ble;
          sendVirtual(sim => sim.ports(usb, ble));
          if (virtual) setStatus("Simulated USB " + (usb ? "on" : "off") +
            " · BLE " + (ble ? "on" : "off") + ". PC MIDI input is unchanged.");
        });
      }
      shiftButton.addEventListener("pointerdown", event => {
        if (event.button !== 0 || shiftOwner || !virtual || shiftButton.disabled) return;
        event.preventDefault();
        shiftButton.focus({ preventScroll: true });
        shiftButton.setPointerCapture(event.pointerId);
        shiftOwner = { pointer: event.pointerId };
        sendVirtual(sim => sim.shift(true));
      });
      for (const name of ["pointerup", "pointercancel", "lostpointercapture"]) {
        shiftButton.addEventListener(name, event => {
          if (shiftOwner?.pointer === event.pointerId) endShift();
        });
      }
      shiftButton.addEventListener("keydown", event => {
        if (!["Enter", "Space"].includes(event.code)) return;
        event.preventDefault();
        if (event.repeat || shiftOwner || !virtual || shiftButton.disabled) return;
        shiftOwner = { key: event.code };
        sendVirtual(sim => sim.shift(true));
      });
      // KNOB BANK is a momentary preview. Never bind the computer Shift
      // modifier, which is already used for typing and fine adjustments.
      document.addEventListener("keyup", event => {
        if (shiftOwner?.key === event.code) endShift();
      }, true);
      document.addEventListener("keydown", event => {
        if (shiftOwner && shiftOwner.key !== event.code) endShift();
      }, true);
      document.addEventListener("pointerdown", event => {
        if (shiftOwner && !shiftButton.contains(event.target)) endShift();
      }, true);
      shiftButton.addEventListener("blur", endShift);
      window.addEventListener("blur", endShift);
      document.addEventListener("visibilitychange", () => { if (document.hidden) endShift(); });
    }

    const padNumber = value => String(value).padStart(2, "0");
    const panelOpen = () => virtual && screenDialog.open && telemetry?.panelAvailable;

    function showPanel() {
      if (!panelOpen()) return;
      const { latched, guidePage, keyShift, lastPad, shiftHeld, padColors, heldPads } = telemetry;
      const patchButton = byId("panel-patch");
      patchButton.setAttribute("aria-pressed", String(latched));
      patchButton.textContent = latched ? "PATCH on" : "PATCH off";
      byId("panel-hint").textContent = shiftHeld ?
        "Track colors show T1–T8 for tracks and M1–M8 for mutes. Release KNOB BANK to return." : latched ?
        "Pin and OCT hold KNOB BANK for you. Hold KNOB BANK alone for help and track colors." :
        "Turn PATCH on for the guide and semitone controls. Hold KNOB BANK alone for help and track colors.";
      const left = byId("guide-left");
      left.disabled = !latched;
      left.textContent = guidePage ? "← Exit" : "← Pin guide";
      left.title = guidePage ? "Left arrow closes the guide" : "Hold KNOB BANK, tap ←, then let go";
      byId("guide-right").disabled = !guidePage;
      byId("guide-page").textContent = (telemetry.guidePages === 5 ?
        ["Guide off", "1/5 Play", "2/5 FX", "3/5 Pads", "4/5 SEQ", "5/5 Save"] : telemetry.pagedPatch ?
        ["Guide off", "1/4 Play", "2/4 FX", "3/4 Pads", "4/4 SEQ"] :
        ["Guide off", "1/3 Play", "2/3 FX", "3/3 Pads"])[guidePage];
      const semitones = (keyShift > 0 ? "+" : "") + keyShift + " st";
      byId("oct-value").textContent = semitones;
      byId("oct-reset").setAttribute("aria-label", semitones + " · Reset semitones to zero");
      for (const id of ["oct-minus", "oct-reset", "oct-plus"]) byId(id).disabled = !latched;
      const report = lastPad ?
        "Pad " + padNumber(lastPad.id) + " · MIDI " + lastPad.note + " · Vel " + lastPad.velocity : "Play a pad";
      if (byId("last-pad").textContent !== report) byId("last-pad").textContent = report;
      padButtons.forEach((pad, index) => {
        pad.setAttribute("aria-pressed", String(heldPads.includes(index + 1)));
        pad.textContent = shiftHeld ? (index < 8 ? "T" : "M") + (index % 8 + 1) : padNumber(index + 1);
        // The firmware drives dim LEDs. Scale their RGB levels for this screen.
        const rgb = padColors[index] || 0;
        const channels = [16, 8, 0].map(bits => Math.min(255, ((rgb >> bits) & 255) * 5));
        pad.style.setProperty("--led", channels.join(" "));
      });
    }

    function releasePad(index, send = true) {
      const owner = padOwners.get(index);
      if (!owner) return;
      padOwners.delete(index);
      const button = padButtons[index];
      if (owner.pointer !== undefined && button.hasPointerCapture(owner.pointer)) {
        button.releasePointerCapture(owner.pointer);
      }
      if (send) sendVirtual(sim => sim.pad(index, 0));
    }

    function releasePads(send = true) {
      for (const index of [...padOwners.keys()]) releasePad(index, send);
    }

    function enablePanel() {
      const velocity = byId("pad-velocity");
      velocity.addEventListener("input", () => { byId("pad-strength").textContent = velocity.value; });
      byId("panel-patch").addEventListener("click", () => { if (panelOpen()) choosePage("patch"); });
      byId("guide-left").addEventListener("click", () => {
        if (panelOpen() && telemetry.latched) sendVirtual(sim => sim.guide(telemetry.guidePage ? "exit" : "pin"));
      });
      byId("guide-right").addEventListener("click", () => {
        if (panelOpen() && telemetry.guidePage) sendVirtual(sim => sim.guide("next"));
      });
      byId("panel-guide").addEventListener("keydown", event => {
        if (!["ArrowLeft", "ArrowRight"].includes(event.code) || event.altKey || event.ctrlKey || event.metaKey) return;
        event.preventDefault();
        if (!event.repeat) byId(event.code === "ArrowLeft" ? "guide-left" : "guide-right").click();
      });
      for (const [id, step] of [["oct-minus", -1], ["oct-reset", 0], ["oct-plus", 1]]) {
        byId(id).addEventListener("click", () => {
          if (panelOpen() && telemetry.latched) sendVirtual(sim => sim.transpose(step));
        });
      }
      for (let index = 0; index < 16; index++) {
        const pad = document.createElement("button");
        pad.type = "button";
        pad.setAttribute("aria-label", "Play pad " + (index + 1));
        pad.title = "Pad " + padNumber(index + 1) + " · Hold Space or Enter";
        const press = owner => {
          padOwners.set(index, owner);
          sendVirtual(sim => sim.pad(index, velocity.valueAsNumber));
        };
        pad.addEventListener("pointerdown", event => {
          if (!panelOpen() || event.button !== 0 || padOwners.has(index)) return;
          event.preventDefault();
          pad.setPointerCapture(event.pointerId);
          press({ pointer: event.pointerId });
        });
        for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) {
          pad.addEventListener(type, event => {
            if (padOwners.get(index)?.pointer === event.pointerId) releasePad(index);
          });
        }
        pad.addEventListener("keydown", event => {
          if (!["Enter", "Space"].includes(event.code) || !panelOpen()) return;
          event.preventDefault();
          if (!event.repeat && !padOwners.has(index)) press({ key: event.code });
        });
        pad.addEventListener("keyup", event => {
          if (padOwners.get(index)?.key === event.code) {
            event.preventDefault();
            releasePad(index);
          }
        });
        pad.addEventListener("blur", () => {
          if (padOwners.get(index)?.key) releasePad(index);
        });
        // Assistive technology can activate a button without down/up events.
        pad.addEventListener("click", event => {
          if (event.detail || event.pointerType || !panelOpen() || padOwners.has(index)) return;
          press({});
          releasePad(index);
        });
        padButtons.push(pad);
        byId("pad-grid").append(pad);
      }
      window.addEventListener("blur", () => releasePads());
      document.addEventListener("visibilitychange", () => { if (document.hidden) releasePads(); });
    }

    function drawTelemetry() {
      if (!virtual || !telemetry) return;
      const title = telemetry.screen || (page === "quick" ? "DX7 Quick" : "Track FX");
      const screen = byId("sim-screen");
      screen.textContent = telemetry.panelAvailable && !telemetry.guidePage ? "Pads ↗" : title;
      screen.title = telemetry.panelAvailable ? title + " · Open display, guide, pitch and pads" : "Enlarge " + title;
      screen.setAttribute("aria-label", screen.title);
      showSwitches();
      showPanel();
      drawBanks();
      for (const slot of strips) {
        updateControl(slot);
        if (slot.rotary) continue;
        const target = pickupTarget(slot);
        const waiting = Boolean(telemetry.pickup?.[slot.index]);
        const cell = targetCells[slot.index];
        cell.classList.toggle("waiting", waiting);
        cell.textContent = slot.id + " " + (waiting ? target ?? "—" : "✓");
        cell.title = slot.id + (waiting ? (target === null ? " waiting for pickup" :
          " pickup at " + target + " of 127") : " controls " + parameter(slot).label);
      }
    }
    function showVirtual(active) {
      virtual = active;
      loading = false;
      toggle.disabled = false;
      toggle.querySelector("span:last-child").textContent = "Virtual Pro";
      document.body.classList.toggle("virtual", active);
      byId("live-device").hidden = !active;
      drawSound();
      toggle.setAttribute("aria-pressed", String(active));
      toggle.title = active ? "Return to preview and discard simulated edits" : "Start the bundled OPEN simulator";
      byId("reset").title = active ? "Restart the virtual Pro with these assignments" :
        "Restore the initial preview values. Keep all bindings.";
      if (!midiStatus.connected) byId("source-label").textContent = active ? "Virtual session" : "Local preview";
      showPage();
    }

    function stopVirtual(error) {
      forgetShift();
      releasePads(false);
      if (screenDialog.open) screenDialog.close();
      const old = engine;
      engine = null;
      telemetry = null;
      virtualNotes.clear();
      try { old?.destroy(); } catch { /* Restore the plain editor even after a trap. */ }
      showVirtual(false);
      if (error) {
        const detail = (error.message || String(error)).replace(/\.$/, "");
        const suggestion = embedded?.dataset.format === "classic" ?
          " Try Operator Mix on DX7 Quick or Track FX." : "";
        // A binding still applies locally if the simulator rejects it. Keep
        // the failure visible after the control's normal status message.
        queueMicrotask(() => {
          if (!virtual && !loading) setStatus("Virtual Pro stopped. " + detail + "." + suggestion, true);
        });
      } else setStatus("Virtual Pro off. Previous preview values restored.");
    }

    function sendVirtual(action) {
      if (!engine || !virtual) return;
      try {
        action(engine);
        drawTelemetry();
      } catch (error) {
        stopVirtual(error);
      }
    }

    function syncVirtualNotes(active, attack, velocity) {
      if (!virtual) return;
      const next = new Set(active.filter(number => number >= 48 && number <= 84));
      if (next.size === virtualNotes.size && [...next].every(n => virtualNotes.has(n))) return;
      sendVirtual(sim => {
        for (const n of virtualNotes) if (!next.has(n)) sim.key(n, 0);
        for (const n of next) if (!virtualNotes.has(n)) sim.key(n, n === attack ? velocity : 96);
        virtualNotes.clear();
        for (const n of next) virtualNotes.add(n);
      });
    }

    function seedFaders(sim) {
      // The first sample only establishes position. Keep physical positions
      // across navigation so the next crossing is evaluated on the new page.
      positions.forEach((value, i) => sim.fader(i, value));
    }

    async function startVirtual() {
      if (loading || !embedded) return;
      if (engine) stopVirtual();
      loading = true;
      toggle.disabled = true;
      toggle.querySelector("span:last-child").textContent = "Starting…";
      const startProfile = getProfile();
      const startPage = page;
      for (let i = 0; i < 4; i++) {
        const id = parameter(strips[i]).id;
        positions[i] = bindings.position(id, values.get(id));
      }
      try {
        const bytes = Uint8Array.from(atob(embedded.textContent.trim()), c => c.charCodeAt(0));
        const instance = globalThis.LiveSimulator.create({
          canvas: byId("sim-lcd"),
          onChange: state => {
            if (!state.ready || engine !== instance) return;
            telemetry = state;
            if (virtual) drawSound();
          }
        });
        engine = instance;
        await instance.load(bytes, startProfile, startPage);
        if (instance !== engine) return;
        if (page !== startPage) instance.setPage(page);
        if (!matches(startProfile)) instance.setProfile(getProfile());
        seedFaders(instance);
        if (!telemetry?.ready) throw new Error("The simulator could not start.");
        showVirtual(true);
        drawTelemetry();
        syncVirtualNotes(tracker.snapshot().notes);
      } catch (error) {
        if (loading || engine) stopVirtual(error);
      }
    }

    if (embedded) {
      byId("sim-targets").append(...targetCells);
      enableSwitches();
      enablePanel();
      // Move the existing canvas into the enlarged display. The firmware
      // continues to draw directly to it, without a second render loop.
      const lcd = byId("sim-lcd");
      const openScreen = byId("zoom-screen");
      function openPanel() {
        if (!virtual || screenDialog.open) return;
        byId("large-screen").append(lcd);
        byId("screen-links").append(linkRow);
        byId("pro-controls").hidden = !telemetry.panelAvailable;
        screenDialog.classList.toggle("has-panel", telemetry.panelAvailable);
        screenDialog.showModal();
        screenDialog.scrollTop = 0;
        showPanel();
      }
      openScreen.addEventListener("click", openPanel);
      byId("sim-screen").addEventListener("click", openPanel);
      screenDialog.addEventListener("close", () => {
        endShift();
        releasePads();
        openScreen.append(lcd);
        byId("sim-caption").before(linkRow);
      });
      if (embedded.dataset.format === "classic") {
        // Match the first 19 bindings on builds predating PATCH, cutoff,
        // drive and mono. New builds use the OPEN Live starting point.
        const first = bindings.presets.find(p => [...p.quick, ...p.fx].every(
          id => bindings.targets.slice(0, 19).some(t => t.id === id)));
        if (first) profile = bindings.validate(first);
      }
      byId("sim-guide").hidden = false;
      byId("link-guide").hidden = false;
      toggle.hidden = false;
      toggle.title = "Start the bundled OPEN simulator";
      toggle.addEventListener("click", () => engine ? stopVirtual() : startVirtual());
      sound.addEventListener("click", async event => {
        if (!event.isTrusted || !engine || !virtual || !telemetry.audioAvailable || telemetry.audioBusy) return;
        const instance = engine;
        try {
          // Keep the first audio request in the user's click. MIDI events,
          // profile changes and page loads never grant audio permission.
          await instance.audio(!telemetry.audible);
        } catch {
          if (instance === engine) setStatus("Could not switch audio. The controls remain available.", true);
        }
      });
      document.addEventListener("visibilitychange", () => {
        if (document.hidden && virtual && (telemetry.audible || telemetry.audioBusy)) clearNotes(true);
      });
    }

    const banks = [];
    let previewProgram = 0;
    let previousPage = "quick";
    const currentProgram = () => virtual ? telemetry?.program : previewProgram;
    const activeSlots = () => page === "patch" ? [...strips, ...banks] : strips;
    function controlIndex(slot) {
      return slot.index + (page === "patch" && slot.rotary && !slot.bank ? 4 : 0);
    }
    function bindingPage(slot) {
      return page === "patch" ? slot.rotary ? "quick" : "fx" : page;
    }

    function drawBanks() {
      if (page !== "patch") return;
      const program = currentProgram();
      for (const bank of banks) {
        const picked = Number.isInteger(program) && (program >> 5) === bank.number;
        const value = picked ? (program & 31) + 1 : 1;
        bank.root.classList.toggle("selected", picked);
        bank.root.style.setProperty("--ratio", String((value - 1) / 31));
        bank.select.value = picked ? String(value) : "";
        bank.range.value = String(Number.isInteger(program) ? 1 + (program & 31) : value);
        bank.range.setAttribute("aria-valuetext", picked ? "Program " + value : "Bank inactive");
      }
    }

    function chooseProgram(bank, number, relative = false) {
      if (page !== "patch" || !Number.isInteger(number)) return;
      const current = currentProgram();
      const sameBank = Number.isInteger(current) && (current >> 5) === bank.number;
      // Every encoder uses the current slot within the bank. For example,
      // one step on bank C from A07 selects C08, as on the panel.
      const slot = Number.isInteger(current) ? current & 31 : 0;
      const target = clamp(relative ? slot + number : number - 1, 0, 31);
      if (sameBank && target === slot) return;
      if (!virtual) {
        previewProgram = bank.number * 32 + target;
        drawBanks();
        return;
      }
      sendVirtual(sim => {
        // A zero tick is ignored. For a direct same-slot selection in another
        // bank, step once and correct the offset from actual firmware readback.
        const delta = target - slot;
        sim.knob(bank.number, relative ? number : delta || (slot === 0 ? -1 : 1));
        const reached = currentProgram();
        if (!relative && (reached >> 5) === bank.number && (reached & 31) !== target) {
          sim.knob(bank.number, target - (reached & 31));
        }
        if (currentProgram() !== current) seedFaders(sim);
      });
    }

    function buildBank(letter, number) {
      const root = byId("bank-template").content.firstElementChild.cloneNode(true);
      const range = root.querySelector("input");
      const select = root.querySelector("select");
      const id = "K" + (number + 1);
      const bank = {
        index: number + 4, id, number, root, range, select,
        learn: root.querySelector(".learn"), bank: true, rotary: true
      };
      const label = id + " bank " + letter;
      root.dataset.bank = letter;
      root.querySelector(".bank-name").textContent = id + " · " + letter;
      range.setAttribute("aria-label", label);
      range.setAttribute("aria-orientation", "vertical");
      select.setAttribute("aria-label", "Choose program in bank " + letter);
      const placeholder = new Option(letter + " —", "");
      placeholder.disabled = true;
      select.append(placeholder);
      for (let i = 1; i <= 32; ++i) {
        select.append(new Option(letter + String(i).padStart(2, "0"), String(i)));
      }
      select.addEventListener("change", () => chooseProgram(bank, Number(select.value)));
      bank.learn.addEventListener("click", () => learn(bank));
      for (const step of [-1, 1]) {
        const button = root.querySelector(step < 0 ? ".down" : ".up");
        button.setAttribute("aria-label", label + (step < 0 ? " previous" : " next"));
        button.addEventListener("click", () => chooseProgram(bank, step, true));
      }
      let drag;
      range.addEventListener("pointerdown", e => {
        if (e.button !== 0 || drag) return;
        e.preventDefault();
        range.focus({ preventScroll: true });
        range.setPointerCapture(e.pointerId);
        drag = { id: e.pointerId, y: e.clientY, x: e.clientX, previous: 0 };
      });
      range.addEventListener("pointermove", e => {
        if (drag?.id !== e.pointerId) return;
        const ticks = Math.round(((drag.y - e.clientY) + (e.clientX - drag.x)) / 6);
        const delta = clamp(ticks - drag.previous, -31, 31);
        if (delta) chooseProgram(bank, delta, true);
        drag.previous = ticks;
      });
      range.addEventListener("lostpointercapture", () => { drag = null; });
      range.addEventListener("keydown", event => {
        const step = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[event.code];
        if (!step && event.code !== "Home" && event.code !== "End") return;
        event.preventDefault();
        if (step) chooseProgram(bank, step, true);
        else chooseProgram(bank, event.code === "Home" ? 1 : 32);
      });
      range.addEventListener("input", () => chooseProgram(bank, range.valueAsNumber));
      byId("patch-banks").append(root);
      return bank;
    }

    function setStatus(message, error = false) {
      clearTimeout(statusTimer);
      const el = byId("status");
      el.textContent = String(message);
      el.classList.toggle("error", Boolean(error));
      if (!error) statusTimer = setTimeout(() => { el.textContent = sessionHint(); }, 6500);
    }

    function getProfile() {
      return bindings.validate(profile);
    }

    function restoreLibrary() {
      try {
        const saved = JSON.parse(localStorage.getItem(storageKey) || "[]");
        if (!Array.isArray(saved)) throw new Error();
        for (const entry of saved) {
          const clean = bindings.validate(entry);
          library.set(clean.name, clean);
        }
      } catch {
        hasStorage = false;
        setStatus("The preset library is unavailable. Use Export to keep a copy.", true);
      }
    }

    function persistLibrary() {
      if (!hasStorage) return false;
      try {
        localStorage.setItem(storageKey, JSON.stringify([...library.values()]));
        return true;
      } catch {
        hasStorage = false;
        return false;
      }
    }

    function group(select, label, entries) {
      if (!entries.length) return;
      const section = document.createElement("optgroup");
      section.label = label;
      for (const [value, text] of entries) section.append(new Option(text, value));
      select.append(section);
    }

    function matches(p) {
      return p.name === profile.name &&
        ["quick", "fx"].every(mode => p[mode].every((id, i) => profile[mode][i] === id));
    }

    function showPresets() {
      const selector = byId("preset");
      const builtIn = bindings.presets.findIndex(matches);
      const saved = [...library.values()].find(matches);
      selector.replaceChildren();
      if (builtIn < 0 && !saved) selector.append(new Option(profile.name, "current"));
      group(selector, "Starting points", bindings.presets.map((p, i) => ["base-" + i, p.name]));
      group(selector, "My presets", [...library.keys()].map(name => ["saved-" + name, name]));
      selector.value = builtIn >= 0 ? "base-" + builtIn : saved ? "saved-" + saved.name : "current";
      selector.title = profile.name;
      byId("changed").hidden = selector.value !== "current";
      byId("undo").disabled = undo.length === 0;
    }

    function setProfile(next, record = true) {
      const clean = bindings.validate(next);
      if (record && !matches(clean)) {
        undo.push(getProfile());
        if (undo.length > 50) undo.shift();
      }
      const changed = !matches(clean);
      profile = clean;
      if (changed) sendVirtual(sim => { sim.setProfile(getProfile()); seedFaders(sim); });
      learning = null;
      showPresets();
      showPage();
    }

    byId("preset").addEventListener("change", event => {
      const key = event.target.value;
      if (key === "current") return;
      const next = key.startsWith("base-") ? bindings.presets[Number(key.slice(5))] : library.get(key.slice(6));
      setProfile(next);
      setStatus("Loaded " + profile.name + ". Preview values remain unchanged.");
    });

    byId("undo").addEventListener("click", () => {
      if (!undo.length) return;
      setProfile(undo.pop(), false);
      setStatus("Previous bindings restored.");
    });

    const dialog = byId("save-dialog");
    const nameField = byId("preset-name");
    const presetIsBuiltIn = name => bindings.presets.some(p => p.name.toLowerCase() === name.toLowerCase());
    function checkName() {
      const name = nameField.value.trim();
      const exists = library.has(name);
      const builtIn = presetIsBuiltIn(name);
      byId("confirm-save").textContent = exists ? "Replace preset" : "Save preset";
      byId("save-error").textContent = builtIn ? "Choose a new name to keep the starting point." :
        exists ? "This will replace your saved preset with the same name." : "";
      byId("confirm-save").disabled = builtIn || !name;
    }

    byId("store").addEventListener("click", () => {
      nameField.value = presetIsBuiltIn(profile.name) ? profile.name.slice(0, 27) + " copy" : profile.name;
      checkName();
      dialog.showModal();
      nameField.select();
    });

    nameField.addEventListener("input", checkName);
    byId("save-form").addEventListener("submit", event => {
      event.preventDefault();
      const name = nameField.value.trim();
      if (presetIsBuiltIn(name)) return;
      let clean;
      try {
        clean = bindings.validate({ ...profile, name });
      } catch {
        byId("save-error").textContent = "Choose 1–32 letters, digits, spaces, plus signs, underscores or hyphens.";
        return;
      }
      library.set(clean.name, clean);
      const persisted = persistLibrary();
      setProfile(clean);
      dialog.close();
      if (persisted) setStatus("Saved “" + clean.name + "” in this browser.");
      else setStatus("Saved in memory only. Export a file before closing this page.", true);
    });

    const guide = byId("guide-dialog");
    let receivedInput = false;

    function showGuideInput() {
      const field = byId("guide-input");
      const listening = Boolean(midiStatus.selected);
      field.dataset.state = !listening ? "idle" : receivedInput ? "received" : "waiting";
      field.textContent = !listening ? "No input selected" :
        receivedInput ? "MIDI received" : "Waiting for MIDI";
    }

    function openGuide() {
      if (document.querySelector("dialog[open]")) return;
      // A modal can take focus before a local key or touch is released.
      // Keep externally held MIDI notes under their original input's control.
      if (physicalKeys.size || hold) {
        const keepHold = hold;
        clearNotes(false);
        if (keepHold) setHold(true);
      }
      showGuideInput();
      guide.showModal();
      byId("guide-scroll").scrollTop = 0;
    }

    byId("help").addEventListener("click", openGuide);
    guide.querySelector(".sheet-more").addEventListener("toggle", event => {
      const details = event.currentTarget;
      if (details.open && guide.open) details.scrollIntoView({ block: "start" });
    });
    all("dialog .close").forEach(button => button.addEventListener("click", () => button.closest("dialog").close()));

    byId("import").addEventListener("click", () => byId("file").click());
    byId("file").addEventListener("change", async event => {
      const file = event.target.files[0];
      if (!file) return;
      event.target.value = "";
      try {
        if (file.size > 32768) throw new Error();
        setProfile(JSON.parse((await file.text()).replace(/^\uFEFF/, "")));
        setStatus("Imported “" + profile.name + "”. Save as adds it to your browser library.");
      } catch {
        setStatus("Import failed. Choose a valid Live FX preset JSON file up to 32 KB.", true);
      }
    });

    byId("export").addEventListener("click", () => {
      const clean = getProfile();
      const file = new Blob([JSON.stringify(clean, null, 2) + "\n"], { type: "application/json" });
      const link = document.createElement("a");
      link.download = "smk37-" + clean.name.replace(/\s+/g, "-").toLowerCase() + ".json";
      link.href = URL.createObjectURL(file);
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(link.href), 30000);
      setStatus("Exported both binding pages. Preview values and learned CCs stay local.");
    });

    const scopeNames = { fm: "Voice", track: "Track", global: "Global" };
    const clamp = (x, min, max) => Math.min(max, Math.max(min, x));
    const parameter = slot => targets.get(profile[bindingPage(slot)][slot.index]);

    function updateControl(slot) {
      const t = parameter(slot);
      const n = virtual ? actualValue(slot) : values.get(t.id);
      const fader = virtual && !slot.rotary;
      const waiting = fader && telemetry.pickup?.[slot.index];
      const raw = fader ? positions[slot.index] : n ?? t.initial;
      const target = fader ? pickupTarget(slot) : null;
      const min = fader ? 0 : t.min;
      const max = fader ? 127 : t.max;
      const label = n === null ? "—" : t.id === "mono" ? n ? "Mono" : "Poly" :
        (n > 0 && t.min < 0 ? "+" : "") + n + (t.unit ? " " + t.unit : "");
      const mark = slot.root.querySelector(".pickup-mark");
      mark.hidden = !waiting || target === null;
      const direction = target === null || !waiting ? "" : raw < target ? "↑" : raw > target ? "↓" : "·";
      slot.root.querySelector("h3").dataset.direction = direction;
      slot.root.classList.toggle("waiting", Boolean(waiting));
      slot.root.classList.toggle("unreported", n === null);
      slot.root.style.setProperty("--pickup", String((target ?? 0) / 127));
      slot.root.style.setProperty("--ratio", String((raw - min) / (max - min)));
      slot.display.textContent = label;
      slot.range.min = String(min);
      slot.range.max = String(max);
      slot.range.value = String(raw);
      slot.range.setAttribute("aria-label", slot.id + " " + t.label);
      const hint = fader ? " · Position " + raw +
        (waiting && target !== null ? " · Pickup " + target : "") : "";
      slot.range.setAttribute("aria-valuetext", label + hint);
      slot.range.title = t.label + " · " + label + hint + (virtual ? "" : " · Double-click to reset");
    }

    function moveSlot(slot, n) {
      if (!Number.isFinite(n)) return;
      const target = parameter(slot);
      if (virtual) {
        if (slot.rotary) {
          const value = actualValue(slot);
          const delta = clamp(Math.round(n), target.min, target.max) - (value ?? target.initial);
          if (delta) sendVirtual(sim => sim.knob(controlIndex(slot) - 4, delta));
        } else {
          const raw = clamp(Math.round(n), 0, 127);
          if (positions[slot.index] === raw) return;
          positions[slot.index] = raw;
          sendVirtual(sim => sim.fader(slot.index, raw));
        }
      } else {
        values.set(target.id, clamp(Math.round(n), target.min, target.max));
        for (const other of strips) if (parameter(other).id === target.id) updateControl(other);
      }
    }

    function createGesture(slot) {
      const { range, root } = slot;
      let drag = null;

      function move(event) {
        if (!drag || drag.pointer !== event.pointerId || parameter(slot).id !== drag.id ||
            page !== drag.page || virtual !== drag.virtual) return;
        const t = parameter(slot);
        const scale = t.max - t.min;
        const y = event.clientY;
        if (slot.rotary) {
          const dy = drag.y - y, dx = event.clientX - drag.x;
          const distance = Math.abs(dx) > Math.abs(dy) ? dx : dy;
          moveSlot(slot, drag.initial + scale * distance / (drag.fine ? 560 : 135));
        } else {
          const fraction = (drag.rail.bottom - y + drag.offset) / drag.rail.height;
          moveSlot(slot, virtual ? fraction * 127 : t.min + fraction * scale);
        }
      }

      range.addEventListener("pointerdown", event => {
        if (event.button !== 0 || drag) return;
        event.preventDefault();
        range.focus({ preventScroll: true });
        range.setPointerCapture(event.pointerId);
        const handle = root.querySelector(".handle").getBoundingClientRect();
        const offset = event.clientY - (handle.top + handle.bottom) / 2;
        drag = {
          id: parameter(slot).id, pointer: event.pointerId, initial: range.valueAsNumber, page, virtual,
          x: event.clientX, y: event.clientY, fine: event.shiftKey,
          rail: root.querySelector(".linear").getBoundingClientRect(),
          offset: Math.abs(offset) <= handle.height / 2 ? offset : 0
        };
        root.classList.add("hot");
        move(event);
      });
      range.addEventListener("pointermove", move);
      const stop = event => {
        if (drag?.pointer !== event.pointerId) return;
        drag = null;
        root.classList.remove("hot");
      };
      for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) range.addEventListener(type, stop);
      range.addEventListener("input", () => moveSlot(slot, range.valueAsNumber));
      range.addEventListener("dblclick", () => {
        const t = parameter(slot);
        if (!virtual) moveSlot(slot, t.initial);
      });
    }

    function buildSlot(id, index) {
      const root = byId("strip").content.firstElementChild.cloneNode(true);
      const slot = {
        index, id, root, rotary: index >= 4, range: root.querySelector("input"),
        target: root.querySelector("select"), learn: root.querySelector(".learn"),
        scope: root.querySelector(".scope"), display: root.querySelector(".display")
      };
      root.dataset.slot = id;
      root.querySelector("h3").textContent = id;
      root.setAttribute("aria-label", id);
      slot.range.setAttribute("aria-orientation", "vertical");
      slot.target.setAttribute("aria-label", id + " binding");
      for (const [scope, label] of Object.entries(scopeNames)) {
        const options = bindings.targets.filter(t => t.scope === scope)
          .map(t => [t.id, t.id === "mono" ? "Poly / Mono" : t.label]);
        group(slot.target, label, options);
      }
      slot.target.addEventListener("change", () => {
        const next = getProfile();
        next[bindingPage(slot)][index] = slot.target.value;
        setProfile(next);
        const t = parameter(slot);
        setStatus(slot.id + " controls " + t.label + (t.scope === "global" ? " across all tracks." : "."));
      });
      slot.learn.addEventListener("click", () => learn(slot));
      createGesture(slot);
      byId(slot.rotary ? "encoders" : "faders").append(root);
      return slot;
    }

    function showPage() {
      const patch = page === "patch";
      byId("patch-banks").hidden = !patch;
      document.body.classList.toggle("patch-page", patch);
      for (const button of pages) {
        button.setAttribute("aria-pressed", String(button.dataset.page === page));
        button.disabled = button.dataset.page === "patch" && virtual && telemetry.patchAvailable === false;
      }
      document.querySelector(".faders h2").textContent = patch ? "FX faders" : "Faders";
      document.querySelector(".rotaries h2").textContent = patch ? "Sound · K1–K4" : "Encoders";
      for (const bank of banks) {
        if (patch) bank.root.dataset.slot = bank.id;
        else delete bank.root.dataset.slot;
      }
      drawBanks();
      for (const slot of strips) {
        const t = parameter(slot);
        // CC assignments retain their twelve stable logical slots.
        // On RC6 the two pages use the same physical K1–K4 controls.
        slot.id = slotIds[patch && (!virtual || telemetry.pagedPatch) ? slot.index : controlIndex(slot)];
        slot.root.dataset.slot = slotIds[controlIndex(slot)];
        slot.root.querySelector("h3").textContent = slot.id;
        slot.root.setAttribute("aria-label", slot.id);
        slot.target.setAttribute("aria-label", slot.id + " binding");
        slot.scope.textContent = t.id === "mono" ? "FM only" : scopeNames[t.scope];
        slot.target.title = scopeNames[t.scope] + " · " + t.label;
        slot.target.value = t.id;
        slot.target.parentElement.dataset.caption = slot.target.selectedOptions[0].textContent;
        updateControl(slot);
      }
      showLinks();
    }

    function choosePage(next) {
      if (next === "patch" && virtual && telemetry.patchAvailable === false) {
        setStatus("The current simulator supports DX7 Quick and Track FX only.", true);
        return;
      }
      if (next === "patch" && page === next) next = previousPage;
      if (next === page) return;
      if (next === "patch") previousPage = page;
      releasePads();
      page = next;
      learning = null;
      sendVirtual(sim => { sim.setPage(page); seedFaders(sim); });
      showPage();
    }

    for (const button of pages) button.addEventListener("click", () => choosePage(button.dataset.page));

    byId("reset").addEventListener("click", () => {
      if (virtual) {
        startVirtual();
        return;
      }
      previewProgram = 0;
      for (const t of bindings.targets) values.set(t.id, t.initial);
      showPage();
      setStatus("Reset all preview values. Your assignments are unchanged.");
    });

    function learnLabel(index) {
      if (page === "patch" && (!virtual || telemetry.pagedPatch)) {
        if (index >= 8) return "Sound " + slotIds[index - 4];
        if (index >= 4) return "Banks " + slotIds[index];
      }
      return slotIds[index];
    }
    function showLinks() {
      const note = byId("surface-note");
      note.classList.toggle("learning", learning !== null);
      const patchHint = virtual && !telemetry.pagedPatch ? "Choose a bank with K1–K4. Cross the gold marks for pickup." :
        "K5 switches Banks and Sound. Both use K1–K4. K8 is master. Cross the gold marks for pickup.";
      const hint = page === "patch" ? patchHint : virtual ? virtualHint : normalHint;
      note.textContent = learning === null ? hint :
        "Move a MIDI control for " + learnLabel(learning) + ". Esc cancels.";
      for (const slot of activeSlots()) {
        const armed = learning === controlIndex(slot);
        const assigned = ccLinks.get(controlIndex(slot));
        const label = armed ? "Move CC" : assigned ? "CC " + assigned.cc : "Learn";
        slot.learn.querySelector("span").textContent = label;
        slot.learn.classList.toggle("bound", Boolean(assigned));
        slot.learn.setAttribute("aria-pressed", String(armed));
        const title = armed ? "Cancel learning" : assigned ?
          "Unlink channel " + assigned.channel + " CC " + assigned.cc :
          midiStatus.selected ? "Learn an absolute CC" : "Connect an input to learn an absolute CC";
        slot.learn.title = title;
        slot.learn.setAttribute("aria-label", slot.id + " " + title);
      }
    }

    function learn(slot) {
      if (!midiStatus.selected) {
        setStatus("Connect MIDI and choose one input before learning a CC.", true);
        byId("connect").focus();
        return;
      }
      if (ccLinks.delete(controlIndex(slot))) {
        learning = null;
        setStatus("Removed the MIDI link for " + slot.id + ".");
      } else {
        learning = learning === controlIndex(slot) ? null : controlIndex(slot);
        setStatus(learning === null ? "Learning canceled." :
          "Move a control that sends absolute CC data. Sustain and channel mode are reserved.");
      }
      showLinks();
    }

    function handleCC(channel, cc, position) {
      if (cc === 64 || cc >= 120) return;
      const existing = [...ccLinks].find(([, linked]) => linked.cc === cc && linked.channel === channel);
      let index = existing?.[0];
      if (learning !== null) {
        if (existing) ccLinks.delete(index);
        index = learning;
        ccLinks.set(index, { channel, cc });
        learning = null;
        showLinks();
        setStatus("Channel " + channel + " CC " + cc + " now moves " + learnLabel(index) + " in this session.");
      }
      if (index === undefined) return;
      const slot = activeSlots().find(item => controlIndex(item) === index);
      if (!slot) return;
      if (slot.bank) chooseProgram(slot, 1 + Math.round(position * 31 / 127));
      else moveSlot(slot, virtual && !slot.rotary ? position : bindings.value(parameter(slot).id, position));
    }

    function onMidi(data, source) {
      if (midiStatus.selected && !receivedInput) {
        receivedInput = true;
        showGuideInput();
      }
      const type = data[0] & 0xf0;
      if (type === 0xb0) handleCC((data[0] & 15) + 1, data[1], data[2]);
      if (type === 0x80 || type === 0x90 || data[0] === 0xff ||
          (type === 0xb0 && (data[1] === 64 || data[1] >= 120))) {
        tracker.feed(data, source);
        renderNotes(type === 0x90 ? data[1] : undefined, data[2]);
      }
    }

    function updatePort(state) {
      const old = midiStatus;
      midiStatus = state;
      const { connected, selected, inputs, error, supported } = state;
      if (!selected || selected !== old.selected) {
        receivedInput = false;
        showGuideInput();
        tracker.reset("midi");
        ccLinks.clear();
        learning = null;
        renderNotes();
        showLinks();
      }
      byId("source").classList.toggle("active", Boolean(selected));
      byId("source-label").hidden = connected;
      byId("source-label").textContent = virtual ? "Virtual session" : "Local preview";
      byId("connect").disabled = pending || !supported;
      byId("connect").title = !supported ? "Web MIDI needs a compatible desktop browser and a secure context." :
        connected ? "Stop monitoring MIDI" : "Request MIDI input access";
      byId("connect").querySelector("span").textContent = pending ? "Opening…" : connected ? "Disconnect" : "Connect MIDI";
      const selector = byId("port");
      selector.hidden = !connected;
      selector.replaceChildren(new Option(inputs.length ? "Choose input" : "No MIDI inputs", ""));
      for (const port of inputs) selector.append(new Option(port.name, port.id));
      selector.value = selected;
      selector.title = selector.selectedOptions[0]?.textContent || "";
      if (error) setStatus(error, true);
      else if (old.selected && !selected) setStatus("Input released. MIDI notes and learned CC links cleared.");
      else if (selected !== old.selected && selected) setStatus("MIDI input ready. Learn links an absolute CC to a preview control.");
      else if (connected && !inputs.length) setStatus("MIDI access is enabled. Waiting for a connected input.");
      else if (!supported) setStatus("Web MIDI is unavailable here. You can still edit, export and play the local keys.");
    }

    byId("connect").addEventListener("click", async () => {
      if (midiStatus.connected) {
        access.disconnect();
        return;
      }
      pending = true;
      byId("connect").disabled = true;
      byId("connect").querySelector("span").textContent = "Opening…";
      try {
        await access.connect();
      } catch {
        setStatus("Could not open Web MIDI. Check browser permissions and try again.", true);
      } finally {
        pending = false;
        updatePort(midiStatus);
      }
    });
    byId("port").addEventListener("change", async event => {
      try {
        await access.select(event.target.value);
      } catch {
        setStatus("Could not open that MIDI input.", true);
      }
    });

    function renderNotes(attack, velocity = 96) {
      const current = tracker.snapshot();
      syncVirtualNotes(current.notes, attack, velocity);
      const count = current.notes.length;
      const symbol = current.chord || (count === 1 ? current.names[0] : "—");
      byId("readout-kind").textContent = count === 1 ? "Note" : "Chord";
      byId("symbol").textContent = symbol;
      byId("symbol").classList.toggle("long", symbol.length > 8);
      byId("note-count").textContent = count ? "· " + count : "";
      const list = byId("played");
      list.classList.toggle("empty", !count);
      if (count) {
        list.replaceChildren(...current.names.map(name => {
          const label = document.createElement("span");
          label.textContent = name;
          return label;
        }));
      } else {
        list.textContent = "Play a key below or press A–K.";
      }
      const active = new Set(current.notes);
      for (const [number, key] of pianoKeys) {
        const down = active.has(number);
        key.classList.toggle("active", down);
        key.setAttribute("aria-pressed", String(down));
      }
    }

    function manualNote(owner, number) {
      const before = physicalKeys.get(owner);
      if (before === number) return;
      if (before !== undefined) tracker.feed([0x80, before, 0], "local");
      if (number === undefined) {
        physicalKeys.delete(owner);
      } else {
        physicalKeys.set(owner, number);
        tracker.feed([0x90, number, 96], "local");
      }
      renderNotes();
    }

    function setHold(active) {
      hold = active;
      tracker.feed([0xb0, 64, hold ? 127 : 0], "local");
      byId("hold").setAttribute("aria-pressed", String(active));
      renderNotes();
    }

    function clearNotes(everySource) {
      if (everySource) {
        releasePads(false);
        tracker.reset();
        virtualNotes.clear();
        sendVirtual(sim => { sim.clear(); seedFaders(sim); });
      } else tracker.reset("local");
      physicalKeys.clear();
      setHold(false);
    }

    function drawPiano() {
      pianoKeys.clear();
      const keys = document.createDocumentFragment();
      let natural = 0;
      const first = focusedOctave ? 12 : 0;
      const last = focusedOctave ? 24 : 36;
      keyboard.style.setProperty("--white-keys", focusedOctave ? "8" : "22");
      describePiano();
      for (let index = first; index <= last; index++) {
        const semitone = index % 12;
        const accidental = [1, 3, 6, 8, 10].includes(semitone);
        const number = base + index;
        const name = notes.name(number);
        const key = document.createElement("button");
        key.type = "button";
        key.className = "key " + (accidental ? "accidental" : "natural");
        key.tabIndex = index === 12 ? 0 : -1;
        key.dataset.note = String(number);
        key.setAttribute("aria-label", name);
        key.title = name;
        // The D and G groups spread their black keys slightly left and right.
        const offset = ({ 1: -.07, 3: .07, 6: -.10, 10: .10 })[semitone] || 0;
        key.style.setProperty("--key", String(natural + offset));
        if (!accidental) natural++;
        if (index >= 12 && index <= 24) {
          const legend = document.createElement("kbd");
          legend.textContent = keyboardLayout[index - 12];
          key.title += " (" + legend.textContent + ")";
          key.append(legend);
        }
        if (semitone === 0) {
          const octave = document.createElement("small");
          octave.textContent = name;
          key.append(octave);
        }
        pianoKeys.set(number, key);
        keys.append(key);
      }
      keyboard.replaceChildren(keys);
      byId("lower").disabled = base <= 0;
      byId("higher").disabled = base >= 84;
      const range = notes.name(base + first) + "–" + notes.name(base + last);
      byId("range").textContent = range;
      const focus = byId("focus-keys");
      focus.setAttribute("aria-pressed", String(focusedOctave));
      focus.title = focusedOctave ? "Show all 37 keys" : "Zoom to the middle octave";
      focus.setAttribute("aria-label", range + ". " + focus.title);
      renderNotes();
    }

    function shift(amount) {
      const next = clamp(base + amount * 12, 0, 84);
      if (next === base) return;
      const focused = keyboard.contains(document.activeElement);
      clearNotes(false);
      base = next;
      drawPiano();
      if (focused) pianoKeys.get(base + 12).focus();
    }

    function pianoContact(event) {
      if (guide.open) return;
      const key = document.elementFromPoint(event.clientX, event.clientY)?.closest("[data-note]");
      manualNote("pointer:" + event.pointerId, key && keyboard.contains(key) ? Number(key.dataset.note) : undefined);
    }
    keyboard.addEventListener("pointerdown", event => {
      if (event.button !== 0) return;
      event.preventDefault();
      keyboard.setPointerCapture(event.pointerId);
      pianoContact(event);
    });
    keyboard.addEventListener("pointermove", event => {
      if (keyboard.hasPointerCapture(event.pointerId)) pianoContact(event);
    });
    for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) {
      keyboard.addEventListener(type, event => manualNote("pointer:" + event.pointerId, undefined));
    }

    function textInput(element) {
      return !!element.closest("dialog:not(#screen-dialog), select, textarea, [contenteditable=true], input:not([type=range])");
    }
    document.addEventListener("keydown", event => {
      if (guide.open || event.repeat || event.ctrlKey || event.altKey || event.metaKey ||
          event.isComposing || event.target.isContentEditable || textInput(event.target)) return;
      if (event.key === "?" && !screenDialog.open) {
        event.preventDefault();
        openGuide();
        return;
      }
      if (event.code === "Escape") {
        if (screenDialog.open) return;
        if (learning !== null) {
          learning = null;
          showLinks();
          if (virtual && (telemetry.audible || telemetry.audioBusy)) clearNotes(true);
          setStatus("Learning canceled.");
        } else clearNotes(true);
        return;
      }
      const note = event.target.closest("#keyboard [data-note]");
      if (note && ["ArrowRight", "ArrowLeft"].includes(event.code)) {
        event.preventDefault();
        const step = event.code === "ArrowRight" ? 1 : -1;
        const destination = pianoKeys.get(Number(note.dataset.note) + step);
        if (destination) {
          note.tabIndex = -1;
          destination.tabIndex = 0;
          destination.focus();
        }
      } else if (note && ["Space", "Enter"].includes(event.code)) {
        event.preventDefault();
        manualNote(event.code, Number(note.dataset.note));
      } else if (event.code === "KeyP") {
        choosePage("patch");
      } else if (["KeyZ", "KeyX"].includes(event.code)) {
        shift(event.code === "KeyZ" ? -1 : 1);
      } else if (event.code.startsWith("Key")) {
        const semitone = keyboardLayout.indexOf(event.code.slice(3));
        if (semitone >= 0) {
          event.preventDefault();
          manualNote(event.code, base + 12 + semitone);
        }
      }
    });
    document.addEventListener("keyup", event => manualNote(event.code, undefined));
    window.addEventListener("blur", () => clearNotes(false));
    window.addEventListener("pagehide", () => {
      if (engine) stopVirtual();
      clearNotes(true);
      access?.disconnect();
    });
    byId("focus-keys").addEventListener("click", () => {
      focusedOctave = !focusedOctave;
      drawPiano();
    });
    byId("lower").addEventListener("click", () => shift(-1));
    byId("higher").addEventListener("click", () => shift(1));
    byId("hold").addEventListener("click", () => setHold(!hold));
    byId("clear").addEventListener("click", () => clearNotes(true));

    restoreLibrary();
    banks.push(...[..."ABCD"].map(buildBank));
    strips.push(...slotIds.slice(0, 8).map(buildSlot));
    showPresets();
    showPage();
    drawPiano();
    access = LiveMidi.create({ onMessage: onMidi, onChange: updatePort });
    globalThis.LiveEditor = Object.freeze({
      getProfile, setProfile: value => setProfile(value), setStatus,
      simulatorState: () => virtual ? engine.snapshot() : null
    });
  }

  try {
    boot();
  } catch (error) {
    const message = document.getElementById("startup");
    message.hidden = false;
    message.textContent = "Editor startup failed. Keep the HTML, style sheet and all editor scripts together.";
    throw error;
  }
})();
