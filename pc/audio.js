// SPDX-License-Identifier: MIT
// Optional monitor for the simulator's interleaved 44.1 kHz stereo blocks.
// No AudioContext is constructed before an explicit request. Only an attack
// while armed starts the scheduler. No sequencer, microphone or MIDI access.
(() => {
  "use strict";

  const RATE = 44100;
  const BLOCK = 128;
  const CHUNK = BLOCK * 4;
  const LEVEL = 0.125; // Fixed maximum peak, about -18 dBFS.
  const AHEAD = 0.035;
  const TICK_MS = 9;
  const IDLE = Math.ceil(2.5 * RATE / CHUNK);

  function sample(x) {
    return Number.isFinite(x) ? Math.min(1, Math.max(-1, x)) * LEVEL : 0;
  }

  function create({ render, held, draw, changed }) {
    const Context = globalThis.AudioContext || globalThis.webkitAudioContext;
    let active = null;
    let error = "";

    function snapshot() {
      return {
        audioAvailable: typeof Context === "function",
        audible: !!active?.ready, audioBusy: !!active && !active.ready,
        audioError: error
      };
    }

    function stop(reason = "") {
      const session = active;
      active = null;
      error = reason;
      if (!session) return;
      clearTimeout(session.timer);
      clearTimeout(session.timeout);
      session.cancel?.();
      globalThis.removeEventListener?.("pagehide", session.hide);
      globalThis.document?.removeEventListener("visibilitychange", session.visibility);
      const ctx = session.ctx;
      if (!ctx) return;
      ctx.onstatechange = null;
      for (const source of session.sources) {
        source.onended = null;
        try { source.stop(); } catch { /* Already ended. */ }
        source.disconnect();
      }
      session.sources.clear();
      try { Promise.resolve(ctx.close()).catch(() => {}); } catch { /* Already closed. */ }
    }

    function fail(session, message) {
      if (session !== active) return;
      stop(message);
      changed();
    }

    function fill(session, when) {
      const ctx = session.ctx;
      const buffer = ctx.createBuffer(2, CHUNK, RATE);
      const left = buffer.getChannelData(0), right = buffer.getChannelData(1);
      let nonzero = false;
      for (let offset = 0; offset < CHUNK; offset += BLOCK) {
        // The returned view is valid only until the next render call.
        const pcm = render();
        if (pcm.length !== BLOCK * 2) throw new Error("Unexpected simulator block size");
        for (let i = 0; i < BLOCK; i++) {
          const l = sample(pcm[2 * i]), r = sample(pcm[2 * i + 1]);
          left[offset + i] = l;
          right[offset + i] = r;
          if (Math.abs(l) > 0.000001 || Math.abs(r) > 0.000001) nonzero = true;
        }
      }
      session.quiet = nonzero || held() ? 0 : session.quiet + 1;
      if (!nonzero) return;
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.connect(ctx.destination);
      session.sources.add(source);
      source.onended = () => {
        source.disconnect();
        session.sources.delete(source);
      };
      source.start(when);
    }

    function pump(session) {
      if (active !== session || !session.ready || !session.playing) return;
      try {
        const now = session.ctx.currentTime;
        // Never replay a backlog after a delayed browser task. Each batch starts
        // at an integer frame offset from the same clock origin.
        if (session.origin + session.frames / RATE < now + 0.001) {
          session.origin = now + 0.005;
          session.frames = 0;
        }
        while (session.origin + session.frames / RATE < now + AHEAD) {
          fill(session, session.origin + session.frames / RATE);
          session.frames += CHUNK;
        }
        if (now >= session.nextDraw) {
          draw();
          session.nextDraw = now + 0.03;
        }
        if (session.quiet >= IDLE) {
          session.playing = false;
          draw();
          return;
        }
        session.timer = setTimeout(() => pump(session), TICK_MS);
      } catch {
        fail(session, "Audio output stopped. The silent simulator is still available.");
      }
    }

    function trigger() {
      const session = active;
      if (!session?.ready || session.playing) return;
      session.playing = true;
      session.origin = session.ctx.currentTime + 0.005;
      session.frames = session.quiet = session.nextDraw = 0;
      session.timer = setTimeout(() => pump(session), 0);
    }

    async function start() {
      if (active) return;
      if (!Context || globalThis.document?.hidden || globalThis.navigator?.userActivation?.isActive === false) {
        error = !Context ? "Web Audio is unavailable." : "Click the monitor button in the active window.";
        changed();
        return;
      }
      error = "";
      const session = { ready: false, playing: false, sources: new Set() };
      active = session;
      try {
        const ctx = session.ctx = new Context({ sampleRate: RATE, latencyHint: "interactive" });
        session.hide = () => fail(session, "");
        session.visibility = () => { if (globalThis.document.hidden) session.hide(); };
        globalThis.addEventListener?.("pagehide", session.hide);
        globalThis.document?.addEventListener("visibilitychange", session.visibility);
        ctx.onstatechange = () => {
          if (session.ready && ctx.state !== "running") {
            fail(session, "Audio stopped. Click the monitor button to try again.");
          }
        };
        // Call resume in the activation handler, before awaiting anything.
        const running = ctx.state === "running" ? Promise.resolve() : ctx.resume();
        const cancelled = new Promise(resolve => {
          session.cancel = resolve;
          session.timeout = setTimeout(resolve, 3000);
        });
        changed();
        await Promise.race([running, cancelled]);
        clearTimeout(session.timeout);
        if (active !== session) return;
        if (ctx.state !== "running") throw new Error("No running audio context");
        session.ready = true;
        changed();
      } catch {
        fail(session, "Audio is unavailable. Check your browser's sound settings.");
      }
    }

    return Object.freeze({ start, stop, trigger, snapshot, playing: () => !!active?.playing });
  }

  globalThis.LiveAudio = Object.freeze({ create });
})();
