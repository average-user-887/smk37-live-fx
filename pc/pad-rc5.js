// SPDX-License-Identifier: MIT
// Only the embedded Pro firmware draws the LCD and supplies the logical pad colors.
(function () {
  "use strict";
  const $ = id => document.getElementById(id);
  const module = $("rc5");
  function unavailable(message) {
    $("panel").disabled = true;
    $("warning").hidden = false;
    $("warning").textContent = message;
    $("build").textContent = "Simulator unavailable";
  }
  if (!module) {
    unavailable("Open the bundled RC5 panel or build it with tools/bundle-rc5.py.");
    return;
  }
  let vm;
  try {
    const data = Uint8Array.from(atob(module.textContent.trim()), c => c.charCodeAt(0));
    const binary = new WebAssembly.Module(data);
    if (WebAssembly.Module.imports(binary).length) throw Error();
    vm = new WebAssembly.Instance(binary, {}).exports;
    if (typeof vm.sim_live_panel !== "function") throw Error();
    vm._initialize();
  } catch {
    unavailable("The RC5 simulator could not start. Check the bundle and WebAssembly support.");
    return;
  }
  const padKeys = "QWERTYUIASDFGHJK";
  const names = ["Kick","Snare","Low","Mid","High","Rim","Clap","Bell",
                 "Cym","Open","Hat","Kick′","Snare′","Low′","Cym′","Hat′"];
  const pitches = [36,38,41,45,48,37,39,56,49,46,42,35,40,43,51,44];
  const shared = [1,2,3,9,11];
  const digits = [12,14,16,17,19,21,23,24];
  const pages = ["","Play","FX","Pads"];
  const buttons = Array.from(document.querySelectorAll("[data-mode]"));
  const ctx = $("lcd").getContext("2d", {alpha:false});
  const screen = ctx.createImageData(240,240);
  const number = n => String(n).padStart(2,"0");
  const text = (node,value) => { if (node.textContent !== value) node.textContent = value; };
  const pressed = (node,on) => {
    if (node.getAttribute("aria-pressed") !== String(on)) node.setAttribute("aria-pressed",String(on));
  };
  function add(host,tag,css,value) {
    const node = document.createElement(tag);
    node.className = css;
    if (value) node.textContent = value;
    host.append(node);
    return node;
  }

  // sim_render advances the same scan/lighting clock as the instrument.
  // The rendered audio buffer stays inside the module.
  let debt = 0, revision, previousTime = null;
  const block = vm.sim_block_frames();
  function advance(ms) {
    debt += ms * 44.1;
    while (debt >= block) {
      vm.sim_render();
      debt -= block;
    }
  }
  function send(kind,id,value) {
    if (vm.sim_smk37(kind,id,value)) throw Error("Rejected virtual panel event");
  }
  function button(id,value) { send(0,id,value); advance(55); }
  function tap(id) { button(id,1); button(id,0); }
  const patchOn = () => !!(vm.sim_live_effects() & (1<<16));
  const bankOn = () => !!(vm.sim_smk37_state() & 8);
  const guidePage = () => vm.sim_live_panel() & 3;
  function banked(action) {
    const temporary = !bankOn();
    if (temporary) button(0,1);
    try { action(); } finally { if (temporary) button(0,0); }
  }
  function lcd() {
    const v = vm.sim_frame_revision();
    if (revision === v) return;
    revision = v;
    const pixels = new Uint16Array(vm.memory.buffer,vm.sim_pixels(),240*240);
    const out = screen.data;
    for (let i=0,j=0; i<pixels.length; ++i,j+=4) {
      const c = pixels[i];
      out[j] = (c>>11)*255/31;
      out[j+1] = ((c>>5)&63)*255/63;
      out[j+2] = (c&31)*255/31;
      out[j+3] = 255;
    }
    ctx.putImageData(screen,0,0);
  }
  function illuminate(node,rgb) {
    // Preserve the exact pixel for inspection. Only scale its on-screen diffusion.
    if (node.lastRGB === rgb) return;
    node.lastRGB = rgb;
    node.dataset.rgb = rgb.toString(16).padStart(6,"0");
    const channels = [rgb>>16,(rgb>>8)&255,rgb&255], peak = Math.max(...channels);
    const power = Math.sqrt(peak/48);
    const hue = channels.map(v => peak ? Math.round(255*Math.pow(v/peak,.71)) : 0);
    node.style.setProperty("--light",hue.join(","));
    node.style.setProperty("--power",Math.min(.99,1.34*power).toFixed(3));
    node.style.setProperty("--halo",(.78*power).toFixed(3));
  }

  // A single control can have several owners, such as a pointer and a key.
  // The final owner releases the note. Latching KNOB BANK owns a separate hold.
  const owners = new Map(), held = new Set(), timers = new Set();
  const pads = [], keys = [];
  const bank = {kind:0,id:0}, minus = {kind:0,id:4}, plus = {kind:0,id:5};
  function edge(control,on) {
    if (control.kind === 0) button(control.id,+on);
    else send(control.kind,control.id,on ? Number($("velocity").value) : 0);
    if (control.node) pressed(control.node,on);
  }
  function down(owner,control) {
    if (owners.has(owner)) return;
    owners.set(owner,control);
    if (!held.has(control)) {
      held.add(control);
      edge(control,true);
    }
    paint();
  }
  function up(owner) {
    const control = owners.get(owner);
    if (!control) return;
    owners.delete(owner);
    if (![...owners.values()].includes(control)) {
      held.delete(control);
      edge(control,false);
    }
    paint();
  }
  function releaseAll() {
    for (const timer of timers) clearTimeout(timer);
    timers.clear();
    owners.clear();
    for (const control of held) edge(control,false);
    held.clear();
    paint();
  }
  function playable(node,kind,id) {
    const control = {kind,id,node};
    node.addEventListener("pointerdown",e => {
      if (e.button !== 0) return;
      e.preventDefault();
      node.focus({preventScroll:true});
      node.setPointerCapture(e.pointerId);
      down("pointer"+e.pointerId,control);
    });
    node.addEventListener("lostpointercapture",e => up("pointer"+e.pointerId));
    node.addEventListener("contextmenu",e => e.preventDefault());
    node.addEventListener("keydown",e => {
      if (e.key !== " " && e.key !== "Enter") return;
      e.preventDefault();
      if (!e.repeat) down("native"+e.code,control);
    });
    node.addEventListener("click",e => {
      if (e.detail || e.pointerType) return; // Activation by assistive technology.
      const owner = Symbol();
      down(owner,control);
      const timer = setTimeout(() => { timers.delete(timer); up(owner); },220);
      timers.add(timer);
    });
    pressed(node,false);
    return control;
  }
  for (let i=0; i<16; ++i) {
    const node = add($("pads"),"button","pad");
    node.setAttribute("aria-keyshortcuts",padKeys[i]);
    const rubber = add(node,"span","rubber");
    add(rubber,"b","",number(i+1));
    add(rubber,"em","",padKeys[i]);
    const caption = add(node,"span","caption");
    const name = add(caption,"span","");
    const note = add(caption,"small","");
    pads.push(Object.assign(playable(node,3,i),{name,note}));
  }
  let whites = 0;
  for (let i=0; i<37; ++i) {
    const black = [1,3,6,8,10].includes(i%12), digit = digits.indexOf(i)+1;
    const outer = i<12 || i>24;
    const node = add($("piano"),"button","key"+(black?" black":"")+(outer?" outer":""),digit ? String(digit) : "");
    node.style.setProperty("--position",String(black ? whites-.31 : whites++));
    node.setAttribute("aria-label","Piano key "+(i+1)+(digit?", shortcut "+digit:""));
    if (digit) node.setAttribute("aria-keyshortcuts",String(digit));
    keys.push(playable(node,1,i));
  }

  let previousBank;
  function paint() {
    const data = vm.sim_live_panel(), guide = data&3, shift = ((data>>2)&31)-12;
    const pad = (data>>7)&31, note = (data>>12)&127, velocity = (data>>19)&127;
    const latched = patchOn(), bankedNow = bankOn();
    const mode = vm.sim_live_pad_mode(), instruments = vm.sim_smk37_instruments();
    text($("patch"),latched?"PATCH ON":"PATCH OFF");
    text($("track"),"KEYS T"+((instruments&7)+1)+" · PADS T"+(((instruments>>3)&7)+1));
    text($("shift"),(shift>0?"+":"")+shift+" st");
    text($("guidePage"),guide?"Guide "+guide+"/3 · "+pages[guide]:"");
    text($("lastPad"),pad?"Pad "+number(pad)+" · "+names[pad-1]+(pad>11?" shares "+number(shared[pad-12]):""):"Play a pad");
    text($("level"),pad?"Pitch "+note+" · Velocity "+velocity:"");
    text($("rowName"),bankedNow?"TRACK / MUTE":"808 PADS");
    text($("padHelp"),bankedNow?"Upper selects · Lower mutes":"Q – I / A – K");
    text($("bankState"),owners.has("latch")?"Click again to release":bankedNow?"Held":"Hold B or click to latch");
    text($("guide"),guide?"← Exit guide":"← Pin guide");
    text($("guideHint"),!latched?"Select T1 and return to PATCH to use shortcuts.":
      guide?"Tap → for the next page. Keep playing with the guide open.":"Hold KNOB BANK and tap ← to pin the guide.");
    pressed($("guide"),!!guide);
    pressed($("bank"),bankedNow);
    $("next").disabled = !guide;
    $("guide").disabled = !latched;
    $("home").hidden = latched;
    const busy = held.has(minus)||held.has(plus);
    $("minus").disabled = !latched||busy||shift<=-12;
    $("plus").disabled = !latched||busy||shift>=12;
    $("zero").disabled = !latched||busy;
    buttons.forEach((b,i) => { pressed(b,i===mode); b.disabled=!latched; });
    pads.forEach(({node,name,note},i) => {
      illuminate(node,vm.sim_live_pad_rgb(i));
      if (previousBank===bankedNow) return;
      const label = bankedNow ? (i<8?"T":"M")+(i%8+1) : names[i];
      const detail = bankedNow ? (i<8?"Select":"Mute")+" track "+(i%8+1) :
        names[i]+" · pitch "+pitches[i]+(i>=11?" · same sound as "+number(shared[i-11]):"");
      text(name,label);
      text(note,bankedNow?"":String(pitches[i]));
      node.title = "Pad "+number(i+1)+" · "+detail+" · "+padKeys[i];
      node.setAttribute("aria-label",node.title);
    });
    previousBank = bankedNow;
    lcd();
  }

  function guide() {
    if (!patchOn()) return;
    if (guidePage()) tap(2);
    else banked(() => tap(2));
    up("latch");
    paint();
  }
  function nextPage() {
    if (guidePage()) { tap(3); paint(); }
  }
  function transpose(direction) {
    if (!patchOn()||held.has(minus)||held.has(plus)) return;
    banked(() => {
      if (direction) tap(direction>0?5:4);
      else {
        button(4,1); button(5,1);
        button(5,0); button(4,0);
      }
    });
    paint();
  }
  function choose(mode) {
    if (!patchOn()) return;
    releaseAll();
    if (guidePage()) tap(2);
    tap(10); // GLOBE opens MIX.
    const delta = mode-vm.sim_live_pad_mode();
    if (delta) { send(4,5,delta); advance(75); }
    tap(10);
    if (!patchOn()) tap(12);
    advance(100);
    paint();
  }
  function restart(fresh) {
    if (!fresh) { releaseAll(); advance(2500); }
    vm.sim_boot(fresh?3:2);
    debt = 0;
    previousTime = null;
    revision = undefined;
    advance(2600);
    paint();
  }
  buttons.forEach(b => b.onclick = () => choose(Number(b.dataset.mode)));
  $("home").onclick = () => {
    releaseAll();
    banked(() => { send(3,0,96); advance(55); send(3,0,0); advance(55); });
    if (!patchOn()) tap(12);
    paint();
  };
  $("minus").onclick = () => transpose(-1);
  $("plus").onclick = () => transpose(1);
  $("zero").onclick = () => transpose(0);
  $("guide").onclick = guide;
  $("next").onclick = nextPage;
  $("bank").onclick = () => owners.has("latch") ? up("latch") : down("latch",bank);
  $("velocity").oninput = () => text($("strength"),$("velocity").value);
  $("release").onclick = releaseAll;
  $("restart").onclick = () => restart(false);
  document.addEventListener("keydown",e => {
    if (e.defaultPrevented||e.metaKey||e.ctrlKey||e.altKey||e.repeat||e.isComposing) return;
    if (e.target?.matches?.("input:not([type=range]), textarea, select, [contenteditable=true]")) return;
    const c = e.code;
    if (c==="Escape") { e.preventDefault(); releaseAll(); return; }
    if (c==="ArrowLeft"||c==="ArrowRight") {
      if (e.target===$("velocity")) return;
      if (c==="ArrowLeft" && (guidePage()||bankOn())) { e.preventDefault(); guide(); }
      if (c==="ArrowRight" && guidePage()) { e.preventDefault(); nextPage(); }
      return;
    }
    let control;
    if (c==="KeyB") control = bank;
    else if (/^Key[A-Z]$/.test(c)) control = pads[padKeys.indexOf(c.slice(3))];
    else if (/^Digit[1-8]$/.test(c)) control = keys[digits[Number(c.slice(5))-1]];
    else if (bankOn() && patchOn()) {
      if (c==="Minus") control = minus;
      if (c==="Equal") control = plus;
    }
    if (control) { e.preventDefault(); down("key"+c,control); }
  });
  document.addEventListener("keyup",e => { up("key"+e.code); up("native"+e.code); });
  for (const event of ["pointerup","pointercancel"]) {
    window.addEventListener(event,e => up("pointer"+e.pointerId),true);
  }
  window.addEventListener("blur",releaseAll);
  window.addEventListener("pagehide",releaseAll);
  document.addEventListener("visibilitychange",() => {
    if (document.hidden) releaseAll();
    previousTime = null;
  });
  function animate(now) {
    if (previousTime===null) previousTime = now;
    if (!document.hidden && now-previousTime>=15) {
      advance(Math.min(85,now-previousTime));
      previousTime = now;
      paint();
    }
    requestAnimationFrame(animate);
  }
  restart(true);
  text($("build"),"RC5 · "+module.dataset.build.slice(0,8));
  $("panel").disabled = false;
  requestAnimationFrame(animate);
})();
