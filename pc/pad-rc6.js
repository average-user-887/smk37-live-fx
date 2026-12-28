// SPDX-License-Identifier: MIT
// Only the embedded Pro firmware draws the LCD and supplies the logical pad colors.
(function () {
  "use strict";
  const $ = id => document.getElementById(id);
  const module = $("rc6");
  function unavailable(message) {
    $("panel").disabled = true;
    $("warning").hidden = false;
    $("warning").textContent = message;
    $("build").textContent = "Simulator unavailable";
  }
  if (!module) {
    unavailable("Open the bundled RC6D panel or build it with tools/bundle-rc6.py.");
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
    unavailable("The RC6D simulator could not start. Check the bundle and WebAssembly support.");
    return;
  }
  const padKeys = "QWERTYUIASDFGHJK";
  const names = ["Kick","Snare","Low","Mid","High","Rim","Clap","Bell",
                 "Cym","Open","Hat","Kick′","Snare′","Low′","Cym′","Hat′"];
  const pitches = [36,38,41,45,48,37,39,56,49,46,42,35,40,43,51,44];
  const shared = [1,2,3,9,11];
  const samplePitches = [36,38,37,41,47,48,42,46];
  const digits = [12,14,16,17,19,21,23,24];
  const pages = ["","Play","FX","Pads","SEQ","Save"];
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
  const guidePage = () => (vm.sim_live_panel() & 3) | ((vm.sim_live_panel() >>> 24) & 4);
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

  // Controls dispatch the same physical events as the Pro. Read the actual
  // frame, including requested/current lengths and per-track 64-bit masks.
  const snapshot = () => new Uint8Array(vm.memory.buffer,vm.sim_state(),225);
  const routes = () => vm.sim_smk37_instruments();
  const padFocus = () => !!(routes() & (1<<20));
  const master = () => Math.round((vm.sim_smk37_state()>>>16)*127/1023);
  const engines = ["DX7 FM","Bass 303","808 kit","PSG","Pluck","Samples"];
  const roles = ["PROJECT","LIVE","OFF"];
  const counters = Array.from({length:16},()=>add($("steps"),"span",""));
  const label = (bytes,at) => {
    let v="";
    for(let i=at;i<at+16&&bytes[i];++i) v+=String.fromCharCode(bytes[i]);
    return v;
  };
  function pageName(target="SEQ PAGE"){
    const a=vm.sim_lcd_targets(), n=vm.sim_lcd_count();
    const d=new Uint8Array(vm.memory.buffer,a,n*64);
    for(let at=0;at<d.length;at+=64)
      if(label(d,at+32)===target)return label(d,at+48);
    return "";
  }
  function rotary(i,delta) {
    if(bankOn())return;
    send(4,i,delta);
    advance(70);
    paint();
  }
  const encoders=Array.from({length:7},(_,i)=>{
    const el=add($("encoderStrip"),"div","");
    const name=add(el,"small",""), value=add(el,"strong","");
    const buttons=[-1,1].map(delta=>{
      const b=add(el,"button","",delta<0?"−":"+");
      b.onclick=()=>rotary(i,delta);
      return b;
    });
    return {el,name,value,buttons};
  });
  const scene = action => () => {
    releaseAll();
    if(guidePage())tap(2);
    action();
    advance(90);
    paint();
  };
  function focus(pad) {
    if(snapshot()[1]===10)tap(15);
    if(pad!==padFocus())tap(7);
    if(snapshot()[1]!==1||pageName().split(" ")[0]!=="1/3")tap(15);
  }
  $("patchView").onclick=scene(()=>{ if(!patchOn())tap(12); });
  $("seqView").onclick=scene(()=>focus(false));
  $("kitView").onclick=scene(()=>focus(true));
  $("fxView").onclick=scene(()=>tap(14));
  $("swap").onclick=scene(()=>{tap(7);if(snapshot()[1]!==1)tap(15)});
  $("grid").onclick=scene(()=>banked(()=>tap(7)));
  $("play").onclick=scene(()=>tap(16));
  $("rec").onclick=scene(()=>tap(17));
  $("take").onclick=scene(()=>{button(16,1);tap(17);button(16,0)});
  $("rewind").onclick=scene(()=>{button(2,1);tap(16);button(2,0);tap(15)});
  $("rhythm").onclick=scene(()=>{
    if(pageName().startsWith("A"))tap(15);
    const current=Number(pageName().slice(0,1));
    if(current>=1 && current<=3 && current!==2)send(4,4,2-current);
  });
  $("advanced").onclick=scene(()=>{
    if(pageName().startsWith("A"))tap(15);
    else banked(()=>tap(15));
  });
  $("source").onclick=scene(()=>banked(()=>tap(12)));
  $("cancel").onclick=scene(()=>tap(15));
  $("apply").onclick=scene(()=>tap(3));
  // Match exactly one hardware press per action, including confirmation.
  $("leftArrow").onclick=scene(()=>tap(2));
  $("rightArrow").onclick=scene(()=>tap(3));
  $("editProject").onclick=scene(()=>tap(15));
  $("master").oninput=()=>{
    if(bankOn()){paint();return;}
    const v=Math.max(0,Math.min(127,Math.round(Number($("master").value))));
    if(!Number.isFinite(v) || v===master())return;
    send(4,7,v-master());
    advance(45);
    paint();
  };
  function transport(state,latched,bankedNow) {
    const t=state[0], row=8+t*20, seq=state[1]===1, fx=state[1]===10, source=state[1]===11;
    const pad=padFocus(), kit=1+((routes()>>>3)&7);
    const rec=!!state[4], playing=!!state[row+6], count=vm.sim_count_in();
    const flags=vm.sim_live_panel(), single=!!(flags&(1<<28)), sound=!!(flags&(1<<27));
    const guide=guidePage(), role=vm.sim_smk37_session(t)&255;
    const save=state[1]===8, presets=state[1]===16, library=save||presets;
    const info=library?vm.sim_live_library():0, slot=number(info&31), factory=!!(info&32);
    const replace=!!(info&1024), occupied=!!(info&2048), dirty=!!(info&4096);
    const page=save?"SAVE PROJECT":presets?"PRESETS":seq?pageName():source?"SOURCE":fx?"FX · "+pageName("FX PAGE"):latched?sound?"2/2 SOUND":"1/2 BANKS":"OVERVIEW";
    const padGrid=seq&&!!(vm.sim_smk37_state()&2), inGroup=seq&&(page.startsWith("A3/")||page.startsWith("A4/"));
    const advanced=seq&&page.startsWith("A");
    const first=seq?vm.sim_step_first():0, cursor=state[2], position=state[row+7];
    const length=state[209+t], target=state[217+t];
    $("master").disabled=bankedNow;
    $("master").value=String(master());
    text($("volume"),String(master()).padStart(3,"0")+" / 127");
    text($("gesture"),bankedNow?"Release KNOB BANK":"K8 · MASTER");
    text($("kitView"),(state[8+(kit-1)*20]===2?"Drums":state[8+(kit-1)*20]===5?"Samples":"Pads")+" · T"+kit);
    pressed($("patchView"),latched);pressed($("seqView"),seq&&!pad);pressed($("kitView"),seq&&pad);
    pressed($("fxView"),fx);pressed($("grid"),padGrid);
    $("transport").hidden=false;
    $("lighting").hidden=!latched;
    $("performance").hidden=source;
    $("patchView").disabled=source||rec;
    $("seqView").disabled=$("kitView").disabled=$("fxView").disabled=source;
    $("home").hidden=latched||seq||source||fx||rec||library;
    $("leftArrow").hidden=(!library&&state[1]!==0)||!!guide;
    $("rightArrow").hidden=source||!!guide;
    $("editProject").hidden=!presets;
    $("leftArrow").disabled=rec||bankedNow;
    $("rightArrow").disabled=rec||bankedNow||!!(save&&(info&8192));
    text($("leftArrow"),library?"← Back":"← Presets");
    text($("rightArrow"),save?(replace?"Replace "+slot+" →":"Write "+slot+" →"):"Save →");
    text($("instrumentLine"),"T"+(t+1)+" · "+engines[state[row]]+" · "+roles[role]+(state[row+4]?" · MUTED":"")+" · "+
      (guide?"HELP "+guide+"/5":page));
    text($("position"),library?(factory?"Factory ":"User ")+slot+" / 16":seq&&role!==0?"Length unavailable · "+roles[role]:seq?length+" steps"+(length===target?" · "+(length/16)+(length===16?" bar":" bars"):" → "+target+" next loop"):"");
    $("status").dataset.rec=String(rec);
    text($("status"),count?"CNT "+Math.min(4,Math.ceil(count/4)):rec?(playing?single?"● REC T"+(t+1):"● REC":"● STEP"):playing?"PLAY · NO REC":"NO REC");
    pressed($("play"),playing);pressed($("rec"),rec);
    text($("play"),presets?(dirty?"▶ Replace edits + play":"▶ Load + play"):playing?"Ⅱ Pause":"▶ SEQ PLAY");
    text($("rec"),count?"■ Cancel":rec?"■ End take":playing?"● Overdub":state[1]===0?"● Quick REC":"● Step REC");
    $("play").disabled=$("rec").disabled=$("rewind").disabled=source;
    $("take").disabled=!!count||(source&&role!==0);
    text($("take"),role!==0?"PLAY + REC · Setup":"● PLAY + REC · 4 beats");
    $("swap").disabled=source;
    $("grid").hidden=$("rhythm").hidden=$("advanced").hidden=!seq;
    text($("advanced"),advanced?"SEQ · Back":"Advanced");
    $("advanced").title=advanced?"Tap SEQ to return to PLAY":"Hold KNOB BANK and tap SEQ";
    pressed($("advanced"),advanced);
    pressed($("rhythm"),seq&&page.startsWith("2/3"));
    $("grid").disabled=rec;
    $("source").disabled=source||rec||playing;
    if(library) {
      $("seqView").disabled=$("kitView").disabled=$("fxView").disabled=$("patchView").disabled=true;
      $("swap").disabled=$("source").disabled=$("rec").disabled=$("rewind").disabled=$("take").disabled=true;
      $("play").disabled=save;
      $("performance").hidden=true;
    }
    $("sourceButtons").hidden=!source;
    $("apply").disabled=role===2;
    $("steps").hidden=!seq;
    $("steps").dataset.count=String(!!count);
    const active=state.subarray(row+12,row+20);
    const beat=4-Math.min(4,Math.ceil(count/4));
    counters.forEach((node,i)=>{
      const step=first+i, on=active[step>>>3]&(1<<(step&7));
      text(node,count?String(4-(i>>>2)):number(step+1));
      node.className=count?((i>>>2)===beat?"now":""):(on?"filled ":"")+(playing&&step===position?"now ":step===cursor?"cursor":"");
      node.title=count?"Count-in "+(4-(i>>>2)):"Step "+(step+1)+(on?" · contains a note or hit":" · empty");
    });
    const knobs=new Uint8Array(vm.memory.buffer,vm.sim_knobs(),128);
    encoders.forEach(({el,name,value,buttons},i)=>{
      el.hidden=library?!((i===0)||(save&&i===1)||i===5||i===6):source?i>1:guide?i!==4:fx?i===6:!(seq||latched)&&i>=4;
      const n=library?(i===0?(save?"Position":"Bank"):i===1?"Letter":"Slot"):source?["Engine","Track role"][i]||"":i<4?label(knobs,i*32):["Page","Track",seq?"Step":"Voice"][i-4];
      const v=library?(i===0?(save?number(1+((info>>>6)&15)):factory?"Factory":"User"):i===1?"See LCD":slot):
        source?(i===0?"See LCD":roles[role]):guide?guide+"/5":i<4?label(knobs,i*32+16):
        [fx?pageName("FX PAGE"):page.split(" ")[0],"T"+(t+1),seq?number(cursor+1):String.fromCharCode(65+(state[row+1]>>>5))+number((state[row+1]&31)+1)][i-4];
      const unused=seq&&i<4&&!n.trim();
      text(name,"K"+(i+1)+" "+(unused?"Unused":n));text(value,v||"—");
      buttons.forEach((b,j)=>{
        b.disabled=bankedNow||el.hidden||unused||rec&&((inGroup&&i<4)||(playing&&i===6));
        b.setAttribute("aria-label","K"+(i+1)+" "+n+(j?" increase":" decrease"));
      });
    });
    const sync=seq&&page.startsWith("3/3")&&label(knobs,0)==="CLOCK";
    text($("coach"),save?((info&8192)?"Read failed. Pick another slot or go back.":
      replace?"Replace the project in slot "+slot+"? Press → again to replace it, or ← to cancel.":
      (occupied?"Occupied. ":"Empty slot. ")+"K6 picks a slot. K1 moves the underline and K2 changes a letter. → saves in this tab only."):
      presets?(dirty?"Changes protected. Save → keeps your work. Load + play replaces it with the chosen slot.":
      (info&16384)?"Could not load this slot. Choose another with K6.":
      "K1 left selects User. K6 browses slots. When LOADED appears, choose SEQ · Edit. A page reload clears the virtual slots."):
      source?(role!==0?
      "Turn K2 left to PROJECT to record T"+(t+1)+". The role changes immediately and may load the project sound. Leave K1 alone.":
      "PROJECT is ready. Choose SEQ for length or PLAY + REC for a counted take. Apply commits K1 and changing engines can clear steps.") :
      bankedNow?"Top row selects a track. Bottom row toggles mute. Release KNOB BANK to play.":
      guide?"K5 or → turns the help page. Tap ← to return to the instrument.":
      count?"Wait for REC. The Pro counts four beats. This silent preview follows the same clock.":
      role!==0?"PLAY + REC opens Source. Turn K2 to PROJECT, then choose SEQ to set length. LIVE and OFF tracks do not record.":
      sync&&label(knobs,16)!=="INT"?"This offline panel has no external clock. Turn K1 left to INT, then retry PLAY + REC.":
      sync&&!padGrid&&!rec?"Internal clock is ready. K2 sets tempo and K3 sets length. PLAY + REC starts a counted take.":
      state[row+4]?"Muted. Hold B and tap pad "+number(t+9)+" to unmute.":
      fx?"K1–K4 follow the four effect fields. K5 changes pages. Tap EFFECTS again to return.":
      rec&&inGroup?"Recording continues. End the take before changing these four step values.":
      rec?(playing?single?"Recording T"+(t+1)+". "+(pad?"Play the pads. ":"Play the keys. ")+"NOTE REPEAT swaps focus. Press REC to finish.":
          "Recording live. Play keys and pads together. Tap REC to finish and let the loop play.":
          "Step take. Play a note, chord or pad group. The last release advances one step. K7 moves and ends step entry."):
      padGrid?(inGroup?"Pads select a step. K1–K4 edit the four fields. Turn GRID off before returning to PLAY.":
        "GRID · Pads toggle steps. Use K3 on PLAY to choose a lane or note. Turn GRID off to play sounds."):
      latched?"K1–K4 "+(sound?"edit the sound.":"choose voices.")+" K5 switches pages. Quick REC starts immediately on a new project. PLAY + REC gives four beats.":
      inGroup?"K7 picks the step. Turn GRID on to select a step with a pad. Tap SEQ to return to PLAY.":
      advanced?(page.startsWith("A1/")?"K1 input channel, K2 output channel, K3 sequence route, K4 port. Turn K5 for more or tap SEQ to return.":
        "K1 switches sequence output. K2 switches key output. K5 moves to STEP. Tap SEQ to return."):
      seq&&page.startsWith("2/3")?"K2 sets the click, K3 the one-bar count and K4 the track length. PLAY + REC always counts in.":
      seq&&state[row]===5?(pad?"Pads 01–08 play the eight sample slots. K3 chooses a slot. In the factory project K6 returns to T8 drums.":"The first eight white keys trigger the sample slots. On the Pro, tap PARA to edit a slot."):
      playing?"Tap REC to add keys and drums to the loop. PLAY + REC starts the focused track from step 01.":
      seq?"K2 sets length. K3 selects a voice or drum. K5 moves through Play, Rhythm and Sync. KNOB BANK + SEQ opens Advanced.":
      "Choose PATCH or SEQ to return to the instrument.");
    return library?(save?"save":"presets"):source?"source":fx?"fx":padGrid?(inGroup?"select":"grid"):seq?"play":"";
  }

  let previousBank;
  function paint() {
    const data = vm.sim_live_panel(), guide = guidePage(), shift = ((data>>2)&31)-12;
    const pad = (data>>7)&31, note = (data>>12)&127, velocity = (data>>19)&127;
    const latched = patchOn(), bankedNow = bankOn();
    const mode = vm.sim_live_pad_mode(), instruments = vm.sim_smk37_instruments();
    const state=snapshot(), view=transport(state,latched,bankedNow);
    const first=state[1]===1?vm.sim_step_first():0;
    const grid=view==="grid"||view==="select", source=view==="source", library=view==="save"||view==="presets";
    const padTrack=1+((instruments>>3)&7);
    const kit=state[8+(padTrack-1)*20]===2;
    const samples=state[8+(padTrack-1)*20]===5;
    const layout=[bankedNow,view,first,padTrack,kit,samples].join("-");
    text($("patch"),library?view.toUpperCase():source?"SOURCE":view==="fx"?"EFFECTS":view?"SEQ":latched?"PATCH ON":"PATCH OFF");
    text($("track"),"KEYS T"+((instruments&7)+1)+" · PADS T"+(((instruments>>3)&7)+1));
    text($("shift"),(shift>0?"+":"")+shift+" st");
    text($("guidePage"),guide?"Guide "+guide+"/5 · "+pages[guide]:"");
    text($("lastPad"),library?"":grid?"Grid · "+number(first+1)+"–"+number(first+16):source?"Select an engine":samples?"Sampler · slots 01–08":!kit?"Pads · T"+padTrack:pad?"Pad "+number(pad)+" · "+names[pad-1]+(pad>11?" shares "+number(shared[pad-12]):""):"Play a pad");
    text($("level"),!library&&!grid&&!source&&!samples&&pad?"Pitch "+note+" · Velocity "+velocity:"");
    text($("rowName"),bankedNow?"TRACK / MUTE":library?(view==="save"?"SAVE PROJECT":"PRESET SLOTS"):source?"SOUND ENGINE":grid?(view==="select"?"SELECT STEP":"STEP GRID"):kit?"808 PADS":samples?"SAMPLES · T"+padTrack:"PADS · T"+padTrack);
    text($("padHelp"),bankedNow?"Upper selects · Lower mutes":library?(view==="save"?"K6 chooses a slot":"Pads choose slots"):samples&&!source&&!grid?"Q – I · top row":"Q – I / A – K");
    text($("bankState"),owners.has("latch")?"Click again to release":bankedNow?"Held":"Hold B or click to latch");
    text($("guide"),guide?"← Exit guide":"← Pin guide");
    text($("guideHint"),!latched?"Select T1 and return to PATCH to use shortcuts.":
      guide?"Tap → for the next page. Keep playing with the guide open.":"Hold KNOB BANK and tap ← to pin the guide.");
    pressed($("guide"),!!guide);
    pressed($("bank"),bankedNow);
    $("next").disabled = !guide;
    $("guide").disabled = !latched;
    const busy = held.has(minus)||held.has(plus);
    $("minus").disabled = !latched||busy||shift<=-12;
    $("plus").disabled = !latched||busy||shift>=12;
    $("zero").disabled = !latched||busy;
    buttons.forEach((b,i) => { pressed(b,i===mode); b.disabled=!latched; });
    pads.forEach(({node,name,note},i) => {
      illuminate(node,vm.sim_live_pad_rgb(i));
      if (previousBank===layout) return;
      const label = bankedNow ? (i<8?"T":"M")+(i%8+1) : library?(view==="save"?"—":number(i+1)):source?(engines[i]||"—"):grid?number(first+i+1):samples?(i<8?"S"+(i+1):"—"):kit?names[i]:"Pad "+number(i+1);
      const detail = bankedNow ? (i<8?"Select":"Mute")+" track "+(i%8+1) :
        library?(view==="save"?"Use K6 for slot selection":"Select slot "+number(i+1)):
        samples&&!source&&!grid?(i<8?"Sample slot "+(i+1)+" · pitch "+samplePitches[i]:"No sample assigned"):
        source||grid||!kit ? label : names[i]+" · pitch "+pitches[i]+(i>=11?" · same sound as "+number(shared[i-11]):"");
      text(name,label);
      text(note,bankedNow||source||grid||library?"":samples&&i<8?String(samplePitches[i]):kit?String(pitches[i]):"");
      node.title = "Pad "+number(i+1)+" · "+detail+" · "+padKeys[i];
      node.setAttribute("aria-label",node.title);
    });
    previousBank = layout;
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
    if (delta) { send(4,6,delta); advance(75); }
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
      if (e.target===$("velocity")||e.target===$("master")) return;
      if (c==="ArrowLeft" && (guidePage()||bankOn())) { e.preventDefault(); guide(); }
      else if (c==="ArrowRight" && guidePage()) { e.preventDefault(); nextPage(); }
      else if(!bankOn()){
        const arrow=$(c==="ArrowLeft"?"leftArrow":"rightArrow");
        if(!arrow.hidden&&!arrow.disabled){ e.preventDefault(); arrow.click(); }
      }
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
  text($("build"),"RC6D · "+module.dataset.build.slice(0,8));
  $("panel").disabled = false;
  requestAnimationFrame(animate);
})();
