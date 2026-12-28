// SPDX-License-Identifier: MIT
// Optional offline integration test for either bundle. Supply LIVE_FX_HTML and
// Playwright. LIVE_FX_CHROME optionally selects a local Chromium executable.
const test = require("node:test");
const assert = require("node:assert/strict");
const { pathToFileURL } = require("node:url");
const path = require("node:path");

test("the shortcut sheet lists the hardware guide, transpose limits and 808 sound pairs", () => {
  const markup = require("node:fs").readFileSync(path.join(__dirname, "../index.html"), "utf8");
  const text = markup.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ");
  assert.match(text, /Tap KNOB BANK for Help/);
  assert.match(text, /Hold KNOB BANK for track colors/);
  assert.match(text, /K5 · K8 Semitones on PATCH/);
  assert.match(text, /Hold GLOBE Tap SYNC above PRE 1/);
  assert.match(text, /new pitched keyboard notes \(±12 semitones\)/);
  assert.match(text, /Pad 12 13 14 15 16 MIDI 35 40 43 51 44 Sound 01 02 03 09 11/);
  assert.match(text, /last pad, MIDI note and velocity/);
  const ids = Array.from(markup.matchAll(/\sid="([^"]+)"/g), match => match[1]);
  assert.equal(new Set(ids).size, ids.length, "Unique button and label IDs");
});

const html = process.env.LIVE_FX_HTML;
test("Live FX single-file editor", {
  skip: !html && "Set LIVE_FX_HTML to a local editor bundle",
  timeout: 180000
}, async () => {
  const { chromium } = require("playwright");
  assert.doesNotMatch(html, /^(?:[a-z]+:\/\/|[\\/]{2})/i, "Local file required");
  const browser = await chromium.launch({
    executablePath: process.env.LIVE_FX_CHROME || undefined,
    headless: true,
    args: ["--disable-background-networking", "--disable-sync", "--mute-audio"]
  });
  try {
    const page = await browser.newPage({ viewport: { width: 1366, height: 768 } });
    const unexpected = [];
    page.on("pageerror", e => unexpected.push(e.message));
    await page.route(/^https?:/, route => {
      unexpected.push("Network access");
      return route.abort();
    });
    // The test never requests a real MIDI port.
    await page.addInitScript(() => {
      window.midiRequests = 0;
      Object.defineProperty(navigator, "requestMIDIAccess", { value: async () => {
        ++window.midiRequests;
        const input = {
          id: "fake", name: "Synthetic input", state: "connected",
          open() { this.connection = "open"; }, close() { this.connection = "closed"; }
        };
        window.syntheticInput = input;
        return { inputs: new Map([[input.id, input]]) };
      } });
    });
    await page.goto(pathToFileURL(path.resolve(html)).href);
    const click = selector => page.locator(selector).click();
    const state = () => page.evaluate(() => window.LiveEditor.simulatorState());
    const profile = () => page.evaluate(() => window.LiveEditor.getProfile());
    assert.equal(await page.locator(".key").count(), 37);
    assert.equal(await page.locator(".key.accidental").count(), 15);
    assert.equal(await state(), null);
    assert.equal(await page.locator("#sound").isVisible(), false);
    assert.equal(await page.locator("#sim-switches").isVisible(), false);
    const guide = page.locator("#guide-dialog");
    const helpKey = () => page.keyboard.press("Shift+Slash");
    await click("#help");
    assert.equal(await guide.isVisible(), true);
    const hardware = guide.locator(".sheet-panel.hardware");
    assert.match(await hardware.locator(".sheet-tip").innerText(),/Tap KNOB BANK for Help/);
    assert.equal(await hardware.locator("dt kbd").filter({hasText: /^GLOBE$/}).count(),3);
    assert.equal(await hardware.locator("dt kbd").filter({hasText: /^SHIFT$/}).count(), 0);
    assert.equal(await page.textContent("#guide-input"), "No input selected");
    await page.keyboard.press("Tab");
    assert.equal(await guide.evaluate(el => el.contains(document.activeElement)), true);
    await page.keyboard.press("Escape");
    assert.equal(await guide.isVisible(), false);
    assert.equal(await page.evaluate(() => document.activeElement.id), "help");
    await page.keyboard.down("a");
    await helpKey();
    assert.equal(await guide.isVisible(), true);
    await page.keyboard.up("a");
    await page.keyboard.press("d");
    assert.equal(await page.locator(".key.active").count(), 0);
    await page.keyboard.press("Escape");
    await click("#store");
    await helpKey();
    assert.equal(await guide.isVisible(), false);
    assert.equal(await page.locator("#preset-name").inputValue(), "?");
    await page.keyboard.press("Escape");
    await click("#focus-keys");
    assert.equal(await page.locator(".key").count(), 13);
    assert.equal(await page.textContent("#range"), "C4–C5");
    await click("#focus-keys");
    assert.equal(await page.locator(".key").count(), 37);

    if (await page.locator("[data-page=patch]").getAttribute("aria-pressed") !== "true") {
      await click("[data-page=patch]");
    }
    await page.locator("[data-bank=A] select").selectOption("7");
    await click("[data-bank=C] .up");
    assert.equal(await page.inputValue("[data-bank=C] select"), "8");
    await page.locator("[data-bank=C] select").selectOption("11");
    assert.equal(await page.locator(".bank.selected").getAttribute("data-bank"), "C");
    await page.locator("[data-slot=K5] select").selectOption("mono");
    assert.equal((await profile()).quick[4], "mono");
    await page.locator("[data-slot=F1] select").selectOption("reverb_send");
    assert.equal((await profile()).fx[0], "reverb_send");
    await click("[data-page=quick]");
    await click("#connect");
    await page.waitForFunction(() => document.getElementById("port").value === "fake");
    assert.equal(await page.textContent("#guide-input"), "Waiting for MIDI");
    await click("[data-slot=F1] .learn");
    await page.evaluate(() => {
      for (const data of [[176, 21, 100], [144, 60, 99], [144, 64, 99], [144, 67, 99]]) {
        window.syntheticInput.onmidimessage({ data: new Uint8Array(data) });
      }
    });
    assert.equal(await page.textContent("#symbol"), "C");
    assert.equal(await page.textContent("#guide-input"), "MIDI received");
    assert.equal(await page.locator(".learn.bound").count(), 1);
    const expected = await page.evaluate(() =>
      window.LiveBindings.value(window.LiveEditor.getProfile().quick[0], 100));
    assert.equal(await page.inputValue("[data-slot=F1] input"), String(expected));
    await click("#connect");
    assert.equal(await page.textContent("#guide-input"), "No input selected");
    assert.equal(await page.locator(".key.active").count(), 0);

    if (await page.locator("#simulate").isVisible()) {
      // Compatible with the original 19-target build too. Exercise pickup
      // against the actual exported synth values, not a mock of the engine.
      await page.evaluate(() => window.LiveEditor.setProfile({
        version: 1, name: "DX7 test",
        quick: ["algorithm", "feedback", "transpose", "level", "algorithm", "feedback", "transpose", "level"],
        fx: ["reverb_send", "delay_send", "level", "return", "reverb_time", "delay_feedback", "level", "return"]
      }));
      await click("#simulate");
      await page.waitForFunction(() => !document.getElementById("simulate").disabled);
      assert.equal((await state())?.ready, true);
      const sound = page.locator("#sound");
      assert.equal(await sound.isVisible(), true);
      assert.equal(await sound.getAttribute("aria-pressed"), "false");
      assert.equal((await state()).audible, false);
      if ((await state()).audioAvailable) {
        // Only a trusted user gesture may opt in. Keep Chromium muted and
        // never send any notes while the audition engine is running.
        await page.evaluate(() => document.getElementById("sound").click());
        assert.equal((await state()).audible, false);
        const switchSound = async enabled => {
          await sound.click();
          await page.waitForFunction(() => !window.LiveEditor.simulatorState().audioBusy);
          const current = await state();
          assert.equal(current.audible, enabled, current.audioError || "Unexpected audio state");
          assert.equal(await sound.getAttribute("aria-pressed"), String(enabled));
        };
        await switchSound(true);
        await switchSound(false);
        await switchSound(true);
        await click("#clear");
        assert.equal((await state()).audible, false);
        assert.equal(await sound.getAttribute("aria-pressed"), "false");
      } else {
        assert.equal(await sound.isDisabled(), true);
      }
      const screenColors = await page.evaluate(() => {
        const ctx = document.getElementById("sim-lcd").getContext("2d");
        return new Set(new Uint32Array(ctx.getImageData(0, 0, 240, 240).data.buffer)).size;
      });
      assert.ok(screenColors > 2);
      await click("#zoom-screen");
      assert.equal(await page.locator("#large-screen #sim-lcd").count(), 1);
      await page.keyboard.press("Escape");
      await page.waitForSelector("#zoom-screen #sim-lcd");
      const before = await state();
      const f1 = page.locator("[data-slot=F1] input");
      if (before.targets[0] > 4) {
        await f1.press("ArrowRight");
        assert.equal((await state()).values[0], before.values[0]);
        assert.equal((await state()).pickup[0], true);
      }
      await f1.press("End");
      assert.equal((await state()).values[0], 32);
      assert.equal((await state()).pickup[0], false);
      await page.locator("[data-slot=K1] input").press("ArrowLeft");
      assert.equal((await state()).values[0], 31);

      await click("#hold");
      for (const key of ["a", "d", "g"]) await page.keyboard.press(key);
      assert.deepEqual((await state()).notes, [60, 64, 67]);
      await click("[data-page=fx]");
      assert.deepEqual((await state()).notes, [60, 64, 67]);
      await click("#clear");
      assert.deepEqual((await state()).notes, []);
      await page.locator("[data-slot=F1] select").selectOption("reverb_time");
      assert.equal((await state()).profile.fx[0], "reverb_time");

      if (before.patchAvailable) {
        await click("[data-page=patch]");
        assert.equal((await state()).latched, true);
        const requests = await page.evaluate(() => window.midiRequests);
        const shift = page.locator("#sim-shift");
        const checkShift = async down => {
          assert.equal((await state()).shiftHeld, down);
          assert.equal(await shift.getAttribute("aria-pressed"), String(down));
        };
        await shift.hover();
        await page.mouse.down();
        await checkShift(true);
        await page.mouse.move(1, 1);
        await page.mouse.up();
        await checkShift(false);
        await click("#zoom-screen");
        await shift.focus();
        await page.keyboard.down("Space");
        await checkShift(true);
        await page.keyboard.up("Space");
        await checkShift(false);
        if ((await state()).panelAvailable) {
          const pads = page.locator("#pad-grid button");
          assert.equal(await pads.count(), 16);
          await click("#guide-left");
          assert.equal((await state()).guidePage, 1);
          await page.keyboard.press("ArrowRight");
          assert.equal((await state()).guidePage, 2);
          await click("#guide-right");
          assert.equal((await state()).guidePage, 3);
          if ((await state()).guidePages===9) {
            await page.keyboard.press("ArrowLeft");
            assert.equal((await state()).guidePage,2);
          }
          await click("#guide-left");
          assert.equal((await state()).guidePage, 0);
          await click("#oct-plus");
          assert.equal((await state()).keyShift, 1);
          const pad = pads.nth(11);
          await pad.focus();
          await page.keyboard.down("Space");
          assert.deepEqual((await state()).heldPads, [12]);
          assert.deepEqual((await state()).lastPad, { id: 12, note: 35, velocity: 96 });
          await page.keyboard.up("Space");
          assert.deepEqual((await state()).heldPads, []);
          await pad.hover();
          await page.mouse.down();
          assert.deepEqual((await state()).heldPads, [12]);
          await page.mouse.move(1, 1);
          await page.mouse.up();
          assert.deepEqual((await state()).heldPads, []);
          await click("#oct-reset");
          assert.equal((await state()).keyShift, 0);
          await click("#panel-patch");
          assert.equal(await page.locator("#oct-plus").isDisabled(),false);
          assert.equal(await page.locator("#guide-left").isDisabled(),false);
          await click("#panel-patch");
          assert.equal((await state()).latched, true);
          assert.equal((await state()).audible, false);
        }
        if ((await state()).portsAvailable) {
          assert.equal((await state()).usb, true);
          assert.equal((await state()).ble, true);
          await click("#sim-usb");
          await click("#sim-ble");
          assert.equal((await state()).usb, false);
          assert.equal((await state()).ble, false);
          await shift.focus();
          await page.keyboard.down("Enter");
          await checkShift(true);
          await page.evaluate(() => window.LiveEditor.setProfile(window.LiveBindings.presets[1]));
          await checkShift(false);
          await page.keyboard.up("Enter");
          assert.equal((await state()).usb, false);
          assert.equal((await state()).ble, false);
          await click("#sim-usb");
          await click("#sim-ble");
        }
        await page.keyboard.press("Escape");
        await page.waitForSelector(".sim-telemetry #sim-switches");
        assert.equal(await page.evaluate(() => window.midiRequests), requests);
        assert.equal(await page.textContent("#guide-input"), "No input selected");
        await page.locator("[data-bank=B] select").selectOption("6");
        assert.equal((await state()).program, 37);
        await page.locator("[data-bank=C] select").selectOption("6");
        assert.equal((await state()).program, 69);
        await click("[data-bank=B] .down");
        assert.equal((await state()).program, 36);
        await page.locator("[data-slot=K5] select").selectOption("mono");
        assert.equal((await state()).profile.quick[4], "mono");

        await page.evaluate(() => window.LiveEditor.setProfile(window.LiveBindings.presets[0]));
        const move = (id, key) => page.locator("[data-slot=" + id + "] input").press(key);
        await move("F1", "End");
        await move("F1", "Home");
        await move("F2", "Home");
        await move("F2", "End");
        assert.deepEqual((await state()).values.slice(0, 2), [0, 127]);
        for (const id of ["K5", "K6", "K7"]) await move(id, "End");
        await move("K8", "Home");
        assert.deepEqual((await state()).values.slice(8), [32, 7, 1, 0]);
        await click("#hold");
        await page.keyboard.press("a");
        await click("#clear");
        assert.deepEqual((await state()).notes, []);
        assert.equal((await state()).latched, true);
        await click("[data-page=patch]");
        assert.equal((await state()).page,"patch");
        await click("[data-page=fx]");
        assert.equal((await state()).page,"fx");
      }
    }
    for (const width of [1366, 1024, 768, 390, 320]) {
      await page.setViewportSize({ width, height: 768 });
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
      if ((await state())?.panelAvailable) {
        await click("#sim-screen");
        const dialog = page.locator("#screen-dialog");
        assert.ok(await dialog.evaluate(el => el.scrollWidth <= el.clientWidth), "Fit panel at " + width);
        await page.keyboard.press("Escape");
        await page.waitForSelector("#zoom-screen #sim-lcd");
      }
    }
    if (await state()) {
      await click("#simulate");
      assert.equal(await page.locator("#sound").isVisible(), false);
      assert.equal(await state(), null);
    }
    assert.deepEqual(unexpected, []);
  } finally {
    await browser.close();
  }
});
